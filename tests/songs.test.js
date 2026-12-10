import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_SONGS, songSettings } from "../src/storage/songs.js";
import { parseProgression, rewriteProgression } from "../src/theory/chords.js";
import { cycleQuarters } from "../src/engine/arrangement.js";
import { buildTimeline, exportOptions } from "../src/engine/song.js";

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

test("gli export chiudono sulla tonica, anche senza sezioni", () => {
  const expected = { "Autumn Leaves": "Gm6", "Fly Me to the Moon": "Cmaj7", "Blue Bossa": "Cm7", Summertime: "Am6" };
  BUILTIN_SONGS.forEach((builtin) => {
    const settings = songSettings(builtin);
    assert.equal(settings.endChord, expected[builtin.name]);
    const song = {
      progression: parseProgression(settings.progression),
      sections: settings.sections.map((s) => ({ ...s, progression: parseProgression(s.progression) })),
      endChord: parseProgression(settings.endChord)[0],
      chordLength: "1m", timeSignature: [4, 4], style: settings.beatStyle, bass: true, seed: 1,
    };
    const { events, length } = buildTimeline(song, exportOptions(song, 1));
    const last = events.filter((e) => e.track === "comp" && e.time >= length - 4);
    assert.equal(last.length, 1, builtin.name);
    assert.equal(last[0].dur, 4);
  });
});
