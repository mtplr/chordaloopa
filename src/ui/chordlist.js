// Lead sheet: gli accordi in griglia, con note e barra di avanzamento.
import { getChordTones, getSuggestedScales, midiToNoteName, MODE_DEFINITIONS } from "../theory/chords.js";

function create(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const toneClass = (degree) => (/^b?3$/.test(degree) ? "tone-third" : /^[b#]?5$/.test(degree) ? "tone-fifth" : "");

function buildCell(chord, index, { showScales, showNotes, hidden }) {
  const li = document.createElement("li");
  li.append(
    create("span", "chord-progress"),
    create("span", "chord-index", String(index + 1)),
    create("strong", "chord-main", hidden ? "?" : chord.symbol),
  );
  if (hidden) return li;
  if (showNotes) {
    const notes = create("span", "chord-notes");
    notes.append(...getChordTones(chord).map(({ name, degree }) => create("span", toneClass(degree), name)));
    li.appendChild(notes);
  }
  if (showScales) li.appendChild(create("small", "chord-scales", getSuggestedScales(chord).join(", ")));
  return li;
}

/** Porta in vista l'accordo attivo scorrendo solo la griglia, non la pagina. */
function reveal(list, cell) {
  const top = cell.offsetTop;
  const below = top + cell.offsetHeight > list.scrollTop + list.clientHeight;
  if (below || top < list.scrollTop) list.scrollTo({ top: top - 2, behavior: "smooth" });
}

/** Ricostruisce le celle solo se cambia il contenuto; altrimenti sposta l'evidenziazione. */
export function renderChart(list, chords, activeIndex, { showScales, showNotes, hidden }) {
  const key = JSON.stringify([chords.map((chord) => chord.symbol), showScales, showNotes, hidden]);
  const rebuilt = list.dataset.key !== key;
  if (rebuilt) {
    list.dataset.key = key;
    list.replaceChildren(...chords.map((chord, index) => buildCell(chord, index, { showScales, showNotes, hidden })));
  }
  const previous = list.querySelector("li.active");
  const next = list.children[activeIndex] ?? null;
  if (previous === next && !rebuilt) return;
  previous?.classList.remove("active");
  previous?.querySelector(".chord-progress").style.removeProperty("--progress");
  if (!next) return;
  next.classList.add("active");
  reveal(list, next);
}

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
