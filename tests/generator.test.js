import test from "node:test";
import assert from "node:assert/strict";
import { generateProgression, GENRES, reharmonize } from "../src/generator/progressions.js";
import { expandRoman, romanToChord } from "../src/generator/roman.js";
import { parseProgression, tokenizeProgression } from "../src/theory/chords.js";

test("numeri romani", () => {
  assert.equal(expandRoman("ii V I @Bb"), "| Cm | F | Bb |");
  assert.equal(expandRoman("i iv V7 @Am"), "| Am | Dm | E7 |");
  assert.equal(romanToChord("bVII", "C"), "Bb");
  assert.equal(romanToChord("viiø", "C"), "Bm7b5");
  assert.equal(romanToChord("Imaj7", "F#"), "F#maj7");
  assert.equal(romanToChord("I/iii", "C"), "C/E");
  assert.equal(expandRoman("| Am | F |"), null);
  assert.equal(expandRoman("iim7 vim7 @C"), "| Dm7 | Am7 |");
  assert.throws(() => expandRoman("Am F @C"));
});

test("ogni genere, tonalità, complessità e lunghezza produce accordi validi", () => {
  for (const genre of Object.keys(GENRES)) {
    for (const tonic of ["C", "F#", "Bb", "E"]) {
      for (const minor of [false, true]) {
        for (let complexity = 1; complexity <= 5; complexity += 1) {
          for (const length of [4, 8, 12, 16]) {
            const options = { tonic, minor, genre, length, complexity, seed: complexity * length };
            const { text } = generateProgression(options);
            assert.equal(parseProgression(text).length, length, `${genre} ${text}`);
            assert.doesNotMatch(text, /mm[0-9 ]/, text);
            assert.deepEqual(generateProgression(options).text, text);
          }
        }
      }
    }
  }
});

test("riarmonizzazione impossibile: errore chiaro, niente ricorsione", () => {
  assert.throws(() => reharmonize(["Bdim", "G/B"], 1), /Nothing to reharmonize/);
});

test("riarmonizzazione: cambia qualcosa e resta valida", () => {
  for (let seed = 0; seed < 50; seed += 1) {
    const result = reharmonize(["C", "Am", "F", "G7"], seed);
    assert.equal(parseProgression(result).length, 4);
    assert.notDeepEqual(tokenizeProgression(result), ["C", "Am", "F", "G7"]);
  }
});
