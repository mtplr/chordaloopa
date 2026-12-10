// Render offline: scheduling esplicito in secondi e synth one-shot per evento
// (decisione 2026-06-28: niente Transport/Part, evita collisioni tra eventi adiacenti).
import { buildEvents, cycleQuarters } from "../engine/arrangement.js";
import { DRUMS } from "../engine/drums.js";
import {
  createBassSynth, createCompSynth, createDrumSynth, createReverb, hitDrum, loadPiano, playNotes,
} from "./instruments.js";
import { sliderValueToDb } from "./player.js";

const CHORD_SAFETY_SECONDS = 0.03;
const DRUM_SAFETY_SECONDS = 0.005;
const TAIL_SECONDS = 0.8;

export function renderSong(song, { bpm, instrument, chordVolume, rhythmVolume, repeats = 4 }) {
  const secondsPerQuarter = 60 / bpm;
  const length = cycleQuarters(song) * repeats;
  const renderSeconds = length * secondsPerQuarter + TAIL_SECONDS;
  const events = buildEvents(song, { length });

  return Tone.Offline(async () => {
    const master = new Tone.Compressor(-18, 2).toDestination();
    const chordsBus = new Tone.Volume(sliderValueToDb(chordVolume)).connect(master);
    const rhythmBus = new Tone.Volume(sliderValueToDb(rhythmVolume)).connect(master);
    const reverb = createReverb(chordsBus);
    const piano = instrument === "piano" ? await loadPiano(reverb) : null;

    events.forEach((event) => {
      const time = event.time * secondsPerQuarter;
      const safety = event.track === "drums" ? DRUM_SAFETY_SECONDS : CHORD_SAFETY_SECONDS;
      const wanted = event.dur * secondsPerQuarter - (event.track === "drums" ? 0 : safety);
      const duration = Math.max(0.001, Math.min(wanted, renderSeconds - time - safety));

      if (event.track === "drums") {
        const node = createDrumSynth(DRUMS[event.inst].synth, rhythmBus, song.style);
        hitDrum(node, event.inst, duration, time, event.vel);
      } else if (event.track === "bass") {
        playNotes(createBassSynth(chordsBus), "bass", event.notes, duration, time);
      } else if (piano) {
        playNotes(piano, "piano", event.notes, duration, time);
      } else {
        const velocityKey = instrument === "piano" ? "fallback" : instrument;
        playNotes(createCompSynth(instrument, reverb), velocityKey, event.notes, duration, time);
      }
    });
  }, renderSeconds);
}
