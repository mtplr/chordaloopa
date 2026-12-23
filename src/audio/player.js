// Live playback: consumes the engine events with Tone.Part.
import { barQuarters } from "../engine/arrangement.js";
import { practiceEvent } from "../engine/practice.js";
import { buildTimeline, countInEvents } from "../engine/song.js";
import { createRig } from "./rig.js";

const PPQ = 192;
let rig = null;
let part = null;
let currentMix = null;

export const isPlaying = () => Boolean(part);

let current = null; // chord now playing: { start, length } in ticks

/** Fraction (0..1) of the current chord already played. */
export function progress() {
  if (!current) return 0;
  // audio time without look-ahead, otherwise the bar runs early
  const ticks = Tone.Transport.getTicksAtTime(Tone.context.currentTime);
  return Math.min(1, Math.max(0, (ticks - current.start) / current.length));
}

function ensureRig() {
  if (!rig) {
    rig = createRig();
    if (currentMix) rig.setMix(currentMix);
  }
  return rig;
}

export function setMix(mix) {
  currentMix = mix;
  rig?.setMix(mix);
}

/** Unlocks audio (needs a user gesture) and loads the samples required. */
export async function prepare(instruments) {
  await Tone.start();
  return ensureRig().load(instruments);
}

const toTicks = (quarters) => `${Math.round(quarters * PPQ)}i`;
let offset = 0; // loop delay caused by the count-in
let pass = -1; // current chorus, for the practice modes
let startAt = 0; // where the first pass starts (quarters in the loop); used only once

/** (Re)schedules the loop. Can also be called during playback. */
export function schedule(song, { onChord, onCycle, getPractice }) {
  part?.dispose();
  const { events, length } = buildTimeline(song);

  const bar = barQuarters(song.timeSignature);
  const lastChord = events.findLast((event) => event.track === "chord");

  part = new Tone.Part((time, event) => {
    if (event.track === "chord") {
      if (event.time === 0) pass += 1;
      const lap = Math.max(0, pass);
      // one pass = the whole loop (or song): tempo changes on the last chord
      if (event === lastChord) onCycle?.({ endsAt: time + Tone.Time(`${Math.round(event.dur * PPQ)}i`).toSeconds() });
      const span = { start: Tone.Transport.getTicksAtTime(time), length: Math.round(event.dur * PPQ) };
      Tone.Draw.schedule(() => {
        current = span;
        onChord?.(event, lap);
      }, time);
      return;
    }
    const played = practiceEvent(event, Math.max(0, pass), { ...getPractice?.(), barQuarters: bar, seed: song.seed });
    if (played) rig.play(played, time, toTicks(played.dur), song.instruments);
  }, events.map((event) => [toTicks(event.time), event]));

  part.loop = true;
  part.loopEnd = toTicks(length);
  part.start(toTicks(offset), toTicks(startAt));
  startAt = 0;
}

export function start(song, bpm, handlers, { countIn = false, countBars = 1, from = 0 } = {}) {
  stop();
  pass = -1;
  startAt = from;
  ensureRig();
  Tone.Transport.PPQ = PPQ;
  Tone.Transport.bpm.value = bpm;
  const bar = barQuarters(song.timeSignature);
  offset = countIn ? bar * countBars : 0;
  if (countIn) {
    for (let count = 0; count < countBars; count += 1) {
      countInEvents(song.timeSignature).forEach((event) => {
        Tone.Transport.scheduleOnce((time) => rig.play(event, time, toTicks(event.dur), { kit: "electronic" }), toTicks(event.time + count * bar));
      });
    }
  }
  schedule(song, handlers);
  Tone.Transport.start("+0.05");
}

export function stop() {
  if (!window.Tone) return;
  Tone.Transport.stop();
  Tone.Transport.cancel(0);
  Tone.Transport.position = 0;
  part?.dispose();
  part = null;
  current = null;
}
