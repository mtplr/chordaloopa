// Libreria dei preset salvati (puro: lo storage è passato come argomento).
import { normalizeSettings } from "./settings.js";

export const SESSIONS_KEY = "loopTrainerSessions"; // chiave storica, per non perdere le sessioni esistenti

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function readSessions(storage) {
  try {
    const sessions = JSON.parse(storage.getItem(SESSIONS_KEY) || "[]");
    return Array.isArray(sessions) ? sessions : [];
  } catch (error) {
    console.error("Sessions parse error:", error);
    return [];
  }
}

function write(storage, sessions) {
  try {
    storage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch (_error) {
    throw new Error("Browser storage is full: export or delete some sessions first.");
  }
}

export function createSession(name, settings) {
  return { ...normalizeSettings(settings), id: newId(), name, savedAt: new Date().toISOString() };
}

export function addSession(storage, name, settings) {
  const session = createSession(name, settings);
  write(storage, [...readSessions(storage), session]);
  return session;
}

/** Aggiunge molte sessioni con una sola scrittura: o entrano tutte o nessuna. */
export function addSessions(storage, items) {
  const added = items.map(({ name, settings }) => createSession(name, settings));
  write(storage, [...readSessions(storage), ...added]);
  return added.length;
}

export function deleteSession(storage, id) {
  write(storage, readSessions(storage).filter((session) => session.id !== id));
}

export function exportSessions(storage) {
  return JSON.stringify({ app: "chordaloopa", version: 1, sessions: readSessions(storage) }, null, 2);
}

/** Aggiunge le sessioni di un file esportato; quelle con id già presente vengono sostituite. */
export function importSessions(storage, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (_error) {
    throw new Error("The file is not valid JSON.");
  }
  const incoming = Array.isArray(data) ? data : data?.sessions;
  const valid = (incoming || []).filter((item) => item && typeof item.progression === "string");
  if (valid.length === 0) throw new Error("No sessions found in this file.");

  const byId = new Map(readSessions(storage).map((session) => [session.id, session]));
  valid.forEach((item) => {
    const session = {
      ...normalizeSettings(item),
      id: String(item.id || newId()),
      name: String(item.name || "Imported"),
      savedAt: String(item.savedAt || new Date().toISOString()),
    };
    byId.set(session.id, session);
  });
  write(storage, [...byId.values()]);
  return valid.length;
}
