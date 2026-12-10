import test from "node:test";
import assert from "node:assert/strict";
import { buildEvents, chordQuarters, cycleQuarters, loopQuarters } from "../src/engine/arrangement.js";
import { parseProgression } from "../src/theory/chords.js";
import { createMidiFile, encodeVariableLength } from "../src/midi/smf.js";

const song = (overrides = {}) => ({
  progression: parseProgression("| Am9 | G6 | Fmaj7 | E7 |"),
  chordLength: "1m", timeSignature: [4, 4], style: "rock", swingAmount: "62",
  voicingMode: "closed", transpose: 0, bass: true, seed: 1234, ...overrides,
});

test("durate", () => {
  assert.equal(chordQuarters("1m", [6, 8]), 3);
  assert.equal(chordQuarters("2n", [4, 4]), 2);
  assert.equal(cycleQuarters(song()), 16);
  const odd = song({ progression: parseProgression("C F G"), chordLength: "4n" });
  assert.equal(loopQuarters(odd), 12);
});

test("eventi deterministici, ordinati e dentro il loop", () => {
  for (const style of ["rock", "pop", "swing", "metronome"]) {
    for (const timeSignature of [[4, 4], [3, 4], [5, 4], [7, 8], [1, 4]]) {
      const input = song({ style, timeSignature });
      const events = buildEvents(input);
      assert.deepEqual(events, buildEvents(input));
      assert.ok(events.some((e) => e.track === "drums"), `${style} ${timeSignature}`);
      events.forEach((e, i) => {
        assert.ok(e.time >= 0 && e.time + e.dur <= cycleQuarters(input) + 1e-9);
        assert.ok(i === 0 || e.time >= events[i - 1].time);
      });
    }
  }
});

test("basso disattivabile", () => {
  assert.ok(!buildEvents(song({ bass: false })).some((e) => e.track === "bass"));
});

test("file MIDI", () => {
  assert.deepEqual(encodeVariableLength(0), [0]);
  assert.deepEqual(encodeVariableLength(480), [0x83, 0x60]);
  const bytes = createMidiFile({ events: buildEvents(song()), bpm: 120, timeSignature: [4, 4] });
  const text = Buffer.from(bytes).toString("latin1");
  assert.equal(text.slice(0, 4), "MThd");
  assert.equal(bytes[11], 4); // meta, chords, bass, drums
  assert.equal(text.split("MTrk").length - 1, 4);
});
