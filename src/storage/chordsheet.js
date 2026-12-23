// Turns a pasted chord sheet (chords above the words, [Verse] headers) into a chart (pure).
import { blankSection, makeBar } from "../chart/model.js";
import { parseChart } from "../chart/parse.js";
import { serializeChart } from "../chart/serialize.js";
import { getStyle } from "../styles/index.js";
import { parseChord } from "../theory/chords.js";

const SECTION_WORDS = "intro|verse|pre[- ]?chorus|post[- ]?chorus|chorus|bridge|outro|solo|interlude|refrain|hook|instrumental|break|coda|ending|strofa|ritornello|ponte|finale";
const BRACKET_HEADER = /^\[([^\]]+)\]\s*(.*)$/;
const COLON_HEADER = new RegExp(`^((?:${SECTION_WORDS})(?:\\s*\\d+)?)\\s*(?:x\\s*\\d+)?\\s*:\\s*(.*)$`, "i");
const META_LINE = /^(tuning|key|capo|tabbed by|difficulty|tempo)\b/i;
const TAB_STAVE = /^[a-g]?\s*\|?.*-{2,}/i;
// strict on purpose: parseChord alone would also accept words such as "Dog" or "Baby"
const CHORD = /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|alt|no|m|M|°|ø|Δ|\^|\+|-|\d|b|#|\(|\))*(?:\/[A-G][#b]?)?$/;
const NO_CHORD = /^N\.?C\.?$/i;
const REPEAT = /^\(?(?:x(\d{1,2})|(\d{1,2})x)\)?$/i;
const FILLER = /^(?:%|\.+|-+|~+)$/;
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
const looksLikeChord = (token) => /^[A-H][#b]?\S{0,8}$/.test(token) && /[\d/]|^H/.test(token);

/**
 * @returns null for a lyric line, otherwise {bars: [[symbol]], times, bad: [token]}
 */
function readChordLine(line) {
  const barred = line.includes("|");
  const bars = [];
  const bad = [];
  let times = 1;
  let found = 0;
  for (const segment of barred ? line.split("|") : [line]) {
    const chords = [];
    for (const raw of segment.split(/\s+/).filter(Boolean)) {
      const repeat = raw.match(REPEAT);
      const token = clean(raw);
      if (repeat) times = Math.min(16, Math.max(1, Number(repeat[1] ?? repeat[2])));
      else if (NO_CHORD.test(token)) chords.push("N.C.");
      else if (isChord(token)) chords.push(token);
      else if (looksLikeChord(token)) bad.push(token);
      else if (!FILLER.test(raw)) return null;
      else continue;
      if (!repeat) found += chords.length ? 1 : 0;
    }
    if (barred) {
      if (chords.length) bars.push(chords);
    } else bars.push(...chords.map((chord) => [chord]));
  }
  if (!found) return times > 1 && !bars.length && !bad.length ? { bars, times, bad } : null;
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
    if (row.times > 1 && !row.bars.length) {
      repeated(lastRow, row.times);
      return;
    }
    row.bad.forEach((token) => warnings.add(`unreadable chord "${token}" left out`));
    lastRow = repeated(row.bars.map((chords) => makeBar(chords)), row.times);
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
    if (TAB_STAVE.test(line) && line.includes("--")) continue;
    const header = line.match(BRACKET_HEADER) ?? line.match(COLON_HEADER);
    if (header) {
      const times = line.match(/\bx\s*(\d{1,2})\s*[\]:]/i);
      section = blankSection(cleanLabel(header[1].replace(/\bx\s*\d+\s*$/i, "")) || "A");
      section.repeat = times ? Math.min(16, Math.max(1, Number(times[1]))) : 1;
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
      item.bars = source.bars.map((bar) => ({ ...bar, chords: bar.chords.map((chord) => ({ ...chord })), marks: [] }));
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
