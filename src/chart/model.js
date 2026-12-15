// Modello della chart (puro): sezioni → battute → accordi.
//
// bar = {
//   chords: [{ sym, nc, beats, hit, push, alt }],   sym "" quando è N.C.
//   rep: 0 | 1 | 2, repFirst,                       % e %% (la seconda battuta di %% è un'ombra)
//   repeatStart, close: "|" | "||" | "|]" | ":|", times,
//   volta (risolta, anche ereditata), voltaStart (scritta sulla battuta),
//   marks: ["segno","coda","tocoda","fine","dc","dcfine","dccoda","ds","dsfine","dscoda"],
//   meter: "3/4" | null, note
// }

export const START_MARKS = ["segno", "coda"];
export const END_MARKS = ["tocoda", "fine", "dc", "dcfine", "dccoda", "ds", "dsfine", "dscoda"];
export const MARK_TEXT = {
  segno: "Segno", coda: "Coda", tocoda: "To Coda", fine: "Fine",
  dc: "D.C.", dcfine: "D.C. al Fine", dccoda: "D.C. al Coda",
  ds: "D.S.", dsfine: "D.S. al Fine", dscoda: "D.S. al Coda",
};

export function blankBar() {
  return {
    chords: [], rep: 0, repFirst: false, repeatStart: false, close: "|", times: 2,
    volta: null, voltaStart: false, marks: [], meter: null, note: "",
  };
}

export function blankSection(label = "") {
  return { label, repeat: 1, opts: {}, bars: [] };
}

export function makeBar(symbols, extra = {}) {
  return {
    ...blankBar(),
    chords: symbols.map((sym) => (sym === "N.C." ? { sym: "", nc: true, beats: 1 } : { sym, beats: 1 })),
    ...extra,
  };
}

export const hasContent = (bar) => bar.chords.length > 0 || bar.rep > 0;
export const isShadow = (bar) => bar.rep === 2 && !bar.repFirst;

export function cloneBar(bar) {
  return { ...bar, chords: bar.chords.map((chord) => ({ ...chord })), marks: [...bar.marks] };
}

export function cloneModel(model) {
  return {
    ...model,
    sections: model.sections.map((section) => ({ ...section, opts: { ...section.opts }, bars: section.bars.map(cloneBar) })),
  };
}

/** Tutte le sigle degli accordi veri, nell'ordine di scrittura. */
export function chordSymbols(model) {
  return model.sections.flatMap((section) => section.bars.flatMap((bar) => bar.chords.filter((c) => !c.nc).map((c) => c.sym)));
}

export const barCount = (model) => model.sections.reduce((sum, section) => sum + section.bars.length, 0);
