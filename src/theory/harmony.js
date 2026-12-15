// Analisi armonica di una chart (puro). Tonalità e numeri romani vengono da tonal (vendor/tonal);
// ii–V–I, cadenze e riepilogo sono regole nostre sopra le letture di tonal.
import { Key, Progression } from "../../vendor/tonal/tonal.mjs";
import { NOTE_TO_SEMITONE, getChordQuality, getSuggestedScales, parseChord } from "./chords.js";
import { unrollChart } from "../chart/unroll.js";

/** La sigla nel dialetto di tonal: solo radice e qualità base (le estensioni non cambiano la funzione). */
export function toTonalSymbol(symbol) {
  const chord = parseChord(symbol);
  const quality = getChordQuality(chord);
  const d = chord.descriptor;
  const seventh = /7|9|11|13/.test(d.replace(/add\d+/g, "")) || d.includes("maj");
  const base = {
    "m7b5": "m7b5",
    dim: d.includes("dim7") ? "dim7" : "dim",
    aug: "aug",
    sus: seventh ? "7sus4" : "sus4",
    minmaj: "mMaj7",
    minor: d.includes("6") ? "m6" : seventh ? "m7" : "m",
    major: d.includes("maj") ? "maj7" : d.includes("6") ? "6" : "",
    dominant: "7",
  }[quality] ?? "";
  return `${chord.root}${base}`;
}

/** Gli accordi in ordine di esecuzione, ognuno una volta sola (la prima), con la cella di origine. */
function playedChords(model) {
  const { order, warnings } = unrollChart(model);
  const seen = new Set();
  const history = [];
  const list = [];
  const all = [];
  order.forEach(({ si, bi }) => {
    const bar = model.sections[si].bars[bi];
    const source = bar.rep ? history.at(-bar.rep)?.chords ?? [] : bar.chords;
    history.push({ chords: source });
    if (bar.rep) return; // un % ripete: si legge una sola volta, nell'originale
    source.forEach((chord, ci) => {
      const key = `${si}:${bi}:${ci}`;
      all.push({ key, si, bi, ci, sym: chord.sym, nc: Boolean(chord.nc) });
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ key, si, bi, ci, sym: chord.sym, nc: Boolean(chord.nc) });
    });
  });
  return { list, all, warnings };
}

/** "G", "Gm", "Bb minor" → "G major" / "G minor" (il formato di tonal). */
export function normalizeKey(text) {
  const match = String(text || "").trim().match(/^([A-G][b#]?)\s*(m|min|minor|-)?(?:\s*major)?$/i);
  return match ? `${match[1][0].toUpperCase()}${match[1].slice(1)} ${match[2] ? "minor" : "major"}` : "";
}

const RESOLVING = new Set(["secondary dominant", "tritone substitute"]);

const rootPc = (symbol) => NOTE_TO_SEMITONE[parseChord(symbol).root];

/** ii–V(–I): minore settima → dominante una quarta sopra → (accordo una quarta sopra). */
function findBrackets(items) {
  const brackets = [];
  for (let i = 0; i + 1 < items.length; i += 1) {
    const [a, b, c] = [items[i], items[i + 1], items[i + 2]];
    const qa = getChordQuality(parseChord(a.sym));
    const qb = getChordQuality(parseChord(b.sym));
    const up4 = (x, y) => (rootPc(y.sym) - rootPc(x.sym) + 12) % 12 === 5;
    if (!["minor", "m7b5"].includes(qa) || qb !== "dominant" || !up4(a, b)) continue;
    const resolves = c && !c.nc && up4(b, c) && ["major", "minor", "minmaj"].includes(getChordQuality(parseChord(c.sym)));
    const last = resolves ? c : b;
    const minorTarget = qa === "m7b5" || (resolves && getChordQuality(parseChord(c.sym)) === "minor");
    brackets.push({
      name: resolves ? (minorTarget ? "ii–V–i" : "ii–V–I") : "ii–V",
      start: a.key,
      end: last.key,
      keys: resolves ? [a.key, b.key, c.key] : [a.key, b.key],
    });
    i += resolves ? 2 : 1;
  }
  return brackets;
}

function findCadences(readings) {
  const cadences = [];
  for (let i = 0; i + 1 < readings.length; i += 1) {
    const [a, b] = [readings[i], readings[i + 1]];
    if (!a.reading || !b.reading || a.reading.key !== b.reading.key) continue;
    const from = a.reading.numeral.replace(/[^IVXivx]/g, "").toUpperCase();
    const to = b.reading.numeral.replace(/[^IVXivxb#]/g, "").toUpperCase();
    const tonic = b.reading.function === "T" && b.reading.source === "diatonic";
    if (a.reading.function === "D" && a.reading.source === "diatonic" && from === "V" && to === "I" && tonic) {
      cadences.push({ type: "authentic", at: b.key });
    } else if (from === "IV" && to === "I") cadences.push({ type: "plagal", at: b.key });
    else if (from === "V" && to === "VI" && a.reading.source === "diatonic") cadences.push({ type: "deceptive", at: b.key });
  }
  return cadences;
}

/**
 * @returns {songKey, areas: [{key, from, to}], sectionKeys: [key per sezione], chords: Map(cella → lettura),
 *   brackets, cadences, counts, warnings}
 *   lettura = {numeral, source, function, target, key, symbol}
 */
export function analyzeChart(model, { key: forcedKey = "" } = {}) {
  const { list, all, warnings } = playedChords(model);
  const real = list.filter((item) => !item.nc);
  const result = { songKey: null, areas: [], sectionKeys: [], chords: new Map(), brackets: [], cadences: [],
    sectionModal: [], counts: { secondary: 0, tritone: 0, borrowed: 0, iiV: 0, modal: 0, unanalysed: 0 }, warnings: [...warnings] };
  if (!real.length) return result;

  const tonal = real.map((item) => {
    try {
      return toTonalSymbol(item.sym);
    } catch (_error) {
      return null;
    }
  });
  const usable = real.filter((_item, i) => tonal[i]);
  const chordNames = tonal.filter(Boolean);
  const keys = Progression.keys(chordNames);

  // una tonalità isolata di un solo accordo è rumore: prende quella del vicino
  const smooth = keys.map((key, i) => (i > 0 && i < keys.length - 1 && keys[i - 1] === keys[i + 1] && key !== keys[i - 1] ? keys[i - 1] : key));

  // tonalità imposta: dal menu per tutto il brano, o da `key=` della sezione
  const forced = usable.map((item) => normalizeKey(forcedKey) || normalizeKey(model.sections[item.si]?.opts.key));
  forced.forEach((key, i) => { if (key) smooth[i] = key; });

  // brani modali: tonalità che oscillano senza dominanti, o due accordi che girano a lungo
  const kinds = usable.map((item) => getChordQuality(parseChord(item.sym)));
  const modal = usable.map(() => false);
  const markModal = (from, to) => { for (let i = from; i < to; i += 1) if (!forced[i]) modal[i] = true; };
  for (let i = 0; i < usable.length; i += 1) {
    const window = smooth.slice(i, i + 8);
    const changes = window.filter((key, j) => j > 0 && key !== window[j - 1]).length;
    if (window.length >= 4 && changes >= 3 && !kinds.slice(i, i + 8).includes("dominant")) markModal(i, i + window.length);
    const names = chordNames.slice(i, i + 6);
    if (names.length === 6 && new Set(names).size <= 2 && !kinds.slice(i, i + 6).includes("dominant")) markModal(i, i + 6);
  }
  modal.forEach((isModal, i) => { if (isModal && i > 0 && modal[i - 1]) smooth[i] = smooth[i - 1]; });

  const readings = [];
  usable.forEach((item, i) => {
    const key = smooth[i];
    const read = Key.analyzeChord(key, chordNames[i], { previous: chordNames[i - 1], next: chordNames[i + 1] })?.[0];
    if (!read) {
      result.counts.unanalysed += 1;
      readings.push({ ...item, reading: null });
      return;
    }
    const reading = {
      numeral: read.numeral, degree: read.degree, source: read.source, function: read.function || "",
      target: read.target || "", key, symbol: item.sym, chordScale: read.chordScale || "",
    };
    if (modal[i]) {
      // niente numeri romani dove non c'è tonalità: si legge il modo ("D dorian")
      const own = parseChord(item.sym);
      Object.assign(reading, { numeral: `${own.root} ${getSuggestedScales(own)[0].toLowerCase()}`, source: "modal", function: "", target: "", modal: true });
    } else if (RESOLVING.has(read.source) && usable[i + 1]) reading.resolvesTo = usable[i + 1].key;
    result.chords.set(item.key, reading);
    readings.push({ ...item, reading });
    if (modal[i]) result.counts.modal += (i === 0 || !modal[i - 1]) ? 1 : 0;
    else if (read.source === "secondary dominant") result.counts.secondary += 1;
    else if (read.source === "tritone substitute") result.counts.tritone += 1;
    else if (read.source === "borrowed") result.counts.borrowed += 1;
  });

  // la stessa cella raggiunta con vicini diversi (prima e seconda volta) può leggersi in un altro modo
  const names = new Map(real.map((item, i) => [item.key, tonal[i]]));
  const sequence = all.filter((item) => !item.nc && names.get(item.key));
  const visited = new Set();
  sequence.forEach((item, i) => {
    const reading = result.chords.get(item.key);
    if (!visited.has(item.key)) {
      visited.add(item.key);
      return;
    }
    if (!reading || reading.modal || reading.alt) return;
    const other = Key.analyzeChord(reading.key, names.get(item.key), {
      previous: names.get(sequence[i - 1]?.key), next: names.get(sequence[i + 1]?.key),
    })?.[0];
    if (other && other.numeral !== reading.numeral) reading.alt = other.numeral;
  });

  // N.C. prende la lettura dell'accordo prima
  let previous = null;
  list.forEach((item) => {
    if (item.nc && previous) result.chords.set(item.key, { ...previous, numeral: "N.C.", function: "", source: "none", target: "" });
    else if (result.chords.has(item.key)) previous = result.chords.get(item.key);
  });

  // aree di tonalità
  readings.forEach((item) => {
    const key = item.reading?.key;
    if (!key) return;
    const last = result.areas.at(-1);
    if (last && last.key === key) last.to = item.key;
    else result.areas.push({ key, from: item.key, to: item.key });
  });

  // tonalità del brano: la più frequente (a pari merito, l'ultima)
  const weight = new Map();
  result.areas.forEach((area) => {
    const count = readings.filter((item) => item.reading?.key === area.key).length;
    weight.set(area.key, count);
  });
  result.songKey = [...weight.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  result.areas = result.areas.filter((area, i, all) => i === 0 || area.key !== all[i - 1].key);

  // tonalità di ogni sezione: quella del suo primo accordo letto
  model.sections.forEach((_section, si) => {
    const first = readings.find((item) => item.si === si && item.reading);
    result.sectionKeys[si] = first?.reading.key ?? null;
    result.sectionModal[si] = Boolean(first?.reading.modal);
  });

  result.brackets = findBrackets(usable);
  result.counts.iiV = result.brackets.length;
  result.cadences = findCadences(readings);
  return result;
}
