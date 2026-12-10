// Riproduzione live: consuma gli eventi del motore con Tone.Part.
import { barQuarters } from "../engine/arrangement.js";
import { buildTimeline, countInEvents } from "../engine/song.js";
import { createRig } from "./rig.js";

const PPQ = 192;
let rig = null;
let part = null;
let currentMix = null;

export const isPlaying = () => Boolean(part);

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

/** Sblocca l'audio (richiede un gesto utente) e carica i campioni necessari. */
export async function prepare(instruments) {
  await Tone.start();
  return ensureRig().load(instruments);
}

const toTicks = (quarters) => `${Math.round(quarters * PPQ)}i`;
let offset = 0; // ritardo del loop dovuto al conteggio iniziale

/** (Ri)programma il loop. Si può chiamare anche durante la riproduzione. */
export function schedule(song, { onChord, onCycle }) {
  part?.dispose();
  const { events, length, sections } = buildTimeline(song);

  part = new Tone.Part((time, event) => {
    if (event.track === "chord") {
      if (event.chordIndex === sections[event.sectionIndex].progression.length - 1) onCycle?.();
      Tone.Draw.schedule(() => onChord?.(event), time);
      return;
    }
    rig.play(event, time, toTicks(event.dur), song.instruments);
  }, events.map((event) => [toTicks(event.time), event]));

  part.loop = true;
  part.loopEnd = toTicks(length);
  part.start(toTicks(offset));
}

export function start(song, bpm, handlers, { countIn = false } = {}) {
  stop();
  ensureRig();
  Tone.Transport.PPQ = PPQ;
  Tone.Transport.bpm.value = bpm;
  offset = countIn ? barQuarters(song.timeSignature) : 0;
  if (countIn) {
    countInEvents(song.timeSignature).forEach((event) => {
      Tone.Transport.scheduleOnce((time) => rig.play(event, time, toTicks(event.dur), { kit: "electronic" }), toTicks(event.time));
    });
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
}
