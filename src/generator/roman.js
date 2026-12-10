// Numeri romani → simboli degli accordi (puro). Es. "ii V7 Imaj7 @Bb".
import { FLAT_NOTES, NOTE_TO_SEMITONE, SHARP_NOTES } from "../theory/chords.js";

const DEGREES = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"]);
const TOKEN = /^(b|#)?(vii|vi|v|iv|iii|ii|i)(°|ø)?([^/]*?)(?:\/(b|#)?(vii|vi|v|iv|iii|ii|i))?$/i;

export function usesFlats(tonic, minor) {
  return tonic.includes("b") || FLAT_KEYS.has(tonic + (minor ? "m" : ""));
}

/** Un numero romano nella tonalità data: maiuscolo = maggiore, minuscolo = minore. */
export function romanToChord(roman, tonic, flats = usesFlats(tonic, false)) {
  const match = roman.match(TOKEN);
  if (!match) throw new Error(`Invalid roman numeral: ${roman}`);
  const [, accidental, numeral, mark, suffix, bassAccidental, bassNumeral] = match;
  const shift = (sign) => (sign === "b" ? -1 : sign === "#" ? 1 : 0);
  const noteName = (sign, degree) => {
    const semitone = (NOTE_TO_SEMITONE[tonic] + DEGREES[degree.toLowerCase()] + shift(sign) + 12) % 12;
    const preferFlats = sign === "b" ? true : sign === "#" ? false : flats;
    return (preferFlats ? FLAT_NOTES : SHARP_NOTES)[semitone];
  };

  const minor = numeral === numeral.toLowerCase();
  let quality;
  if (mark === "ø") quality = "m7b5";
  else if (mark === "°") quality = suffix === "7" ? "dim7" : "dim";
  else if (!minor) quality = suffix;
  else if (suffix.startsWith("maj")) quality = `mmaj${suffix.slice(3)}`;
  else quality = suffix.startsWith("m") ? suffix : `m${suffix}`; // "ii" e "iim7" valgono entrambi

  const bass = bassNumeral ? `/${noteName(bassAccidental, bassNumeral)}` : "";
  return noteName(accidental, numeral) + quality + bass;
}

const KEY = /@\s*([A-G](?:#|b)?)(m)?\s*$/i;

/** "ii V I @Bb" → "| Cm | F | Bb |". Restituisce null se il testo non usa la sintassi con @. */
export function expandRoman(text) {
  const match = String(text).match(KEY);
  if (!match) return null;
  const tonic = match[1][0].toUpperCase() + (match[1][1] || "");
  const flats = usesFlats(tonic, Boolean(match[2]));
  const tokens = text.slice(0, match.index).split(/[\s|,;]+/).filter(Boolean);
  if (tokens.length === 0) throw new Error("Write some roman numerals before the key, e.g. ii V I @C.");
  return `| ${tokens.map((token) => romanToChord(token, tonic, flats)).join(" | ")} |`;
}
