// Render offline: scheduling esplicito in secondi, niente Transport/Part (decisione 2026-06-28).
import { buildTimeline } from "../engine/song.js";
import { createRig } from "./rig.js";

const TAIL_SECONDS = 1.5;
const SAFETY_SECONDS = 0.03;

export function renderSong(song, { bpm, mix, repeats = 4 }) {
  const secondsPerQuarter = 60 / bpm;
  // un brano con sezioni si esporta una volta sola, con il finale
  const timeline = buildTimeline(song, song.sections?.length ? { cycles: 1, ending: true } : { cycles: repeats });
  const { length } = timeline;
  const events = timeline.events.filter((event) => event.track !== "chord");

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
