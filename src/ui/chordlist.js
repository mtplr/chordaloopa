// Etichetta della modalità sopra la griglia.
import { midiToNoteName, MODE_DEFINITIONS } from "../theory/chords.js";

export function renderModalBadge(badge, chords, activeIndex, mode, visible) {
  const definition = MODE_DEFINITIONS[mode];
  const chord = chords[Math.max(0, activeIndex)];
  const show = Boolean(visible && definition && chord);
  badge.classList.toggle("hidden", !show);
  if (!show) {
    badge.textContent = "";
    return;
  }
  const preferFlats = chord.root.includes("b");
  const scale = definition.intervals.map((i) => midiToNoteName(chord.rootMidi + i, preferFlats)).join(" ");
  badge.textContent = `Mode: ${definition.label} — home scale: ${scale}`;
}
