import test from "node:test";
import assert from "node:assert/strict";
import { createVoicePool } from "../src/engine/voices.js";

test("a voice is reused only when free", () => {
  let created = 0;
  const pool = createVoicePool(() => (created += 1));
  assert.equal(pool.acquire(0, 2), 1);
  assert.equal(pool.acquire(1, 3), 2); // the first one is still sounding
  assert.equal(pool.acquire(2, 4), 1);
  assert.equal(pool.acquire(2.5, 5), 3);
  assert.equal(pool.size, 3);
});
