// Editor a griglia dei pattern: modifica una bozza dello stile corrente, ascoltabile dal vivo.
import { DRUMS } from "../engine/drums.js";
import { deleteCustomStyle, normalizeStyle, saveCustomStyle, STEP_CYCLE, VARIATIONS } from "../styles/custom.js";
import { getStyle } from "../styles/index.js";
import { toast } from "./toast.js";

const PIECES = Object.keys(DRUMS).filter((inst) => !inst.startsWith("click"));
const SYMBOLS = { ".": "", x: "●", o: "◉", g: "·", "?": "?" };
const LABELS = { ".": "off", x: "accent", o: "medium", g: "ghost", "?": "random" };

export function initSequencer({ getStyleId, onDraft, onSaved, download }) {
  const $ = (id) => document.getElementById(id);
  const panel = $("sequencer");
  const grid = $("seqGrid");
  let draft = null;
  let variation = "A";
  let dirty = false;

  const editable = () => Boolean(getStyle(getStyleId()).drums);

  function load() {
    const style = getStyle(getStyleId());
    draft = style.drums ? structuredClone(style) : null;
    dirty = false;
    $("seqName").value = style.custom ? style.name : `${style.name} (mine)`;
    render();
  }

  function changed() {
    dirty = true;
    onDraft();
    render();
  }

  function render() {
    grid.innerHTML = "";
    $("seqBody").hidden = !draft;
    $("seqEmpty").hidden = Boolean(draft);
    if (!draft) return;
    $("seqDelete").hidden = !getStyle(getStyleId()).custom;
    $("seqDirty").textContent = dirty ? "Unsaved changes" : "";
    VARIATIONS.forEach((v) => $(`seqTab-${v}`).setAttribute("aria-pressed", String(v === variation)));

    const pattern = draft.drums[variation];
    Object.entries(pattern).forEach(([inst, line]) => {
      const row = document.createElement("div");
      row.className = "seq-row";
      const label = document.createElement("span");
      label.textContent = inst;
      row.appendChild(label);
      [...line].forEach((step, index) => {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = `seq-cell step-${step === "." ? "off" : step === "?" ? "random" : step}`;
        if (index % (draft.grid / (draft.grid % 3 === 0 ? 3 : 4)) === 0) cell.classList.add("beat");
        cell.textContent = SYMBOLS[step];
        cell.setAttribute("aria-label", `${inst} step ${index + 1}: ${LABELS[step]}`);
        cell.addEventListener("click", () => {
          const next = STEP_CYCLE[(STEP_CYCLE.indexOf(step) + 1) % STEP_CYCLE.length];
          pattern[inst] = line.slice(0, index) + next + line.slice(index + 1);
          changed();
          grid.querySelector(`[aria-label^="${inst} step ${index + 1}:"]`)?.focus();
        });
        row.appendChild(cell);
      });
      grid.appendChild(row);
    });

    const add = $("seqAdd");
    add.innerHTML = "";
    add.add(new Option("+ Add piece", ""));
    PIECES.filter((inst) => !(inst in pattern)).forEach((inst) => add.add(new Option(inst, inst)));

    $("seqBass").value = draft.bassLine ?? "";
    $("seqBass").disabled = draft.bass_mode === "walking";
    $("seqComp").value = draft.compLine ?? "";
  }

  VARIATIONS.forEach((v) => $(`seqTab-${v}`).addEventListener("click", () => {
    variation = v;
    render();
    onDraft();
  }));
  $("seqAdd").addEventListener("change", (event) => {
    if (!event.target.value) return;
    const inst = event.target.value;
    draft.drums[variation][inst] = ".".repeat(draft.grid);
    changed();
    toast(`Added ${inst}`);
  });
  $("seqBass").addEventListener("change", (event) => {
    draft.bassLine = event.target.value;
    draft = { ...normalizeStyle(draft), id: draft.id, custom: draft.custom };
    changed();
    toast("Bass line updated ✓");
  });
  $("seqComp").addEventListener("change", (event) => {
    draft.compLine = event.target.value;
    draft = { ...normalizeStyle(draft), id: draft.id, custom: draft.custom };
    changed();
    toast("Chord rhythm updated ✓");
  });
  $("seqSave").addEventListener("click", () => {
    const name = $("seqName").value.trim() || "My style";
    // uno stile di serie non si sovrascrive: ne nasce uno nuovo
    const saved = saveCustomStyle(localStorage, { ...draft, name, id: draft.custom ? draft.id : "" });
    dirty = false;
    onSaved(saved.id);
    toast(`Style “${saved.name}” saved ✓`);
  });
  $("seqRevert").addEventListener("click", () => {
    load();
    onDraft();
    toast("Changes discarded");
  });
  $("seqDelete").addEventListener("click", () => {
    const style = getStyle(getStyleId());
    if (!window.confirm(`Delete style “${style.name}”?`)) return;
    deleteCustomStyle(localStorage, style.id);
    onSaved("rock");
    toast(`Style “${style.name}” deleted`);
  });
  $("seqExport").addEventListener("click", () => {
    const name = ($("seqName").value.trim() || "style").replace(/[^\w-]+/g, "-").toLowerCase();
    download(new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" }), `${name}.style.json`);
    toast("Style exported ✓");
  });
  $("seqImport").addEventListener("click", () => $("seqFile").click());
  $("seqFile").addEventListener("change", async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    try {
      const saved = saveCustomStyle(localStorage, JSON.parse(await file.text()));
      onSaved(saved.id);
      toast(`Style “${saved.name}” imported ✓`);
    } catch (error) {
      toast(error instanceof SyntaxError ? "The file is not valid JSON." : error.message, { error: true });
    }
  });
  panel.addEventListener("toggle", () => onDraft());

  return {
    /** Da chiamare quando cambia lo stile selezionato. */
    load,
    /** Aggiunge alla song la bozza e il pattern in ascolto, solo mentre l'editor è aperto o modificato. */
    apply(song) {
      if (!draft || draft.id !== song.style) return song;
      return {
        ...song,
        styleDef: dirty ? draft : undefined,
        previewPattern: panel.open && editable() ? variation : undefined,
      };
    },
  };
}
