import test from "node:test";
import assert from "node:assert/strict";
import { clickAt, clickInterval, fromSongTempo, normalizeMetronome } from "../src/engine/metronome.js";
import { readToolSettings, writeToolSettings } from "../src/storage/tools.js";

test("accento sul primo movimento, suddivisioni più leggere", () => {
  const settings = { bpm: 120, beats: 3, subdivision: 2, accent: true };
  assert.equal(clickInterval(settings), 0.25);
  const kinds = Array.from({ length: 8 }, (_, i) => clickAt(i, settings));
  assert.deepEqual(kinds.map((c) => c.kind), ["accent", "sub", "beat", "sub", "beat", "sub", "accent", "sub"]);
  assert.deepEqual(kinds.map((c) => c.beat), [0, 0, 1, 1, 2, 2, 0, 0]);
  assert.equal(clickAt(0, { ...settings, accent: false }).kind, "beat");
});

test("valori fuori scala o rovinati tornano nei limiti", () => {
  assert.deepEqual(normalizeMetronome({ bpm: 999, beats: 0, subdivision: 7, accent: "x" }),
    { bpm: 300, beats: 1, subdivision: 1, accent: true });
  assert.equal(normalizeMetronome({}).bpm, 90);
});

test("tempo del brano: in ottavi si battono gli ottavi", () => {
  assert.deepEqual(fromSongTempo(90, [4, 4]), { bpm: 90, beats: 4 });
  assert.deepEqual(fromSongTempo(90, [6, 8]), { bpm: 180, beats: 6 });
});

test("preferenze di tuner e metronomo salvate a parte, tollerando dati rotti", () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(readToolSettings(storage).instrument, "chromatic");
  assert.equal(readToolSettings(storage).metronome, null);
  writeToolSettings(storage, { instrument: "tenor", a4: 442, metronome: { bpm: 60, beats: 4, subdivision: 1, accent: false } });
  assert.equal(readToolSettings(storage).instrument, "tenor");
  assert.equal(readToolSettings(storage).metronome.accent, false);
  map.set("chordaloopaTools", "{rotto");
  assert.equal(readToolSettings(storage).a4, 440);
});
