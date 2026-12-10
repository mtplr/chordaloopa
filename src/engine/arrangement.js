// Motore unico: da una "song" a una lista di eventi usata da play, render MP3 e MIDI.
// Tempi e durate sono in quarti (il BPM è sempre riferito al quarto).
import { chordMidiNotes } from "../theory/voicing.js";
import { buildBaseDrumPattern, DRUMS } from "./drums.js";
import { createSeededRandom } from "./random.js";

const GRID = 480; // risoluzione usata per i calcoli di ciclo
const HUMANIZE = {
  rock: { timing: 0.018, velocity: 0.1 },
  pop: { timing: 0.012, velocity: 0.07 },
  swing: { timing: 0.024, velocity: 0.14 },
  metronome: { timing: 0, velocity: 0 },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Quarti che occupa una battuta: 4/4 → 4, 6/8 → 3. */
export function barQuarters([numerator, denominator]) {
  return (numerator * 4) / denominator;
}

export function chordQuarters(chordLength, timeSignature) {
  const bar = barQuarters(timeSignature);
  if (chordLength.endsWith("m")) return Number(chordLength.slice(0, -1)) * bar;
  if (chordLength.endsWith("n")) {
    const noteValue = Number(chordLength.slice(0, -1));
    return noteValue > 0 ? 4 / noteValue : bar;
  }
  return bar;
}

/** Durata di un giro di accordi. */
export function cycleQuarters(song) {
  return song.progression.length * chordQuarters(song.chordLength, song.timeSignature);
}

/** Loop di riproduzione: minimo comune multiplo tra giro di accordi e battuta. */
export function loopQuarters(song) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const cycle = Math.round(cycleQuarters(song) * GRID);
  const bar = Math.round(barQuarters(song.timeSignature) * GRID);
  return (cycle / gcd(cycle, bar)) * bar / GRID;
}

// Stessa curva dello swing di Tone.Transport sugli ottavi.
function applySwing(time, swing) {
  const progress = time % 1;
  return progress === 0 ? time : time + Math.sin(progress * Math.PI) * swing / 3;
}

/** Una battuta di batteria umanizzata, in quarti. */
export function buildDrumBar(song) {
  const { style, timeSignature, seed } = song;
  const [beatsPerBar, denominator] = timeSignature;
  const beatQuarters = 4 / denominator;
  const random = createSeededRandom(seed ^ 0x9e3779b9);
  const config = HUMANIZE[style] || { timing: 0.016, velocity: 0.08 };
  const swing = style === "swing" ? clamp((Number(song.swingAmount) - 50) / 25, 0, 1) : 0;
  const lastTime = barQuarters(timeSignature) - 1 / GRID;

  return buildBaseDrumPattern(style, beatsPerBar, seed)
    .map((event) => {
      let beat = event.beat;
      let velocity = event.velocity;
      if (style !== "metronome") {
        const timingJitter = (random() - 0.5) * config.timing;
        const velocityJitter = (random() - 0.5) * config.velocity;
        beat += event.tighten ? timingJitter * 0.55 : timingJitter;
        velocity = clamp(velocity + velocityJitter, 0.15, 1);
        const fractional = ((event.beat % 1) + 1) % 1;
        if (style === "swing" && Math.abs(fractional - 2 / 3) < 0.06) {
          beat += 0.014 + random() * 0.01;
        }
      }
      let time = clamp(beat * beatQuarters, 0, lastTime);
      if (swing > 0) time = Math.min(lastTime, applySwing(time, swing));
      return {
        track: "drums",
        inst: event.inst,
        time,
        dur: Math.max(0.0625, event.durationBeats * beatQuarters),
        vel: clamp(velocity * DRUMS[event.inst].velocityScale, 0.08, 1),
      };
    })
    .sort((a, b) => a.time - b.time);
}

/**
 * @param song {progression, chordLength, timeSignature:[n,d], style, swingAmount,
 *              voicingMode, transpose, bass, seed}
 * @param options.length durata totale in quarti (default: un giro di accordi)
 */
export function buildEvents(song, { length = cycleQuarters(song) } = {}) {
  const events = [];
  const chordLen = chordQuarters(song.chordLength, song.timeSignature);
  const count = song.progression.length;
  const epsilon = 1e-9;

  for (let i = 0; i * chordLen < length - epsilon; i += 1) {
    const chordIndex = i % count;
    const chord = song.progression[chordIndex];
    const time = i * chordLen;
    const dur = Math.min(chordLen, length - time);
    events.push({
      track: "comp", time, dur, chordIndex,
      notes: chordMidiNotes(chord, song.voicingMode, song.transpose),
    });
    if (song.bass) {
      events.push({ track: "bass", time, dur, chordIndex, notes: [chord.rootMidi + song.transpose - 12] });
    }
  }

  const bar = barQuarters(song.timeSignature);
  const drumBar = buildDrumBar(song);
  for (let barStart = 0; barStart < length - epsilon; barStart += bar) {
    drumBar.forEach((event) => {
      const time = barStart + event.time;
      if (time < length - epsilon) {
        events.push({ ...event, time, dur: Math.min(event.dur, length - time) });
      }
    });
  }

  return events.sort((a, b) => a.time - b.time);
}
