import test from "node:test";
import assert from "node:assert/strict";
import {
  detectPitch, noteName, readPitch, TUNER_INSTRUMENTS, tunerWindowSize,
} from "../src/theory/pitch.js";

const RATE = 48000;
const freq = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);
const cents = (a, b) => 1200 * Math.log2(a / b);

/** Tono con armoniche; di default la fondamentale è più debole della seconda, come in sax e basso. */
function tone(hz, size, rate = RATE, partials = [0.3, 0.5, 0.25, 0.15]) {
  return Float32Array.from({ length: size }, (_, i) =>
    partials.reduce((sum, amp, n) => sum + amp * 0.5 * Math.sin((2 * Math.PI * hz * (n + 1) * i) / rate), 0));
}

test("ogni strumento riconosce la nota più bassa e la più alta della sua estensione", () => {
  for (const [id, instrument] of Object.entries(TUNER_INSTRUMENTS)) {
    const size = tunerWindowSize(instrument, RATE);
    for (const midi of [instrument.low, instrument.high]) {
      for (const offset of [-0.2, 0, 0.2]) {
        const hz = freq(midi + offset);
        const found = detectPitch(tone(hz, size), RATE, instrument);
        assert.ok(found, `${id} ${midi}`);
        assert.ok(Math.abs(cents(found.frequency, hz)) < 3, `${id} ${midi}: ${found.frequency} invece di ${hz}`);
      }
    }
  }
});

test("funziona anche a 44.1 kHz e 96 kHz", () => {
  for (const rate of [44100, 96000]) {
    const bass = TUNER_INSTRUMENTS.bass;
    const found = detectPitch(tone(freq(28), tunerWindowSize(bass, rate), rate), rate, bass);
    assert.ok(Math.abs(cents(found.frequency, freq(28))) < 3, String(rate));
  }
});

test("silenzio e rumore non danno una nota", () => {
  const voice = TUNER_INSTRUMENTS.voice;
  assert.equal(detectPitch(new Float32Array(4096), RATE, voice), null);
  let seed = 1;
  const noise = Float32Array.from({ length: 4096 }, () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647 - 0.5;
  });
  assert.equal(detectPitch(noise, RATE, voice), null);
});

test("un suono debole si legge (AGC spento), un fruscio debole no", () => {
  const voice = TUNER_INSTRUMENTS.voice;
  const quiet = tone(220, 4096).map((x) => x * 0.014); // RMS circa 0.003
  const found = detectPitch(quiet, RATE, voice);
  assert.ok(found && Math.abs(cents(found.frequency, 220)) < 3);
  let seed = 7;
  const hiss = Float32Array.from({ length: 4096 }, () => {
    seed = (seed * 48271) % 2147483647;
    return (seed / 2147483647 - 0.5) * 0.014;
  });
  assert.equal(detectPitch(hiss, RATE, voice), null);
});

test("sax: si legge la nota scritta, e resta disponibile quella reale", () => {
  const expected = { soprano: "C5", alto: "G5", tenor: "C6", baritone: "G6" };
  for (const [id, written] of Object.entries(expected)) {
    const reading = readPitch(freq(70), id); // Si♭4 reale
    assert.equal(noteName(reading.midi), written, id);
    assert.equal(noteName(reading.concert), "B♭4");
    assert.ok(Math.abs(reading.cents) < 0.01);
  }
});

test("corde: si confronta con la corda più vicina, o con quella bloccata", () => {
  const flat = readPitch(freq(45) * 2 ** (-80 / 1200), "guitar"); // La basso calante di 80 cent
  assert.equal(flat.string, 1);
  assert.equal(noteName(flat.midi), "A2");
  assert.ok(Math.abs(flat.cents + 80) < 0.01);
  const locked = readPitch(freq(45), "guitar", { string: 0 });
  assert.equal(locked.string, 0);
  assert.ok(Math.abs(locked.cents - 500) < 0.01);
  // ukulele in Sol alto: il Sol4 è la prima corda, non la più grave
  assert.equal(readPitch(freq(67), "ukulele").string, 0);
});

test("lontano da tutte le corde si torna cromatici", () => {
  const reading = readPitch(freq(76), "bass");
  assert.equal(reading.string, null);
  assert.equal(noteName(reading.midi), "E5");
});

test("il La di riferimento sposta la lettura", () => {
  assert.ok(Math.abs(readPitch(442, "chromatic", { a4: 442 }).cents) < 0.01);
  assert.ok(readPitch(442, "chromatic").cents > 7);
});
