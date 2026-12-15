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

const NUMERALS = ["I", "bII", "II", "bIII", "III", "IV", "#IV", "V", "bVI", "VI", "bVII", "VII"];

/** Un accordo come numero romano nella tonalità data (solo per la visualizzazione). "Dm7" in C → "iim7". */
export function chordToRoman(symbol, tonic) {
  const match = String(symbol).match(/^([A-G][b#]?)(.*?)(?:\/([A-G][b#]?))?$/);
  if (!match || NOTE_TO_SEMITONE[tonic] === undefined || NOTE_TO_SEMITONE[match[1]] === undefined) return symbol;
  const [, root, quality, bass] = match;
  const offset = (note) => (NOTE_TO_SEMITONE[note] - NOTE_TO_SEMITONE[tonic] + 12) % 12;
  const numeral = (note, lower) => {
    const base = NUMERALS[offset(note)];
    return lower ? base.replace(/[IV]+/, (roman) => roman.toLowerCase()) : base;
  };
  const minor = /^m(?!aj)/.test(quality) || /^dim|^ø/.test(quality);
  let rest = quality;
  if (/^m(?!aj)/.test(rest)) rest = rest.slice(1);
  if (/^m7b5/.test(quality)) rest = "ø";
  else if (/^dim/.test(quality)) rest = `°${rest.slice(3)}`;
  const slash = bass ? `/${numeral(bass, false)}` : "";
  return `${numeral(root, minor)}${rest}${slash}`;
}
