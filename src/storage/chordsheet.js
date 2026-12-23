// Turns a pasted chord sheet (chords above the words, [Verse] headers) into a chart (pure).
import { blankSection, cloneBar, makeBar } from "../chart/model.js";
import { parseChart } from "../chart/parse.js";
import { serializeChart } from "../chart/serialize.js";
import { getStyle } from "../styles/index.js";
import { parseChord } from "../theory/chords.js";

const SECTION_WORDS = "intro|verse|pre[- ]?chorus|post[- ]?chorus|chorus|bridge|outro|solo|interlude|refrain|hook|instrumental|break|coda|ending|strofa|ritornello|ponte|finale";
const BRACKET_HEADER = /^\[([^\]]+)\]\s*(.*)$/;
const COLON_HEADER = new RegExp(`^((?:${SECTION_WORDS})(?:\\s*\\d+)?)\\s*(?:x\\s*\\d+)?\\s*:\\s*(.*)$`, "i");
const META_LINE = /^(tuning|key|capo|tabbed by|difficulty|tempo)\b/i;
// only dashes, frets, bars and technique marks after the optional string name
const TAB_STAVE = /^[a-gA-G]?[#b]?\s*[|:]?[-\d|hpbrx\/\\~^().:*\s]{2,}$/;
// strict on purpose: parseChord alone would also accept words such as "Dog" or "Baby"
const CHORD = /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|alt|no|m|M|°|ø|Δ|\^|\+|-|\d|b|#|\(|\))*(?:\/[A-G][#b]?)?$/;
const NO_CHORD = /^N\.?C\.?$/i;
const REPEAT = /^\(?(?:x(\d{1,2})|(\d{1,2})x)\)?$/i;
const FILLER = /^(?:\.+|-+|~+|\/+)$/;
const NOTE_IN_PARENTHESES = /(^|\s)\(([^()]*)\)(?=\s|$)/g;
const URL_ONLY = /^\s*https?:\/\/\S+\s*$/i;

const isChord = (token) => {
  if (!CHORD.test(token)) return false;
  try {
    parseChord(token);
    return true;
  } catch (_error) {
    return false;
  }
};

const clean = (token) => token.replace(/[*~]+$/, "");

/** Something that was meant to be a chord but cannot be read, e.g. "Hm7". */
const looksLikeChord = (token) =>
  (/^[A-H][#b]?\S{0,8}$/.test(token) && /[\d/]/.test(token)) || /^H[#b]?(?:m|maj|dim|aug|sus)?\d*$/.test(token);

/** "(Em)" is an optional chord and is kept; "(let ring)" is a note and goes away. */
const unwrap = (_match, space, inner) => {
  const tokens = inner.split(/\s+/).filter(Boolean);
  return tokens.every((token) => isChord(token) || REPEAT.test(token)) ? `${space}${inner}` : space;
};

/**
 * @returns null for a lyric line, otherwise {bars: [[symbol] | null], times, bad: [token]}
 *          where null stands for "%", the previous bar again
 */
function readChordLine(line) {
  const text = line.replace(/6\/9/g, "69").replace(NOTE_IN_PARENTHESES, unwrap);
  const barred = text.includes("|");
  const bars = [];
  const bad = [];
  const words = [];
  let times = 1;
  let found = 0;
  let repeats = 0;
  for (const segment of barred ? text.split("|") : [text]) {
    const chords = [];
    let again = false;
    for (const raw of segment.split(/\s+/).filter(Boolean)) {
      const repeat = raw.match(REPEAT);
      const token = clean(raw);
      if (repeat) times = Math.min(16, Math.max(1, Number(repeat[1] ?? repeat[2])));
      else if (raw === "%") {
        repeats += 1;
        if (barred) again = true;
        else chords.push(null);
      } else if (NO_CHORD.test(token)) chords.push("N.C.");
      // the chart reads "(…)" as an alternate chord, so the symbol is written without them
      else if (isChord(token)) chords.push(token.replace(/[()]/g, ""));
      else if (looksLikeChord(token)) bad.push(token);
      else if (!FILLER.test(raw)) words.push(raw);
    }
    found += chords.filter(Boolean).length;
    if (!barred) bars.push(...chords.map((chord) => chord && [chord]));
    else if (chords.length) bars.push(chords.filter(Boolean));
    else if (again) bars.push(null);
  }
  // a few stray words on an obvious chord line are reported, not a reason to lose it
  if (words.length) {
    const obvious = barred ? found > 0 : found >= 3 && words.length * 3 <= found;
    if (!obvious) return null;
    bad.push(...words);
  }
  if (!found && !bad.length && !repeats && times < 2) return null;
  return { bars, times, bad };
}

const cleanLabel = (text) => text.replace(/[[\]"=]/g, " ").replace(/\s+/g, " ").trim();
const baseName = (label) => label.toLowerCase().replace(/\s*\d+$/, "");

function repeated(bars, times) {
  if (times < 2 || !bars.length) return bars;
  bars[0].repeatStart = true;
  bars.at(-1).close = ":|";
  bars.at(-1).times = times;
  return bars;
}

function readSheet(text, warnings) {
  const lines = text
    .replace(/\r/g, "")
    .replace(/\[\/?(?:ch|tab)\]/g, "")
    .replace(/♭/g, "b")
    .replace(/♯/g, "#")
    .split("\n")
    .map((line) => line.trim());
  const sections = [];
  const loose = [];
  let section = null;
  let lastRow = [];

  const add = (row) => {
    const target = section ? section.bars : loose;
    row.bad.forEach((token) => warnings.add(`unreadable chord "${token}" left out`));
    if (!row.bars.length) {
      // "x2" alone repeats the line above, or the whole section right after its header
      if (row.times > 1 && lastRow.length) repeated(lastRow, row.times);
      else if (row.times > 1 && section) section.repeat = row.times;
      return;
    }
    const made = [];
    for (const chords of row.bars) {
      const previous = made.at(-1) ?? target.at(-1);
      if (chords) made.push(makeBar(chords));
      else if (previous) made.push(makeBar(previous.chords.map((chord) => (chord.nc ? "N.C." : chord.sym))));
    }
    lastRow = repeated(made, row.times);
    target.push(...lastRow);
  };

  for (const line of lines) {
    if (!line || META_LINE.test(line)) {
      const capo = line.match(/^capo\D*(\d+)/i);
      if (capo && Number(capo[1])) {
        warnings.add(`Capo ${capo[1]}: these are the shapes as written, so they sound ${capo[1]} semitones lower than the record`);
      }
      continue;
    }
    if (line.includes("--") && TAB_STAVE.test(line)) continue;
    const header = line.match(BRACKET_HEADER) ?? line.match(COLON_HEADER);
    if (header) {
      const times = line.match(/\b(?:x\s*(\d{1,2})|(\d{1,2})\s*x)\s*[\]:]/i);
      section = blankSection(cleanLabel(header[1].replace(/\(?\b(?:x\s*\d+|\d+\s*x)\)?\s*$/i, "")) || "A");
      section.repeat = times ? Math.min(16, Math.max(1, Number(times[1] ?? times[2]))) : 1;
      sections.push(section);
      lastRow = [];
    }
    const rest = header ? header[2].trim() : line;
    if (!rest) continue;
    const row = readChordLine(rest);
    if (row) add(row);
  }

  if (!sections.length) return loose.length ? [{ ...blankSection("A"), bars: loose }] : [];

  // "[Chorus]" written again without chords plays the earlier chorus
  const filled = [];
  for (const item of sections) {
    if (!item.bars.length) {
      const source = filled.findLast((other) => other.label.toLowerCase() === item.label.toLowerCase())
        ?? filled.findLast((other) => baseName(other.label) === baseName(item.label));
      if (!source) {
        warnings.add(`section "${item.label}" has no chords and was skipped`);
        continue;
      }
      item.bars = source.bars.map(cloneBar);
      if (source.label.toLowerCase() !== item.label.toLowerCase()) {
        warnings.add(`"${item.label}" uses the chords of "${source.label}"`);
      }
    }
    filled.push(item);
  }
  return filled;
}

function guessTitle(text) {
  const match = text.match(/^\s*(.+?)\s+chords\s+by\s+(.+?)\s*$/im);
  return match ? `${match[1]} (${match[2]})` : "Imported chart";
}

/**
 * One chord is one bar (a sheet does not say how long it lasts), unless the line has bar lines.
 * @returns {songs: [{name, settings}], warnings: [string]}
 */
export function parseChordSheet(text, { title = "" } = {}) {
  const source = String(text ?? "");
  if (URL_ONLY.test(source)) {
    throw new Error("A link cannot be read from the browser. Open the page, copy the text with the chords and paste it here.");
  }
  const warnings = new Set();
  const sections = readSheet(source, warnings);
  if (!sections.length) throw new Error("No chords found. Paste the text with the chord lines above the words.");
  const chart = serializeChart({ sections, warnings: [], errors: [] });
  const [problem] = parseChart(chart).errors;
  if (problem) throw new Error(`The sheet could not be turned into a chart: ${problem.msg}`);
  const beatStyle = "pop";
  return {
    songs: [{
      name: title.trim() || guessTitle(source),
      // merged with the current settings, like the built-in songs
      settings: {
        chordLength: "1m", timeSignature: "4/4", intensity: "3", tempoChange: "", modalContext: "",
        instrument: "auto", bassSound: "auto", kit: "auto", endChord: "", formRepeats: "1",
        chart, beatStyle, bpm: String(getStyle(beatStyle).tempo),
      },
    }],
    warnings: [...warnings],
  };
}
