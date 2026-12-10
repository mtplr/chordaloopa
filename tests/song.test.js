import test from "node:test";
import assert from "node:assert/strict";
import { buildTimeline, countInEvents } from "../src/engine/song.js";
import { normalizeSettings, settingsFromQuery, settingsToParams } from "../src/storage/settings.js";
import { parseProgression } from "../src/theory/chords.js";

const base = {
  progression: parseProgression("C G"), chordLength: "1m", timeSignature: [4, 4], style: "rock",
  swingAmount: 62, voicingMode: "auto", transpose: 0, bass: true, intensity: 3, humanize: 0, seed: 1,
};
const sections = [
  { name: "Intro", progression: parseProgression("Am"), repeat: 2, intensity: 1, fill: false },
  { name: "Chorus", progression: parseProgression("F G C"), repeat: 1, intensity: 4, fill: true },
];

test("senza sezioni è il loop semplice", () => {
  const { length, sections: info } = buildTimeline(base);
  assert.equal(length, 8);
  assert.equal(info.length, 1);
});

test("le sezioni si susseguono, con fill e finale", () => {
  const song = { ...base, sections };
  const { events, length, sections: info } = buildTimeline(song);
  assert.equal(length, 20);
  assert.deepEqual(info.map((s) => [s.start, s.end]), [[0, 8], [8, 20]]);
  assert.ok(events.every((e) => e.time >= info[e.sectionIndex].start - 1e-9 && e.time < info[e.sectionIndex].end));
  // fill (tom) solo nell'ultima battuta del ritornello
  assert.ok(events.some((e) => e.inst === "tomhi" && e.time >= 16));
  assert.ok(!events.some((e) => e.inst === "tomhi" && e.time < 16));
  const ended = buildTimeline(song, { cycles: 1, ending: true });
  assert.equal(ended.length, 24);
  assert.ok(ended.events.some((e) => e.inst === "crash" && e.time === 20));
  assert.ok(ended.events.some((e) => e.track === "comp" && e.time === 20 && e.dur === 4));
});

test("una sezione che non riempie la battuta viene completata", () => {
  const { length } = buildTimeline({ ...base, chordLength: "4n", sections: [{ ...sections[1] }] });
  assert.equal(length, 4);
});

test("conteggio", () => {
  assert.equal(countInEvents([6, 8]).length, 6);
  assert.equal(countInEvents([6, 8])[5].time, 2.5);
});

test("le sezioni sopravvivono a link condivisi e dati sporchi", () => {
  const settings = normalizeSettings({ sections: [{ name: "A-B", progression: "| C |", repeat: "99" }, { x: 1 }] });
  assert.equal(settings.sections.length, 1);
  assert.equal(settings.sections[0].repeat, 16);
  const back = settingsFromQuery(`?${settingsToParams(settings)}`, null);
  assert.deepEqual(back.sections, settings.sections);
  assert.deepEqual(settingsFromQuery("?prog=C", { sections: settings.sections }).sections, []);
  assert.deepEqual(normalizeSettings({ sections: "{rotto" }).sections, []);
});
