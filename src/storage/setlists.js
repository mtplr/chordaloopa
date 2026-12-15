// Setlist: elenchi ordinati di brani (puro: lo store è passato come argomento, come per le sessioni).
// Un elemento è l'id di una sessione o di un brano incluso.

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

/** @returns true se il brano è stato aggiunto (false se era già nell'elenco) */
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
