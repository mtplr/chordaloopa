// Motore unico: da una "song" a una lista di eventi usata da play, render MP3 e MIDI.
// Tempi e durate sono in quarti (il BPM è sempre riferito al quarto).
import { getStyle } from "../styles/index.js";
import { chordMidiNotes, voiceLead } from "../theory/voicing.js";
import { DRUMS, gridHits, proceduralHits } from "./drums.js";
import { compHits, patternBass, walkingBass } from "./lines.js";
import { createSeededRandom } from "./random.js";

const GRID = 480; // risoluzione usata per i calcoli di ciclo
const EPSILON = 1e-9;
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
  const units = song.progression.reduce((sum, chord) => sum + (chord.share ?? 1), 0);
  return units * chordQuarters(song.chordLength, song.timeSignature);
}

/** Loop di riproduzione: minimo comune multiplo tra giro di accordi e battuta. */
export function loopQuarters(song) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const cycle = Math.round(cycleQuarters(song) * GRID);
  const bar = Math.round(barQuarters(song.timeSignature) * GRID);
  return (cycle / gcd(cycle, bar)) * bar / GRID;
}

/** Lo stile ha una griglia per questo metro? Se no si usa il pattern procedurale. */
export function styleFitsMeter(styleId, timeSignature) {
  const { meter } = typeof styleId === "string" ? getStyle(styleId) : styleId;
  return !meter || meter === timeSignature.join("/");
}

function swingTime(time, mode, amount) {
  if (mode === "triplet") {
    // la terza terzina si sposta da metà quarto (50%) fino al 75%
    const beat = Math.floor(time + EPSILON);
    return Math.abs(time - beat - 2 / 3) < 0.01 ? beat + amount / 100 : time;
  }
  const unit = mode === "16n" ? 0.5 : 1;
  const progress = (time % unit) / unit;
  const shift = (amount - 50) / 25;
  return progress < EPSILON ? time : time + Math.sin(progress * Math.PI) * shift * (unit / 3);
}

function drumBarHits(style, song, barIndex, { isLast, accent }) {
  const intensity = Number(song.intensity ?? 3);
  const [beatsPerBar] = song.timeSignature;
  if (!style.drums || !styleFitsMeter(style, song.timeSignature)) return proceduralHits(style.id, beatsPerBar);

  const isFill = (intensity >= 3 && barIndex % 4 === 3) || isLast;
  const isB = intensity >= 4;
  if (song.previewPattern) return gridHits(style.drums[song.previewPattern]);
  let hits = gridHits(style.drums[isFill ? "fill" : isB ? "B" : "A"]);
  if (intensity <= 2) hits = hits.filter((hit) => !hit.ghost);
  if (intensity <= 1) hits = hits.filter((hit) => ["kick", "snare", "rim", "ride", "hihat", "hhpedal"].includes(hit.inst));
  if ((accent && intensity >= 3) || (intensity >= 5 && barIndex % 4 === 0)) hits = [{ inst: "crash", at: 0, velocity: 0.8 }, ...hits];
  return hits;
}

// micro-timing in quarti: charleston e ride spingono, il rullante si siede (di più nello swing)
function pocket(inst, swung) {
  if (inst === "hihat" || inst === "ride") return -0.006;
  if (inst === "snare" || inst === "rim") return swung ? 0.016 : 0.006;
  return 0;
}

/** I piatti non sono tutti uguali: forte sul quarto, più piano sul levare. */
function timekeeperAccent(inst, time) {
  if (!["hihat", "ride", "shaker", "tambourine"].includes(inst)) return 1;
  const position = time % 1;
  if (position < 0.02) return 1;
  return Math.abs(position - 0.5) < 0.18 ? 0.82 : 0.68;
}

function drumEvents(style, song, length, { accent = false, fillAtEnd = false } = {}) {
  const bar = barQuarters(song.timeSignature);
  const random = createSeededRandom(song.seed ^ 0x9e3779b9);
  const human = style.id === "metronome" ? 0 : Number(song.humanize ?? 50) / 50;
  const events = [];
  for (let barIndex = 0; barIndex * bar < length - EPSILON; barIndex += 1) {
    const flags = {
      isLast: fillAtEnd && (barIndex + 1) * bar >= length - EPSILON,
      accent: accent && barIndex === 0,
    };
    const drift = (random() - 0.5) * 0.008 * human; // la battuta respira
    drumBarHits(style, song, barIndex, flags).forEach((hit) => {
      if (hit.chance < 1 && random() >= hit.chance) return;
      let time = hit.at * bar;
      const accented = 1 - (1 - timekeeperAccent(hit.inst, time)) * Math.min(1, human);
      if (style.swing && styleFitsMeter(style, song.timeSignature)) {
        time = swingTime(time, style.swing, Number(song.swingAmount));
      }
      const downbeat = hit.inst === "kick" && hit.at === 0;
      if (!downbeat) time += (pocket(hit.inst, style.swing === "triplet") + drift) * human;
      time += (random() - 0.5) * 0.014 * human;
      const spread = hit.ghost ? 0.2 : 0.12; // le ghost note variano di più
      const velocity = hit.velocity * accented + (random() - 0.5) * spread * human;
      time = barIndex * bar + clamp(time, 0, bar - 1 / GRID);
      if (time >= length - EPSILON) return;
      const drum = DRUMS[hit.inst];
      events.push({
        track: "drums",
        inst: hit.inst,
        time,
        dur: Math.min(drum.durationBeats, length - time),
        vel: clamp(velocity * drum.velocityScale, 0.08, 1),
      });
    });
  }
  return events;
}

function chordSlots(song, length) {
  const chordLen = chordQuarters(song.chordLength, song.timeSignature);
  const slots = [];
  for (let i = 0, time = 0; time < length - EPSILON; i += 1) {
    const chordIndex = i % song.progression.length;
    const chord = song.progression[chordIndex];
    const dur = chordLen * (chord.share ?? 1);
    slots.push({ time, dur: Math.min(dur, length - time), chordIndex, chord });
    time += dur;
  }
  return slots;
}

function voicings(song, slots) {
  const mode = song.voicingMode || "auto";
  let previous = null;
  return slots.map((slot) => {
    if (mode !== "auto") return chordMidiNotes(slot.chord, mode, song.transpose);
    previous = voiceLead(slot.chord, previous, song.transpose);
    return previous;
  });
}

/**
 * N.C., hit (`C!`) e anticipo (`>C`): rimodellano gli eventi di accompagnamento della battuta.
 * La batteria non cambia mai.
 */
function shapeEvents(events, slots) {
  if (!slots.some(({ chord }) => chord.nc || chord.hit || chord.push)) return events;
  const slotAt = (time) => slots.find((slot) => time >= slot.time - 0.05 && time < slot.time + slot.dur - EPSILON);
  return events.flatMap((event) => {
    if (!["comp", "pad", "bass"].includes(event.track)) return [event];
    const slot = slotAt(event.time);
    if (!slot) return [event];
    const { nc, hit, push } = slot.chord;
    const first = event.time - slot.time < 0.05;
    if (nc) return [];
    if (hit) return first ? [{ ...event, dur: Math.min(event.dur, 0.4) }] : [];
    if (push && first && event.track !== "pad" && slot.time >= 0.5) {
      return [{ ...event, time: Math.max(0, event.time - 0.5), dur: event.dur + 0.5 }];
    }
    return [event];
  });
}

/**
 * @param song {progression, chordLength, timeSignature:[n,d], style, swingAmount, voicingMode,
 *              transpose, bass, seed, intensity, humanize}
 * @param options.length durata totale in quarti (default: un giro di accordi)
 *
 * Tracce prodotte: "chord" (solo segnalazione per il monitor), "comp", "pad", "bass", "drums".
 */
export function buildEvents(song, { length = cycleQuarters(song), accent, fillAtEnd } = {}) {
  const style = song.styleDef ?? getStyle(song.style);
  const bar = barQuarters(song.timeSignature);
  const fits = styleFitsMeter(style, song.timeSignature);
  const intensity = Number(song.intensity ?? 3);
  const slots = chordSlots(song, length);
  const chordNotes = voicings(song, slots);
  const noteOf = new Map(slots.map((slot, i) => [slot, chordNotes[i]]));
  const events = slots.map(({ time, dur, chordIndex }) => ({ track: "chord", time, dur, chordIndex }));

  const touch = createSeededRandom(song.seed ^ 0x2545f491);
  const human = Number(song.humanize ?? 50) / 50;
  compHits(fits ? style.compLine : null, slots, bar, length).forEach(({ slot, time, dur, strum }) => {
    const onBeat = Math.abs(time - Math.round(time)) < 0.05;
    const vel = clamp(0.8 * (onBeat ? 1 : 0.86) + (touch() - 0.5) * 0.1 * human, 0.4, 1);
    events.push({ track: "comp", time, dur, strum, chordIndex: slot.chordIndex, notes: noteOf.get(slot), vel });
  });

  if (intensity >= 5) {
    slots.forEach((slot) => {
      events.push({ track: "pad", time: slot.time, dur: slot.dur, chordIndex: slot.chordIndex, notes: noteOf.get(slot), vel: 0.6 });
    });
  }

  if (song.bass) {
    if (fits && style.bass_mode === "walking") {
      events.push(...walkingBass(slots, song.transpose, createSeededRandom(song.seed ^ 0x51ed270b)));
    } else {
      // fuori metro o metronomo: una fondamentale tenuta per accordo
      events.push(...patternBass((fits && style.bassLine) || ".", slots, bar, length, song.transpose));
    }
  }

  events.push(...drumEvents(style, song, length, { accent, fillAtEnd }));
  return shapeEvents(events, slots).sort((a, b) => a.time - b.time || (b.track === "chord") - (a.track === "chord"));
}
