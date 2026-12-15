import test from "node:test";
import assert from "node:assert/strict";
import { parseChart } from "../src/chart/parse.js";
import { serializeChart } from "../src/chart/serialize.js";
import { barMeters, beatLayout, meterBeats, setChordBeats } from "../src/chart/beats.js";

const bar0 = (text) => parseChart(text).sections[0].bars[0];

test("meterBeats", () => {
  assert.equal(meterBeats("4/4"), 4);
  assert.equal(meterBeats("6/8"), 6);
  assert.equal(meterBeats(null), 4);
});

test("beatLayout: durations as shares and beat slots", () => {
  assert.deepEqual(beatLayout(bar0("| C . . F |"), 4).map((l) => l.slots), [3, 1]);
  assert.deepEqual(beatLayout(bar0("| C . . F |"), 4).map((l) => l.share), [0.75, 0.25]);
  assert.deepEqual(beatLayout(bar0("| C G |"), 4).map((l) => l.slots), [2, 2]);
  assert.deepEqual(beatLayout(bar0("| C G |"), 6).map((l) => l.slots), [3, 3]);
  assert.deepEqual(beatLayout(bar0("| C D E |"), 4).map((l) => l.slots), [null, null, null]);
});

test("barMeters: inherits across sections and flags changes", () => {
  const model = parseChart("[A] | C | T3/4 D | E |\n[B] | F | T4/4 G |");
  const meters = barMeters(model, "4/4");
  assert.equal(meters.get("0:0").show, true);
  assert.equal(meters.get("0:1").meter, "3/4");
  assert.equal(meters.get("0:1").show, true);
  assert.equal(meters.get("0:2").show, false);
  assert.equal(meters.get("1:0").meter, "3/4");
  assert.equal(meters.get("1:1").meter, "4/4");
  assert.equal(meters.get("1:1").show, true);
});

test("setChordBeats: limits and round trip", () => {
  const model = parseChart("| C F |");
  assert.equal(setChordBeats(model, { si: 0, bi: 0, ci: 0 }, 1, 4), 2);
  assert.equal(serializeChart(model).includes("C ."), true);
  assert.equal(setChordBeats(model, { si: 0, bi: 0, ci: 1 }, 1, 4), 2);
  assert.equal(setChordBeats(model, { si: 0, bi: 0, ci: 1 }, 1, 4), null);
  assert.equal(setChordBeats(model, { si: 0, bi: 0, ci: 0 }, -1, 4), 1);
  assert.equal(setChordBeats(model, { si: 0, bi: 0, ci: 0 }, -1, 4), null);
  const again = parseChart(serializeChart(model));
  assert.deepEqual(again.sections[0].bars[0].chords.map((c) => c.beats), [1, 2]);
});
