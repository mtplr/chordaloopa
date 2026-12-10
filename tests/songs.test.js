import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_SONGS, songSettings } from "../src/storage/songs.js";
import { parseProgression, rewriteProgression } from "../src/theory/chords.js";
import { cycleQuarters } from "../src/engine/arrangement.js";
import { buildTimeline } from "../src/engine/song.js";

const BARS = {
  "Autumn Leaves": [8, 16],
  "Fly Me to the Moon": [8, 8, 8, 8],
  "Blue Bossa": [16],
  Summertime: [16],
};

test("ogni brano ha le battute attese, anche nel motore", () => {
  assert.deepEqual(BUILTIN_SONGS.map((s) => s.name), Object.keys(BARS));
  BUILTIN_SONGS.forEach((builtin) => {
    const settings = songSettings(builtin);
    const parts = settings.sections.length ? settings.sections.map((s) => s.progression) : [settings.progression];
    parts.forEach((text, i) => {
      const progression = parseProgression(text);
      const quarters = cycleQuarters({ progression, chordLength: "1m", timeSignature: [4, 4] });
      assert.equal(quarters / 4, BARS[builtin.name][i], `${builtin.name} #${i}`);
      assert.equal(text.split("|").filter((bar) => bar.trim()).length, BARS[builtin.name][i]);
    });
  });
});

test("due accordi nella stessa battuta", () => {
  const progression = parseProgression("| Cmaj7_C7 | F |");
  const song = { progression, chordLength: "1m", timeSignature: [4, 4], style: "swing", bass: true, seed: 1 };
  const chords = buildTimeline(song, { cycles: 1 }).events.filter((e) => e.track === "chord");
  assert.deepEqual(chords.map((e) => [e.time, e.dur]), [[0, 2], [2, 2], [4, 4]]);
  assert.equal(rewriteProgression("| Cmaj7_C7 |", 1), "| C#maj7_C#7 |");
});
