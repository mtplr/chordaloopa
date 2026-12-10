// Brani standard di partenza, sempre presenti nella Library (puro, sola lettura).
// Un token "Cmaj7_C7" sono due accordi nella stessa battuta.
import { normalizeSettings } from "./settings.js";

const section = (name, progression, repeat = 1) => ({ name, progression, repeat, intensity: 3, fill: true });

function song(id, name, info, { sections = [], progression = sections[0]?.progression, ...rest }) {
  const settings = {
    chordLength: "1m", timeSignature: "4/4", instrument: "auto", bassSound: "auto", kit: "auto",
    intensity: "3", tempoChange: "", endChord: "", sections, progression, ...rest,
  };
  return Object.freeze({ id, name, info, settings: Object.freeze(settings) });
}

const FLY_A = "| Am7 | Dm7 | G7 | Cmaj7_C7 | Fmaj7 | Bm7b5 | E7b9 | Am7_A7 |";

export const BUILTIN_SONGS = Object.freeze([
  song("song-autumn-leaves", "Autumn Leaves", "Joseph Kosma · G minor", {
    endChord: "Gm6", beatStyle: "swing", bpm: "130", swingAmount: "62",
    sections: [
      section("A", "| Cm7 | F7 | Bbmaj7 | Ebmaj7 | Am7b5 | D7b9 | Gm6 | Gm6 |", 2),
      section("B", "| Am7b5 | D7b9 | Gm6 | Gm6 | Cm7 | F7 | Bbmaj7 | Ebmaj7 | Am7b5 | D7b9 | Gm7_Gb7 | Fm7_E7 | Ebmaj7 | D7b9 | Gm6 | Gm6 |"),
    ],
  }),
  song("song-fly-me-to-the-moon", "Fly Me to the Moon", "Bart Howard · C major / A minor", {
    endChord: "Cmaj7", beatStyle: "swing", bpm: "120", swingAmount: "62",
    sections: [
      section("A", FLY_A),
      section("B", "| Dm7 | G7 | Cmaj7 | Am7 | Dm7 | G7 | Cmaj7 | Bm7b5_E7b9 |"),
      section("A (2)", FLY_A),
      section("B (end)", "| Dm7 | G7 | Em7_A7 | Dm7 | G7 | Cmaj7 | Cmaj7 | Bm7b5_E7b9 |"),
    ],
  }),
  song("song-blue-bossa", "Blue Bossa", "Kenny Dorham · C minor", {
    endChord: "Cm7", beatStyle: "bossa", bpm: "150",
    progression: "| Cm7 | Cm7 | Fm7 | Fm7 | Dm7b5 | G7b9 | Cm7 | Cm7 | Ebm7 | Ab7 | Dbmaj7 | Dbmaj7 | Dm7b5 | G7b9 | Cm7 | Dm7b5_G7b9 |",
  }),
  song("song-summertime", "Summertime", "George Gershwin · A minor", {
    endChord: "Am6", beatStyle: "ballad", bpm: "80", swingAmount: "62",
    progression: "| Am6 | Bm7b5_E7 | Am6 | Am7_A7 | Dm7 | F7 | Bm7b5 | E7 | Am6 | Bm7b5_E7 | Am6 | D7_G7 | Cmaj7 | Bm7b5_E7 | Am6 | Bm7b5_E7 |",
  }),
]);

/** Impostazioni complete di un brano: le preferenze correnti (mix, vista) restano. */
export function songSettings(builtin, current = {}) {
  return normalizeSettings({ ...current, ...builtin.settings });
}
