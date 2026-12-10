import test from "node:test";
import assert from "node:assert/strict";
import { addSession, deleteSession, exportSessions, importSessions, readSessions } from "../src/storage/sessions.js";
import { settingsFromQuery, settingsToParams, normalizeSettings } from "../src/storage/settings.js";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
};

test("salva, esporta, importa ed elimina", () => {
  const a = memory();
  const saved = addSession(a, "Blues", { progression: "| C7 | F7 |", bpm: "120" });
  const b = memory();
  assert.equal(importSessions(b, exportSessions(a)), 1);
  assert.equal(importSessions(b, exportSessions(a)), 1);
  assert.equal(readSessions(b).length, 1);
  assert.equal(readSessions(b)[0].name, "Blues");
  deleteSession(b, saved.id);
  assert.deepEqual(readSessions(b), []);
  assert.throws(() => importSessions(b, "nope"));
});

test("i link condivisi si rileggono", () => {
  const settings = normalizeSettings({ progression: "| Am | G7 |", bpm: "133", bassNote: false });
  assert.deepEqual(settingsFromQuery(`?${settingsToParams(settings)}`), settings);
  const legacy = settingsFromQuery("?prog=Am-F&tempoChange=none&bassNote=0", null);
  assert.equal(legacy.progression, "| Am | F |");
  assert.equal(legacy.tempoChange, "");
  assert.equal(legacy.bassNote, false);
});
