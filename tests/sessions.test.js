import test from "node:test";
import assert from "node:assert/strict";
import { addSession, addSessions, deleteSession, exportSessions, importSessions, localStore, migrateSessions, readSessions, SESSIONS_KEY } from "../src/storage/sessions.js";
import { settingsFromQuery, settingsToParams, normalizeSettings } from "../src/storage/settings.js";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
};
const memoryStore = () => localStore(memory());

test("salva, esporta, importa ed elimina", async () => {
  const a = memoryStore();
  const saved = await addSession(a, "Blues", { progression: "| C7 | F7 |", bpm: "120" });
  const b = memoryStore();
  assert.equal(await importSessions(b, await exportSessions(a)), 1);
  assert.equal(await importSessions(b, await exportSessions(a)), 1);
  assert.equal((await readSessions(b)).length, 1);
  assert.equal((await readSessions(b))[0].name, "Blues");
  await deleteSession(b, saved.id);
  assert.deepEqual(await readSessions(b), []);
  await assert.rejects(importSessions(b, "nope"));
});

test("spazio esaurito: non entra nessuna sessione e il messaggio lo dice", async () => {
  const storage = memory();
  const store = localStore(storage);
  await addSession(store, "Prima", { progression: "| C |" });
  storage.setItem = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  const items = [{ name: "A", settings: { progression: "| F |" } }, { name: "B", settings: { progression: "| G |" } }];
  await assert.rejects(addSessions(store, items), /storage is full/);
  assert.deepEqual((await readSessions(store)).map((s) => s.name), ["Prima"]);
});

test("le vecchie sessioni passano nel nuovo store e la chiave storica sparisce", async () => {
  const legacy = memory();
  await addSession(localStore(legacy), "Vecchia", { progression: "| C |" });
  const store = memoryStore();
  await addSession(store, "Nuova", { progression: "| F |" });
  await migrateSessions(legacy, store);
  await migrateSessions(legacy, store);
  assert.deepEqual((await readSessions(store)).map((s) => s.name).sort(), ["Nuova", "Vecchia"]);
  assert.equal(legacy.getItem(SESSIONS_KEY), null);
});

test("se la migrazione fallisce la chiave storica resta", async () => {
  const legacy = memory();
  await addSession(localStore(legacy), "Vecchia", { progression: "| C |" });
  const broken = { get: async () => null, update: async () => { throw new Error("boom"); } };
  await assert.rejects(migrateSessions(legacy, broken));
  assert.notEqual(legacy.getItem(SESSIONS_KEY), null);
});

test("i link condivisi si rileggono", () => {
  const settings = normalizeSettings({ progression: "| Am | G7 |", bpm: "133", bassNote: false, formRepeats: "3", playTranspose: "-2" });
  assert.equal(settings.chart, "| Am | G7 |");
  assert.deepEqual(settingsFromQuery(`?${settingsToParams(settings)}`), settings);
  const legacy = settingsFromQuery("?prog=Am-F&tempoChange=none&bassNote=0", null);
  assert.equal(legacy.chart, "| Am | F |");
  assert.equal(legacy.tempoChange, "");
  assert.equal(legacy.bassNote, false);
});
