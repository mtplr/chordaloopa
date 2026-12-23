// Setlists: ordered lists of songs (pure: the store is passed in, as for sessions).
// An item is the id of a session or of a built-in song.

export const SETLISTS_KEY = "chordaloopaSetlists";

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const asList = (value) => (Array.isArray(value) ? value : []);

export async function readSetlists(store) {
  return asList(await store.get(SETLISTS_KEY));
}

const write = (store, change) => store.update(SETLISTS_KEY, (value) => change(asList(value)));

export async function createSetlist(store, name) {
  const setlist = { id: newId(), name: String(name).trim() || "Setlist", items: [] };
  await write(store, (current) => [...current, setlist]);
  return setlist;
}

export const renameSetlist = (store, id, name) =>
  write(store, (current) => current.map((s) => (s.id === id ? { ...s, name: String(name).trim() || s.name } : s)));

export const deleteSetlist = (store, id) => write(store, (current) => current.filter((s) => s.id !== id));

/** @returns true if the song was added (false if it was already in the list) */
export async function addToSetlist(store, id, itemId) {
  let added = false;
  await write(store, (current) => current.map((s) => {
    if (s.id !== id || s.items.includes(itemId)) return s;
    added = true;
    return { ...s, items: [...s.items, itemId] };
  }));
  return added;
}

export const removeFromSetlist = (store, id, index) =>
  write(store, (current) => current.map((s) => (s.id === id ? { ...s, items: s.items.filter((_, i) => i !== index) } : s)));

export const moveInSetlist = (store, id, from, to) =>
  write(store, (current) => current.map((s) => {
    if (s.id !== id || from === to || from < 0 || to < 0 || from >= s.items.length || to >= s.items.length) return s;
    const items = [...s.items];
    items.splice(to, 0, items.splice(from, 1)[0]);
    return { ...s, items };
  }));
