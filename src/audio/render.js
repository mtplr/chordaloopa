// Render offline: scheduling esplicito in secondi, niente Transport/Part (decisione 2026-06-28).
import { buildTimeline, exportOptions } from "../engine/song.js";
import { createRig } from "./rig.js";

const TAIL_SECONDS = 1.5;
const SAFETY_SECONDS = 0.03;

export function renderSong(song, { bpm, mix, repeats = 4 }) {
  const secondsPerQuarter = 60 / bpm;
  const timeline = buildTimeline(song, exportOptions(song, repeats));
  const { length } = timeline;
  // in ordine di tempo: lo richiede il pool delle voci
  const events = timeline.events.filter((event) => event.track !== "chord").sort((a, b) => a.time - b.time);

  return Tone.Offline(async () => {
    const rig = createRig({ oneShot: true });
    rig.setMix(mix);
    await rig.load(song.instruments);
    events.forEach((event) => {
      const duration = Math.max(0.01, event.dur * secondsPerQuarter - SAFETY_SECONDS);
      rig.play(event, event.time * secondsPerQuarter, duration, song.instruments);
    });
  }, length * secondsPerQuarter + TAIL_SECONDS);
}
