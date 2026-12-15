// Le note delle scale, scritte sulla lettera giusta (puro: niente DOM, niente Tone).
import { NOTE_TO_SEMITONE, getSuggestedScales, parseChord, spell } from "./chords.js";

/** Catalogo: ogni scala è un elenco di gradi (non di semitoni), così le note cadono sulle lettere giuste. */
export const SCALES = {
  Ionian: "1 2 3 4 5 6 7",
  Dorian: "1 2 b3 4 5 6 b7",
  Phrygian: "1 b2 b3 4 5 b6 b7",
  Lydian: "1 2 3 #4 5 6 7",
  Mixolydian: "1 2 3 4 5 6 b7",
  Aeolian: "1 2 b3 4 5 b6 b7",
  Locrian: "1 b2 b3 4 b5 b6 b7",
  "Melodic minor": "1 2 b3 4 5 6 7",
  "Harmonic minor": "1 2 b3 4 5 b6 7",
  "Phrygian dominant": "1 b2 3 4 5 b6 b7",
  "Lydian b7": "1 2 3 #4 5 6 b7",
  Altered: "1 b2 b3 b4 b5 b6 b7",
  "Locrian #2": "1 2 b3 4 b5 b6 b7",
  "Lydian augmented": "1 2 3 #4 #5 6 7",
  "HW Diminished": "1 b2 b3 3 #4 5 6 b7",
  "WH Diminished": "1 2 b3 4 b5 b6 6 7",
  "Whole tone": "1 2 3 #4 #5 b7",
  "Major pentatonic": "1 2 3 5 6",
  "Minor pentatonic": "1 b3 4 5 b7",
  "Suspended pentatonic": "1 2 4 5 b7",
  Blues: "1 b3 4 b5 5 b7",
  "Bebop dominant": "1 2 3 4 5 6 b7 7",
};

export const SCALE_NAMES = Object.keys(SCALES);

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const FLAT_OF = { "C#": "Db", "D#": "Eb", "F#": "Gb", "G#": "Ab", "A#": "Bb", Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };

/** "b3" → { steps: 2, semitones: 3 } (passi di lettera dalla radice e semitoni). */
function parseDegree(label) {
  const [, flats, sharps, digits] = label.match(/^(b*)(#*)(\d+)$/);
  const number = Number(digits);
  const steps = (number - 1) % 7;
  return { steps, semitones: MAJOR[steps] + (number > 7 ? 12 : 0) - flats.length + sharps.length };
}

const doubles = (notes) => notes.filter((note) => /bb|##/.test(note.name)).length;

function spellScale(root, labels) {
  return labels.map((degree) => {
    const { steps, semitones } = parseDegree(degree);
    return { name: spell(root, semitones, steps), degree, pc: (NOTE_TO_SEMITONE[root] + semitones) % 12 };
  });
}

/** Ruolo di una nota rispetto all'accordo: root | third | fifth | seventh | chord (estensione) | avoid | "". */
function roleOf(pc, chord) {
  const rootPc = NOTE_TO_SEMITONE[chord.root];
  const byInterval = new Map();
  chord.intervals.forEach((interval) => {
    const diminished7 = interval === 9 && chord.descriptor.includes("dim7");
    const role = interval === 0 ? "root"
      : interval === 3 || interval === 4 ? "third"
        : interval === 6 || interval === 7 || interval === 8 ? "fifth"
          : diminished7 || interval === 10 || interval === 11 ? "seventh" : "chord";
    byInterval.set((rootPc + interval) % 12, role);
  });
  if (byInterval.has(pc)) return byInterval.get(pc);
  // avoid note: mezzo tono sopra una nota dell'accordo (la 1, la 3, la 5 o la 7)
  const core = chord.intervals.filter((interval) => interval < 12 || interval === 9);
  return core.some((interval) => (rootPc + interval + 1) % 12 === pc) ? "avoid" : "";
}

/**
 * Le note di una scala sull'accordo dato.
 * @returns {name, notes: [{name, degree, pc, role}], as} dove `as` è la radice alternativa quando
 *   la scrittura normale avrebbe più doppi accidenti (Solb Locrio si scrive come Fa#).
 */
export function describeScale(chordOrSymbol, scaleName) {
  const chord = typeof chordOrSymbol === "string" ? parseChord(chordOrSymbol) : chordOrSymbol;
  const labels = SCALES[scaleName]?.split(" ");
  if (!labels) throw new Error(`Unknown scale: ${scaleName}`);
  let root = chord.root;
  let notes = spellScale(root, labels);
  let as = "";
  const other = FLAT_OF[root];
  if (other && doubles(notes) >= 2) {
    const alternative = spellScale(other, labels);
    if (doubles(alternative) < doubles(notes)) {
      notes = alternative;
      root = other;
      as = other;
    }
  }
  return {
    name: scaleName,
    root,
    as,
    notes: notes.map((note) => ({ ...note, role: roleOf(note.pc, chord) })),
  };
}

/** Le scale consigliate per l'accordo, già descritte. */
export function suggestedScaleList(chordOrSymbol) {
  const chord = typeof chordOrSymbol === "string" ? parseChord(chordOrSymbol) : chordOrSymbol;
  return getSuggestedScales(chord);
}

/** Scala da leggere: la scelta dell'utente se esiste ed è nel catalogo, altrimenti la prima consigliata. */
export function pickScale(chord, choice) {
  return choice && SCALES[choice] ? choice : suggestedScaleList(chord)[0];
}
