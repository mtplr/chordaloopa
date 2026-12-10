import test from "node:test";
import assert from "node:assert/strict";
import { getChordTones, parseChord, parseProgression, parseTimeSignature, rewriteProgression, writtenChord } from "../src/theory/chords.js";
import { chordMidiNotes } from "../src/theory/voicing.js";

test("intervalli degli accordi", () => {
  const cases = {
    Em7: [0, 3, 7, 10], A7: [0, 4, 7, 10], Dmaj7: [0, 4, 7, 11], "C#m7b5": [0, 3, 6, 10],
    Bm: [0, 3, 7], Cdim: [0, 3, 6], "C°7": [0, 3, 6, 9], Caug: [0, 4, 8], C6: [0, 4, 7, 9],
    Cm6: [0, 3, 7, 9], C7b9: [0, 4, 7, 10, 13], "C7#9": [0, 4, 7, 10, 15],
    Cmaj9: [0, 4, 7, 11, 14], "B7+": [0, 4, 8, 10], Cadd9: [0, 4, 7, 14], Cmadd9: [0, 3, 7, 14],
  };
  Object.entries(cases).forEach(([symbol, expected]) => {
    const { notes } = parseChord(symbol);
    assert.deepEqual(notes.map((n) => n - notes[0]), expected, symbol);
  });
});

test("progressione e time signature", () => {
  assert.equal(parseProgression("| Am | F | G | E |").length, 4);
  assert.throws(() => parseProgression("  |  "));
  assert.throws(() => parseProgression("H7"));
  assert.deepEqual(parseTimeSignature("6/8"), [6, 8]);
  assert.throws(() => parseTimeSignature("13/4"));
  assert.throws(() => parseTimeSignature("4/3"));
});

test("trasposizione e voicing", () => {
  assert.equal(rewriteProgression("| Am | F/C |", 1), "| A#m | F#/C# |");
  assert.equal(rewriteProgression("| Bb |", -1), "| A |");
  const chord = parseChord("Cmaj7");
  assert.deepEqual(chordMidiNotes(chord), [48, 52, 55, 59]);
  assert.deepEqual(chordMidiNotes(chord, "drop2"), [43, 48, 52, 59]);
  assert.deepEqual(chordMidiNotes(chord, "shell", -2), [46, 50, 57]);
});

test("note dell'accordo scritte sulla lettera giusta", () => {
  const cases = {
    Am7: "A C E G", Cm7: "C Eb G Bb", F7: "F A C Eb", Gm6: "G Bb D E", "C7#9": "C E G Bb D#",
    Bm7b5: "B D F A", Ddim7: "D F Ab Cb", Csus4: "C F G", Bbmaj7: "Bb D F A", "F#7": "F# A# C# E",
  };
  Object.entries(cases).forEach(([symbol, expected]) => {
    const names = getChordTones(parseChord(symbol)).map((tone) => tone.name).join(" ");
    assert.equal(names, expected, symbol);
  });
});

test("parte scritta per strumenti traspositori", () => {
  const cases = [
    ["Cm7", "Bb", "Dm7"], ["Cm7", "Eb", "Am7"], ["Cm7", "A", "Ebm7"], ["F7", "Eb", "D7"],
    ["Bbmaj7", "Bb", "Cmaj7"], ["E7", "Bb", "F#7"], ["B7", "Bb", "C#7"], ["C/E", "Bb", "D/F#"],
    ["G#m", "Bb", "A#m"], ["Am7", "C", "Am7"],
  ];
  cases.forEach(([symbol, key, expected]) => assert.equal(writtenChord(symbol, key), expected, `${symbol} ${key}`));
  // nessuna sigla trasposta usa nomi impossibili da leggere
  ["C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B"].forEach((root) => {
    ["Bb", "Eb", "A"].forEach((key) => assert.doesNotMatch(writtenChord(root, key), /bb|##|E#|B#|Cb|Fb/));
  });
});
