import test from "node:test";
import assert from "node:assert/strict";
import { isSilentBar, keyCycleShift, practiceEvent } from "../src/engine/practice.js";
import { encodeWav } from "../src/audio/wav.js";

test("il giro delle quarte tocca tutte le 12 tonalità", () => {
  const classes = new Set(Array.from({ length: 12 }, (_, pass) => (keyCycleShift(pass) + 12) % 12));
  assert.equal(classes.size, 12);
  assert.equal(keyCycleShift(1), 5);
});

test("battute mute: mai nel primo giro, solo sulla parte scelta", () => {
  const silent = Array.from({ length: 200 }, (_, bar) => isSilentBar(1, bar)).filter(Boolean).length;
  assert.ok(silent > 25 && silent < 75, String(silent));
  assert.ok(!isSilentBar(0, 3));
  const bar = Array.from({ length: 50 }, (_, i) => i).find((i) => isSilentBar(2, i));
  const kick = { track: "drums", inst: "kick", time: bar * 4 };
  const chord = { track: "comp", notes: [60], time: bar * 4 };
  assert.equal(practiceEvent(kick, 2, { dropout: "drums" }), null);
  assert.equal(practiceEvent(chord, 2, { dropout: "drums" }), chord);
  assert.equal(practiceEvent(chord, 2, { dropout: "band" }), null);
  assert.deepEqual(practiceEvent(chord, 1, { keyCycle: true }).notes, [65]);
});

test("WAV 16 bit", () => {
  const data = Float32Array.from([0, 1, -1, 2]);
  const bytes = encodeWav({ sampleRate: 44100, numberOfChannels: 2, length: 4, getChannelData: () => data });
  const view = new DataView(bytes.buffer);
  assert.equal(Buffer.from(bytes.slice(0, 4)).toString(), "RIFF");
  assert.equal(Buffer.from(bytes.slice(8, 12)).toString(), "WAVE");
  assert.equal(bytes.length, 44 + 4 * 2 * 2);
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getInt16(44 + 4, true), 32767);
  assert.equal(view.getInt16(44 + 12, true), 32767); // clip
});
