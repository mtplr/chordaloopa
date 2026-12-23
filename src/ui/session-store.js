// Where sessions live: IndexedDB (holds large libraries), with localStorage as a fallback.
import { localStore, migrateSessions } from "../storage/sessions.js";

const DB_NAME = "chordaloopa";
const TABLE = "kv";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Database blocked by another tab."));
  });
}

// The promise resolves only once the transaction ends: running out of space arrives as "abort".
function transaction(db, mode, work) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE, mode);
    let result;
    let failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error("Could not save your sessions."));
    work(tx.objectStore(TABLE), (value) => { result = value; }, (error) => { failure = error; tx.abort(); });
  });
}

const databaseStore = (db) => ({
  get: (key) => transaction(db, "readonly", (table, done) => {
    const request = table.get(key);
    request.onsuccess = () => done(request.result ?? null);
  }),
  update: (key, change) => transaction(db, "readwrite", (table, _done, abort) => {
    const request = table.get(key);
    request.onsuccess = () => {
      try {
        table.put(change(request.result ?? null), key);
      } catch (error) {
        abort(error);
      }
    };
  }),
});

export async function openSessionStore() {
  try {
    const store = databaseStore(await openDatabase());
    await migrateSessions(localStorage, store);
    return store;
  } catch (error) {
    console.warn("IndexedDB unavailable, using localStorage:", error);
    return localStore(localStorage);
  }
}
