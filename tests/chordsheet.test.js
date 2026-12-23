import test from "node:test";
import assert from "node:assert/strict";
import { parseChordSheet } from "../src/storage/chordsheet.js";
import { parseChart } from "../src/chart/parse.js";

// Every sheet here is invented: no third-party content in the repository.
const read = (text, options) => {
  const { songs, warnings } = parseChordSheet(text, options);
  const [{ name, settings }] = songs;
  const model = parseChart(settings.chart);
  assert.deepEqual(model.errors, []);
  return { name, settings, warnings, model };
};
const bars = (section) => section.bars.map((bar) => bar.chords.map((chord) => (chord.nc ? "N.C." : chord.sym)).join(" "));
const labels = (model) => model.sections.map((section) => section.label);

test("headers open sections and each chord is one bar", () => {
  const { model } = read("[Intro]\nG D Em C\n\n[Verse 1]\nEm      C\nplain invented words go here\n\nChorus:\nD G");
  assert.deepEqual(labels(model), ["Intro", "Verse 1", "Chorus"]);
  assert.deepEqual(bars(model.sections[0]), ["G", "D", "Em", "C"]);
  assert.deepEqual(bars(model.sections[1]), ["Em", "C"]);
  assert.deepEqual(bars(model.sections[2]), ["D", "G"]);
});

test("a header can carry its chords on the same line", () => {
  const { model } = read("Intro: G D\nOutro: C x2");
  assert.deepEqual(bars(model.sections[0]), ["G", "D"]);
  assert.equal(model.sections[1].bars.at(-1).close, ":|");
});

test("text before the first section is ignored", () => {
  const { model } = read("Some Song\nEm7 022030\nA B C\n\n[Verse]\nG C");
  assert.deepEqual(labels(model), ["Verse"]);
  assert.deepEqual(bars(model.sections[0]), ["G", "C"]);
});

test("without headers every chord line counts", () => {
  const { model } = read("G C\nsome words\nD G");
  assert.deepEqual(bars(model.sections[0]), ["G", "C", "D", "G"]);
});

test("tuning, key, capo and tab staves are never chords", () => {
  const { model, warnings } = read("Tuning: E A D G B E\nKey: G\nCapo: 2nd fret\ne|--0--3--|\nB|--1--0--|\nG C");
  assert.deepEqual(bars(model.sections[0]), ["G", "C"]);
  assert.ok(warnings.some((w) => w.includes("Capo 2")));
});

test("lyric lines are dropped even when words start like notes", () => {
  const { model } = read("[Verse]\nG\nBaby the Dog\nA Cab Be Bad\nEm");
  assert.deepEqual(bars(model.sections[0]), ["G", "Em"]);
});

test("written bar lines make the bars", () => {
  const { model } = read("[Verse]\n| C G | Am | F |");
  assert.deepEqual(bars(model.sections[0]), ["C G", "Am", "F"]);
});

test("repeats, N.C., slash chords and footnote marks", () => {
  const { model } = read("[Verse]\nD/F# G* N.C. x3\n[Chorus x2]\nC");
  const [verse, chorus] = model.sections;
  assert.deepEqual(bars(verse), ["D/F#", "G", "N.C."]);
  assert.equal(verse.bars[0].repeatStart, true);
  assert.equal(verse.bars.at(-1).close, ":|");
  assert.equal(verse.bars.at(-1).times, 3);
  assert.equal(chorus.repeat, 2);
});

test("an empty section copies the earlier one with the same name", () => {
  const { model, warnings } = read("[Verse 1]\nEm C\n[Chorus]\nG D\n[Verse 2]\nonly words\n[Chorus]\n[Bridge]\n");
  assert.deepEqual(labels(model), ["Verse 1", "Chorus", "Verse 2", "Chorus"]);
  assert.deepEqual(bars(model.sections[2]), ["Em", "C"]);
  assert.deepEqual(bars(model.sections[3]), ["G", "D"]);
  assert.ok(warnings.some((w) => w.includes("Bridge")));
});

test("an unreadable chord is reported, not silently lost", () => {
  const { model, warnings } = read("[Verse]\nG Hm7 D");
  assert.deepEqual(bars(model.sections[0]), ["G", "D"]);
  assert.ok(warnings.some((w) => w.includes("Hm7")));
});

test("page source tags and unicode accidentals are accepted", () => {
  const { model } = read("[Verse]\n[tab][ch]B♭[/ch]  [ch]F♯m[/ch]\nwords[/tab]");
  assert.deepEqual(bars(model.sections[0]), ["Bb", "F#m"]);
});

test("a pasted link alone explains what to copy", () => {
  assert.throws(() => parseChordSheet("https://tabs.ultimate-guitar.com/tab/x/y-chords-1"), /copy the text/i);
});

test("text without chords is an error", () => {
  assert.throws(() => parseChordSheet("just some words\nand more words"), /No chords/);
});

test("title and settings are explicit, so the open song does not leak in", () => {
  const { name, settings } = read("G C", { title: "  My tune " });
  assert.equal(name, "My tune");
  assert.equal(settings.chordLength, "1m");
  assert.equal(settings.timeSignature, "4/4");
  assert.equal(settings.endChord, "");
  assert.equal(settings.beatStyle, "pop");
  assert.equal(read("Night Road Chords by Some Band\nG").name, "Night Road (Some Band)");
  assert.equal(read("G").name, "Imported chart");
});

test("% inside bar lines repeats the previous bar", () => {
  assert.deepEqual(bars(read("| G | % | D |").model.sections[0]), ["G", "G", "D"]);
});

test("a repeat written after a header repeats the section", () => {
  for (const header of ["[Chorus] x2", "[Chorus] (x2)", "[Chorus 2x]"]) {
    const [chorus] = read(`${header}\nC D`).model.sections;
    assert.equal(chorus.label, "Chorus", header);
    assert.equal(chorus.repeat, 2, header);
  }
});

test("a parenthesised extension before a slash bass does not reject the song", () => {
  assert.deepEqual(bars(read("C(add9)/E G").model.sections[0]), ["Cadd9/E", "G"]);
});

test("slashes, optional chords and notes do not drop the line", () => {
  assert.deepEqual(bars(read("| G / / / | D / / / |").model.sections[0]), ["G", "D"]);
  assert.deepEqual(bars(read("G D (Em)").model.sections[0]), ["G", "D", "Em"]);
  const noted = read("G D Em C (let ring)");
  assert.deepEqual(bars(noted.model.sections[0]), ["G", "D", "Em", "C"]);
  const extra = read("G D Em C softly");
  assert.deepEqual(bars(extra.model.sections[0]), ["G", "D", "Em", "C"]);
  assert.ok(extra.warnings.some((w) => w.includes("softly")));
});

test("a line with only unreadable chords is still reported", () => {
  const { model, warnings } = read("[Verse]\nHm7\nwords\nG6/9\nHello\nC");
  assert.deepEqual(bars(model.sections[0]), ["G69", "C"]);
  assert.ok(warnings.some((w) => w.includes("Hm7")));
  assert.ok(!warnings.some((w) => w.includes("Hello")));
});

test("dashes between chords are not a tab stave", () => {
  assert.deepEqual(bars(read("G -- D -- Em\ne|--0--3h5--|\n|---2--|").model.sections[0]), ["G", "D", "Em"]);
});
