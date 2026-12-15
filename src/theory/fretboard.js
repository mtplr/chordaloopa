// Diagrammi per chitarra, calcolati (puro): per ogni accordo cerca la forma comoda più bassa sul manico.
import { parseChord } from "./chords.js";

const OPEN_STRINGS = [40, 45, 50, 55, 59, 64]; // E A D G B E
const WINDOW = 4; // tasti della mano
const MAX_FRET = 15;

/** @returns {frets: [numero | null (corda muta)] dalla 6ª alla 1ª, base: primo tasto del riquadro, tones: nomi dei gradi} | null */
export function guitarShape(symbol) {
  let chord;
  try {
    chord = parseChord(symbol);
  } catch (_error) {
    return null;
  }
  const classes = new Set(chord.intervals.map((interval) => (chord.rootMidi + interval) % 12));
  const root = chord.rootMidi % 12;
  const bass = chord.bassPc ?? root;
  // note che non possono mancare: fondamentale, terza e settima (se ci sono); la quinta è sacrificabile
  const essential = new Set(chord.intervals.filter((i) => [3, 4, 9, 10, 11, 2, 5].includes(i % 12) && i % 12 !== 7).map((i) => (chord.rootMidi + i) % 12));
  essential.add(root);
  let best = null;

  const consider = (frets, base) => {
    const sounding = frets.map((fret, index) => (fret === null ? null : OPEN_STRINGS[index] + fret));
    const notes = sounding.filter((note) => note !== null);
    if (notes.length < 4) return;
    const lowest = sounding.find((note) => note !== null);
    if (lowest % 12 !== bass) return;
    const covered = new Set(notes.map((note) => note % 12));
    const missing = [...essential].filter((pc) => !covered.has(pc)).length;
    const muted = frets.filter((fret) => fret === null).length;
    const inner = frets.slice(frets.findIndex((f) => f !== null)).filter((fret) => fret === null).length; // buchi in mezzo
    const fretted = frets.filter((fret) => fret > 0);
    const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
    const score = missing * 100 + inner * 30 + muted * 4 + base * 2 + span * 3 - (covered.has((root + 7) % 12) ? 1 : 0);
    if (!best || score < best.score) best = { score, frets, base };
  };

  for (let base = 0; base <= MAX_FRET - WINDOW + 1; base += 1) {
    const options = OPEN_STRINGS.map((open) => {
      const list = [null];
      for (let fret = 0; fret <= MAX_FRET; fret += 1) {
        const inWindow = fret === 0 || (fret >= Math.max(1, base) && fret < Math.max(1, base) + WINDOW);
        if (inWindow && classes.has((open + fret) % 12)) list.push(fret);
      }
      return list;
    });
    const walk = (index, picked) => {
      if (index === options.length) return consider(picked, base);
      options[index].forEach((fret) => walk(index + 1, [...picked, fret]));
    };
    walk(0, []);
    if (best && best.score < 40 && base >= 2) break;
  }
  return best ? { frets: best.frets, base: best.base } : null;
}

export const NECK_FRETS = 12;

/**
 * Le posizioni delle note date sul manico, dalla 6ª alla 1ª corda.
 * @param pcs classi di nota (0-11)
 * @returns [[{fret, pc}]] una lista per corda
 */
export function fretboardNotes(pcs, frets = NECK_FRETS) {
  const wanted = new Set(pcs);
  return OPEN_STRINGS.map((open) => {
    const found = [];
    for (let fret = 0; fret <= frets; fret += 1) {
      const pc = (open + fret) % 12;
      if (wanted.has(pc)) found.push({ fret, pc });
    }
    return found;
  });
}
