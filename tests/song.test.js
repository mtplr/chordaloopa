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

test("le sezioni del vecchio formato diventano una chart, anche da link e dati sporchi", () => {
  const settings = normalizeSettings({ sections: [{ name: "A-B", progression: "| C |", repeat: "99" }, { x: 1 }] });
  assert.match(settings.chart, /^\[A-B x16 int=3\] \| C \|$/);
  assert.equal(settings.sections, undefined);
  const back = settingsFromQuery(`?${settingsToParams(settings)}`, null);
  assert.equal(back.chart, settings.chart);
  // vecchi link: song= in JSON, e il brano salvato nel browser non si eredita
  const link = settingsFromQuery(`?song=${encodeURIComponent(JSON.stringify([{ name: "Verse", progression: "| F |" }]))}`, { chart: "| Z |" });
  assert.match(link.chart, /^\[Verse int=3\] \| F \|$/);
  assert.equal(settingsFromQuery("?bpm=100", { chart: "| G |" }).chart, "| G |");
  assert.equal(normalizeSettings({ sections: "{rotto" }).chart, "| Am | F | G | E |");
});
