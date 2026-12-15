// Setlist nella Library: crea, riordina, suona di seguito, stampa.
import {
  addToSetlist, createSetlist, deleteSetlist, moveInSetlist, readSetlists, removeFromSetlist, renameSetlist,
} from "../storage/setlists.js";
import { toast } from "./toast.js";

function button(label, className, onClick, title = "") {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.textContent = label;
  if (title) element.title = title;
  element.addEventListener("click", onClick);
  return element;
}

/**
 * @param options.store promessa dello store
 * @param options.resolve (id) → {name, settings} | null
 * @param options.play (name, [{name, settings}]) suona di seguito
 * @param options.print ([{name, settings}]) stampa una pagina per brano
 */
export function initSetlists({ store, resolve, play, print }) {
  const list = document.getElementById("setlistList");
  const form = document.getElementById("setlistForm");
  const nameInput = document.getElementById("setlistName");
  const target = document.getElementById("setlistTarget");
  let setlists = [];
  let expanded = null;

  const fail = (error) => toast(error.message, { error: true, duration: 5000 });

  async function refresh() {
    setlists = await readSetlists(await store);
    render();
  }

  const entries = (setlist) => setlist.items.map((id) => ({ id, ...(resolve(id) ?? { name: "(missing song)", settings: null }) }));

  function render() {
    const keep = target.value;
    target.replaceChildren(...setlists.map((setlist) => new Option(setlist.name, setlist.id)));
    if (setlists.some((s) => s.id === keep)) target.value = keep;
    target.parentElement.hidden = setlists.length === 0;
    list.replaceChildren(...setlists.map((setlist) => {
      const item = document.createElement("li");
      item.className = "setlist";
      const head = document.createElement("div");
      head.className = "setlist-head";
      const title = document.createElement("strong");
      title.textContent = `${setlist.name} · ${setlist.items.length} song${setlist.items.length === 1 ? "" : "s"}`;
      const actions = document.createElement("div");
      actions.className = "library-actions";
      const songs = entries(setlist).filter((entry) => entry.settings);
      actions.append(
        button("Play all", "small-btn", () => {
          if (!songs.length) return toast("This setlist is empty.", { error: true });
          play(setlist.name, songs);
        }, "Play every song in order, each for the number of choruses set in Groove"),
        button(expanded === setlist.id ? "Close" : "Open", "secondary small-btn", () => {
          expanded = expanded === setlist.id ? null : setlist.id;
          render();
        }),
        button("Print", "secondary small-btn", () => {
          if (!songs.length) return toast("This setlist is empty.", { error: true });
          print(songs);
        }, "Print or save as PDF, one page per song"),
        button("Rename", "secondary small-btn", async () => {
          const next = window.prompt("Setlist name", setlist.name);
          if (!next?.trim()) return;
          try {
            await renameSetlist(await store, setlist.id, next);
            await refresh();
            toast(`Renamed to “${next.trim()}” ✓`);
          } catch (error) {
            fail(error);
          }
        }),
        button("Delete", "secondary small-btn", async () => {
          if (!window.confirm(`Delete the setlist “${setlist.name}”? Your songs stay in the library.`)) return;
          try {
            await deleteSetlist(await store, setlist.id);
            if (expanded === setlist.id) expanded = null;
            await refresh();
            toast(`Deleted “${setlist.name}”`);
          } catch (error) {
            fail(error);
          }
        }),
      );
      head.append(title, actions);
      item.append(head);
      if (expanded === setlist.id) item.append(renderItems(setlist));
      return item;
    }));
  }

  function renderItems(setlist) {
    const ol = document.createElement("ol");
    ol.className = "setlist-items";
    if (!setlist.items.length) {
      ol.append(Object.assign(document.createElement("li"), { className: "library-empty", textContent: "Empty: use “Add to setlist” on a song." }));
    }
    entries(setlist).forEach((entry, index) => {
      const li = document.createElement("li");
      li.draggable = true;
      li.dataset.index = String(index);
      li.append(Object.assign(document.createElement("span"), { textContent: entry.name }));
      const actions = document.createElement("span");
      actions.className = "library-actions";
      const move = (delta) => async () => {
        try {
          await moveInSetlist(await store, setlist.id, index, index + delta);
          await refresh();
        } catch (error) {
          fail(error);
        }
      };
      const up = button("↑", "secondary small-btn", move(-1), "Move up");
      const down = button("↓", "secondary small-btn", move(1), "Move down");
      up.disabled = index === 0;
      down.disabled = index === setlist.items.length - 1;
      actions.append(up, down, button("Remove", "secondary small-btn", async () => {
        try {
          await removeFromSetlist(await store, setlist.id, index);
          await refresh();
          toast(`Removed “${entry.name}” from the setlist`);
        } catch (error) {
          fail(error);
        }
      }));
      li.append(actions);
      li.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", String(index));
        event.dataTransfer.effectAllowed = "move";
      });
      li.addEventListener("dragover", (event) => event.preventDefault());
      li.addEventListener("drop", async (event) => {
        event.preventDefault();
        const from = Number(event.dataTransfer.getData("text/plain"));
        if (Number.isNaN(from) || from === index) return;
        try {
          await moveInSetlist(await store, setlist.id, from, index);
          await refresh();
          toast("Song moved ✓");
        } catch (error) {
          fail(error);
        }
      });
      ol.append(li);
    });
    return ol;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      toast("Please enter a setlist name.", { error: true });
      return;
    }
    try {
      const created = await createSetlist(await store, name);
      nameInput.value = "";
      expanded = created.id;
      await refresh();
      target.value = created.id;
      toast(`Setlist “${name}” created ✓`);
    } catch (error) {
      fail(error);
    }
  });

  return {
    refresh: () => refresh().catch(fail),
    /** Aggiunge un brano alla setlist scelta nel menu. */
    async add(itemId, name) {
      if (!target.value) return toast("Create a setlist first.", { error: true });
      try {
        const added = await addToSetlist(await store, target.value, itemId);
        await refresh();
        const setlist = setlists.find((s) => s.id === target.value);
        toast(added ? `Added “${name}” to ${setlist?.name} ✓` : `“${name}” is already in ${setlist?.name}.`, { error: !added });
      } catch (error) {
        fail(error);
      }
    },
  };
}
