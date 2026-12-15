import test from "node:test";
import assert from "node:assert/strict";
import { KEY_PALETTE, keyColors } from "../src/ui/harmonysummary.js";

const area = (key) => ({ key, from: "0:0:0", to: "0:0:0" });

test("the song key gets the first colour, other keys follow in order", () => {
  const colors = keyColors({ songKey: "C major", areas: [area("G major"), area("C major"), area("E minor")] });
  assert.equal(colors.get("C major"), KEY_PALETTE[0]);
  assert.equal(colors.get("G major"), KEY_PALETTE[1]);
  assert.equal(colors.get("E minor"), KEY_PALETTE[2]);
  assert.equal(new Set(colors.values()).size, 3);
});

test("same input, same colours", () => {
  const result = { songKey: "F major", areas: [area("F major"), area("D minor")] };
  assert.deepEqual([...keyColors(result)], [...keyColors(result)]);
});

test("more keys than colours start over; no analysis gives no colours", () => {
  const keys = Array.from({ length: KEY_PALETTE.length + 1 }, (_x, i) => `K${i} major`);
  const colors = keyColors({ songKey: keys[0], areas: keys.map(area) });
  assert.equal(colors.get(keys.at(-1)), KEY_PALETTE[0]);
  assert.equal(keyColors({ songKey: null, areas: [] }).size, 0);
  assert.equal(keyColors(null).size, 0);
});
