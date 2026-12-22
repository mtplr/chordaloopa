// Bootstrap e binding della UI.
import { FLAT_NOTES, INSTRUMENT_KEYS, parseChord, parseProgression, parseTimeSignature, tokenizeProgression, transposeChordToken, writtenChord } from "./theory/chords.js";
import { buildTimeline, exportOptions } from "./engine/song.js";
import { generateProgression, GENRES, reharmonize } from "./generator/progressions.js";
import { expandRoman } from "./generator/roman.js";
import { parseChart } from "./chart/parse.js";
import { serializeChart } from "./chart/serialize.js";
import { compileChart } from "./chart/compile.js";
import { legacyToChart } from "./chart/legacy.js";
import { appendSection, replaceBars, transposeChart } from "./chart/edit.js";
import { chordSymbols } from "./chart/model.js";
import { renderGrid, setActive } from "./ui/chartview.js";
import { initChartEditor } from "./ui/charteditor.js";
import { hashString } from "./engine/random.js";
import { createMidiFile } from "./midi/smf.js";
import { encodeWav } from "./audio/wav.js";
import { keyCycleShift } from "./engine/practice.js";
import { allStyles, getStyle, resolveInstruments, STYLE_GROUPS } from "./styles/index.js";
import { loadCustomStyles } from "./styles/custom.js";
import { initSequencer } from "./ui/sequencer.js";
import { styleFitsMeter } from "./engine/arrangement.js";
import * as player from "./audio/player.js";
import { renderSong } from "./audio/render.js";
import { encodeAudioBufferToMp3, getBufferPeak } from "./audio/encode.js";
import {
  normalizeSettings, readStoredSettings, settingsFromQuery, settingsToParams, writeStoredSettings,
} from "./storage/settings.js";
import { renderModalBadge } from "./ui/chordlist.js";
import { toast } from "./ui/toast.js";
import { initLibrary } from "./ui/library.js";
import { initTabs } from "./ui/tabs.js";
import { initGuide } from "./ui/guide.js";
import { initPwa, setPlaybackState } from "./ui/pwa.js";
import { initTools } from "./ui/tools.js";
import { fromSongTempo } from "./engine/metronome.js";
import { copyText } from "./ui/clipboard.js";
import { printCharts } from "./ui/print.js";
import { initDiagram } from "./ui/diagram.js";
import { buildHarmonySummary } from "./ui/harmonysummary.js";
import { drawArrows } from "./ui/harmonyarrows.js";
import { SCALES, SCALE_NAMES, describeScale, pickScale, suggestedScaleList } from "./theory/scales.js";
import { exportIReal } from "./storage/ireal.js";

const EXPORT_LOOP_REPEATS = 4;
const MAX_PROGRESSION_HISTORY = 10;
const FILE_PREFIX = "chordaloopa";

const SETTING_FIELDS = ["tempoEvery", "dropout", "bpm", "beatStyle", "chordLength", "instrument", "timeSignature", "chart", "formRepeats", "playTranspose", "countBars",
  "chordVolume", "rhythmVolume", "voicingMode", "swingAmount", "tempoChange", "tempoChangeRate",
  "modalContext", "endChord", "intensity", "humanize", "kit", "bassSound", "bassVolume", "padVolume", "reverb"];
const SETTING_TOGGLES = ["keyCycle", "earTraining", "bassNote", "countIn", "muteDrums", "muteBass", "muteComp", "mutePad"];
const MIX_FIELDS = ["rhythmVolume", "bassVolume", "chordVolume", "padVolume", "reverb",
  "muteDrums", "muteBass", "muteComp", "mutePad"];

const ui = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((element) => [element.id, element]),
);

const state = {
  cell: null,
  activeSymbol: null,
  loopOrder: null,
  startFrom: null, // cella da cui parte il prossimo Play (si sceglie con un click sulla griglia)
  chordStyle: "text",
  roman: false,
  diagram: false,
  harmony: false,
  arrows: true,
  harmonyKey: "", // tonalità imposta all'analisi ("" = automatica)
  selection: [],
  seed: 0,
  showScales: false,
  scaleChoices: {}, // accordo come scritto → scala scelta
  showNotes: true,
  viewKey: "C",
  midiUrl: null,
  pass: 0,
  cycles: 0,
  tapHits: [],
  history: [],
  songName: "Chordaloopa chart",
  setlist: null, // {name, queue:[{name, settings}], index, laps}
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
let editor = null;
let diagram = null;
let sequencer = null;

window.__LOOP_TRAINER_BOOTED__ = true;

function setStatus(text, isError = false) {
  ui.status.textContent = text;
  ui.status.style.color = isError ? "#ff8f8f" : "";
}

/** Esegue un'azione mostrando eventuali errori nella barra di stato. */
function attempt(action, fallbackMessage) {
  try {
    action();
    return true;
  } catch (error) {
    console.error(error);
    setStatus(error.message || fallbackMessage, true);
    return false;
  }
}

function readBpm() {
  const bpm = Number(ui.bpm.value);
  if (!Number.isFinite(bpm) || bpm < 40 || bpm > 260) throw new Error("Invalid BPM (40-260).");
  return bpm;
}

const stringifyChoices = (choices) => Object.entries(choices).map(([chord, scale]) => `${chord}=${scale}`).join(";");
const parseChoices = (text) => Object.fromEntries(String(text || "").split(";").map((pair) => pair.split("="))
  .filter(([chord, scale]) => chord && SCALES[scale]));

function collectSettings() {
  return {
    ...Object.fromEntries(SETTING_FIELDS.map((key) => [key, ui[key].value])),
    ...Object.fromEntries(SETTING_TOGGLES.map((key) => [key, ui[key].checked])),
    chordStyle: state.chordStyle,
    roman: state.roman,
    showScales: state.showScales,
    scaleChoices: stringifyChoices(state.scaleChoices),
    harmonyKey: state.harmonyKey,
    showNotes: state.showNotes,
    viewKey: state.viewKey,
  };
}

function applySettings(raw) {
  const settings = normalizeSettings(raw);
  SETTING_FIELDS.forEach((key) => { ui[key].value = settings[key]; });
  SETTING_TOGGLES.forEach((key) => { ui[key].checked = settings[key]; });
  if (ui.beatStyle.selectedIndex < 0) ui.beatStyle.value = "rock"; // stile personale non presente qui
  sequencer.load();
  state.loopOrder = null;
  state.chordStyle = settings.chordStyle;
  state.roman = settings.roman;
  state.showScales = settings.showScales;
  state.scaleChoices = parseChoices(settings.scaleChoices);
  state.harmonyKey = settings.harmonyKey;
  state.showNotes = settings.showNotes;
  state.viewKey = settings.viewKey;
}

function currentMix() {
  return {
    drums: { volume: ui.rhythmVolume.value, mute: ui.muteDrums.checked },
    bass: { volume: ui.bassVolume.value, mute: ui.muteBass.checked },
    comp: { volume: ui.chordVolume.value, mute: ui.muteComp.checked },
    pad: { volume: ui.padVolume.value, mute: ui.mutePad.checked },
    reverb: ui.reverb.value,
  };
}

const currentInstruments = () => resolveInstruments(ui.beatStyle.value, collectSettings());

/**
 * La chart letta e compilata per il motore. Con "loop selection" suona solo le battute scelte.
 * Lancia un errore con riga e colonna se il testo non è valido.
 */
let chartCache = null;
function readChart({ live = true } = {}) {
  const meter = parseTimeSignature(ui.timeSignature.value).join("/");
  const order = live ? state.loopOrder : null;
  const key = `${ui.chart.value}\u0000${meter}\u0000${JSON.stringify(order)}`;
  if (chartCache?.key === key) return chartCache.value;
  const model = parseChart(ui.chart.value);
  showChartErrors(model.errors);
  if (model.errors.length) {
    const [first] = model.errors;
    throw new Error(`Chart, line ${first.line}, column ${first.col}: ${first.msg}`);
  }
  const compiled = compileChart(model, { timeSignature: meter, order });
  const value = { model, ...compiled };
  chartCache = { key, value };
  return value;
}

function showChartErrors(errors) {
  ui.chartErrors.hidden = errors.length === 0;
  ui.chartErrors.textContent = errors.slice(0, 3).map((e) => `Line ${e.line}, column ${e.col}: ${e.msg}`).join(" · ");
  ui.chart.classList.toggle("invalid", errors.length > 0);
}

/** La "song" corrente nel formato del motore. */
function currentSong({ live = true } = {}) {
  const chart = readChart({ live });
  return sequencer.apply({
    progression: chart.plain ? chart.progression : (chart.sections[0]?.progression ?? []),
    sections: chart.sections,
    formRepeats: Number(ui.formRepeats.value) || 1,
    endChord: ui.endChord.value.trim() ? parseProgression(ui.endChord.value)[0] : null,
    chordLength: ui.chordLength.value,
    timeSignature: parseTimeSignature(ui.timeSignature.value),
    style: ui.beatStyle.value,
    swingAmount: ui.swingAmount.value,
    voicingMode: ui.voicingMode.value,
    transpose: Number(ui.playTranspose.value) || 0,
    bass: ui.bassNote.checked,
    intensity: Number(ui.intensity.value),
    humanize: Number(ui.humanize.value),
    instruments: currentInstruments(),
    seed: state.seed,
  });
}

function newSeed() {
  state.seed = hashString(`${ui.beatStyle.value}|${ui.timeSignature.value}|${ui.chart.value}|${Date.now()}`);
}

function romanTonic(model, si) {
  const note = (text) => String(text ?? "").match(/^[A-G][b#]?/)?.[0];
  const first = chordSymbols(model)[0];
  return note(model.sections[si]?.opts.key) ?? note(ui.endChord.value.trim()) ?? note(first) ?? "C";
}

function render() {
  let chart;
  try {
    chart = readChart();
  } catch (_error) {
    return; // il testo ha errori: la griglia resta com'era e gli errori sono già mostrati
  }
  const { model } = chart;
  const playing = player.isPlaying();
  const sectionName = playing && state.cell ? model.sections[state.cell.si]?.label : "";
  ui.monitorTitle.textContent = sectionName || (chart.plain ? "Looped Chords" : "Song");
  ui.exportBtn.textContent = chart.plain ? "Export MP3 (4 loops)" : `Export MP3 (song ×${ui.formRepeats.value})`;
  // pratica: tonalità del giro in corso e accordi nascosti nei giri pari
  const shift = playing && ui.keyCycle.checked ? keyCycleShift(state.pass) : 0;
  // la vista per strumenti traspositori cambia solo le scritte, l'audio resta in suoni reali
  const mapSymbol = (symbol) => {
    const sounding = shift ? transposeChordToken(symbol, shift > 0 ? shift - 12 : shift) : symbol;
    return state.viewKey === "C" ? sounding : writtenChord(sounding, state.viewKey);
  };
  const hidden = ui.earTraining.checked && (!playing || state.pass % 2 === 0);
  const key = JSON.stringify([ui.chart.value, shift, state.viewKey, state.showNotes, state.showScales, hidden, stringifyChoices(state.scaleChoices), state.harmony, state.arrows, state.harmonyKey,
    state.chordStyle, state.roman, ui.endChord.value, ui.timeSignature.value]);
  if (ui.chartGrid.dataset.key !== key) {
    ui.chartGrid.dataset.key = key;
    renderGrid(ui.chartGrid, model, {
      timeSignature: parseTimeSignature(ui.timeSignature.value).join("/"), mapSymbol, hidden, showNotes: state.showNotes, harmony: currentHarmony(), showScales: state.showScales, scaleFor: (symbol) => state.scaleChoices[symbol],
      chordStyle: state.chordStyle, roman: state.roman && !state.harmony, tonicFor: (si) => romanTonic(model, si),
    });
    editor?.reapply();
    drawHarmonyArrows();
  }
  setActive(ui.chartGrid, playing ? state.cell : null);
  const active = playing && !hidden && state.activeSymbol ? parseChord(mapSymbol(state.activeSymbol)) : null;
  renderModalBadge(ui.modalBadge, active ? [active] : [], 0, ui.modalContext.value, state.showScales);
  if (state.diagram) {
    const picked = state.selection[0];
    const bar = picked ? model.sections[picked.si]?.bars[picked.bi] : null;
    const selected = bar?.chords.find((chord) => !chord.nc)?.sym;
    const sounding = playing && state.activeSymbol
      ? (shift ? transposeChordToken(state.activeSymbol, shift > 0 ? shift - 12 : shift) : state.activeSymbol)
      : selected;
    let scale = [];
    if (state.showScales && sounding && !hidden) {
      try {
        const parsed = parseChord(sounding);
        const key = playing ? state.activeSymbol : selected;
        scale = describeScale(parsed, pickScale(parsed, state.scaleChoices[key])).notes;
      } catch (_error) {
        scale = [];
      }
    }
    diagram.update(hidden ? null : sounding ?? null, scale);
  }
  renderScalePanel(model, mapSymbol, hidden);
  renderHarmonyPanel(mapSymbol);
}

// l'analisi armonica porta con sé tonal: si carica solo la prima volta che serve
let harmonyModule = null;
let harmonyCache = null;

function currentHarmony() {
  if (!state.harmony || !harmonyModule) return null;
  const text = `${ui.chart.value}\u0000${state.harmonyKey}`;
  if (harmonyCache?.text !== text) {
    let result = null;
    try {
      result = harmonyModule.analyzeChart(parseChart(ui.chart.value), { key: state.harmonyKey });
    } catch (error) {
      console.error(error);
    }
    harmonyCache = { text, result };
  }
  return harmonyCache.result;
}

function drawHarmonyArrows() {
  drawArrows(ui.chartGrid, currentHarmony(), state.arrows);
}

let arrowFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(arrowFrame);
  arrowFrame = requestAnimationFrame(drawHarmonyArrows);
}).observe(ui.chartGrid);
document.fonts?.ready.then(drawHarmonyArrows);

const HARMONY_KEYS = FLAT_NOTES.flatMap((root) => [`${root} major`, `${root} minor`]);

function renderHarmonyPanel(mapSymbol = (symbol) => symbol) {
  const panel = ui.harmonyPanel;
  const result = currentHarmony();
  panel.hidden = !result;
  if (!result) return;
  const key = [ui.chart.value, state.arrows, state.harmonyKey, state.viewKey, ui.timeSignature.value].join("\u0000");
  if (panel.dataset.key === key) return;
  panel.dataset.key = key;
  const print = document.createElement("button");
  print.type = "button";
  print.className = "secondary small-btn";
  print.textContent = "Print recap";
  print.addEventListener("click", () => {
    printCharts([{ name: state.songName, settings: collectSettings() }], { analyze: harmonyModule.analyzeChart });
    toast("Recap ready to print ✓");
  });
  const arrows = document.createElement("button");
  arrows.type = "button";
  arrows.className = `secondary small-btn${state.arrows ? " active" : ""}`;
  arrows.textContent = state.arrows ? "Arrows ●" : "Arrows ○";
  arrows.title = "Arrows from secondary dominants and tritone substitutions to the chord they resolve to";
  arrows.addEventListener("click", () => {
    state.arrows = !state.arrows;
    toast(state.arrows ? "Arrows on ✓" : "Arrows off.");
    render();
    drawHarmonyArrows();
  });
  const choice = document.createElement("select");
  choice.setAttribute("aria-label", "Key for the analysis");
  choice.append(new Option("Key: auto", ""), ...HARMONY_KEYS.map((name) => new Option(name, name)));
  choice.value = state.harmonyKey;
  choice.addEventListener("change", () => {
    state.harmonyKey = choice.value;
    toast(choice.value ? `Analysis in ${choice.value} ✓` : "Key detected automatically.");
    render();
  });
  const row = document.createElement("div");
  row.className = "harmony-tools";
  row.append(arrows, print, choice);
  panel.replaceChildren(buildHarmonySummary(result, { mapSymbol }), row);
}

async function toggleHarmony() {
  if (state.harmony) {
    state.harmony = false;
    toast("Harmony off.");
  } else {
    try {
      harmonyModule ??= await import("./theory/harmony.js");
      state.harmony = true;
      harmonyCache = null;
      ui.harmonyPanel.dataset.key = "";
      toast(currentHarmony() ? "Harmony on ✓" : "Harmony: unable to analyse this chart.", { error: !currentHarmony() });
    } catch (error) {
      console.error(error);
      toast("Harmony could not be loaded.", { error: true });
    }
  }
  updateControls();
  render();
}

/** L'accordo (come scritto nella chart) a cui si riferisce il pannello delle scale. */
function focusSymbol(model) {
  const symbolAt = ({ si, bi, ci = 0 }) => {
    const bars = model.sections[si]?.bars;
    let index = bi;
    let bar = bars?.[index];
    while (bar?.rep && index > 0) {
      index -= bar.rep;
      bar = bars[index];
    }
    const chord = bar?.chords[Math.min(ci, (bar?.chords.length ?? 1) - 1)];
    return chord && !chord.nc ? chord.sym : null;
  };
  if (player.isPlaying() && state.cell) return symbolAt(state.cell);
  const picked = state.startFrom ?? (state.selection.at(-1) ? { ...state.selection.at(-1), ci: 0 } : null);
  return (picked && symbolAt(picked)) ?? chordSymbols(model)[0] ?? null;
}

/** Le scale da leggere per l'accordo: consigliate prima, poi tutte le altre. */
const scaleChoicesFor = (chord) => {
  const suggested = suggestedScaleList(chord);
  return [...suggested, ...SCALE_NAMES.filter((name) => !suggested.includes(name))];
};

function chooseScale(symbol, name) {
  state.scaleChoices[symbol] = name;
  toast(`${symbol}: ${name} ✓`);
  render();
}

function cycleScale(delta) {
  if (!state.showScales) return;
  attempt(() => {
    const { model } = readChart();
    const symbol = focusSymbol(model);
    if (!symbol) return;
    const chord = parseChord(symbol);
    const list = scaleChoicesFor(chord);
    const current = list.indexOf(pickScale(chord, state.scaleChoices[symbol]));
    chooseScale(symbol, list[(current + delta + list.length) % list.length]);
  }, "Unable to change the scale.");
}

function renderScalePanel(model, mapSymbol, hidden) {
  const panel = ui.scalePanel;
  panel.hidden = !state.showScales || hidden;
  if (panel.hidden) return;
  const symbol = focusSymbol(model);
  let content;
  try {
    if (!symbol) throw new Error("none");
    const chord = parseChord(mapSymbol(symbol));
    const scale = pickScale(chord, state.scaleChoices[symbol]);
    const key = [symbol, mapSymbol(symbol), scale].join("|");
    if (panel.dataset.key === key) return;
    panel.dataset.key = key;
    const info = describeScale(chord, scale);
    const title = document.createElement("strong");
    title.textContent = `${mapSymbol(symbol)} · ${scale}${info.as ? ` (as ${info.as})` : ""}`;
    const notes = document.createElement("div");
    notes.className = "scale-panel-notes";
    info.notes.forEach(({ name, degree, role }) => {
      const note = document.createElement("span");
      note.className = role ? `sn-${role}` : "";
      note.textContent = name;
      const label = document.createElement("sub");
      label.textContent = degree;
      note.append(label);
      notes.append(note);
    });
    const chips = document.createElement("div");
    chips.className = "scale-chips";
    const suggested = suggestedScaleList(chord);
    suggested.forEach((name) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `secondary small-btn${name === scale ? " active" : ""}`;
      chip.textContent = name;
      chip.addEventListener("click", () => chooseScale(symbol, name));
      chips.append(chip);
    });
    const more = document.createElement("select");
    more.setAttribute("aria-label", "More scales");
    more.append(new Option("More scales…", ""));
    SCALE_NAMES.filter((name) => !suggested.includes(name)).forEach((name) => more.append(new Option(name, name)));
    more.addEventListener("change", () => more.value && chooseScale(symbol, more.value));
    chips.append(more);
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Press , or . to change the scale. Chord tones are coloured; struck-through notes are avoid notes.";
    content = [title, notes, chips, hint];
  } catch (_error) {
    panel.dataset.key = "";
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Select a bar, or press Play, to read its scale.";
    content = [hint];
  }
  panel.replaceChildren(...content);
}

let progressFrame = 0;

/** Riempie la barra dell'accordo in corso, un fotogramma alla volta. */
function animateProgress() {
  if (!player.isPlaying()) {
    progressFrame = 0;
    return;
  }
  const bar = ui.chartGrid.querySelector(".cell.active .chord-progress");
  if (bar) bar.style.setProperty("--progress", player.progress());
  progressFrame = requestAnimationFrame(animateProgress);
}

function updateControls() {
  ui.showScalesBtn.textContent = state.showScales ? "Scales ●" : "Scales ○";
  ui.showNotesBtn.textContent = state.showNotes ? "Notes ●" : "Notes ○";
  ui.showScalesBtn.classList.toggle("active", state.showScales);
  ui.showNotesBtn.classList.toggle("active", state.showNotes);
  ui.noteLegend.hidden = !state.showNotes;
  ui.viewKeyBtn.textContent = `Key: ${state.viewKey}`;
  ui.editBtn.textContent = editor?.isEditing() ? "Edit ●" : "Edit ○";
  ui.editBtn.classList.toggle("active", Boolean(editor?.isEditing()));
  ui.romanBtn.textContent = state.roman ? "Roman ●" : "Roman ○";
  ui.romanBtn.classList.toggle("active", state.roman);
  ui.diagramBtn.textContent = state.diagram ? "Diagram ●" : "Diagram ○";
  ui.diagramBtn.classList.toggle("active", state.diagram);
  ui.harmonyBtn.textContent = state.harmony ? "Harmony ●" : "Harmony ○";
  ui.harmonyBtn.classList.toggle("active", state.harmony);
  ui.romanBtn.disabled = state.harmony;
  ui.romanBtn.title = state.harmony ? "Harmony shows the roman numerals" : "Show chords as roman numerals";
  ui.styleBtn.textContent = state.chordStyle === "ireal" ? "Symbols: Δ−ø" : "Symbols: abc";
  ui.styleBtn.classList.toggle("active", state.chordStyle === "ireal");
  ui.viewKeyBtn.classList.toggle("active", state.viewKey !== "C");
  ui.swingAmountValue.textContent = `${ui.swingAmount.value}%`;
  ui.swingAmountWrap.classList.toggle("hidden", !getStyle(ui.beatStyle.value).swing);
  ui.intensityValue.textContent = ui.intensity.value;
  ui.tempoChangeRateValue.textContent = ui.tempoChangeRate.value;
  ui.tempoChangeRateWrap.classList.toggle("hidden", !ui.tempoChange.value);
  ui.undoTransposeBtn.disabled = state.history.length === 0;
  ui.playBtn.disabled = player.isPlaying();
  ui.stopBtn.disabled = !player.isPlaying();
  setPlaybackState(player.isPlaying());
  if (player.isPlaying() && !progressFrame) progressFrame = requestAnimationFrame(animateProgress);
}

function refreshProgression(statusMessage = "") {
  readChart(); // lancia se il testo non è valido
  showChartErrors([]);
  state.cell = null;
  render();
  if (statusMessage) setStatus(statusMessage);
}

function showPlayingStatus() {
  const style = getStyle(ui.beatStyle.value);
  const adapted = styleFitsMeter(style.id, parseTimeSignature(ui.timeSignature.value)) ? "" : " | pattern adapted to this meter";
  const chart = readChart();
  const what = chart.plain ? `${chart.progression.length} chords` : `${new Set(chart.order.map((item) => `${item.si}:${item.bi}`)).size} bars`;
  const looping = state.loopOrder ? " | looping the selection" : "";
  setStatus(`Playing ${style.name} | ${what} @ ${ui.bpm.value} BPM (${ui.timeSignature.value})${adapted}${looping}`);
}

let tempoLimitNotice = "";

function applyTempoChange() {
  if (!ui.tempoChange.value) return;
  state.cycles += 1;
  if (state.cycles % Math.max(1, Number(ui.tempoEvery.value) || 1) !== 0) return;
  const rate = Number(ui.tempoChangeRate.value);
  const speedingUp = ui.tempoChange.value === "accelerando";
  const current = Number(Tone.Transport.bpm.value);
  const next = clamp(current + (speedingUp ? rate : -rate), 40, 260);
  if (next === current) {
    const message = speedingUp
      ? "Accelerando reached the maximum BPM limit (260)."
      : "Ritardando reached the minimum BPM limit (40).";
    if (tempoLimitNotice !== message) setStatus(message);
    tempoLimitNotice = message;
    return;
  }
  tempoLimitNotice = "";
  Tone.Transport.bpm.value = next;
  ui.bpm.value = String(Math.round(next));
  showPlayingStatus();
}

/** Setlist: dopo i giri previsti passa al brano seguente, senza interrompere il flusso. */
function setlistLap(info) {
  const list = state.setlist;
  if (!list) return;
  list.laps += 1;
  if (list.laps < (Number(ui.formRepeats.value) || 1)) return;
  list.laps = -Infinity; // un solo passaggio al brano seguente
  Tone.Draw.schedule(() => void advanceSetlist(), info?.endsAt ?? Tone.now());
}

async function advanceSetlist() {
  const list = state.setlist;
  if (!list || !player.isPlaying()) return;
  list.index += 1;
  if (list.index >= list.queue.length) {
    state.setlist = null;
    stop();
    toast(`Setlist “${list.name}” finished ✓`);
    return;
  }
  const next = list.queue[list.index];
  stop({ keepSetlist: true });
  list.laps = 0;
  loadSession({ ...next.settings, name: next.name });
  toast(`Next: ${next.name} (${list.index + 1}/${list.queue.length})`);
  await start();
}

/** Suona i brani di una setlist uno dopo l'altro. */
function playSetlist(name, queue) {
  state.setlist = { name, queue, index: 0, laps: 0 };
  stop({ keepSetlist: true });
  loadSession({ ...queue[0].settings, name: queue[0].name });
  toast(`Setlist “${name}”: ${queue.length} song${queue.length === 1 ? "" : "s"}, ${ui.formRepeats.value}x each ✓`);
  void start();
}

const playerHandlers = {
  onCycle: (info) => {
    applyTempoChange();
    setlistLap(info);
  },
  getPractice: () => ({ keyCycle: ui.keyCycle.checked, dropout: ui.dropout.value }),
  onChord: ({ chordIndex, sectionIndex }, pass) => {
    if (!player.isPlaying()) return;
    state.pass = pass;
    const chart = readChart();
    const entry = (chart.plain ? chart.progression : chart.sections[sectionIndex]?.progression)?.[chordIndex];
    state.cell = entry?.cell ?? null;
    state.activeSymbol = entry && !entry.nc ? entry.symbol : null;
    render();
  },
};

async function loadSounds() {
  const missing = await player.prepare(currentInstruments());
  if (missing.length) toast(`Samples unavailable (${missing.join(", ")}), using synth.`, { error: true });
}

let starting = false; // evita due avvii mentre i campioni si caricano
let stopCount = 0; // uno stop arrivato durante il caricamento annulla l'avvio
let stopsAtStart = 0;
let restartWanted = false; // Play premuto di nuovo mentre l'avvio annullato stava ancora caricando
let tools = null;

/** Dove cade (in quarti nel loop) il primo accordo della cella scelta. */
function offsetOfCell(song, cell) {
  const chart = readChart();
  const { events } = buildTimeline(song);
  const hit = events.find((event) => {
    if (event.track !== "chord") return false;
    const entry = (chart.plain ? chart.progression : chart.sections[event.sectionIndex]?.progression)?.[event.chordIndex];
    return entry?.cell && entry.cell.si === cell.si && entry.cell.bi === cell.bi && entry.cell.ci === cell.ci;
  });
  return hit?.time ?? 0;
}

async function start() {
  if (starting) {
    if (stopCount !== stopsAtStart) {
      restartWanted = true;
      tools?.onLoopStart();
      setStatus("Loading sounds...");
    }
    return;
  }
  starting = true;
  tools?.onLoopStart();
  stopsAtStart = stopCount;
  try {
    if (!window.Tone) throw new Error("Tone.js is not loaded. Reload the page.");
    const bpm = readBpm();
    parseTimeSignature(ui.timeSignature.value);
    refreshProgression();
    newSeed();
    setStatus("Loading sounds...");
    player.setMix(currentMix());
    await loadSounds();
    if (stopCount !== stopsAtStart) return;
    state.pass = 0;
    state.cycles = 0;
    const song = currentSong();
    player.start(song, bpm, playerHandlers, {
      countIn: ui.countIn.checked, countBars: Number(ui.countBars.value) || 1,
      from: state.startFrom ? offsetOfCell(song, state.startFrom) : 0,
    });
    state.startFrom = null;
    tempoLimitNotice = "";
    updateControls();
    replaceUrl();
    showPlayingStatus();
  } catch (error) {
    console.error(error);
    setStatus(error.message || "Startup error.", true);
  } finally {
    starting = false;
    if (restartWanted) {
      restartWanted = false;
      void start();
    }
  }
}

function stop({ keepSetlist = false } = {}) {
  if (!keepSetlist) state.setlist = null;
  stopCount += 1;
  restartWanted = false;
  player.stop();
  state.pass = 0;
  state.cell = null;
  state.activeSymbol = null;
  updateControls();
  render();
  setStatus("Stopped.");
}

/** Riprogramma il loop dopo una modifica, senza fermare la riproduzione. */
function reschedule({ reseed = false } = {}) {
  if (!player.isPlaying()) return false;
  return attempt(() => {
    refreshProgression();
    if (reseed) newSeed();
    player.schedule(currentSong(), playerHandlers);
    showPlayingStatus();
  }, "Unable to update the loop.");
}

function restartIfPlaying() {
  if (player.isPlaying()) void start();
}

function replaceUrl() {
  window.history.replaceState({}, "", `${window.location.pathname}?${settingsToParams(collectSettings())}`);
  return window.location.href;
}

function saveSettings() {
  attempt(() => {
    parseTimeSignature(ui.timeSignature.value);
    readChart();
    writeStoredSettings(localStorage, collectSettings());
    replaceUrl();
    setStatus("Settings saved in the browser.");
    toast("Settings saved ✓");
  }, "Unable to save settings.");
}

async function copyLink() {
  await copyText(replaceUrl());
  toast("Link copied ✓");
}

async function copyIReal() {
  try {
    const link = exportIReal({
      name: state.songName, chart: ui.chart.value, beatStyle: ui.beatStyle.value,
      endChord: ui.endChord.value.trim(), timeSignature: ui.timeSignature.value,
    });
    await copyText(link);
    toast("iReal Pro link copied: paste it in iReal Pro ✓");
  } catch (error) {
    setStatus(error.message, true);
    toast(error.message, { error: true });
  }
}

/** Rimpiazza la chart, con possibilità di annullare e di tornare indietro dal pulsante Undo ⟲. */
function replaceChart(text, message, { remember = true } = {}) {
  if (remember) {
    state.history.push({ chart: ui.chart.value, endChord: ui.endChord.value });
    if (state.history.length > MAX_PROGRESSION_HISTORY) state.history.shift();
    editor.remember(ui.chart.value);
  }
  ui.chart.value = text;
  updateControls();
  attempt(() => {
    refreshProgression(message);
    toast(message);
    restartIfPlaying();
  }, "Invalid chart.");
}

function currentModel() {
  const model = parseChart(ui.chart.value);
  if (model.errors.length) throw new Error("Fix the errors in the chart text first.");
  return model;
}

function transposeProgression(semitones) {
  attempt(() => {
    const model = currentModel();
    const endChord = ui.endChord.value.trim();
    transposeChart(model, semitones);
    const text = serializeChart(model);
    const previousEnd = ui.endChord.value;
    if (endChord) ui.endChord.value = transposeChordToken(endChord, semitones);
    const message = `Chart transposed ${semitones > 0 ? "+1" : "-1"} semitone.`;
    state.history.push({ chart: ui.chart.value, endChord: previousEnd, scaleChoices: state.scaleChoices });
    state.scaleChoices = Object.fromEntries(Object.entries(state.scaleChoices)
      .map(([chord, scale]) => [transposeChordToken(chord, semitones), scale]));
    if (state.history.length > MAX_PROGRESSION_HISTORY) state.history.shift();
    editor.remember(ui.chart.value);
    ui.chart.value = text;
    updateControls();
    refreshProgression();
    setStatus(message);
    toast(message);
    restartIfPlaying();
  }, "Unable to transpose the chart.");
}

function undoTranspose() {
  if (state.history.length === 0) return;
  const previous = state.history.pop();
  ui.chart.value = previous.chart;
  ui.endChord.value = previous.endChord;
  if (previous.scaleChoices) state.scaleChoices = previous.scaleChoices;
  updateControls();
  attempt(() => {
    refreshProgression("Change undone.");
    toast("Change undone.");
    restartIfPlaying();
  }, "Unable to undo.");
}

function generate() {
  attempt(() => {
    const [tonic, mode] = ui.genKey.value.split(" ");
    const genre = ui.genGenre.value;
    const { text, romans } = generateProgression({
      tonic,
      minor: mode === "minor",
      genre,
      length: Number(ui.genLength.value),
      complexity: Number(ui.genComplexity.value),
      seed: Math.floor(Math.random() * 2 ** 31),
    });
    const message = `New ${GENRES[genre].name} progression in ${tonic} ${mode} ✓`;
    const generated = parseChart(legacyToChart({ progression: text })).sections[0].bars;
    if (ui.genTarget.value === "chart") {
      ui.endChord.value = "";
      replaceChart(legacyToChart({ progression: text }), message);
    } else {
      const model = currentModel();
      if (ui.genTarget.value === "section") appendSection(model, `${GENRES[genre].name}`, generated);
      else if (!editor.getSelection().length) throw new Error("Select some bars on the grid first (Edit mode).");
      else replaceBars(model, editor.getSelection(), generated);
      replaceChart(serializeChart(model), message);
    }
    ui.genRomans.textContent = romans;
  }, "Unable to generate.");
}

function reharmonizeCurrent() {
  attempt(() => {
    const model = currentModel();
    const targets = model.sections.flatMap((section) => section.bars)
      .filter((bar) => !bar.rep && bar.chords.length && bar.chords.every((chord) => !chord.nc));
    if (!targets.length) throw new Error("Nothing to reharmonize in this chart.");
    const tokens = targets.map((bar) => bar.chords.map((chord) => chord.sym).join("_"));
    const next = tokenizeProgression(reharmonize(tokens, Math.floor(Math.random() * 2 ** 31)));
    targets.forEach((bar, index) => {
      next[index].split("_").forEach((sym, ci) => { if (bar.chords[ci]) bar.chords[ci].sym = sym; });
    });
    ui.genRomans.textContent = "";
    replaceChart(serializeChart(model), "Chart reharmonized ✓");
  }, "Unable to reharmonize.");
}

function registerTapTempo() {
  const now = performance.now();
  const last = state.tapHits[state.tapHits.length - 1];
  if (last && now - last > 2200) state.tapHits = [];
  state.tapHits.push(now);
  if (state.tapHits.length > 6) state.tapHits.shift();

  if (state.tapHits.length < 2) {
    ui.tapValue.textContent = "...";
    setStatus("Tap tempo: keep tapping the pulse.");
    return;
  }

  const intervals = state.tapHits
    .slice(1)
    .map((hit, index) => hit - state.tapHits[index])
    .filter((interval) => interval >= 180 && interval <= 1500);
  if (intervals.length === 0) throw new Error("Tap tempo is too irregular. Retry with a steadier pulse.");

  const average = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  const bpm = clamp(Math.round(60000 / average), 40, 260);
  ui.bpm.value = String(bpm);
  ui.tapValue.textContent = String(bpm);
  if (player.isPlaying()) {
    Tone.Transport.bpm.rampTo(bpm, 0.05);
    showPlayingStatus();
  } else {
    setStatus(`Tap tempo captured: ${bpm} BPM.`);
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const timestamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

/** Render offline e download: `encode` trasforma l'AudioBuffer in un Blob. */
async function exportAudio(extension, encode) {
  const label = extension.toUpperCase();
  ui.exportBtn.disabled = true;
  ui.exportWavBtn.disabled = true;
  ui.playBtn.disabled = true;
  setStatus(`Rendering ${label}...`);
  ui.exportProgress.removeAttribute("value"); // indeterminata durante il render
  ui.exportProgress.hidden = false;
  try {
    const bpm = readBpm();
    if (!state.seed) newSeed();
    const rendered = await renderSong(currentSong({ live: false }), { bpm, mix: currentMix(), repeats: EXPORT_LOOP_REPEATS });
    const peak = getBufferPeak(rendered);
    if (peak < 0.0001) console.warn("Rendered buffer peak is very low:", peak);
    const blob = await encode(rendered, (ratio) => { ui.exportProgress.value = ratio; });
    downloadBlob(blob, `${FILE_PREFIX}-${timestamp()}.${extension}`);
    setStatus(`${label} export complete.`);
    toast(`${label} downloaded ✓`);
  } catch (error) {
    console.error(error);
    setStatus(error.message || `${label} export error.`, true);
    toast(`${label} export failed.`, { error: true });
  } finally {
    ui.exportProgress.hidden = true;
    ui.exportBtn.disabled = false;
    ui.exportWavBtn.disabled = false;
    ui.playBtn.disabled = player.isPlaying();
  }
}

const exportMp3 = () => exportAudio("mp3", encodeAudioBufferToMp3);
const exportWav = () =>
  exportAudio("wav", (buffer) => new Blob([encodeWav(buffer)], { type: "audio/wav" }));

function updateMidiPanel(progress, title, meta, isError = false) {
  ui.midiExportPanel.hidden = false;
  ui.midiExportProgressBar.style.width = `${progress}%`;
  ui.midiExportTitle.textContent = title;
  ui.midiExportMeta.textContent = meta;
  ui.midiExportMeta.style.color = isError ? "#ff8f8f" : "";
}

function exportMidi() {
  ui.midiDownloadLink.hidden = true;
  try {
    const bpm = readBpm();
    if (!state.seed) newSeed();
    const song = currentSong({ live: false });
    const timeline = buildTimeline(song, exportOptions(song, 1));
    const bytes = createMidiFile({ events: timeline.events, bpm, timeSignature: song.timeSignature, instruments: song.instruments, meters: timeline.meters });
    const filename = `${FILE_PREFIX}-${timestamp()}.mid`;
    if (state.midiUrl) URL.revokeObjectURL(state.midiUrl);
    state.midiUrl = URL.createObjectURL(new Blob([bytes], { type: "audio/midi" }));
    ui.midiDownloadLink.hidden = false;
    ui.midiDownloadLink.href = state.midiUrl;
    ui.midiDownloadLink.download = filename;
    ui.midiDownloadLink.textContent = `Drag or download ${filename}`;
    updateMidiPanel(100, filename, "Ready. Drag this chip into your DAW or click to download.");
    setStatus("MIDI export complete.");
    toast("MIDI ready ✓");
  } catch (error) {
    console.error(error);
    updateMidiPanel(100, "MIDI export failed", error.message || "Unknown MIDI export error.", true);
    setStatus(error.message || "MIDI export error.", true);
  }
}

function setChordLength(value, label) {
  ui.chordLength.value = value;
  if (player.isPlaying()) reschedule();
  else setStatus(`Bar length set to ${label}.`);
}

function onClick(element, action) {
  element.addEventListener("click", action);
}

function onChange(element, action) {
  element.addEventListener("change", action);
}

onClick(ui.playBtn, () => void start());
onClick(ui.stopBtn, stop);
onClick(ui.exportBtn, () => void exportMp3());
onClick(ui.exportWavBtn, () => void exportWav());
onChange(ui.keyCycle, () => { render(); setStatus(ui.keyCycle.checked ? "Key cycle on: up a fourth at every loop." : "Key cycle off."); });
onChange(ui.dropout, () => setStatus(ui.dropout.value ? "Silent bars on, from the second loop." : "Silent bars off."));
onChange(ui.earTraining, () => { render(); setStatus(ui.earTraining.checked ? "Ear training: chords hidden on one loop, shown on the next." : "Chords visible."); });
onClick(ui.exportMidiBtn, exportMidi);
onClick(ui.copyLinkBtn, () => void copyLink());
onClick(ui.irealCopyBtn, () => void copyIReal());
onClick(ui.printBtn, () => attempt(() => {
  readChart({ live: false });
  printCharts([{ name: state.songName, settings: collectSettings() }]);
}, "Unable to print."));
onClick(ui.saveSettingsBtn, saveSettings);
onClick(ui.tapBtn, () => attempt(registerTapTempo, "Tap tempo error."));
onClick(ui.transposeDownBtn, () => transposeProgression(-1));
onClick(ui.transposeUpBtn, () => transposeProgression(1));
onClick(ui.undoTransposeBtn, undoTranspose);
onClick(ui.generateBtn, generate);
onClick(ui.reharmonizeBtn, reharmonizeCurrent);
ui.genComplexity.addEventListener("input", () => { ui.genComplexityValue.textContent = ui.genComplexity.value; });
["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"].forEach((tonic) => {
  ui.genKey.add(new Option(`${tonic} major`, `${tonic} major`));
  ui.genKey.add(new Option(`${tonic} minor`, `${tonic} minor`));
});
Object.entries(GENRES).forEach(([id, genre]) => ui.genGenre.add(new Option(genre.name, id)));
onClick(ui.showScalesBtn, () => {
  state.showScales = !state.showScales;
  updateControls();
  render();
});
onClick(ui.harmonyBtn, () => void toggleHarmony());
onClick(ui.showNotesBtn, () => {
  state.showNotes = !state.showNotes;
  updateControls();
  render();
});

onChange(ui.presetProgression, () => {
  if (!ui.presetProgression.value) return;
  const text = legacyToChart({ progression: ui.presetProgression.value });
  ui.presetProgression.value = "";
  ui.endChord.value = "";
  replaceChart(text, "Preset loaded ✓");
});
onChange(ui.bpm, () => {
  if (!player.isPlaying()) return;
  attempt(() => {
    Tone.Transport.bpm.rampTo(readBpm(), 0.05);
    showPlayingStatus();
  }, "Invalid BPM.");
});
MIX_FIELDS.forEach((key) => ui[key].addEventListener("input", () => player.setMix(currentMix())));

/** Cambio di suono: carica i campioni prima di riprogrammare il loop. */
async function changeSound(options) {
  if (!player.isPlaying()) return false;
  await loadSounds();
  return reschedule(options);
}

onChange(ui.beatStyle, () => {
  const style = getStyle(ui.beatStyle.value);
  if (style.meter && !styleFitsMeter(style.id, attemptMeter())) {
    ui.timeSignature.value = style.meter;
    toast(`Time signature set to ${style.meter} for ${style.name}.`);
  }
  updateControls();
  sequencer.load();
  if (player.isPlaying()) void changeSound({ reseed: true });
  else setStatus(`Style: ${style.name} (typical tempo ${style.tempo} BPM).`);
});

function attemptMeter() {
  try {
    return parseTimeSignature(ui.timeSignature.value);
  } catch (_error) {
    return [0, 0];
  }
}

[ui.instrument, ui.bassSound, ui.kit].forEach((select) => onChange(select, () => void changeSound()));
onChange(ui.intensity, () => reschedule());
ui.intensity.addEventListener("input", updateControls);
onChange(ui.humanize, () => reschedule());
ui.swingAmount.addEventListener("input", () => {
  updateControls();
  reschedule();
});
onChange(ui.timeSignature, () => restartIfPlaying());
onChange(ui.countIn, () => setStatus(ui.countIn.checked ? "Count-in enabled." : "Count-in disabled."));
ui.timeSignature.addEventListener("blur", () => {
  attempt(() => {
    ui.timeSignature.value = parseTimeSignature(ui.timeSignature.value).join("/");
    setStatus("Time signature is valid.");
  }, "Invalid time signature.");
});
onChange(ui.chordLength, () => { toast(`Bar length: ${ui.chordLength.selectedOptions[0].textContent}`); restartIfPlaying(); });
onChange(ui.voicingMode, () => {
  if (!reschedule()) setStatus(`Voicing set to ${ui.voicingMode.value}.`);
});
onChange(ui.bassNote, () => {
  if (!reschedule()) setStatus(ui.bassNote.checked ? "Bass note enabled." : "Bass note disabled.");
});
onChange(ui.tempoChange, () => {
  tempoLimitNotice = "";
  updateControls();
  setStatus(ui.tempoChange.value ? `Tempo change set to ${ui.tempoChange.value}.` : "Tempo change disabled.");
});
ui.tempoChangeRate.addEventListener("input", updateControls);
onChange(ui.modalContext, render);
onChange(ui.endChord, () => {
  attempt(() => {
    const value = ui.endChord.value.trim();
    if (value) parseProgression(value);
    const message = value ? `Exports end on ${value}.` : "Exports end on the first chord.";
    setStatus(message);
    toast(message);
  }, "Invalid ending chord.");
});
let valueOnFocus = "";
let typing = 0;
ui.chart.addEventListener("focus", () => { valueOnFocus = ui.chart.value; });
ui.chart.addEventListener("input", () => {
  // mentre si scrive: errori in linea, e la griglia segue appena il testo è valido
  clearTimeout(typing);
  typing = setTimeout(() => {
    const model = parseChart(ui.chart.value);
    showChartErrors(model.errors);
    if (model.errors.length) return;
    attempt(() => {
      refreshProgression();
      reschedule();
    }, "Invalid chart.");
  }, 250);
});
ui.chart.addEventListener("blur", () => {
  clearTimeout(typing);
  if (valueOnFocus !== ui.chart.value) editor.remember(valueOnFocus);
  attempt(() => {
    const expanded = ui.chart.value.includes("[") ? null : expandRoman(ui.chart.value);
    if (expanded) {
      replaceChart(legacyToChart({ progression: expanded }), "Roman numerals converted ✓");
      return;
    }
    refreshProgression("Chart is valid.");
    reschedule();
  }, "Invalid chart.");
});
ui.midiDownloadLink.addEventListener("dragstart", (event) => {
  if (!state.midiUrl) return;
  event.dataTransfer.effectAllowed = "copy";
  event.dataTransfer.setData("DownloadURL", `audio/midi:${ui.midiDownloadLink.download}:${state.midiUrl}`);
  event.dataTransfer.setData("text/uri-list", state.midiUrl);
  event.dataTransfer.setData("text/plain", ui.midiDownloadLink.download);
});

function cycleViewKey() {
  const keys = Object.keys(INSTRUMENT_KEYS);
  state.viewKey = keys[(keys.indexOf(state.viewKey) + 1) % keys.length];
  updateControls();
  render();
  const message = state.viewKey === "C" ? "Chart in concert pitch." : `Chart written for ${state.viewKey} instruments.`;
  setStatus(message);
  toast(message);
}
onClick(ui.viewKeyBtn, cycleViewKey);

const isTypingContext = (target) => {
  const field = target?.closest?.("input, textarea, select");
  // slider, spunte e bottoni non sono campi di testo: lì le scorciatoie valgono
  return Boolean(field && !["range", "checkbox", "button", "submit"].includes(field.type)) || Boolean(target?.isContentEditable);
};

const togglePlay = () => (player.isPlaying() ? stop() : void start());
const tapTempo = () => attempt(registerTapTempo, "Tap tempo error.");

const SHORTCUTS = {
  " ": togglePlay,
  enter: tapTempo,
  p: togglePlay,
  "+": () => transposeProgression(1),
  "=": () => transposeProgression(1),
  "-": () => transposeProgression(-1),
  1: () => setChordLength("1m", "1x"),
  2: () => setChordLength("2m", "2x"),
  3: () => setChordLength("2n", "½x"),
  4: () => setChordLength("4n", "¼x"),
  b: cycleViewKey,
  ",": () => cycleScale(-1),
  ".": () => cycleScale(1),
  e: () => toggleEdit(),
  s: saveSettings,
};

// chi naviga con Tab deve poter attivare i controlli con Space e Invio; dopo un click valgono le scorciatoie
let tabbing = false;
window.addEventListener("pointerdown", () => { tabbing = false; }, true);
window.addEventListener("keydown", (event) => { if (event.key === "Tab") tabbing = true; }, true);
const activatesFocused = (event) => tabbing && (event.key === " " || event.key === "Enter")
  && Boolean(event.target.closest?.("button, summary, a[href], input[type=checkbox]"));

const shortcutFor = (event) => {
  if (document.querySelector("dialog[open]") || activatesFocused(event)) return null;
  if (event.ctrlKey || event.metaKey || event.altKey || isTypingContext(event.target)) return null;
  // sulla griglia in modifica le lettere sono accordi: restano solo Space e Invio
  if (event.target.closest?.(".chart-grid.editing") && event.key !== " ") return null;
  return SHORTCUTS[event.key.toLowerCase()];
};

// alcuni browser attivano il bottone a fuoco al rilascio di Space
window.addEventListener("keyup", (event) => {
  if (shortcutFor(event)) event.preventDefault();
});

window.addEventListener("keydown", (event) => {
  const action = shortcutFor(event);
  if (!action) return;
  // blocca anche il click nativo sul bottone a fuoco, che raddoppierebbe l'azione
  event.preventDefault();
  if (!event.repeat) action();
});

function loadSession(session) {
  state.songName = session.name || "Chordaloopa chart";
  applySettings(session);
  updateControls();
  ui.tapValue.textContent = ui.bpm.value;
  attempt(() => {
    refreshProgression(`Session “${session.name}” loaded.`);
    replaceUrl();
    restartIfPlaying();
  }, "Unable to load the session.");
}

editor = initChartEditor({
  grid: ui.chartGrid,
  textarea: ui.chart,
  panel: ui.chartEditor,
  getKey: () => ui.genKey.value,
  getMeter: () => parseTimeSignature(ui.timeSignature.value).join("/"),
  onChange: () => {
    attempt(() => {
      refreshProgression();
      reschedule();
    }, "Invalid chart.");
  },
  onPick: ({ positions, ci, drag }) => {
    attempt(() => {
      if (drag) {
        setLoop(positions);
        toast(`Looping ${state.loopOrder.length} bar${state.loopOrder.length === 1 ? "" : "s"} ✓`);
        refreshProgression();
        updateLoopButton();
        state.startFrom = null;
        if (player.isPlaying()) void start();
        else setStatus("Press Space to loop the selected bars.");
      } else {
        const [first] = positions;
        if (state.loopOrder) {
          state.loopOrder = null;
          toast("Loop off: the whole chart plays.");
        }
        updateLoopButton();
        refreshProgression();
        state.startFrom = { si: first.si, bi: first.bi, ci };
        if (!player.isPlaying()) setStatus("Press Space to play from here.");
      }
    }, "Unable to start from here.");
  },
  onSelect: (selection) => {
    state.selection = selection;
    updateLoopButton();
    if (state.diagram) render();
  },
});

diagram = initDiagram(ui.diagram);
const loopButton = ui.chartEditor.querySelector('[data-action="loop"]');

function updateLoopButton() {
  loopButton.textContent = state.loopOrder ? "Loop: on" : "Loop selection";
  loopButton.classList.toggle("active", Boolean(state.loopOrder));
  loopButton.disabled = !state.loopOrder && state.selection.length === 0;
}

/** Imposta il loop sulle battute date (con l'ombra di un %%), senza ritornelli né salti. */
function setLoop(positions) {
  const model = currentModel();
  const wanted = new Map();
  positions.forEach(({ si, bi }) => {
    wanted.set(`${si}:${bi}`, { si, bi });
    const bar = model.sections[si]?.bars[bi];
    if (bar?.rep === 2 && bar.repFirst) wanted.set(`${si}:${bi + 1}`, { si, bi: bi + 1 });
  });
  if (!wanted.size) throw new Error("Select some bars first.");
  state.loopOrder = [...wanted.values()].sort((a, b) => a.si - b.si || a.bi - b.bi);
}

/** Suona in loop solo le battute selezionate, senza ritornelli né salti. */
function toggleLoop() {
  attempt(() => {
    if (state.loopOrder) {
      state.loopOrder = null;
      toast("Loop off: the whole chart plays.");
    } else {
      setLoop(state.selection);
      toast(`Looping ${state.loopOrder.length} bar${state.loopOrder.length === 1 ? "" : "s"} ✓`);
    }
    updateLoopButton();
    refreshProgression();
    if (player.isPlaying()) void start();
    else setStatus(state.loopOrder ? "Press Play to loop the selection." : "Loop off.");
  }, "Unable to loop the selection.");
}

function toggleEdit() {
  editor.setEditing(!editor.isEditing());
  updateControls();
  const message = editor.isEditing() ? "Edit mode: click, drag, double-click or type on the grid." : "Edit mode off.";
  setStatus(message);
  toast(message);
  if (editor.isEditing()) ui.chartGrid.focus({ preventScroll: true });
}

loopButton.addEventListener("click", toggleLoop);
onClick(ui.editBtn, toggleEdit);
onClick(ui.diagramBtn, () => {
  state.diagram = !state.diagram;
  diagram.show(state.diagram);
  updateControls();
  render();
  toast(state.diagram ? "Chord diagrams on." : "Chord diagrams off.");
});
onClick(ui.romanBtn, () => {
  state.roman = !state.roman;
  updateControls();
  render();
  toast(state.roman ? "Chords shown as roman numerals (relative to the ending chord, or the first chord)." : "Chord symbols shown.");
});
onClick(ui.styleBtn, () => {
  state.chordStyle = state.chordStyle === "ireal" ? "text" : "ireal";
  updateControls();
  render();
  toast(state.chordStyle === "ireal" ? "Lead-sheet symbols (Δ − ø)." : "Text symbols.");
});
onChange(ui.formRepeats, () => {
  render();
  const message = `Exports play the song ${ui.formRepeats.value}x.`;
  setStatus(message);
  toast(message);
});
onChange(ui.playTranspose, () => {
  const semitones = Number(ui.playTranspose.value);
  const message = semitones ? `Audio transposed ${semitones > 0 ? "+" : ""}${semitones}; the chart stays as written.` : "Audio in the written key.";
  setStatus(message);
  toast(message);
  restartIfPlaying();
});
onChange(ui.countBars, () => setStatus(`Count-in: ${ui.countBars.value} bar${ui.countBars.value === "1" ? "" : "s"}.`));

tools = initTools({
  songTempo: () => {
    try {
      return fromSongTempo(readBpm(), parseTimeSignature(ui.timeSignature.value));
    } catch (_error) {
      return fromSongTempo(90, [4, 4]); // campo BPM o metro a metà scrittura
    }
  },
  /** @returns true se c'era un loop (o un avvio in corso) da fermare. */
  stopLoop: () => {
    if (!player.isPlaying() && !starting) return false;
    stop();
    return true;
  },
});
initTabs();
initGuide();
initLibrary({
  getSettings: collectSettings,
  loadSettings: loadSession,
  download: downloadBlob,
  playSetlist,
  printEntries: printCharts,
});
initPwa({
  onPlay: () => { if (!player.isPlaying()) void start(); },
  onStop: () => { if (player.isPlaying()) stop(); },
});

function fillStyleList(selected) {
  ui.beatStyle.replaceChildren();
  const styles = allStyles();
  const grouped = new Set();
  const group = (label, list) => {
    if (!list.length) return;
    const node = document.createElement("optgroup");
    node.label = label;
    list.forEach((style) => node.append(new Option(style.custom ? `★ ${style.name}` : style.name, style.id)));
    ui.beatStyle.append(node);
  };
  STYLE_GROUPS.forEach(([label, ids]) => {
    const list = ids.map((id) => styles.find((style) => style.id === id)).filter(Boolean);
    list.forEach((style) => grouped.add(style.id));
    group(label, list);
  });
  group("★ Your styles", styles.filter((style) => !grouped.has(style.id)));
  ui.beatStyle.value = selected;
}

loadCustomStyles(localStorage);
fillStyleList("rock");
sequencer = initSequencer({
  getStyleId: () => ui.beatStyle.value,
  onDraft: () => reschedule(),
  onSaved: (id) => {
    fillStyleList(id);
    updateControls();
    sequencer.load();
    if (player.isPlaying()) void changeSound();
  },
  download: downloadBlob,
});
sequencer.load();

const stored = readStoredSettings(localStorage);
const fromUrl = settingsFromQuery(window.location.search, stored);
if (fromUrl || stored) {
  applySettings(fromUrl || stored);
  setStatus(fromUrl ? "Settings loaded from the URL." : "Settings loaded from the browser.");
}
updateControls();
ui.tapValue.textContent = ui.bpm.value;
attempt(() => refreshProgression(), "Initial parsing error.");
