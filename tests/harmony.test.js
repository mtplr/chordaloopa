import test from "node:test";
import assert from "node:assert/strict";
import { parseChart } from "../src/chart/parse.js";
import { analyzeChart, toTonalSymbol } from "../src/theory/harmony.js";
import { BUILTIN_SONGS, songSettings } from "../src/storage/songs.js";

const analyze = (text) => analyzeChart(parseChart(text));
const song = (id) => analyze(songSettings(BUILTIN_SONGS.find((item) => item.id === id)).chart);

test("chord names are reduced to a base quality for tonal", () => {
  assert.equal(toTonalSymbol("Cmaj9"), "Cmaj7");
  assert.equal(toTonalSymbol("CΔ"), "Cmaj7");
  assert.equal(toTonalSymbol("Dm9"), "Dm7");
  assert.equal(toTonalSymbol("G7alt"), "G7");
  assert.equal(toTonalSymbol("Bbm7b5"), "Bbm7b5");
  assert.equal(toTonalSymbol("C69"), "C6");
  assert.equal(toTonalSymbol("Gsus"), "Gsus4");
  assert.equal(toTonalSymbol("Cadd9"), "C");
});

test("Autumn Leaves moves between Bb major and G minor", () => {
  const result = song("song-autumn-leaves");
  const keys = result.areas.map((area) => area.key);
  assert.ok(keys.includes("Bb major") && keys.includes("G minor"));
  assert.ok(result.brackets.some((bracket) => bracket.name.startsWith("ii–V")));
  assert.equal(result.counts.unanalysed, 0);
});

test("a blues in F stays in F", () => {
  const result = analyze("| F7 | Bb7 | F7 | F7 | Bb7 | Bb7 | F7 | F7 | C7 | Bb7 | F7 | C7 |");
  assert.equal(result.songKey, "F major");
  assert.equal(result.areas.length, 1);
});

test("single readings: secondary dominant, tritone sub, borrowed chord", () => {
  const secondary = analyze("| Cmaj7 | A7 | Dm7 | G7 |");
  assert.equal(secondary.chords.get("0:1:0").numeral, "V7/ii");
  const tritone = analyze("| Dm7 | Db7 | Cmaj7 |");
  assert.equal(tritone.chords.get("0:1:0").source, "tritone substitute");
  const borrowed = analyze("| Cmaj7 | Fm6 | Cmaj7 |");
  assert.equal(borrowed.chords.get("0:1:0").source, "borrowed");
});

test("ii–V–I brackets and cadences", () => {
  const result = analyze("| Dm7 | G7 | Cmaj7 |");
  assert.deepEqual(result.brackets.map((b) => [b.name, b.start, b.end]), [["ii–V–I", "0:0:0", "0:2:0"]]);
  assert.equal(result.cadences[0].type, "authentic");
  assert.equal(analyze("| Dm7 | G7 | Fmaj7 |").brackets[0].name, "ii–V");
});

test("repeat bars, N.C. and voltas", () => {
  const result = analyze("| Cmaj7 | % | N.C. | G7 |");
  assert.ok(result.chords.has("0:0:0"));
  assert.ok(!result.chords.has("0:1:0"));
  assert.equal(result.chords.get("0:2:0").numeral, "N.C.");
  const voltas = analyze("|: Dm7 | G7 |1. Cmaj7 | A7 :|2. Cmaj7 |");
  assert.ok(voltas.chords.has("0:2:0") && voltas.chords.has("0:4:0"));
});

test("an empty or chordless chart gives an empty analysis", () => {
  assert.equal(analyze("| N.C. |").songKey, null);
});

import { normalizeKey } from "../src/theory/harmony.js";
import { fretboardNotes } from "../src/theory/fretboard.js";

test("keys written as a hint become tonal keys", () => {
  assert.equal(normalizeKey("Am"), "A minor");
  assert.equal(normalizeKey("Bb"), "Bb major");
  assert.equal(normalizeKey("G minor"), "G minor");
  assert.equal(normalizeKey(""), "");
});

test("a forced key (menu or key= on a section) wins over detection", () => {
  const menu = analyze("| Cmaj7 | Fmaj7 |");
  assert.equal(menu.songKey, "C major");
  const forced = analyzeChart(parseChart("| Cmaj7 | Fmaj7 |"), { key: "Am" });
  assert.equal(forced.songKey, "A minor");
  assert.equal(forced.chords.get("0:0:0").numeral, "bIIImaj7");
  const hinted = analyze("[A key=Bb] | Cm7 | F7 | Bbmaj7 |");
  assert.equal(hinted.chords.get("0:1:0").numeral, "V7");
});

test("a modal vamp reads as modes, not as modulations", () => {
  const bars = (name, count) => Array(count).fill(`| ${name} `).join("");
  const result = analyze(`${bars("Dm7", 8)}${bars("Ebm7", 4)}${bars("Dm7", 4)}|`);
  assert.ok(result.counts.modal >= 1);
  assert.equal(result.sectionModal[0], true);
  assert.equal(result.chords.get("0:0:0").numeral, "D dorian");
  assert.equal(result.chords.get("0:8:0").numeral, "Eb dorian");
  assert.equal(result.areas.length, 1);
});

test("fast modulations with dominants and I–V loops are not modal", () => {
  assert.equal(analyze("| Bmaj7 D7 | Gmaj7 Bb7 | Ebmaj7 Am7 | D7 Gmaj7 |").counts.modal, 0);
  assert.equal(analyze("| Cmaj7 | G7 | Cmaj7 | G7 | Cmaj7 | G7 | Cmaj7 |").counts.modal, 0);
});

test("secondary dominants and tritone subs know the chord they resolve to", () => {
  const result = analyze("| Cmaj7 | A7 | Dm7 | G7 | Cmaj7 |");
  assert.equal(result.chords.get("0:1:0").resolvesTo, "0:2:0");
  assert.equal(result.chords.get("0:3:0").resolvesTo, undefined);
  const tritone = analyze("| Dm7 | Db7 | Cmaj7 |");
  assert.equal(tritone.chords.get("0:1:0").resolvesTo, "0:2:0");
});

test("fretboardNotes finds every fret of the given pitch classes", () => {
  const strings = fretboardNotes([0]);
  assert.equal(strings.length, 6);
  assert.deepEqual(strings[0].map((n) => n.fret), [8]); // C on the 6th string
  assert.deepEqual(strings[4].map((n) => n.fret), [1]); // C on the 2nd string
  assert.ok(strings.every((list) => list.every((n) => n.pc === 0 && n.fret <= 12)));
});
