// Pannello "Library": salva, carica, duplica, elimina, importa ed esporta i preset.
import { addSession, addSessions, deleteSession, exportSessions, importSessions, readSessions } from "../storage/sessions.js";
import { BUILTIN_SONGS, songSettings } from "../storage/songs.js";
import { parseIReal } from "../storage/ireal.js";
import { getStyle } from "../styles/index.js";
import { toast } from "./toast.js";

function button(label, className, onClick) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
}

export function initLibrary({ getSettings, loadSettings, download }) {
  const dialog = document.getElementById("library");
  const list = document.getElementById("libraryList");
  const name = document.getElementById("sessionName");
  const file = document.getElementById("libraryFile");
  const songList = document.getElementById("songList");
  const search = document.getElementById("sessionSearch");
  const irealFile = document.getElementById("irealFile");
  const irealLink = document.getElementById("irealLink");
  const irealNotes = document.getElementById("irealNotes");

  function importIReal(text) {
    try {
      const { songs, warnings } = parseIReal(text);
      const current = getSettings();
      const count = addSessions(localStorage, songs.map((item) => ({ name: item.name, settings: songSettings(item, current) })));
      irealLink.value = "";
      search.value = "";
      render();
      irealNotes.textContent = warnings.length ? `Check by ear: ${warnings.join("; ")}.` : "";
      toast(`Imported ${count} song${count === 1 ? "" : "s"} from iReal Pro ✓`);
    } catch (error) {
      toast(error.message, { error: true, duration: 5000 });
    }
  }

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
    toast(`Loaded “${label}”`);
  }

  function renderSongs() {
    songList.replaceChildren(...BUILTIN_SONGS.map((builtin) => {
      const { beatStyle, bpm } = builtin.settings;
      return row(builtin.name, `${builtin.info} · ${bpm} BPM · ${getStyle(beatStyle).name}`, [
        button("Load", "small-btn", () => load(songSettings(builtin, getSettings()), builtin.name)),
        button("Copy to my sessions", "secondary small-btn", () => {
          addSession(localStorage, builtin.name, songSettings(builtin, getSettings()));
          render();
          toast(`Copied “${builtin.name}” to my sessions ✓`);
        }),
      ]);
    }));
  }

  function render() {
    const all = readSessions(localStorage)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base", numeric: true }));
    const query = search.value.trim().toLowerCase();
    const sessions = all.filter((session) => String(session.name).toLowerCase().includes(query));
    search.hidden = all.length < 6 && !query;
    list.innerHTML = "";
    if (sessions.length === 0) {
      const empty = document.createElement("li");
      empty.className = "library-empty";
      empty.textContent = all.length ? "No session matches your search." : "No saved sessions yet.";
      list.appendChild(empty);
    }
    sessions.forEach((session) => {
      list.appendChild(row(session.name, `${session.progression} · ${session.bpm} BPM · ${session.beatStyle}`, [
        button("Load", "small-btn", () => load(session, session.name)),
        button("Duplicate", "secondary small-btn", () => {
          addSession(localStorage, `${session.name} (copy)`, session);
          render();
          toast(`Duplicated “${session.name}”`);
        }),
        button("Delete", "secondary small-btn", () => {
          if (!window.confirm(`Delete “${session.name}”?`)) return;
          deleteSession(localStorage, session.id);
          render();
          toast(`Deleted “${session.name}”`);
        }),
      ]));
    });
  }

  function open() {
    search.value = "";
    irealNotes.textContent = "";
    renderSongs();
    render();
    dialog.showModal();
  }

  document.getElementById("libraryBtn").addEventListener("click", open);
  document.getElementById("libraryClose").addEventListener("click", () => dialog.close());
  document.getElementById("sessionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const label = name.value.trim();
    if (!label) {
      name.focus();
      toast("Please enter a session name.", { error: true });
      return;
    }
    addSession(localStorage, label, getSettings());
    name.value = "";
    render();
    toast(`Saved “${label}” ✓`);
  });
  search.addEventListener("input", render);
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
  document.getElementById("libraryExport").addEventListener("click", () => {
    download(new Blob([exportSessions(localStorage)], { type: "application/json" }), "chordaloopa-sessions.json");
    toast("Library exported ✓");
  });
  document.getElementById("libraryImport").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const [selected] = file.files;
    file.value = "";
    if (!selected) return;
    try {
      const count = importSessions(localStorage, await selected.text());
      render();
      toast(`Imported ${count} session${count === 1 ? "" : "s"} ✓`);
    } catch (error) {
      toast(error.message, { error: true, duration: 4000 });
    }
  });

  if (window.location.hash === "#library") open();
}
