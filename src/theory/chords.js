// Parsing, trasposizione e teoria degli accordi (puro: niente DOM, niente Tone).
export const NOTE_TO_SEMITONE = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

export const SHARP_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const FLAT_NOTES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

export const MODE_DEFINITIONS = {
  ionian: { label: "Ionian", intervals: [0, 2, 4, 5, 7, 9, 11] },
  dorian: { label: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10] },
  phrygian: { label: "Phrygian", intervals: [0, 1, 3, 5, 7, 8, 10] },
  lydian: { label: "Lydian", intervals: [0, 2, 4, 6, 7, 9, 11] },
  mixolydian: { label: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10] },
  aeolian: { label: "Aeolian", intervals: [0, 2, 3, 5, 7, 8, 10] },
  locrian: { label: "Locrian", intervals: [0, 1, 3, 5, 6, 8, 10] },
};

export function tokenizeProgression(raw) {
  return raw
    .replace(/\|/g, " ")
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function addInterval(intervals, value) {
  if (!intervals.includes(value)) {
    intervals.push(value);
  }
}

export function removeInterval(intervals, value) {
  const index = intervals.indexOf(value);
  if (index >= 0) {
    intervals.splice(index, 1);
  }
}

export function normalizeDescriptor(descriptorRaw) {
  let descriptor = String(descriptorRaw || "")
    .replace(/\s+/g, "")
    // notazione da lead sheet: Δ ^ (maj7), ø h (m7b5), ° o (dim), M7 (maj7)
    .replace(/^[°o](?:Δ|\^|M)7?/, "dimmaj7")
    .replace(/^[°o](?=7|$)/, "dim")
    .replace(/^[ø]7?|^h7?(?![a-z])/, "m7b5")
    .replace(/(?:Δ|\^)(\d*)/g, (_match, digits) => `maj${digits || 7}`)
    .replace(/M(?=\d)/g, "maj")
    .replace(/°/g, "dim")
    .replace(/min/gi, "m")
    .replace(/major/gi, "maj")
    .replace(/-/g, "m");

  descriptor = descriptor.replace(/(maj\d*)\+/gi, "$1#5");
  descriptor = descriptor.replace(/(m?\d+)\+/gi, "$1#5");
  descriptor = descriptor.replace(/^\+/, "aug");
  descriptor = descriptor.replace(/\+$/g, "aug");
  descriptor = descriptor.replace(/\+/g, "#5");

  return descriptor.toLowerCase();
}

export function getBaseIntervals(descriptor) {
  // "add9" aggiunge solo la nona: non implica la settima
  const hasExtensions = /(?:^|[^0-9])(9|11|13)/.test(descriptor.replace(/add\d+/g, ""));
  if (!descriptor) {
    return [0, 4, 7];
  }
  if (descriptor.includes("m7b5")) {
    return [0, 3, 6, 10];
  }
  if (descriptor.includes("dimmaj7")) {
    return [0, 3, 6, 11];
  }
  if (descriptor.includes("dim7")) {
    return [0, 3, 6, 9];
  }
  if (descriptor.includes("dim")) {
    return [0, 3, 6];
  }
  if (descriptor.includes("aug")) {
    if (descriptor.includes("maj7")) {
      return [0, 4, 8, 11];
    }
    if (/\d*7/.test(descriptor)) {
      return [0, 4, 8, 10];
    }
    return [0, 4, 8];
  }
  if (descriptor.includes("sus2")) {
    if (descriptor.includes("maj7")) {
      return [0, 2, 7, 11];
    }
    if (/\d*7/.test(descriptor)) {
      return [0, 2, 7, 10];
    }
    return [0, 2, 7];
  }
  if (descriptor.includes("sus")) {
    if (descriptor.includes("maj7")) {
      return [0, 5, 7, 11];
    }
    if (/\d*7/.test(descriptor)) {
      return [0, 5, 7, 10];
    }
    return [0, 5, 7];
  }
  if (descriptor.includes("mmaj7") || descriptor.includes("mmaj9") || descriptor.includes("mmaj11") || descriptor.includes("mmaj13")) {
    return [0, 3, 7, 11];
  }
  if (descriptor.includes("maj7") || descriptor.includes("maj9") || descriptor.includes("maj11") || descriptor.includes("maj13")) {
    return [0, 4, 7, 11];
  }

  const isMinor = descriptor.startsWith("m");
  if (isMinor) {
    if (/\d*7/.test(descriptor) || hasExtensions) {
      return [0, 3, 7, 10];
    }
    if (descriptor.includes("6")) {
      return [0, 3, 7, 9];
    }
    return [0, 3, 7];
  }

  if (/\d*7/.test(descriptor) || hasExtensions) {
    return [0, 4, 7, 10];
  }
  if (descriptor.includes("6")) {
    return [0, 4, 7, 9];
  }
  return [0, 4, 7];
}

export function applyChordModifiers(baseIntervals, descriptor) {
  const intervals = [...baseIntervals];

  if (descriptor.includes("sus2") || descriptor.includes("sus")) {
    removeInterval(intervals, 3);
    removeInterval(intervals, 4);
  }
  if (descriptor.includes("no3")) {
    removeInterval(intervals, 3);
    removeInterval(intervals, 4);
  }
  if (descriptor.includes("no5")) {
    removeInterval(intervals, 6);
    removeInterval(intervals, 7);
    removeInterval(intervals, 8);
  }
  if (descriptor.includes("b5")) {
    removeInterval(intervals, 7);
    addInterval(intervals, 6);
  }
  if (descriptor.includes("#5")) {
    removeInterval(intervals, 7);
    addInterval(intervals, 8);
  }
  if (descriptor.includes("b9")) {
    addInterval(intervals, 13);
  }
  if (descriptor.includes("#9")) {
    addInterval(intervals, 15);
  }
  const hasPlain9 = descriptor.includes("9") && !descriptor.includes("b9") && !descriptor.includes("#9");
  if (hasPlain9 || descriptor.includes("add9")) {
    addInterval(intervals, 14);
  }
  const hasPlain11 = descriptor.includes("11") && !descriptor.includes("#11");
  if (hasPlain11 || descriptor.includes("add11")) {
    addInterval(intervals, 17);
  }
  if (descriptor.includes("#11")) {
    addInterval(intervals, 18);
  }
  if (descriptor.includes("b13")) {
    addInterval(intervals, 20);
  }
  const hasPlain13 = descriptor.includes("13") && !descriptor.includes("b13");
  if (hasPlain13 || descriptor.includes("add13")) {
    addInterval(intervals, 21);
  }

  intervals.sort((a, b) => a - b);
  return intervals;
}

export function parseChordSymbolParts(chordSymbol) {
  const match = String(chordSymbol || "").trim().match(/^([A-G](?:#|b)?)([^/\s]*)(?:\/([A-G](?:#|b)?))?$/i);
  if (!match) {
    throw new Error(`Invalid chord: ${chordSymbol}`);
  }
  const rootRaw = match[1];
  const root = rootRaw[0].toUpperCase() + (rootRaw[1] || "");
  const descriptor = match[2] || "";
  const bassRaw = match[3] || "";
  const bass = bassRaw ? bassRaw[0].toUpperCase() + (bassRaw[1] || "") : "";
  return { root, descriptor, bass };
}

export function parseChord(chordSymbol) {
  const { root, descriptor: descriptorRaw, bass } = parseChordSymbolParts(chordSymbol);
  const descriptor = normalizeDescriptor(descriptorRaw);

  if (NOTE_TO_SEMITONE[root] === undefined) {
    throw new Error(`Unsupported root: ${root}`);
  }

  const baseIntervals = getBaseIntervals(descriptor);
  const intervals = applyChordModifiers(baseIntervals, descriptor);
  const rootMidi = 48 + NOTE_TO_SEMITONE[root];
  const notes = intervals.map((interval) => rootMidi + interval);

  return {
    symbol: chordSymbol,
    root,
    descriptor,
    rootMidi,
    intervals,
    notes,
    bassPc: bass ? NOTE_TO_SEMITONE[bass] : undefined,
  };
}

export function parseProgression(raw) {
  const tokens = tokenizeProgression(raw);
  if (tokens.length === 0) {
    throw new Error("Please enter at least one chord.");
  }
  // "Cmaj7_C7": gli accordi uniti si dividono la durata di uno
  return tokens.flatMap((token) => {
    const group = token.split("_").filter(Boolean);
    return group.map((symbol) => (group.length > 1 ? { ...parseChord(symbol), share: 1 / group.length } : parseChord(symbol)));
  });
}

export function parseTimeSignature(signature) {
  const normalized = String(signature || "").trim();
  const match = normalized.match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!match) {
    throw new Error("Invalid time signature. Use format X/X (e.g. 4/4).");
  }

  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  const validDenominators = new Set([1, 2, 4, 8, 16]);

  if (!Number.isInteger(numerator) || numerator < 1 || numerator > 12) {
    throw new Error("Time signature numerator must be between 1 and 12.");
  }
  if (!validDenominators.has(denominator)) {
    throw new Error("Time signature denominator must be 1, 2, 4, 8, or 16.");
  }

  return [numerator, denominator];
}

export function midiToNoteName(midiNote, preferFlats = false) {
  return semitoneToNoteName(midiNote, preferFlats);
}

export function getChordQuality(chord) {
  const descriptor = chord.descriptor;
  if (descriptor.includes("m7b5")) {
    return "m7b5";
  }
  if (descriptor.includes("dim7") || descriptor.includes("dim")) {
    return "dim";
  }
  if (descriptor.includes("maj7#5") || descriptor.includes("maj9#5") || descriptor.includes("aug")) {
    return "aug";
  }
  if (descriptor.includes("sus2") || descriptor.includes("sus")) {
    return "sus";
  }
  if (/^m(?!aj)/.test(descriptor)) {
    // m(maj7): la settima maggiore esclude Dorian
    return descriptor.includes("maj") ? "minmaj" : "minor";
  }
  if (descriptor.includes("maj") || descriptor === "" || descriptor.includes("6")) {
    return "major";
  }
  // "add9" aggiunge solo la nona: l'accordo resta una triade
  const body = descriptor.replace(/add\d+/g, "");
  if (/\d*7/.test(body) || /(?:^|[^0-9])(9|11|13)/.test(body) || body.includes("alt")) {
    return "dominant";
  }
  return "major";
}

/** Scale consigliate per l'accordo (nomi del catalogo di scales.js), la prima è quella di default. */
export function getSuggestedScales(chord) {
  const quality = getChordQuality(chord);
  const descriptor = chord.descriptor;
  if (quality === "major") {
    return descriptor.includes("#11") ? ["Lydian", "Ionian"] : ["Ionian", "Lydian"];
  }
  if (quality === "dominant") {
    if (descriptor.includes("alt") || /b9.*#9|#9.*b9|b13|#5.*9|b5/.test(descriptor)) {
      return ["Altered", "HW Diminished", "Whole tone"];
    }
    if (descriptor.includes("b9")) {
      return ["HW Diminished", "Phrygian dominant", "Altered"];
    }
    if (descriptor.includes("#9")) {
      return ["Altered", "HW Diminished"];
    }
    if (descriptor.includes("#11")) {
      return ["Lydian b7", "Mixolydian", "HW Diminished"];
    }
    if (descriptor.includes("#5")) {
      return ["Whole tone", "Altered"];
    }
    return ["Mixolydian", "Lydian b7", "HW Diminished"];
  }
  if (quality === "minmaj") {
    return ["Melodic minor", "Harmonic minor"];
  }
  if (quality === "minor") {
    if (descriptor.includes("6") && !descriptor.includes("b6")) {
      return ["Dorian", "Melodic minor", "Minor pentatonic"];
    }
    return ["Dorian", "Aeolian", "Minor pentatonic"];
  }
  if (quality === "m7b5") {
    return ["Locrian", "Locrian #2"];
  }
  if (quality === "dim") {
    return ["HW Diminished", "WH Diminished"];
  }
  if (quality === "aug") {
    return ["Whole tone", "Lydian augmented"];
  }
  if (quality === "sus") {
    return ["Mixolydian", "Suspended pentatonic"];
  }
  return ["Ionian"];
}

// intervallo in semitoni → [passi di lettera dalla radice, grado]
const DEGREES = {
  0: [0, "1"], 2: [1, "2"], 3: [2, "b3"], 4: [2, "3"], 5: [3, "4"], 6: [4, "b5"], 7: [4, "5"], 8: [4, "#5"],
  9: [5, "6"], 10: [6, "b7"], 11: [6, "7"], 13: [1, "b9"], 14: [1, "9"], 15: [1, "#9"],
  17: [3, "11"], 18: [3, "#11"], 20: [5, "b13"], 21: [5, "13"],
};
const LETTERS = "CDEFGAB";
const ACCIDENTALS = { "-2": "bb", "-1": "b", 0: "", 1: "#", 2: "##" };

/** Nome di una nota scritto sulla lettera giusta: la 3ª di C è sempre una specie di E. */
export function spell(root, interval, steps) {
  const letter = LETTERS[(LETTERS.indexOf(root[0]) + steps) % 7];
  const target = NOTE_TO_SEMITONE[root] + interval;
  const offset = ((((target - NOTE_TO_SEMITONE[letter]) % 12) + 18) % 12) - 6;
  return `${letter}${ACCIDENTALS[offset] ?? ""}`;
}

/** Note dell'accordo con il loro grado, es. Cm7 → C(1) Eb(b3) G(5) Bb(b7). */
export function getChordTones(chord) {
  return chord.intervals.map((interval) => {
    // in un accordo diminuito di settima, 9 semitoni sono la settima doppio bemolle, non la sesta
    const diminished = interval === 9 && chord.descriptor.includes("dim7");
    const [steps, degree] = diminished ? [6, "bb7"] : DEGREES[interval];
    return { name: spell(chord.root, interval, steps), degree };
  });
}

export function noteNameToSemitone(noteName) {
  const normalized = noteName[0].toUpperCase() + (noteName[1] || "");
  if (NOTE_TO_SEMITONE[normalized] === undefined) {
    throw new Error(`Unsupported note name: ${noteName}`);
  }
  return NOTE_TO_SEMITONE[normalized];
}

export function semitoneToNoteName(semitone, preferFlats) {
  const names = preferFlats ? FLAT_NOTES : SHARP_NOTES;
  return names[((semitone % 12) + 12) % 12];
}

export function transposeSingleNote(noteName, semitones, directionHint = 1) {
  const preferFlats = noteName.includes("b") || (!noteName.includes("#") && directionHint < 0);
  return semitoneToNoteName(noteNameToSemitone(noteName) + semitones, preferFlats);
}

export function transposeChordToken(token, semitones) {
  try {
    const { root, descriptor, bass } = parseChordSymbolParts(token);
    const directionHint = semitones >= 0 ? 1 : -1;
    const nextRoot = transposeSingleNote(root, semitones, directionHint);
    const nextBass = bass ? transposeSingleNote(bass, semitones, directionHint) : "";
    return `${nextRoot}${descriptor}${nextBass ? `/${nextBass}` : ""}`;
  } catch (_error) {
    return token;
  }
}

// strumenti traspositori: [lettere, semitoni] dal suono reale alla parte scritta
export const INSTRUMENT_KEYS = { C: [0, 0], Bb: [1, 2], Eb: [5, 9], A: [2, 3] };

/** La sigla come la legge uno strumento in quella tonalità. Solo per la visualizzazione. */
export function writtenChord(symbol, instrumentKey) {
  const [steps, semitones] = INSTRUMENT_KEYS[instrumentKey] ?? INSTRUMENT_KEYS.C;
  if (!semitones) return symbol;
  const { root, descriptor, bass } = parseChordSymbolParts(symbol);
  const move = (note) => {
    const spelled = spell(note, semitones, steps);
    // niente E#, Cb o doppie alterazioni: si passa al suono equivalente
    if (NOTE_TO_SEMITONE[spelled] !== undefined) return spelled;
    return semitoneToNoteName(NOTE_TO_SEMITONE[note] + semitones, spelled.includes("b"));
  };
  return `${move(root)}${descriptor}${bass ? `/${move(bass)}` : ""}`;
}

/** Riscrive tutti gli accordi di un testo, conservando barre e spaziatura. */
export function rewriteProgression(text, semitones) {
  let changed = false;
  const rewritten = text.split(/(\||[\s,;_]+)/).map((part) => {
    if (!part || /^(\||[\s,;_]+)$/.test(part)) return part;
    const next = transposeChordToken(part, semitones);
    if (next !== part) changed = true;
    return next;
  }).join("");
  if (!changed) throw new Error("No transposable chord symbols found in the progression.");
  return rewritten;
}
