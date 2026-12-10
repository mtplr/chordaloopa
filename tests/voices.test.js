import test from "node:test";
import assert from "node:assert/strict";
import { createVoicePool } from "../src/engine/voices.js";

test("una voce si riusa solo quando è libera", () => {
  let created = 0;
  const pool = createVoicePool(() => (created += 1));
  assert.equal(pool.acquire(0, 2), 1);
  assert.equal(pool.acquire(1, 3), 2); // la prima suona ancora
  assert.equal(pool.acquire(2, 4), 1);
  assert.equal(pool.acquire(2.5, 5), 3);
  assert.equal(pool.size, 3);
});
