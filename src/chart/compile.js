// From the chart to the engine's format (pure): chords with their relative length and source cell.
import { parseChord } from "../theory/chords.js";
import { unrollChart } from "./unroll.js";

/** The chart plays as a simple loop when it is a single section without repeats, jumps, meters or options. */
function isPlain(model) {
  if (model.sections.length !== 1) return false;
  const [section] = model.sections;
  if (section.repeat > 1 || Object.keys(section.opts).length) return false;
  return section.bars.every((bar) => !bar.repeatStart && bar.close !== ":|" && bar.volta == null
    && !bar.marks.length && !bar.meter);
}

function barChords(bar, history, cell) {
  let source = bar.chords;
  if (bar.rep) source = history.at(-bar.rep)?.chords ?? [{ sym: "", nc: true, beats: 1 }];
  const total = source.reduce((sum, chord) => sum + (chord.beats ?? 1), 0) || 1;
  return source.map((chord, ci) => ({ ...chord, share: (chord.beats ?? 1) / total, cell: { ...cell, ci } }));
}

function toEngine(entries) {
  const fallback = entries.find((entry) => !entry.nc)?.sym ?? "C";
  let last = fallback;
  return entries.map((entry) => {
    if (!entry.nc) last = entry.sym;
    const chord = parseChord(entry.nc ? last : entry.sym);
    return {
      ...chord,
      ...(entry.nc && { nc: true, symbol: "N.C." }),
      ...(entry.hit && { hit: true }),
      ...(entry.push && { push: true }),
      share: entry.share,
      cell: entry.cell,
    };
  });
}

/**
 * @returns {progression, sections, plain, order, warnings}
 *   plain: simple loop (sections empty); otherwise `sections` has one segment per pass.
 *   Every chord has `cell: {si, bi, ci}` to highlight it on the grid.
 */
export function compileChart(model, { timeSignature = "4/4", order: given = null } = {}) {
  // explicit `order`: a loop of chosen bars (selection loop), always a simple loop
  const { order, warnings } = given ? { order: given.map((item) => ({ visit: 0, ...item })), warnings: [] } : unrollChart(model);
  const segments = [];
  const history = [];
  let meter = timeSignature;
  let current = null;
  order.forEach(({ si, bi, visit }) => {
    const section = model.sections[si];
    const bar = section.bars[bi];
    if (bar.meter) meter = bar.meter;
    if (!current || current.si !== si || current.visit !== visit || current.meter !== meter) {
      current = { si, visit, meter, entries: [], section };
      segments.push(current);
    }
    const entries = barChords(bar, history, { si, bi });
    history.push({ chords: entries });
    current.entries.push(...entries);
  });

  const plain = Boolean(given) || (isPlain(model) && segments.length === 1);
  const sections = segments.map((segment) => {
    const { section } = segment;
    return {
      name: section.label || "Section",
      progression: toEngine(segment.entries),
      repeat: 1,
      ...(section.opts.int && { intensity: section.opts.int }),
      fill: section.opts.fill !== false,
      ...(segment.meter !== timeSignature && { timeSignature: segment.meter }),
      ...(section.opts.style && { style: section.opts.style }),
    };
  });
  return {
    progression: plain ? sections.flatMap((section) => section.progression) : [],
    sections: plain ? [] : sections,
    plain,
    order,
    warnings,
  };
}
