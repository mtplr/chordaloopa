// Etichetta della modalità sopra la griglia.
import { MODE_DEFINITIONS } from "../theory/chords.js";
import { describeScale } from "../theory/scales.js";

export function renderModalBadge(badge, chords, activeIndex, mode, visible) {
  const definition = MODE_DEFINITIONS[mode];
  const chord = chords[Math.max(0, activeIndex)];
  const show = Boolean(visible && definition && chord);
  badge.classList.toggle("hidden", !show);
  if (!show) {
    badge.textContent = "";
    return;
  }
  const scale = describeScale(chord, definition.label).notes.map((note) => note.name).join(" ");
  badge.textContent = `Mode: ${definition.label} — home scale: ${scale}`;
}
