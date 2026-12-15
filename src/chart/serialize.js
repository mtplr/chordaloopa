// Dalla chart al testo canonico (puro): quattro battute per riga.
import { END_MARKS, isShadow, MARK_TEXT, START_MARKS } from "./model.js";

const PER_ROW = 4;

export function chordText(chord) {
  if (chord.nc) return "N.C.";
  const dots = " .".repeat(Math.max(0, (chord.beats ?? 1) - 1));
  return `${chord.push ? ">" : ""}${chord.sym}${chord.hit ? "!" : ""}${chord.alt ? ` (${chord.alt})` : ""}${dots}`;
}

/** Il testo di una battuta senza barre. */
export function barText(bar) {
  const parts = [];
  if (bar.meter) parts.push(`T${bar.meter}`);
  bar.marks.filter((m) => START_MARKS.includes(m)).forEach((m) => parts.push(MARK_TEXT[m]));
  if (bar.rep) parts.push(bar.rep === 2 ? "%%" : "%");
  else parts.push(...bar.chords.map(chordText));
  bar.marks.filter((m) => END_MARKS.includes(m)).forEach((m) => parts.push(MARK_TEXT[m]));
  if (bar.note) parts.push(`"${bar.note}"`);
  return parts.join(" ");
}

const leftOf = (previous, bar) => {
  const start = bar.repeatStart ? "|:" : "|";
  if (!previous) return start;
  if (previous.close === "|") return start;
  return bar.repeatStart ? `${previous.close} |:` : previous.close;
};

const closeText = (bar) => (bar.close === ":|" && bar.times > 2 ? `:| x${bar.times}` : bar.close);

function headerText(section, first) {
  const parts = [];
  if (section.label) parts.push(section.label);
  if (section.repeat > 1) parts.push(`x${section.repeat}`);
  if (section.opts.int) parts.push(`int=${section.opts.int}`);
  if (section.opts.style) parts.push(`style=${section.opts.style}`);
  if (section.opts.fill === false) parts.push("fill=off");
  if (section.opts.key) parts.push(`key=${section.opts.key}`);
  if (!parts.length) return first ? "" : "[ ]";
  return `[${parts.join(" ")}]`;
}

export function serializeChart(model) {
  const lines = [];
  model.sections.forEach((section, index) => {
    const header = headerText(section, index === 0);
    const rows = [];
    let row = [];
    let previous = null;
    section.bars.forEach((bar) => {
      if (isShadow(bar)) {
        previous = bar; // il %% sta tutto nella prima battuta; qui conta solo la barra di chiusura
        return;
      }
      const volta = bar.voltaStart ? `${bar.volta}.` : "";
      row.push(`${leftOf(previous, bar)}${volta}${" "}${barText(bar)}`);
      previous = bar;
      if (row.length === PER_ROW) {
        rows.push(row);
        row = [];
      }
    });
    if (row.length) rows.push(row);
    rows.forEach((cells, rowIndex) => {
      const last = rowIndex === rows.length - 1;
      lines.push(`${rowIndex === 0 && header ? `${header} ` : ""}${cells.join(" ")}${last ? ` ${closeText(previous)}` : ""}`);
    });
  });
  return lines.join("\n");
}
