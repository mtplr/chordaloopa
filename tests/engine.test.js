import test from "node:test";
import assert from "node:assert/strict";
import { buildEvents, chordQuarters, cycleQuarters, loopQuarters, styleFitsMeter } from "../src/engine/arrangement.js";
import { DRUMS } from "../src/engine/drums.js";
import { bassRoot } from "../src/engine/lines.js";
import { STYLES } from "../src/styles/index.js";
import { parseChord, parseProgression } from "../src/theory/chords.js";
import { voiceLead } from "../src/theory/voicing.js";
import { createMidiFile, encodeVariableLength } from "../src/midi/smf.js";

const song = (overrides = {}) => ({
  progression: parseProgression("| Am9 | G6 | Fmaj7 | E7 |"),
  chordLength: "1m", timeSignature: [4, 4], style: "rock", swingAmount: "62",
  voicingMode: "auto", transpose: 0, bass: true, seed: 1234, intensity: 3, humanize: 50, ...overrides,
});

test("durate", () => {
  assert.equal(chordQuarters("1m", [6, 8]), 3);
  assert.equal(chordQuarters("2n", [4, 4]), 2);
  assert.equal(cycleQuarters(song()), 16);
  const odd = song({ progression: parseProgression("C F G"), chordLength: "4n" });
  assert.equal(loopQuarters(odd), 12);
});

test("le griglie degli stili sono coerenti con metro e kit", () => {
  STYLES.filter((s) => s.drums).forEach((style) => {
    const lines = [style.bassLine, style.compLine, ...Object.values(style.drums).flatMap(Object.values)];
    lines.filter(Boolean).forEach((line) => assert.equal(line.length, style.grid, `${style.id} ${line}`));
    Object.values(style.drums).forEach((p) => Object.keys(p).forEach((inst) => assert.ok(DRUMS[inst], inst)));
  });
});

test("ogni stile in ogni metro: deterministico, ordinato, dentro il loop, ogni accordo suona", () => {
  for (const { id } of STYLES) {
    for (const timeSignature of [[4, 4], [3, 4], [6, 8], [5, 4], [7, 8], [1, 4]]) {
      for (const [chordLength, intensity] of [["1m", 1], ["4n", 5]]) {
        const input = song({ style: id, timeSignature, chordLength, intensity });
        const events = buildEvents(input);
        const label = `${id} ${timeSignature} ${chordLength}`;
        assert.deepEqual(events, buildEvents(input), label);
        assert.ok(events.some((e) => e.track === "drums"), label);
        events.forEach((e, i) => {
          assert.ok(e.time >= 0 && e.dur > 0 && e.time + e.dur <= cycleQuarters(input) + 1e-6, label);
          assert.ok(i === 0 || e.time >= events[i - 1].time, label);
        });
        for (const track of ["comp", "bass", "chord"]) {
          const played = new Set(events.filter((e) => e.track === track).map((e) => e.chordIndex));
          assert.equal(played.size, 4, `${label} ${track}`);
        }
      }
    }
  }
});

test("metro non previsto dallo stile", () => {
  assert.ok(styleFitsMeter("waltz", [3, 4]));
  assert.ok(!styleFitsMeter("funk", [7, 8]));
  assert.ok(styleFitsMeter("metronome", [7, 8]));
});

test("intensità: aggiunge e toglie strati", () => {
  const count = (intensity) => buildEvents(song({ style: "funk", intensity })).length;
  assert.ok(count(1) < count(3));
  assert.ok(buildEvents(song({ intensity: 5 })).some((e) => e.track === "pad"));
});

test("basso: disattivabile, parte dalla fondamentale, rispetta il rivolto", () => {
  assert.ok(!buildEvents(song({ bass: false })).some((e) => e.track === "bass"));
  const bass = buildEvents(song({ style: "swing" })).filter((e) => e.track === "bass");
  assert.equal(bass[0].notes[0] % 12, 9);
  assert.equal(bassRoot(parseChord("C/E")) % 12, 4);
});

test("voice leading: le voci si muovono poco", () => {
  const c = voiceLead(parseChord("C"), null);
  const f = voiceLead(parseChord("F"), c);
  assert.ok(f.every((note) => Math.min(...c.map((other) => Math.abs(other - note))) <= 2), `${c} ${f}`);
});

test("file MIDI", () => {
  assert.deepEqual(encodeVariableLength(0), [0]);
  assert.deepEqual(encodeVariableLength(480), [0x83, 0x60]);
  const bytes = createMidiFile({ events: buildEvents(song()), bpm: 120, timeSignature: [4, 4] });
  const text = Buffer.from(bytes).toString("latin1");
  assert.equal(text.slice(0, 4), "MThd");
  assert.equal(bytes[11], 4); // meta, chords, bass, drums
  assert.equal(text.split("MTrk").length - 1, 4);
});
