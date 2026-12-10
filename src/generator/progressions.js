// Generatore e riarmonizzatore di progressioni (puro, deterministico a parità di seed).
import { createSeededRandom } from "../engine/random.js";
import { FLAT_NOTES, NOTE_TO_SEMITONE, parseChord } from "../theory/chords.js";
import { romanToChord, usesFlats } from "./roman.js";

// Frasi di 4 accordi. La complessità aggiunge estensioni e riarmonizzazioni.
export const GENRES = {
  pop: {
    name: "Pop",
    major: ["I V vi IV", "I vi IV V", "vi IV I V", "I IV vi V", "IV I V vi", "I iii IV V", "ii IV I V"],
    minor: ["i bVI bIII bVII", "i bVII bVI bVII", "i iv bVII bIII", "i bVI bVII i", "i v bVI iv"],
  },
  rock: {
    name: "Rock",
    major: ["I bVII IV I", "I IV V IV", "I V IV IV", "vi IV I V", "I bIII IV I"],
    minor: ["i bVII bVI V", "i bVI bVII i", "i iv v i", "i bIII bVII iv"],
  },
  blues: {
    name: "Blues",
    sevenths: true,
    major: ["I7 IV7 I7 I7", "IV7 IV7 I7 I7", "V7 IV7 I7 V7", "I7 I7 I7 I7"],
    minor: ["i7 i7 i7 i7", "iv7 iv7 i7 i7", "bVI7 V7 i7 V7"],
    form: {
      major: ["I7 IV7 I7 I7", "IV7 IV7 I7 I7", "V7 IV7 I7 V7"],
      minor: ["i7 i7 i7 i7", "iv7 iv7 i7 i7", "bVI7 V7 i7 V7"],
    },
  },
  jazz: {
    name: "Jazz",
    sevenths: true,
    major: ["iim7 V7 Imaj7 Imaj7", "Imaj7 vim7 iim7 V7", "iiim7 vim7 iim7 V7", "IVmaj7 ivm7 iiim7 VI7", "Imaj7 IVmaj7 iim7 V7"],
    minor: ["iiø V7 i i", "i7 ivm7 bVII7 bIIImaj7", "bVImaj7 iiø V7 i", "i iiø V7 i"],
  },
  bossa: {
    name: "Bossa Nova",
    sevenths: true,
    major: ["Imaj7 II7 iim7 V7", "Imaj7 iim7 iiim7 VI7", "iim7 V7 iiim7 VI7", "Imaj7 bII7 Imaj7 bII7"],
    minor: ["i7 ivm7 V7 i7", "i7 II7 iiø V7", "bVImaj7 V7 i7 i7"],
  },
  soul: {
    name: "Soul / Neo-soul",
    sevenths: true,
    major: ["Imaj7 iiim7 vim7 iim7", "IVmaj7 iiim7 iim7 Imaj7", "IVmaj7 III7 vim7 I7", "iim7 iiim7 IVmaj7 V9sus"],
    minor: ["i9 iv9 i9 iv9", "bVImaj7 bVII7 i7 i7", "i7 bIIImaj7 ivm7 V7"],
  },
  modal: {
    name: "Modal vamp",
    major: ["I I bVII I", "I II I II", "im7 IV7 im7 IV7", "i bII i bII"],
    minor: ["im7 iim7 im7 iim7", "i bVII i bVII", "i bII i bVII"],
  },
};

const pick = (random, list) => list[Math.floor(random() * list.length)];

function extend(roman, level, random, sevenths) {
  const [, numeral, suffix] = roman.match(/^([b#]?[ivIV]+)(.*)$/);
  const plain = numeral.replace(/^[b#]/, "");
  const minor = plain === plain.toLowerCase();
  let next = suffix;
  if (next === "" && (level >= 3 || (level === 2 && random() < 0.5) || sevenths)) {
    if (minor) next = "7";
    else next = plain === "V" || numeral === "bVII" ? "7" : "maj7";
  }
  if (level >= 4 && random() < 0.5) {
    if (next === "maj7") next = "maj9";
    else if (next === "m7" || (minor && next === "7")) next = minor && next === "m7" ? "m9" : "9";
    else if (next === "7") next = plain === "V" && random() < 0.5 ? "7b9" : "9";
  }
  return numeral + next;
}

/** Dominanti secondarie e sostituzioni di tritono sull'ultimo accordo della frase. */
function reharmonizeRomans(bars, level, random) {
  if (level < 4) return bars;
  const result = [...bars];
  for (let i = 1; i < result.length; i += 1) {
    const target = result[i].match(/^(ii|iii|vi)(?![iIvV])/);
    // prima di ii, iii o vi si può inserire la sua dominante
    if (target && random() < 0.45) result[i - 1] = { ii: "VI7", iii: "VII7", vi: "III7" }[target[1]];
  }
  if (level >= 5) {
    for (let i = 0; i < result.length; i += 1) {
      if (/^V7/.test(result[i]) && random() < 0.5) result[i] = "bII7";
      else if (/^IV(maj)?7?$/.test(result[i]) && random() < 0.35) result[i] = "ivm7";
    }
  }
  return result;
}

/**
 * @returns {text, romans} progressione di `length` accordi nella tonalità `tonic`.
 */
export function generateProgression({ tonic = "C", minor = false, genre = "pop", length = 8, complexity = 2, seed = 1 }) {
  const definition = GENRES[genre] ?? GENRES.pop;
  const mode = minor ? "minor" : "major";
  const random = createSeededRandom(seed);

  let bars = [];
  if (definition.form && length === 12) {
    bars = definition.form[mode].join(" ").split(" ");
    if (complexity >= 3) {
      bars[1] = minor ? "iv7" : "IV7";
      bars[8] = minor ? "bVI7" : "iim7";
      bars[9] = "V7";
    }
  } else {
    const first = pick(random, definition[mode]);
    const second = pick(random, definition[mode]);
    // forma A A B A: ripetere dà senso di frase
    const phrases = [first, first, second, first];
    for (let i = 0; bars.length < length; i += 1) bars.push(...phrases[i % phrases.length].split(" "));
    bars = bars.slice(0, length);
  }

  const extended = bars.map((roman) => extend(roman, complexity, random, definition.sevenths));
  const romans = reharmonizeRomans(extended, complexity, random);
  const flats = usesFlats(tonic, minor);
  return { romans: romans.join(" "), text: `| ${romans.map((r) => romanToChord(r, tonic, flats)).join(" | ")} |` };
}

/** Riarmonizza simboli già scritti: sostituzioni leggere, una ogni due accordi circa. */
export function reharmonize(symbols, seed = 1) {
  // qualche tentativo: se nessun accordo è sostituibile (dim, sus, slash...) si rinuncia
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const result = substitute(symbols, seed + attempt);
    if (result) return result;
  }
  throw new Error("Nothing to reharmonize in this progression.");
}

function substitute(symbols, seed) {
  const random = createSeededRandom(seed);
  let changed = 0;
  const result = [];
  symbols.forEach((symbol, index) => {
    if (symbol.includes("_")) {
      result.push(symbol); // due accordi nella stessa battuta: restano come sono
      return;
    }
    const chord = parseChord(symbol);
    const next = parseChord(symbols[(index + 1) % symbols.length].split("_")[0]);
    const root = NOTE_TO_SEMITONE[chord.root];
    const minor = chord.intervals.includes(3);
    const seventh = chord.intervals.includes(10);
    const resolvesDown = (NOTE_TO_SEMITONE[next.root] - root + 12) % 12 === 5;
    let replacement = symbol;
    if (random() < 0.6 && chord.bassPc === undefined && !/dim|aug|sus|m7b5/.test(chord.descriptor)) {
      if (!minor && seventh && resolvesDown && random() < 0.6) replacement = `${FLAT_NOTES[(root + 6) % 12]}7`;
      else if (!minor && seventh) replacement = `${chord.root}${random() < 0.5 ? "9" : "13"}`;
      else if (!minor) replacement = chord.intervals.includes(11) ? `${chord.root}maj9` : `${chord.root}maj7`;
      else if (seventh) replacement = `${chord.root}m9`;
      else replacement = random() < 0.5 ? `${chord.root}m7` : `${chord.root}m9`;
    }
    if (replacement !== symbol) changed += 1;
    result.push(replacement);
  });
  return changed ? `| ${result.join(" | ")} |` : null;
}
