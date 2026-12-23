// Pannello "Library": salva, carica, duplica, elimina, importa ed esporta i preset.
import { addSession, addSessions, deleteSession, exportSessions, importSessions, readSessions, setSessionFolder } from "../storage/sessions.js";
import { BUILTIN_SONGS, songSettings } from "../storage/songs.js";
import { exportIReal, parseIReal } from "../storage/ireal.js";
import { parseChordSheet } from "../storage/chordsheet.js";
import { copyText } from "./clipboard.js";
import { initSetlists } from "./setlists.js";
import { getStyle } from "../styles/index.js";
import { openSessionStore } from "./session-store.js";
import { toast } from "./toast.js";

/** Le prime battute di una chart, su una riga. */
const summary = (chart) => String(chart ?? "").replace(/\s+/g, " ").slice(0, 70);

function button(label, className, onClick) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
}

export function initLibrary({ getSettings, loadSettings, download, playSetlist, printEntries }) {
  const dialog = document.getElementById("library");
  const list = document.getElementById("libraryList");
  const name = document.getElementById("sessionName");
  const file = document.getElementById("libraryFile");
  const songList = document.getElementById("songList");
  const search = document.getElementById("sessionSearch");
  const irealFile = document.getElementById("irealFile");
  const irealLink = document.getElementById("irealLink");
  const importNotes = document.getElementById("importNotes");
  const sheetTitle = document.getElementById("sheetTitle");
  const sheetText = document.getElementById("sheetText");
  const folderFilter = document.getElementById("folderFilter");

  const opened = openSessionStore();

  const resolve = (id) => {
    const builtin = BUILTIN_SONGS.find((item) => item.id === id);
    if (builtin) return { name: builtin.name, settings: songSettings(builtin, getSettings()) };
    const session = (saved ?? []).find((item) => item.id === id);
    return session ? { name: session.name, settings: session } : null;
  };
  const setlists = initSetlists({ store: opened, resolve, play: playSetlist, print: printEntries });
  let saved = null; // null finché non è caricata; copia in memoria: la ricerca non rilegge lo store a ogni tasto

  const fail = (error) => toast(error.message, { error: true, duration: 5000 });

  async function refresh() {
    saved = await readSessions(await opened);
    render();
    await setlists.refresh();
  }

  // Dopo un import grosso chiede al browser di non cancellare i dati se lo spazio scarseggia.
  const keepData = () => navigator.storage?.persist?.().catch(() => {});

  /** Shared by the iReal Pro and the chord sheet imports; `parse` returns {songs, warnings}. */
  async function importSongs(parse, source, clearInputs) {
    try {
      const { songs, warnings } = parse();
      const current = getSettings();
      const count = await addSessions(await opened, songs.map((item) => ({ name: item.name, settings: songSettings(item, current) })));
      clearInputs();
      search.value = "";
      await refresh();
      keepData();
      importNotes.textContent = warnings.length ? `Check by ear: ${warnings.join("; ")}.` : "";
      toast(`Imported ${count} song${count === 1 ? "" : "s"} from ${source} ✓`);
    } catch (error) {
      fail(error);
    }
  }

  const importIReal = (text) => importSongs(() => parseIReal(text), "iReal Pro", () => { irealLink.value = ""; });

  function row(title, meta, buttons) {
    const item = document.createElement("li");
    const heading = document.createElement("strong");
    heading.textContent = title;
    const small = document.createElement("small");
    small.textContent = meta;
    const actions = document.createElement("div");
    actions.className = "library-actions";
    actions.append(...buttons);
    item.append(heading, small, actions);
    return item;
  }

  function load(settings, label) {
    loadSettings({ ...settings, name: label });
    dialog.close();
  }

  function renderSongs() {
    songList.replaceChildren(...BUILTIN_SONGS.map((builtin) => {
      const { beatStyle, bpm } = builtin.settings;
      return row(builtin.name, `${builtin.info} · ${bpm} BPM · ${getStyle(beatStyle).name}`, [
        button("Load", "small-btn", () => load(songSettings(builtin, getSettings()), builtin.name)),
        button("Add to setlist", "secondary small-btn", () => void setlists.add(builtin.id, builtin.name)),
        button("Copy to my sessions", "secondary small-btn", async () => {
          try {
            await addSession(await opened, builtin.name, songSettings(builtin, getSettings()));
            await refresh();
            toast(`Copied “${builtin.name}” to my sessions ✓`);
          } catch (error) {
            fail(error);
          }
        }),
      ]);
    }));
  }

  function render() {
    const all = [...(saved ?? [])]
      .sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base", numeric: true }));
    const query = search.value.trim().toLowerCase();
    const folders = [...new Set(all.map((session) => session.folder).filter(Boolean))].sort();
    const chosen = folders.includes(folderFilter.value) || ["", "__none"].includes(folderFilter.value) ? folderFilter.value : "";
    folderFilter.replaceChildren(new Option("All folders", ""), ...(folders.length ? [new Option("No folder", "__none")] : []),
      ...folders.map((folder) => new Option(`📁 ${folder}`, folder)));
    folderFilter.value = chosen;
    folderFilter.hidden = folders.length === 0;
    const sessions = all.filter((session) => String(session.name).toLowerCase().includes(query)
      && (!chosen || (chosen === "__none" ? !session.folder : session.folder === chosen)));
    search.hidden = all.length < 6 && !query;
    list.innerHTML = "";
    if (sessions.length === 0) {
      const empty = document.createElement("li");
      empty.className = "library-empty";
      empty.textContent = !saved ? "Loading…" : all.length ? "No session matches your search." : "No saved sessions yet.";
      list.appendChild(empty);
    }
    sessions.forEach((session) => {
      list.appendChild(row(session.name, `${session.folder ? `📁 ${session.folder} · ` : ""}${summary(session.chart)} · ${session.bpm} BPM · ${session.beatStyle}`, [
        button("Load", "small-btn", () => load(session, session.name)),
        button("Add to setlist", "secondary small-btn", () => void setlists.add(session.id, session.name)),
        button("Folder…", "secondary small-btn", async () => {
          const next = window.prompt("Folder name (empty to remove)", session.folder ?? "");
          if (next === null) return;
          try {
            await setSessionFolder(await opened, session.id, next);
            await refresh();
            toast(next.trim() ? `Moved “${session.name}” to ${next.trim()} ✓` : `Removed “${session.name}” from its folder ✓`);
          } catch (error) {
            fail(error);
          }
        }),
        button("Duplicate", "secondary small-btn", async () => {
          try {
            await addSession(await opened, `${session.name} (copy)`, session, session.folder);
            await refresh();
            toast(`Duplicated “${session.name}”`);
          } catch (error) {
            fail(error);
          }
        }),
        button("iReal link", "secondary small-btn", async () => {
          try {
            await copyText(exportIReal({ ...session }));
            toast(`iReal Pro link for “${session.name}” copied ✓`);
          } catch (error) {
            fail(error);
          }
        }),
        button("Delete", "secondary small-btn", async () => {
          if (!window.confirm(`Delete “${session.name}”?`)) return;
          try {
            await deleteSession(await opened, session.id);
            await refresh();
            toast(`Deleted “${session.name}”`);
          } catch (error) {
            fail(error);
          }
        }),
      ]));
    });
  }

  function open() {
    search.value = "";
    importNotes.textContent = "";
    renderSongs();
    render();
    dialog.showModal();
    refresh().catch(fail);
  }

  document.getElementById("libraryBtn").addEventListener("click", open);
  document.getElementById("libraryClose").addEventListener("click", () => dialog.close());
  document.getElementById("sessionForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const label = name.value.trim();
    if (!label) {
      name.focus();
      toast("Please enter a session name.", { error: true });
      return;
    }
    try {
      await addSession(await opened, label, getSettings(), ["", "__none"].includes(folderFilter.value) ? "" : folderFilter.value);
      name.value = "";
      await refresh();
      toast(`Saved “${label}” ✓`);
    } catch (error) {
      fail(error);
    }
  });
  search.addEventListener("input", render);
  folderFilter.addEventListener("change", render);
  document.getElementById("irealImport").addEventListener("click", () => irealFile.click());
  irealFile.addEventListener("change", async () => {
    const [selected] = irealFile.files;
    irealFile.value = "";
    if (selected) importIReal(await selected.text());
  });
  document.getElementById("irealForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (irealLink.value.trim()) importIReal(irealLink.value);
    else irealLink.focus();
  });
  document.getElementById("sheetForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!sheetText.value.trim()) {
      sheetText.focus();
      return;
    }
    void importSongs(() => parseChordSheet(sheetText.value, { title: sheetTitle.value }), "the chord sheet", () => {
      sheetText.value = "";
      sheetTitle.value = "";
    });
  });
  document.getElementById("libraryExport").addEventListener("click", async () => {
    try {
      const text = await exportSessions(await opened);
      download(new Blob([text], { type: "application/json" }), "chordaloopa-sessions.json");
      toast("Library exported ✓");
    } catch (error) {
      fail(error);
    }
  });
  document.getElementById("libraryImport").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const [selected] = file.files;
    file.value = "";
    if (!selected) return;
    try {
      const count = await importSessions(await opened, await selected.text());
      await refresh();
      keepData();
      toast(`Imported ${count} session${count === 1 ? "" : "s"} ✓`);
    } catch (error) {
      fail(error);
    }
  });

  if (window.location.hash === "#library") open();
}
