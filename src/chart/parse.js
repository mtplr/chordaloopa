// Dal testo alla chart (puro). La sintassi è descritta nel README ("Writing a chart").
import { parseChord } from "../theory/chords.js";
import { blankBar, blankSection, hasContent } from "./model.js";

const WORD_MARKS = { Segno: "segno", Coda: "coda", Fine: "fine" };
const JUMPS = {
  "D.C.": "dc", "D.C. al Fine": "dcfine", "D.C. al Coda": "dccoda",
  "D.S.": "ds", "D.S. al Fine": "dsfine", "D.S. al Coda": "dscoda",
};

const TOKEN = new RegExp([
  String.raw`(?<header>\[[^\]\n]*\])`,
  String.raw`(?<star>\*[A-Za-z0-9])`,
  String.raw`(?<note>"[^"\n]*"|<[^>\n]*>)`,
  String.raw`(?<endRepeat>(?::\||\})(?:[ \t]*x(?<times>\d+))?)`,
  String.raw`(?<startRepeat>\|:|\{)`,
  String.raw`(?<final>\|\])`,
  String.raw`(?<double>\|\||‖)`,
  String.raw`(?<bar>\|)`,
  String.raw`(?<nc>N\.?C\.?(?![A-Za-z0-9]))`,
  String.raw`(?<voltaN>N(?<voltaNum>\d))`,
  String.raw`(?<volta>(?<voltaDigit>\d)\.)`,
  String.raw`(?<meter>T(?:(?<mn>\d{1,2})\/(?<md>\d{1,2})|(?<ia>\d)(?<ib>\d)))`,
  String.raw`(?<rep>%%|%|x(?!\d))`,
  String.raw`(?<jump>D\.[CS]\.(?:[ \t]*al[ \t]*(?:Fine|Coda))?)`,
  String.raw`(?<toCoda>To[ \t]+Coda(?![A-Za-z0-9#]))`,
  String.raw`(?<word>(?:Segno|Coda|Fine)(?![A-Za-z0-9#]))`,
  String.raw`(?<sym>[𝄋𝄌])`,
  String.raw`(?<sq>[SQ](?![A-Za-z0-9#]))`,
  String.raw`(?<alt>\([^)\n]*\))`,
  String.raw`(?<dot>\.)`,
  String.raw`(?<chord>>?[A-G][^\s|:%"<>\[\]{}()!.*]*!?)`,
  String.raw`(?<ws>\s+)`,
  String.raw`(?<bad>[\s\S])`,
].join("|"), "gu");

/** Opzioni di una sezione: "Verse 2 x2 int=4 style=bossa fill=off". */
function readHeader(text, section, fail) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  while (words.length) {
    const word = words.at(-1);
    let match;
    if ((match = word.match(/^x(\d+)$/))) section.repeat = Math.min(16, Math.max(1, Number(match[1])));
    else if ((match = word.match(/^(int|intensity)=(\d)$/))) section.opts.int = Math.min(5, Math.max(1, Number(match[2])));
    else if ((match = word.match(/^fill=(on|off)$/))) section.opts.fill = match[1] === "on";
    else if ((match = word.match(/^style=(\S+)$/))) section.opts.style = match[1];
    else if ((match = word.match(/^key=([A-G][b#]?m?)$/))) section.opts.key = match[1];
    else if (/^\w+=/.test(word)) fail(`Unknown section option “${word}”`);
    else break;
    words.pop();
  }
  section.label = words.join(" ");
}

/**
 * @returns {sections, warnings, errors:[{line, col, msg}]}
 * Gli errori non interrompono la lettura: il modello è comunque utilizzabile, ma chi lo modifica
 * deve rifiutare un testo con errori.
 */
export function parseChart(source) {
  const text = String(source ?? "");
  const model = { sections: [], warnings: [], errors: [] };
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === "\n") lineStarts.push(i + 1);
  const where = (index) => {
    let line = lineStarts.findLastIndex((start) => start <= index);
    line = Math.max(0, line);
    return { line: line + 1, col: index - lineStarts[line] + 1 };
  };

  let section = null;
  let bar = blankBar();
  let run = null; // volta in corso
  let at = 0;
  const fail = (msg) => model.errors.push({ ...where(at), msg });
  const ensureSection = () => {
    if (!section) {
      section = blankSection();
      model.sections.push(section);
    }
    return section;
  };

  const finalize = (close) => {
    const target = ensureSection();
    bar.close = close;
    if (bar.volta === null && run !== null) bar.volta = run;
    if (bar.rep === 2) {
      const shadow = { ...blankBar(), rep: 2, repFirst: false, close, volta: bar.volta };
      bar.close = "|";
      target.bars.push(bar, shadow);
    } else target.bars.push(bar);
    if (close === ":|" || close === "||" || close === "|]") run = null;
    bar = blankBar();
  };

  /** Segni scritti dopo l'ultima barra: appartengono alla battuta che precede. */
  const flushTrailing = () => {
    if (hasContent(bar)) {
      finalize("|");
      return;
    }
    const previous = section?.bars.at(-1);
    if (previous && bar.marks.length) previous.marks.push(...bar.marks);
    else if (bar.marks.length) fail("Marks without a bar");
    bar = blankBar();
  };

  const barline = (kind, times) => {
    if (hasContent(bar)) {
      if (kind === "|:") finalize("|");
      else finalize(kind);
      if (kind === "|:") bar.repeatStart = true;
      if (kind === ":|") section.bars.at(-1).times = times;
      return;
    }
    const previous = section?.bars.at(-1);
    if (kind === "|:") {
      bar.repeatStart = true;
    } else if (kind === ":|" && previous && !bar.marks.length) {
      previous.close = ":|";
      previous.times = times;
      run = null;
    } else if ((kind === "||" || kind === "|]") && previous && previous.close === "|") {
      previous.close = kind;
      run = null;
    }
  };

  for (const match of text.matchAll(TOKEN)) {
    at = match.index;
    const g = match.groups;
    if (g.ws) continue;
    if (g.header || g.star) {
      flushTrailing();
      run = null;
      section = blankSection();
      model.sections.push(section);
      if (g.header) readHeader(g.header.slice(1, -1), section, fail);
      else section.label = g.star.slice(1);
    } else if (g.note) {
      bar.note = `${bar.note}${bar.note ? " " : ""}${g.note.slice(1, -1)}`;
    } else if (g.endRepeat) barline(":|", g.times ? Math.min(16, Math.max(2, Number(g.times))) : 2);
    else if (g.startRepeat) barline("|:");
    else if (g.final) barline("|]");
    else if (g.double) barline("||");
    else if (g.bar) barline("|");
    else if (g.nc) {
      if (bar.rep) fail("N.C. in a repeat bar");
      else bar.chords.push({ sym: "", nc: true, beats: 1 });
    } else if (g.voltaN || g.volta) {
      if (hasContent(bar)) fail("A volta must start a bar");
      else {
        bar.volta = Number(g.voltaNum ?? g.voltaDigit);
        bar.voltaStart = true;
        run = bar.volta;
      }
    } else if (g.meter) {
      const numerator = Number(g.mn ?? g.ia);
      const denominator = Number(g.md ?? g.ib);
      if (hasContent(bar)) fail("A meter change must start a bar");
      else if (!numerator || ![1, 2, 4, 8, 16].includes(denominator)) fail(`Invalid meter “${g.meter}”`);
      else bar.meter = `${numerator}/${denominator}`;
    } else if (g.rep) {
      if (bar.chords.length) fail("A repeat sign cannot share a bar with chords");
      else {
        bar.rep = g.rep === "%%" ? 2 : 1;
        bar.repFirst = bar.rep === 2;
      }
    } else if (g.jump) bar.marks.push(JUMPS[g.jump.replace(/\s+/g, " ").replace(/\s*al\s*/, " al ")]);
    else if (g.toCoda) bar.marks.push("tocoda");
    else if (g.word) bar.marks.push(WORD_MARKS[g.word]);
    else if (g.sym) bar.marks.push(g.sym === "𝄋" ? "segno" : "coda");
    else if (g.sq) bar.marks.push(g.sq === "S" ? "segno" : "coda");
    else if (g.alt) {
      const last = bar.chords.at(-1);
      const inner = g.alt.slice(1, -1).trim();
      if (!last) fail("An alternate chord needs a chord before it");
      else if (/^[A-G]/.test(inner)) last.alt = inner;
      else {
        // "C7(b9)": le parentesi attaccate a un accordo fanno parte della sigla
        try {
          parseChord(`${last.sym}${inner}`);
          last.sym += inner;
        } catch (_error) {
          fail(`Invalid chord “${last.sym}(${inner})”`);
        }
      }
    } else if (g.dot) {
      const last = bar.chords.at(-1);
      if (last) last.beats += 1;
      else fail("A dot needs a chord before it");
    } else if (g.chord) {
      if (bar.rep) {
        fail("A repeat bar cannot hold chords");
        continue;
      }
      let symbol = g.chord;
      const push = symbol.startsWith(">");
      const hit = symbol.endsWith("!");
      symbol = symbol.replace(/^>/, "").replace(/!$/, "");
      symbol.split("_").filter(Boolean).forEach((part) => {
        try {
          parseChord(part);
          bar.chords.push({ sym: part, beats: 1, ...(hit && { hit: true }), ...(push && { push: true }) });
        } catch (_error) {
          fail(`Invalid chord “${part}”`);
        }
      });
    } else fail(`Unexpected “${g.bad}”`);
  }
  at = text.length;
  flushTrailing();
  model.sections = model.sections.filter((s) => s.bars.length);
  if (!model.sections.length && !model.errors.length) model.errors.push({ line: 1, col: 1, msg: "Please enter at least one chord." });
  return model;
}
