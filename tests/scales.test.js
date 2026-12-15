import test from "node:test";
import assert from "node:assert/strict";
import { NOTE_TO_SEMITONE, getSuggestedScales, parseChord } from "../src/theory/chords.js";
import { SCALES, describeScale, pickScale } from "../src/theory/scales.js";

const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (name) => {
  const accidentals = name.slice(1);
  return (LETTER_PC[name[0]] + [...accidentals].reduce((sum, c) => sum + (c === "#" ? 1 : -1), 0) + 120) % 12;
};
const names = (chord, scale) => describeScale(chord, scale).notes.map((note) => note.name);

test("every scale note has the right pitch on all roots", () => {
  Object.keys(NOTE_TO_SEMITONE).forEach((root) => {
    Object.keys(SCALES).forEach((scale) => {
      const { notes } = describeScale(root, scale);
      notes.forEach((note) => assert.equal(pcOf(note.name), note.pc, `${root} ${scale}: ${note.name}`));
    });
  });
});

test("spelling", () => {
  assert.ok(names("C", "Lydian").includes("F#"));
  assert.ok(names("C", "Aeolian").includes("Ab"));
  assert.ok(names("F", "Ionian").includes("Bb"));
  assert.ok(names("G#", "Harmonic minor").includes("F##"));
  assert.deepEqual(names("C", "Altered"), ["C", "Db", "Eb", "Fb", "Gb", "Ab", "Bb"]);
  const locrian = describeScale("Gb", "Locrian");
  assert.equal(locrian.as, "F#");
  assert.equal(locrian.notes[0].name, "F#");
});

test("quality of maj7, add9 and altered chords", () => {
  assert.deepEqual(getSuggestedScales(parseChord("Cmaj7")), ["Ionian", "Lydian"]);
  assert.deepEqual(getSuggestedScales(parseChord("CΔ")), ["Ionian", "Lydian"]);
  assert.deepEqual(getSuggestedScales(parseChord("Cadd9")), ["Ionian", "Lydian"]);
  assert.equal(getSuggestedScales(parseChord("C7alt"))[0], "Altered");
  assert.equal(getSuggestedScales(parseChord("C7b9"))[0], "HW Diminished");
  assert.equal(getSuggestedScales(parseChord("C7#11"))[0], "Lydian b7");
  assert.equal(getSuggestedScales(parseChord("CmMaj7"))[0], "Melodic minor");
  assert.equal(getSuggestedScales(parseChord("Cm6"))[0], "Dorian");
  assert.equal(getSuggestedScales(parseChord("Cm7"))[0], "Dorian");
});

test("avoid notes", () => {
  const avoid = (chord, scale) => describeScale(chord, scale).notes.filter((n) => n.role === "avoid").map((n) => n.name);
  assert.deepEqual(avoid("Cmaj7", "Ionian"), ["F"]);
  assert.deepEqual(avoid("C7", "Mixolydian"), ["F"]);
  assert.deepEqual(avoid("Cm7", "Aeolian"), ["Ab"]);
  assert.deepEqual(avoid("Cm7b5", "Locrian"), ["Db"]);
  assert.deepEqual(avoid("Cmaj7", "Lydian"), []);
  assert.deepEqual(avoid("Cm7", "Dorian"), []);
});

test("roles and chosen scale", () => {
  const roles = describeScale("Cmaj7", "Ionian").notes.map((n) => n.role);
  assert.deepEqual(roles.slice(0, 1), ["root"]);
  assert.equal(roles[2], "third");
  assert.equal(roles[4], "fifth");
  assert.equal(roles[6], "seventh");
  assert.equal(pickScale(parseChord("Dm7"), "Aeolian"), "Aeolian");
  assert.equal(pickScale(parseChord("Dm7"), "Nope"), "Dorian");
  assert.equal(pickScale(parseChord("Dm7"), ""), "Dorian");
});
