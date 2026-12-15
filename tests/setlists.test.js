import test from "node:test";
import assert from "node:assert/strict";
import { localStore, addSession, readSessions, setSessionFolder, exportSessions, importSessions } from "../src/storage/sessions.js";
import {
  addToSetlist, createSetlist, deleteSetlist, moveInSetlist, readSetlists, removeFromSetlist, renameSetlist,
} from "../src/storage/setlists.js";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
};

test("setlist: crea, aggiunge senza doppioni, riordina, rimuove, rinomina, elimina", async () => {
  const store = localStore(memory());
  const { id } = await createSetlist(store, "  Sabato  ");
  assert.equal((await readSetlists(store))[0].name, "Sabato");
  assert.equal(await addToSetlist(store, id, "a"), true);
  assert.equal(await addToSetlist(store, id, "a"), false);
  await addToSetlist(store, id, "b");
  await addToSetlist(store, id, "c");
  await moveInSetlist(store, id, 2, 0);
  assert.deepEqual((await readSetlists(store))[0].items, ["c", "a", "b"]);
  await moveInSetlist(store, id, 0, 9); // fuori intervallo: niente
  assert.deepEqual((await readSetlists(store))[0].items, ["c", "a", "b"]);
  await removeFromSetlist(store, id, 1);
  assert.deepEqual((await readSetlists(store))[0].items, ["c", "b"]);
  await renameSetlist(store, id, "Domenica");
  assert.equal((await readSetlists(store))[0].name, "Domenica");
  await deleteSetlist(store, id);
  assert.deepEqual(await readSetlists(store), []);
});

test("le cartelle delle sessioni si salvano, si cambiano e passano per export e import", async () => {
  const a = localStore(memory());
  const session = await addSession(a, "Blues", { chart: "| C7 |" }, "Jazz");
  assert.equal((await readSessions(a))[0].folder, "Jazz");
  await setSessionFolder(a, session.id, "  Blues  ");
  assert.equal((await readSessions(a))[0].folder, "Blues");
  const b = localStore(memory());
  await importSessions(b, await exportSessions(a));
  assert.equal((await readSessions(b))[0].folder, "Blues");
  await setSessionFolder(a, session.id, "");
  assert.equal("folder" in (await readSessions(a))[0], false);
});
