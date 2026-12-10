// Pannello "Library": salva, carica, duplica, elimina, importa ed esporta i preset.
import { addSession, deleteSession, exportSessions, importSessions, readSessions } from "../storage/sessions.js";
import { BUILTIN_SONGS, songSettings } from "../storage/songs.js";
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
    const sessions = readSessions(localStorage)
      .sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
    list.innerHTML = "";
    if (sessions.length === 0) {
      const empty = document.createElement("li");
      empty.className = "library-empty";
      empty.textContent = "No saved sessions yet.";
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
