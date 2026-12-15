// Operazioni della griglia sul modello (puro). Ogni funzione modifica il modello e ritorna la nuova selezione.
// Una posizione è {si, bi}; un intervallo è un elenco di posizioni nella stessa sezione.
import { cloneBar, makeBar, blankSection, isShadow, END_MARKS, START_MARKS } from "./model.js";
import { parseChart } from "./parse.js";
import { transposeChordToken } from "../theory/chords.js";

const keyOf = ({ si, bi }) => `${si}:${bi}`;

/** Allarga la selezione perché non separi un %% dalla sua ombra. */
function span(model, positions) {
  const out = new Map();
  positions.forEach(({ si, bi }) => {
    const bars = model.sections[si]?.bars;
    if (!bars?.[bi]) return;
    out.set(keyOf({ si, bi }), { si, bi });
    if (isShadow(bars[bi]) && bi > 0) out.set(keyOf({ si, bi: bi - 1 }), { si, bi: bi - 1 });
    if (bars[bi].rep === 2 && bars[bi].repFirst && bars[bi + 1]) out.set(keyOf({ si, bi: bi + 1 }), { si, bi: bi + 1 });
  });
  return [...out.values()].sort((a, b) => a.si - b.si || a.bi - b.bi);
}

export const selectionBars = (model, positions) => span(model, positions).map(({ si, bi }) => model.sections[si].bars[bi]);

/** Rimuove le battute e le ritorna (con le loro barre). */
function take(model, positions) {
  const taken = span(model, positions);
  const bySection = new Map();
  taken.forEach(({ si, bi }) => bySection.set(si, [...(bySection.get(si) ?? []), bi]));
  const bars = taken.map(({ si, bi }) => cloneBar(model.sections[si].bars[bi]));
  bySection.forEach((indexes, si) => {
    const section = model.sections[si];
    indexes.sort((a, b) => b - a).forEach((bi) => {
      section.bars.splice(bi, 1);
    });
  });
  return bars;
}

function cleanup(model) {
  model.sections = model.sections.filter((section) => section.bars.length);
  if (!model.sections.length) model.sections.push({ ...blankSection(), bars: [makeBar(["C"])] });
}

/** Una posizione in cui inserire: {si, bi} = prima della battuta bi. */
function insertAt(model, at, bars) {
  const section = model.sections[at.si] ?? model.sections.at(-1);
  const index = Math.min(Math.max(0, at.bi), section.bars.length);
  section.bars.splice(index, 0, ...bars);
  return bars.map((_, i) => ({ si: model.sections.indexOf(section), bi: index + i }));
}

export function moveBars(model, positions, at) {
  const sectionBefore = model.sections[at.si];
  const anchor = sectionBefore.bars[at.bi] ?? null;
  const bars = take(model, positions);
  if (!bars.length) return [];
  const si = model.sections.indexOf(sectionBefore);
  const bi = anchor ? sectionBefore.bars.indexOf(anchor) : sectionBefore.bars.length;
  const result = insertAt(model, { si: si < 0 ? 0 : si, bi: bi < 0 ? sectionBefore.bars.length : bi }, bars);
  cleanup(model);
  return result;
}

export function copyBars(model, positions, at) {
  const bars = span(model, positions).map(({ si, bi }) => {
    const copy = cloneBar(model.sections[si].bars[bi]);
    // un ritornello copiato non porta con sé segni di salto o volte
    copy.marks = [];
    copy.voltaStart = false;
    copy.volta = null;
    copy.repeatStart = false;
    copy.close = "|";
    return copy;
  });
  return insertAt(model, at, bars);
}

export function deleteBars(model, positions) {
  take(model, positions);
  cleanup(model);
}

export function insertBar(model, at, symbols = ["C"]) {
  return insertAt(model, at, [makeBar(symbols)]);
}

/** Sostituisce gli accordi di una battuta con quelli del testo (già diviso in simboli). */
export function setBarChords(model, { si, bi }, symbols) {
  const bar = model.sections[si]?.bars[bi];
  if (!bar) return;
  bar.rep = 0;
  bar.chords = symbols.map((sym) => (sym === "N.C." ? { sym: "", nc: true, beats: 1 } : { sym, beats: 1 }));
}

export function moveSection(model, from, to) {
  const [section] = model.sections.splice(from, 1);
  model.sections.splice(Math.max(0, Math.min(model.sections.length, to)), 0, section);
}

/** Divide una sezione prima della battuta e ne apre una nuova. */
export function splitSection(model, { si, bi }, label) {
  const section = model.sections[si];
  if (bi <= 0) {
    section.label = label;
    return;
  }
  const rest = section.bars.splice(bi);
  const next = { ...blankSection(label), bars: rest };
  model.sections.splice(si + 1, 0, next);
}

export function renameSection(model, si, label) {
  model.sections[si].label = label;
}

/** Elementi della tavolozza: cosa fanno su una battuta. */
export const PALETTE = [
  { id: "repeatStart", label: "|:", title: "Repeat start" },
  { id: "repeatEnd", label: ":|", title: "Repeat end" },
  { id: "volta1", label: "1.", title: "First ending" },
  { id: "volta2", label: "2.", title: "Second ending" },
  { id: "doubleBar", label: "||", title: "Double bar" },
  { id: "finalBar", label: "|]", title: "Final bar" },
  { id: "rep", label: "%", title: "Repeat the previous bar" },
  { id: "nc", label: "N.C.", title: "No chord" },
  { id: "segno", label: "Segno", title: "Segno" },
  { id: "coda", label: "Coda", title: "Coda" },
  { id: "tocoda", label: "To Coda", title: "To Coda" },
  { id: "fine", label: "Fine", title: "Fine" },
  { id: "dcfine", label: "D.C. al Fine", title: "D.C. al Fine" },
  { id: "dccoda", label: "D.C. al Coda", title: "D.C. al Coda" },
  { id: "dsfine", label: "D.S. al Fine", title: "D.S. al Fine" },
  { id: "dscoda", label: "D.S. al Coda", title: "D.S. al Coda" },
  { id: "meter34", label: "3/4", title: "Meter 3/4" },
  { id: "meter44", label: "4/4", title: "Meter 4/4" },
  { id: "meter68", label: "6/8", title: "Meter 6/8" },
  { id: "section", label: "[ ]", title: "Start a new section here" },
];

const clearVoltas = (section) => section.bars.forEach((bar) => { bar.volta = null; bar.voltaStart = false; });

/** Applica un elemento della tavolozza a una battuta. `value` serve solo per "section" (il nome). */
export function applyPalette(model, id, { si, bi }, value = "") {
  const section = model.sections[si];
  const bar = section?.bars[bi];
  if (!bar) return null;
  const toggle = (mark) => {
    bar.marks = bar.marks.includes(mark) ? bar.marks.filter((m) => m !== mark) : [...bar.marks, mark];
  };
  const mark = (name) => {
    // un solo salto per battuta
    if (END_MARKS.includes(name) && name !== "tocoda" && name !== "fine") bar.marks = bar.marks.filter((m) => !/^d[cs]/.test(m));
    toggle(name);
  };
  switch (id) {
    case "repeatStart": bar.repeatStart = !bar.repeatStart; break;
    case "repeatEnd": bar.close = bar.close === ":|" ? "|" : ":|"; bar.times = 2; break;
    case "volta1": case "volta2": {
      const number = id === "volta1" ? 1 : 2;
      if (bar.voltaStart && bar.volta === number) {
        bar.voltaStart = false;
        bar.volta = null;
      } else {
        bar.voltaStart = true;
        bar.volta = number;
      }
      break;
    }
    case "doubleBar": bar.close = bar.close === "||" ? "|" : "||"; break;
    case "finalBar": bar.close = bar.close === "|]" ? "|" : "|]"; break;
    case "rep":
      if (bar.rep) bar.rep = 0;
      else {
        bar.rep = 1;
        bar.chords = [];
      }
      if (!bar.rep && !bar.chords.length) bar.chords = [{ sym: "", nc: true, beats: 1 }];
      break;
    case "nc": bar.rep = 0; bar.chords = [{ sym: "", nc: true, beats: 1 }]; break;
    case "segno": case "coda": case "tocoda": case "fine": mark(id); break;
    case "dcfine": case "dccoda": case "dsfine": case "dscoda": mark(id); break;
    case "meter34": case "meter44": case "meter68": {
      const meter = { meter34: "3/4", meter44: "4/4", meter68: "6/8" }[id];
      bar.meter = bar.meter === meter ? null : meter;
      break;
    }
    case "section": splitSection(model, { si, bi }, value || "Section"); break;
    default: return null;
  }
  // le volte hanno senso solo dove ce n'è una
  if (!section.bars.some((b) => b.voltaStart)) clearVoltas(section);
  return [{ si, bi }];
}

export { START_MARKS };

/** Riscrive il contenuto di una battuta dal testo scritto (accordi, %, N.C., segni); le barre restano. */
export function editBarText(model, { si, bi }, text) {
  const bar = model.sections[si]?.bars[bi];
  if (!bar) return false;
  const parsed = parseChart(`| ${text} |`);
  if (parsed.errors.length || !parsed.sections[0]?.bars.length) return false;
  const [source] = parsed.sections[0].bars;
  bar.chords = source.chords;
  bar.rep = source.rep;
  bar.repFirst = source.repFirst;
  bar.marks = source.marks;
  bar.meter = source.meter;
  bar.note = source.note;
  return true;
}

export function appendSection(model, label, bars) {
  model.sections.push({ ...blankSection(label), bars: bars.map(cloneBar) });
}

/** Sostituisce le battute scelte con altre, a partire dalla posizione della prima. */
export function replaceBars(model, positions, bars) {
  const [first] = span(model, positions);
  if (!first) return null;
  const section = model.sections[first.si];
  const keep = section.bars[first.bi];
  deleteBars(model, positions);
  const target = model.sections[first.si] ?? model.sections.at(-1);
  const at = Math.min(first.bi, target.bars.length);
  target.bars.splice(at, 0, ...bars.map(cloneBar));
  return keep ? bars.map((_, i) => ({ si: model.sections.indexOf(target), bi: at + i })) : [];
}

/** Trasporta tutti gli accordi (anche gli alternativi). Lancia se non ce n'è nessuno. */
export function transposeChart(model, semitones) {
  let changed = false;
  model.sections.forEach((section) => section.bars.forEach((bar) => bar.chords.forEach((chord) => {
    if (chord.nc) return;
    chord.sym = transposeChordToken(chord.sym, semitones);
    if (chord.alt) chord.alt = transposeChordToken(chord.alt, semitones);
    changed = true;
  })));
  if (!changed) throw new Error("No transposable chord symbols found in the chart.");
}
