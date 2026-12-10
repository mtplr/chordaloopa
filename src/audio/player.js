// Riproduzione live: consuma gli eventi del motore con Tone.Part.
import { buildEvents, loopQuarters } from "../engine/arrangement.js";
import { DRUMS } from "../engine/drums.js";
import {
  createBassSynth, createDrumKit, createEpiano, createPad, createPianoFallback,
  createReverb, getDrumMix, hitDrum, loadPiano, playNotes,
} from "./instruments.js";

const PPQ = 192;
const audio = {};
let part = null;
let pianoPromise = null;

export const sliderValueToDb = (value) => -36 + (Number(value) / 100) * 42;

export const isPlaying = () => Boolean(part);

export function setVolumes(chords, rhythm) {
  if (!audio.initialized) return;
  audio.chordsBus.volume.value = sliderValueToDb(chords);
  audio.rhythmBus.volume.value = sliderValueToDb(rhythm);
}

function initAudioGraph() {
  if (audio.initialized) return;
  audio.masterComp = new Tone.Compressor(-18, 2).toDestination();
  audio.chordsBus = new Tone.Volume(0).connect(audio.masterComp);
  audio.rhythmBus = new Tone.Volume(0).connect(audio.masterComp);
  audio.reverb = createReverb(audio.chordsBus);
  audio.comp = {
    fallback: createPianoFallback(audio.reverb),
    epiano: createEpiano(audio.reverb),
    pad: createPad(audio.reverb),
  };
  audio.bass = createBassSynth(audio.chordsBus);
  audio.drums = createDrumKit(audio.rhythmBus);
  audio.initialized = true;
}

/** Carica il piano campionato; risolve false se si userà il synth di riserva. */
export function preloadPiano() {
  initAudioGraph();
  if (!pianoPromise) {
    pianoPromise = loadPiano(audio.reverb).then((piano) => {
      audio.piano = piano;
      if (!piano) pianoPromise = null;
      return Boolean(piano);
    });
  }
  return pianoPromise;
}

export async function unlockAudio(volumes) {
  await Tone.start();
  initAudioGraph();
  setVolumes(...volumes);
}

/**
 * (Ri)programma il loop. Si può chiamare anche durante la riproduzione.
 * getInstrument viene letto a ogni accordo, così il cambio strumento è immediato.
 */
export function schedule(song, { getInstrument, onChord, onCycle }) {
  part?.dispose();
  const mix = getDrumMix(song.style);
  Object.entries(audio.drums).forEach(([voice, node]) => { node.volume.value = mix[voice]; });

  const length = loopQuarters(song);
  const toTicks = (quarters) => `${Math.round(quarters * PPQ)}i`;
  const events = buildEvents(song, { length });

  part = new Tone.Part((time, event) => {
    const duration = toTicks(event.dur);
    if (event.track === "drums") {
      hitDrum(audio.drums[DRUMS[event.inst].synth], event.inst, duration, time, event.vel);
    } else if (event.track === "bass") {
      playNotes(audio.bass, "bass", event.notes, duration, time);
    } else {
      const instrument = getInstrument();
      if (instrument === "piano" && audio.piano) playNotes(audio.piano, "piano", event.notes, duration, time);
      else if (instrument === "piano") playNotes(audio.comp.fallback, "fallback", event.notes, duration, time);
      else playNotes(audio.comp[instrument], instrument, event.notes, duration, time);

      if (event.chordIndex === song.progression.length - 1) onCycle?.();
      Tone.Draw.schedule(() => onChord?.(event.chordIndex), time);
    }
  }, events.map((event) => [toTicks(event.time), event]));

  part.loop = true;
  part.loopEnd = toTicks(length);
  part.start(0);
}

export function start(song, bpm, handlers) {
  stop();
  Tone.Transport.PPQ = PPQ;
  Tone.Transport.bpm.value = bpm;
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
