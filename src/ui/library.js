// Pannello "Library": salva, carica, duplica, elimina, importa ed esporta i preset.
import { addSession, deleteSession, exportSessions, importSessions, readSessions } from "../storage/sessions.js";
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
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = session.name;
      const meta = document.createElement("small");
      meta.textContent = `${session.progression} · ${session.bpm} BPM · ${session.beatStyle}`;
      const actions = document.createElement("div");
      actions.className = "library-actions";
      actions.append(
        button("Load", "small-btn", () => {
          loadSettings(session);
          dialog.close();
          toast(`Loaded “${session.name}”`);
        }),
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
      );
      item.append(title, meta, actions);
      list.appendChild(item);
    });
  }

  function open() {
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
