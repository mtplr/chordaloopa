import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { KIT, pickDrumSample } from "../src/engine/drums.js";

const files = Object.values(KIT).flatMap(({ piece, layers, takes }) =>
  Array.from({ length: layers * takes }, (_, i) => `${piece}-${Math.floor(i / takes) + 1}-${(i % takes) + 1}.wav`));

test("ogni campione del kit esiste ed è in cache offline", () => {
  const worker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  files.forEach((file) => {
    assert.ok(existsSync(new URL(`../vendor/samples/drums-acoustic/${file}`, import.meta.url)), file);
    assert.ok(worker.includes(`vendor/samples/drums-acoustic/${file}`), file);
  });
});

test("velocity sceglie il livello, i take ruotano", () => {
  assert.equal(pickDrumSample(38, 0.1, 0).key, "snare-1-1");
  assert.equal(pickDrumSample(38, 0.7, 1).key, "snare-3-2");
  assert.equal(pickDrumSample(38, 1, 2).key, "snare-4-1");
  assert.equal(pickDrumSample(99, 1, 0), null);
});
