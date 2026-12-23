// Library of saved presets (pure: the store is passed in).
import { normalizeSettings } from "./settings.js";

export const SESSIONS_KEY = "loopTrainerSessions"; // historical key, so existing sessions are not lost

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

// A store is { get(key) → Promise<array|null>, update(key, fn) → Promise }:
// update reads, transforms and writes in one go, so two writes cannot overwrite each other.

/** localStorage store: used when IndexedDB is missing. */
export function localStore(storage) {
  const get = async (key) => {
    try {
      return JSON.parse(storage.getItem(key) || "null");
    } catch (error) {
      console.error("Sessions parse error:", error);
      return null;
    }
  };
  return {
    get,
    update: async (key, change) => storage.setItem(key, JSON.stringify(change(await get(key)))),
  };
}

const asList = (value) => (Array.isArray(value) ? value : []);

export async function readSessions(store) {
  return asList(await store.get(SESSIONS_KEY));
}

async function write(store, change) {
  try {
    await store.update(SESSIONS_KEY, (value) => change(asList(value)));
  } catch (error) {
    if (error?.name !== "QuotaExceededError") throw error;
    throw new Error("Browser storage is full: export or delete some sessions first.");
  }
}

const mergeById = (current, incoming) =>
  [...new Map([...current, ...incoming].map((session) => [session.id, session])).values()];

/** Moves the sessions left in localStorage to the store; the key is removed only once written. */
export async function migrateSessions(storage, store) {
  const legacy = await readSessions(localStore(storage));
  if (legacy.length === 0) return;
  await write(store, (current) => mergeById(current, legacy));
  storage.removeItem(SESSIONS_KEY);
}

export function createSession(name, settings, folder = "") {
  return { ...normalizeSettings(settings), id: newId(), name, savedAt: new Date().toISOString(), ...(folder && { folder }) };
}

export async function addSession(store, name, settings, folder = "") {
  const session = createSession(name, settings, folder);
  await write(store, (current) => [...current, session]);
  return session;
}

/** Adds many sessions in one write: either all get in or none. */
export async function addSessions(store, items) {
  const added = items.map(({ name, settings }) => createSession(name, settings));
  await write(store, (current) => [...current, ...added]);
  return added.length;
}

/** Moves a session into a folder (empty string: no folder). */
export async function setSessionFolder(store, id, folder) {
  const name = String(folder ?? "").trim().slice(0, 40);
  await write(store, (current) => current.map((session) => {
    if (session.id !== id) return session;
    const { folder: _old, ...rest } = session;
    return name ? { ...rest, folder: name } : rest;
  }));
}

export async function deleteSession(store, id) {
  await write(store, (current) => current.filter((session) => session.id !== id));
}

export async function exportSessions(store) {
  return JSON.stringify({ app: "chordaloopa", version: 1, sessions: await readSessions(store) }, null, 2);
}

/** Adds the sessions of an exported file; those with an existing id are replaced. */
export async function importSessions(store, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (_error) {
    throw new Error("The file is not valid JSON.");
  }
  const incoming = Array.isArray(data) ? data : data?.sessions;
  const valid = (incoming || []).filter((item) => item && (typeof item.chart === "string" || typeof item.progression === "string"));
  if (valid.length === 0) throw new Error("No sessions found in this file.");

  const sessions = valid.map((item) => ({
    ...normalizeSettings(item),
    id: String(item.id || newId()),
    name: String(item.name || "Imported"),
    savedAt: String(item.savedAt || new Date().toISOString()),
    ...(item.folder && { folder: String(item.folder).slice(0, 40) }),
  }));
  await write(store, (current) => mergeById(current, sessions));
  return valid.length;
}
