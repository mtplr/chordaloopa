// Editor della chart in griglia: selezione, trascinamento di battute e sezioni, tavolozza, annulla/ripeti.
// Il testo resta la fonte di verità: ogni azione rilegge il testo, modifica il modello e lo riscrive.
import { parseChart } from "../chart/parse.js";
import { barText, serializeChart } from "../chart/serialize.js";
import {
  applyPalette, copyBars, deleteBars, editBarText, insertBar, moveBars, moveSection, PALETTE, setBarChords,
} from "../chart/edit.js";
import { romanToChord, usesFlats } from "../generator/roman.js";
import { barMeters, setChordBeats } from "../chart/beats.js";
import { toast } from "./toast.js";

const MAX_HISTORY = 100;
const DRAG_THRESHOLD = 6;
const same = (a, b) => a.si === b.si && a.bi === b.bi;

function create(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/**
 * @param options.grid contenitore della griglia
 * @param options.textarea il testo della chart
 * @param options.panel il pannello con tavolozza e pulsanti
 * @param options.onChange chiamata dopo ogni modifica scritta nel testo
 * @param options.getKey "C major" → accordi della tonalità nella tavolozza
 * @param options.onSelect chiamata quando cambia la selezione
 */
export function initChartEditor({ grid, textarea, panel, onChange, getKey, getMeter, onSelect, onPick }) {
  const undoStack = [];
  const redoStack = [];
  let editing = false;
  let selection = [];
  let anchor = null;
  let copyMode = false;
  let pickedCi = null;

  const buttons = {};
  panel.querySelectorAll("[data-action]").forEach((button) => { buttons[button.dataset.action] = button; });
  const palette = panel.querySelector(".palette");
  const chips = panel.querySelector(".chord-chips");

  function updateButtons() {
    if (buttons.undo) buttons.undo.disabled = undoStack.length === 0;
    if (buttons.redo) buttons.redo.disabled = redoStack.length === 0;
    ["duplicate", "delete", "beatLess", "beatMore"].forEach((name) => { if (buttons[name]) buttons[name].disabled = selection.length === 0; });
    if (buttons.copy) {
      buttons.copy.classList.toggle("active", copyMode);
      buttons.copy.textContent = copyMode ? "Copy: on" : "Copy: off";
    }
  }

  function paintSelection() {
    const keys = new Set(selection.map(({ si, bi }) => `${si}:${bi}`));
    grid.querySelectorAll(".bar").forEach((bar) => {
      bar.classList.toggle("selected", keys.has(`${bar.dataset.si}:${bar.dataset.bi}`));
    });
    grid.querySelectorAll(".cell.picked").forEach((cell) => cell.classList.remove("picked"));
    const last = selection.at(-1);
    if (pickedCi != null && last) {
      const bar = grid.querySelector(`.bar[data-si="${last.si}"][data-bi="${last.bi}"]`);
      bar?.querySelector(`.cell[data-ci="${pickedCi}"]`)?.classList.add("picked");
    }
    updateButtons();
    onSelect?.(selection);
  }

  function select(positions) {
    pickedCi = null;
    selection = positions;
    paintSelection();
  }

  function readModel() {
    const model = parseChart(textarea.value);
    if (model.errors.length) {
      toast("Fix the errors in the chart text first.", { error: true });
      return null;
    }
    return model;
  }

  function remember(text) {
    if (undoStack.at(-1) === text) return;
    undoStack.push(text);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    updateButtons();
  }

  /** Esegue una modifica: `change(model)` ritorna la nuova selezione (o null se non ha fatto nulla). */
  function commit(change, message) {
    const model = readModel();
    if (!model) return false;
    const before = textarea.value;
    const next = change(model);
    if (next === null || next === false) return false;
    const text = serializeChart(model);
    if (text === before.trim()) {
      select(next ?? selection);
      return false;
    }
    remember(before);
    textarea.value = text;
    onChange();
    select(next ?? []);
    if (message) toast(message);
    return true;
  }

  function undo() {
    const previous = undoStack.pop();
    if (previous === undefined) return;
    redoStack.push(textarea.value);
    textarea.value = previous;
    onChange();
    select([]);
    toast("Undone ✓");
  }

  function redo() {
    const next = redoStack.pop();
    if (next === undefined) return;
    undoStack.push(textarea.value);
    textarea.value = next;
    onChange();
    select([]);
    toast("Redone ✓");
  }

  const bars = () => [...grid.querySelectorAll(".bar:not(.shadow)")].map((node) => ({ si: Number(node.dataset.si), bi: Number(node.dataset.bi) }));
  const positionOf = (node) => ({ si: Number(node.dataset.si), bi: Number(node.dataset.bi) });

  function range(from, to) {
    const all = bars();
    const a = all.findIndex((p) => same(p, from));
    const b = all.findIndex((p) => same(p, to));
    if (a < 0 || b < 0) return [to];
    return all.slice(Math.min(a, b), Math.max(a, b) + 1);
  }

  function clickBar(node, event) {
    const position = positionOf(node);
    if (event.shiftKey && anchor) select(range(anchor, position));
    else if (event.metaKey || event.ctrlKey) {
      select(selection.some((p) => same(p, position)) ? selection.filter((p) => !same(p, position)) : [...selection, position]);
      anchor = position;
    } else {
      select([position]);
      anchor = position;
      const cell = event.target.closest?.(".cell");
      if (cell && !cell.classList.contains("cell-rep")) {
        pickedCi = Number(cell.dataset.ci);
        paintSelection();
      }
    }
  }

  // ---- scrittura diretta in una battuta
  function editInline(position, first = "") {
    const node = grid.querySelector(`.bar[data-si="${position.si}"][data-bi="${position.bi}"]`);
    const model = parseChart(textarea.value);
    const bar = model.sections[position.si]?.bars[position.bi];
    if (!node || !bar || model.errors.length) return;
    const input = create("input", "bar-input");
    input.type = "text";
    input.value = first || barText(bar);
    input.setAttribute("aria-label", "Chords of this bar");
    input.spellcheck = false;
    node.append(input);
    node.classList.add("editing");
    input.focus();
    if (first) input.setSelectionRange(input.value.length, input.value.length);
    else input.select();
    let finished = false;
    const finish = (apply) => {
      if (finished) return;
      finished = true;
      const text = input.value.trim();
      input.remove();
      node.classList.remove("editing");
      if (!apply || !text) return;
      const changed = commit((next) => (editBarText(next, position, text) ? [position] : null), "Bar updated ✓");
      if (!changed && parseChart(`| ${text} |`).errors.length) toast(`“${text}” is not a valid bar.`, { error: true });
    };
    input.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Enter") { finish(true); grid.focus(); }
      else if (event.key === "Escape") { finish(false); grid.focus(); }
      else if (event.key === "Tab") {
        event.preventDefault();
        finish(true);
        const all = bars();
        const at = all.findIndex((p) => same(p, position));
        const next = all[at + (event.shiftKey ? -1 : 1)];
        if (next) {
          select([next]);
          anchor = next;
          requestAnimationFrame(() => editInline(next));
        }
      }
    });
    input.addEventListener("blur", () => finish(true));
  }

  // ---- trascinamento con i Pointer Events (mouse e touch)
  let drag = null;
  let mark = null;

  function ghostFor(label) {
    const ghost = create("div", "drag-ghost", label);
    document.body.append(ghost);
    return ghost;
  }

  function showMark(target, side) {
    if (!mark) {
      mark = create("div", "drop-mark");
      grid.append(mark);
    }
    const box = target.getBoundingClientRect();
    const frame = grid.getBoundingClientRect();
    mark.style.left = `${(side === "after" ? box.right : box.left) - frame.left + grid.scrollLeft - 2}px`;
    mark.style.top = `${box.top - frame.top + grid.scrollTop}px`;
    mark.style.height = `${box.height}px`;
  }

  function hideMark() {
    mark?.remove();
    mark = null;
  }

  /** Dove cadrebbe un rilascio: una battuta (prima o dopo), o la fine di una sezione. */
  function targetAt(event) {
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const node = under?.closest?.(".bar");
    if (node) {
      const box = node.getBoundingClientRect();
      return { node, position: positionOf(node), side: event.clientX < box.left + box.width / 2 ? "before" : "after" };
    }
    const section = under?.closest?.(".chart-section");
    if (section) {
      const lastBar = [...section.querySelectorAll(".bar")].at(-1);
      if (lastBar) return { node: lastBar, position: positionOf(lastBar), side: "after", sectionEnd: true };
    }
    return null;
  }

  function insertionPoint(model, target) {
    const { position, side } = target;
    let bi = side === "before" ? position.bi : position.bi + 1;
    const bar = model.sections[position.si]?.bars[position.bi];
    if (side === "after" && bar?.rep === 2 && bar.repFirst) bi += 1;
    return { si: position.si, bi };
  }

  function startDrag(event, payload, label) {
    drag = { payload, ghost: ghostFor(label), startX: event.clientX, startY: event.clientY, moved: false, pointer: event.pointerId };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onCancel);
  }

  function onMove(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD) return;
    drag.moved = true;
    drag.ghost.style.transform = `translate(${event.clientX + 12}px, ${event.clientY + 12}px)`;
    drag.ghost.hidden = false;
    const target = targetAt(event);
    if (!target) return hideMark();
    if (drag.payload.kind === "section") {
      const section = target.node.closest(".chart-section");
      return showMark(section.querySelector(".chart-head"), "before");
    }
    if (drag.payload.kind === "bars") return showMark(target.node, target.side);
    return showMark(target.node, "before");
  }

  function endDrag() {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointercancel", onCancel);
    drag?.ghost.remove();
    hideMark();
    drag = null;
  }

  const onCancel = () => endDrag();

  function onUp(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { payload, moved } = drag;
    const target = moved ? targetAt(event) : null;
    endDrag();
    if (!moved) {
      if (payload.kind === "bars" && payload.node) clickBar(payload.node, event);
      else if (payload.kind === "palette" || payload.kind === "chord") applyToSelection(payload);
      return;
    }
    if (!target) return;
    if (payload.kind === "bars") dropBars(payload, target, event.altKey || event.ctrlKey || copyMode);
    else if (payload.kind === "section") dropSection(payload, target);
    else dropItem(payload, target.position);
  }

  function dropBars(payload, target, copy) {
    const moving = payload.positions;
    if (!copy && moving.some((p) => same(p, target.position))) return;
    commit((model) => {
      const at = insertionPoint(model, target);
      return copy ? copyBars(model, moving, at) : moveBars(model, moving, at);
    }, copy ? `Copied ${moving.length} bar${moving.length === 1 ? "" : "s"} ✓` : `Moved ${moving.length} bar${moving.length === 1 ? "" : "s"} ✓`);
  }

  function dropSection(payload, target) {
    const to = Number(target.node.closest(".chart-section").dataset.si);
    if (to === payload.si) return;
    commit((model) => {
      moveSection(model, payload.si, to);
      return [];
    }, "Section moved ✓");
  }

  function dropItem(payload, position) {
    if (payload.kind === "chord") {
      commit((model) => { setBarChords(model, position, [payload.symbol]); return [position]; }, `${payload.symbol} written ✓`);
      return;
    }
    runPalette(payload.id, position);
  }

  function runPalette(id, position) {
    let value = "";
    if (id === "section") {
      value = window.prompt("Name of the new section", "B") ?? "";
      if (!value.trim()) return;
    }
    const item = PALETTE.find((entry) => entry.id === id);
    commit((model) => applyPalette(model, id, position, value.trim()), `${item?.title ?? "Changed"} ✓`);
  }

  function applyToSelection(payload) {
    if (!selection.length) {
      toast("Select a bar first.", { error: true });
      return;
    }
    const [first] = selection;
    if (payload.kind === "chord") dropItem(payload, first);
    else selection.forEach((position, index) => { if (index === 0 || payload.id === "nc" || payload.id === "rep") runPalette(payload.id, position); });
  }

  // ---- fuori dalla modifica: un click sceglie dove partire, un trascinamento fa il loop delle battute
  grid.addEventListener("pointerdown", (event) => {
    if (editing || event.button > 0 || !onPick) return;
    const node = event.target.closest(".bar");
    if (!node) return;
    const positionOfView = (bar) => {
      const position = positionOf(bar);
      return bar.classList.contains("shadow") && position.bi > 0 ? { ...position, bi: position.bi - 1 } : position;
    };
    const start = positionOfView(node);
    const cell = event.target.closest(".cell");
    const ci = cell ? Number(cell.dataset.ci) || 0 : 0;
    const canDrag = event.pointerType !== "touch";
    let dragged = false;
    select([start]);
    anchor = start;
    const move = (e) => {
      if (!canDrag) return;
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".bar");
      if (!over || !grid.contains(over)) return;
      const position = positionOfView(over);
      if (same(position, selection.at(-1)) && selection.length > 1) return;
      const next = range(start, position);
      if (next.length === selection.length && same(next[0], selection[0])) return;
      dragged = next.length > 1;
      select(next);
    };
    const finish = (e) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      if (e.type === "pointercancel") return;
      onPick({ positions: selection, ci, drag: dragged && selection.length > 1 });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  });

  grid.addEventListener("pointerdown", (event) => {
    if (!editing || event.button > 0 || event.target.closest(".bar-input")) return;
    const tag = event.target.closest(".section-tag");
    if (tag) {
      const si = Number(tag.closest(".chart-section").dataset.si);
      startDrag(event, { kind: "section", si }, tag.textContent || "Section");
      return;
    }
    const node = event.target.closest(".bar");
    if (!node) return;
    const position = positionOf(node);
    const selected = selection.some((p) => same(p, position));
    // al tocco si trascina solo ciò che è già selezionato: altrimenti il dito scorre la pagina
    if (event.pointerType === "touch" && !selected) {
      clickBar(node, event);
      return;
    }
    const positions = selected ? selection : [position];
    startDrag(event, { kind: "bars", positions, node }, `${positions.length} bar${positions.length === 1 ? "" : "s"}`);
    event.preventDefault();
  });

  grid.addEventListener("dblclick", (event) => {
    const node = event.target.closest(".bar");
    if (editing && node) editInline(positionOf(node));
  });

  grid.addEventListener("keydown", (event) => {
    if (!editing) return;
    const all = bars();
    const current = selection.at(-1);
    const at = current ? all.findIndex((p) => same(p, current)) : -1;
    const move = (delta) => {
      const next = all[Math.max(0, Math.min(all.length - 1, at + delta))];
      if (!next) return;
      anchor = event.shiftKey && anchor ? anchor : next;
      select(event.shiftKey ? range(anchor, next) : [next]);
    };
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d") {
      event.preventDefault();
      duplicate();
    } else if (event.key === "[" || event.key === "]") {
      event.preventDefault();
      changeBeats(event.key === "]" ? 1 : -1);
    } else if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
    else if (event.key === "ArrowDown") { event.preventDefault(); move(4); }
    else if (event.key === "ArrowUp") { event.preventDefault(); move(-4); }
    else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); removeSelection(); }
    else if (event.key === "Enter" && current) { event.preventDefault(); editInline(current); }
    else if (event.key === "Escape") select([]);
    else if (current && event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey && event.key !== " ") {
      event.preventDefault();
      editInline(current, event.key);
    }
  });

  // ---- pulsanti
  function duplicate() {
    if (!selection.length) return;
    const last = selection.at(-1);
    commit((model) => {
      const bar = model.sections[last.si].bars[last.bi];
      const at = { si: last.si, bi: last.bi + (bar.rep === 2 && bar.repFirst ? 2 : 1) };
      return copyBars(model, selection, at);
    }, "Bars duplicated ✓");
  }

  /** Allunga o accorcia di un tempo l'accordo scelto (o l'ultimo) della battuta selezionata. */
  function changeBeats(delta) {
    const last = selection.at(-1);
    if (!last) {
      toast("Select a bar first.", { error: true });
      return;
    }
    const picked = pickedCi;
    let result = null;
    let text = "";
    const done = commit((model) => {
      const bar = model.sections[last.si]?.bars[last.bi];
      const meters = barMeters(model, getMeter?.() ?? "4/4").get(`${last.si}:${last.bi}`);
      const ci = Math.min(picked ?? (bar?.chords.length ?? 1) - 1, (bar?.chords.length ?? 1) - 1);
      const chord = bar?.chords[ci];
      if (!chord || bar.rep) return null;
      result = { ci, meter: meters?.meter ?? "4/4" };
      const beats = setChordBeats(model, { ...last, ci }, delta, meters?.beats ?? 4);
      if (beats == null) return null;
      text = `${chord.nc ? "N.C." : chord.sym}: ${beats} beat${beats === 1 ? "" : "s"} ✓`;
      return [last];
    }, "");
    if (done) {
      pickedCi = result.ci;
      paintSelection();
      toast(text);
    } else if (result) {
      toast(delta > 0 ? `Bar is full (${result.meter}).` : "Already one beat.", { error: true });
    }
  }

  function removeSelection() {
    if (!selection.length) return;
    const count = selection.length;
    commit((model) => {
      deleteBars(model, selection);
      return [];
    }, `Deleted ${count} bar${count === 1 ? "" : "s"} ✓`);
  }

  function addBar() {
    const last = selection.at(-1) ?? { si: 0, bi: -1 };
    commit((model) => {
      const section = model.sections[last.si] ?? model.sections.at(-1);
      const si = model.sections.indexOf(section);
      const bi = last.bi < 0 ? section.bars.length : last.bi + 1;
      const source = section.bars[Math.min(bi, section.bars.length) - 1];
      const symbol = source?.chords.find((c) => !c.nc)?.sym ?? "C";
      return insertBar(model, { si, bi }, [symbol]).map((p) => ({ ...p, si }));
    }, "Bar added ✓");
  }

  buttons.undo?.addEventListener("click", undo);
  buttons.redo?.addEventListener("click", redo);
  buttons.add?.addEventListener("click", addBar);
  buttons.duplicate?.addEventListener("click", duplicate);
  buttons.delete?.addEventListener("click", removeSelection);
  buttons.beatLess?.addEventListener("click", () => changeBeats(-1));
  buttons.beatMore?.addEventListener("click", () => changeBeats(1));
  buttons.copy?.addEventListener("click", () => {
    copyMode = !copyMode;
    updateButtons();
    toast(copyMode ? "Dragging now copies bars." : "Dragging now moves bars.");
  });

  // ---- tavolozza
  PALETTE.forEach((item) => {
    const chip = create("button", "pal secondary small-btn", item.label);
    chip.type = "button";
    chip.title = `${item.title} — click, or drag onto a bar`;
    chip.addEventListener("pointerdown", (event) => {
      if (event.button > 0) return;
      event.preventDefault();
      startDrag(event, { kind: "palette", id: item.id }, item.label);
    });
    chip.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        applyToSelection({ kind: "palette", id: item.id });
      }
    });
    palette?.append(chip);
  });

  function fillChips() {
    if (!chips) return;
    const [tonic, mode] = getKey().split(" ");
    const minor = mode === "minor";
    const flats = usesFlats(tonic, minor);
    const romans = minor
      ? ["im7", "iim7b5", "bIIImaj7", "ivm7", "vm7", "bVImaj7", "bVII7", "V7"]
      : ["Imaj7", "iim7", "iiim7", "IVmaj7", "V7", "vim7", "viim7b5", "I6"];
    chips.replaceChildren(...romans.map((roman) => {
      const symbol = romanToChord(roman, tonic, flats);
      const chip = create("button", "pal chord-chip secondary small-btn", symbol);
      chip.type = "button";
      chip.title = `${roman} in ${tonic} ${mode} — click, or drag onto a bar`;
      chip.addEventListener("pointerdown", (event) => {
        if (event.button > 0) return;
        event.preventDefault();
        startDrag(event, { kind: "chord", symbol }, symbol);
      });
      return chip;
    }));
  }

  // un clic su una zona vuota non deve lasciare la selezione appesa
  grid.addEventListener("click", (event) => {
    if (editing && !event.target.closest(".bar, .chart-head")) select([]);
  });

  updateButtons();

  return {
    isEditing: () => editing,
    setEditing(value) {
      editing = Boolean(value);
      grid.classList.toggle("editing", editing);
      grid.tabIndex = editing ? 0 : -1;
      panel.hidden = !editing;
      if (editing) fillChips();
      else select([]);
    },
    refreshKey: fillChips,
    remember,
    clearSelection: () => select([]),
    select,
    getSelection: () => selection,
    reapply: paintSelection,
    undo,
    redo,
  };
}
