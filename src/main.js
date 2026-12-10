// Bootstrap e binding della UI.
import { INSTRUMENT_KEYS, parseProgression, parseTimeSignature, rewriteProgression, tokenizeProgression, transposeChordToken, writtenChord } from "./theory/chords.js";
import { buildTimeline, exportOptions } from "./engine/song.js";
import { generateProgression, GENRES, reharmonize } from "./generator/progressions.js";
import { expandRoman } from "./generator/roman.js";
import { initStructure } from "./ui/structure.js";
import { hashString } from "./engine/random.js";
import { createMidiFile } from "./midi/smf.js";
import { encodeWav } from "./audio/wav.js";
import { keyCycleShift } from "./engine/practice.js";
import { allStyles, getStyle, resolveInstruments } from "./styles/index.js";
import { loadCustomStyles } from "./styles/custom.js";
import { initSequencer } from "./ui/sequencer.js";
import { styleFitsMeter } from "./engine/arrangement.js";
import * as player from "./audio/player.js";
import { renderSong } from "./audio/render.js";
import { encodeAudioBufferToMp3, getBufferPeak } from "./audio/encode.js";
import {
  normalizeSettings, readStoredSettings, settingsFromQuery, settingsToParams, writeStoredSettings,
} from "./storage/settings.js";
import { renderChart, renderModalBadge } from "./ui/chordlist.js";
import { toast } from "./ui/toast.js";
import { initLibrary } from "./ui/library.js";
import { initTabs } from "./ui/tabs.js";
import { initGuide } from "./ui/guide.js";
import { initPwa, setPlaybackState } from "./ui/pwa.js";

const EXPORT_LOOP_REPEATS = 4;
const MAX_PROGRESSION_HISTORY = 10;
const FILE_PREFIX = "chordaloopa";

const SETTING_FIELDS = ["tempoEvery", "dropout", "bpm", "beatStyle", "chordLength", "instrument", "timeSignature", "progression",
  "chordVolume", "rhythmVolume", "voicingMode", "swingAmount", "tempoChange", "tempoChangeRate",
  "modalContext", "endChord", "intensity", "humanize", "kit", "bassSound", "bassVolume", "padVolume", "reverb"];
const SETTING_TOGGLES = ["keyCycle", "earTraining", "bassNote", "countIn", "muteDrums", "muteBass", "muteComp", "mutePad"];
const MIX_FIELDS = ["rhythmVolume", "bassVolume", "chordVolume", "padVolume", "reverb",
  "muteDrums", "muteBass", "muteComp", "mutePad"];

const ui = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((element) => [element.id, element]),
);

const state = {
  chords: [],
  activeIndex: -1,
  seed: 0,
  showScales: false,
  showNotes: true,
  viewKey: "C",
  midiUrl: null,
  pass: 0,
  cycles: 0,
  tapHits: [],
  history: [],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
let structure = null;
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

function collectSettings() {
  return {
    ...Object.fromEntries(SETTING_FIELDS.map((key) => [key, ui[key].value])),
    ...Object.fromEntries(SETTING_TOGGLES.map((key) => [key, ui[key].checked])),
    sections: structure.get(),
    showScales: state.showScales,
    showNotes: state.showNotes,
    viewKey: state.viewKey,
  };
}

function applySettings(raw) {
  const settings = normalizeSettings(raw);
  SETTING_FIELDS.forEach((key) => { ui[key].value = settings[key]; });
  SETTING_TOGGLES.forEach((key) => { ui[key].checked = settings[key]; });
  structure.set(settings.sections);
  if (ui.beatStyle.selectedIndex < 0) ui.beatStyle.value = "rock"; // stile personale non presente qui
  sequencer.load();
  state.sectionIndex = 0;
  state.showScales = settings.showScales;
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

function parsedSections() {
  return structure.get().map((section) => {
    try {
      return { ...section, progression: parseProgression(section.progression) };
    } catch (error) {
      throw new Error(`Section “${section.name}”: ${error.message}`);
    }
  });
}

/** La "song" corrente nel formato del motore. */
function currentSong() {
  return sequencer.apply({
    progression: parseProgression(ui.progression.value),
    sections: parsedSections(),
    endChord: ui.endChord.value.trim() ? parseProgression(ui.endChord.value)[0] : null,
    chordLength: ui.chordLength.value,
    timeSignature: parseTimeSignature(ui.timeSignature.value),
    style: ui.beatStyle.value,
    swingAmount: ui.swingAmount.value,
    voicingMode: ui.voicingMode.value,
    transpose: 0,
    bass: ui.bassNote.checked,
    intensity: Number(ui.intensity.value),
    humanize: Number(ui.humanize.value),
    instruments: currentInstruments(),
    seed: state.seed,
  });
}

function newSeed() {
  state.seed = hashString(`${ui.beatStyle.value}|${ui.timeSignature.value}|${ui.progression.value}|${Date.now()}`);
}

function render() {
  const sections = structure.get();
  ui.monitorTitle.textContent = sections.length ? sections[state.sectionIndex]?.name ?? "Song" : "Looped Chords";
  ui.exportBtn.textContent = sections.length ? "Export MP3 (song)" : "Export MP3 (4 loops)";
  structure.highlight(player.isPlaying() && sections.length ? state.sectionIndex : -1);
  // pratica: tonalità del giro in corso e accordi nascosti nei giri pari
  const playing = player.isPlaying();
  const shift = playing && ui.keyCycle.checked ? keyCycleShift(state.pass) : 0;
  const sounding = shift
    ? state.chords.map((chord) => parseProgression(transposeChordToken(chord.symbol, shift > 0 ? shift - 12 : shift))[0])
    : state.chords;
  // la vista per strumenti traspositori cambia solo le scritte, l'audio resta in suoni reali
  const shown = state.viewKey === "C"
    ? sounding
    : sounding.map((chord) => parseProgression(writtenChord(chord.symbol, state.viewKey))[0]);
  const hidden = ui.earTraining.checked && (!playing || state.pass % 2 === 0);
  renderChart(ui.chordList, shown, state.activeIndex, { ...state, hidden });
  renderModalBadge(ui.modalBadge, hidden ? [] : shown, state.activeIndex, ui.modalContext.value, state.showScales);
}

let progressFrame = 0;

/** Riempie la barra dell'accordo in corso, un fotogramma alla volta. */
function animateProgress() {
  if (!player.isPlaying()) {
    progressFrame = 0;
    return;
  }
  const bar = ui.chordList.querySelector("li.active .chord-progress");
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
  // con un brano il monitor segue la sezione in riproduzione
  const sections = parsedSections();
  state.sectionIndex = Math.min(state.sectionIndex ?? 0, Math.max(0, sections.length - 1));
  parseProgression(ui.progression.value);
  state.chords = sections.length ? sections[state.sectionIndex].progression : parseProgression(ui.progression.value);
  state.activeIndex = -1;
  render();
  if (statusMessage) setStatus(statusMessage);
}

function showPlayingStatus() {
  const style = getStyle(ui.beatStyle.value);
  const adapted = styleFitsMeter(style.id, parseTimeSignature(ui.timeSignature.value)) ? "" : " | pattern adapted to this meter";
  setStatus(
    `Playing ${style.name} | ${structure.get().length ? `${structure.get().length} sections` : `${state.chords.length} chords`} @ ${ui.bpm.value} BPM (${ui.timeSignature.value})${adapted}`,
  );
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

const playerHandlers = {
  onCycle: applyTempoChange,
  getPractice: () => ({ keyCycle: ui.keyCycle.checked, dropout: ui.dropout.value }),
  onChord: ({ chordIndex, sectionIndex }, pass) => {
    if (!player.isPlaying()) return;
    state.pass = pass;
    const sections = parsedSections();
    if (sections.length && sections[sectionIndex]) {
      state.sectionIndex = sectionIndex;
      state.chords = sections[sectionIndex].progression;
    }
    state.activeIndex = chordIndex;
    render();
  },
};

async function loadSounds() {
  const missing = await player.prepare(currentInstruments());
  if (missing.length) toast(`Samples unavailable (${missing.join(", ")}), using synth.`, { error: true });
}

let starting = false; // evita due avvii mentre i campioni si caricano

async function start() {
  if (starting) return;
  starting = true;
  try {
    if (!window.Tone) throw new Error("Tone.js is not loaded. Reload the page.");
    const bpm = readBpm();
    parseTimeSignature(ui.timeSignature.value);
    refreshProgression();
    newSeed();
    setStatus("Loading sounds...");
    player.setMix(currentMix());
    await loadSounds();
    state.pass = 0;
    state.cycles = 0;
    player.start(currentSong(), bpm, playerHandlers, { countIn: ui.countIn.checked });
    tempoLimitNotice = "";
    updateControls();
    replaceUrl();
    showPlayingStatus();
  } catch (error) {
    console.error(error);
    setStatus(error.message || "Startup error.", true);
  } finally {
    starting = false;
  }
}

function stop() {
  player.stop();
  state.sectionIndex = 0;
  state.pass = 0;
  state.activeIndex = -1;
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
    parseProgression(ui.progression.value);
    writeStoredSettings(localStorage, collectSettings());
    replaceUrl();
    setStatus("Settings saved in the browser.");
    toast("Settings saved ✓");
  }, "Unable to save settings.");
}

async function copyLink() {
  const href = replaceUrl();
  try {
    await navigator.clipboard.writeText(href);
  } catch (_error) {
    const helper = document.createElement("textarea");
    helper.value = href;
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    document.execCommand("copy");
    helper.remove();
  }
  toast("Link copied ✓");
}

function transposeProgression(semitones) {
  attempt(() => {
    const previous = { progression: ui.progression.value, sections: structure.get(), endChord: ui.endChord.value };
    ui.progression.value = rewriteProgression(previous.progression, semitones);
    if (previous.endChord.trim()) ui.endChord.value = rewriteProgression(previous.endChord, semitones);
    structure.set(previous.sections.map((section) => ({
      ...section,
      progression: rewriteProgression(section.progression, semitones),
    })));
    state.history.push(previous);
    if (state.history.length > MAX_PROGRESSION_HISTORY) state.history.shift();
    updateControls();
    refreshProgression();
    const message = `Progression transposed ${semitones > 0 ? "+1" : "-1"} semitone.`;
    setStatus(message);
    toast(message);
    restartIfPlaying();
  }, "Unable to transpose progression.");
}

function undoTranspose() {
  if (state.history.length === 0) return;
  const previous = state.history.pop();
  ui.progression.value = previous.progression;
  ui.endChord.value = previous.endChord;
  structure.set(previous.sections);
  updateControls();
  attempt(() => {
    refreshProgression("Transpose undone.");
    toast("Transpose undone.");
    restartIfPlaying();
  }, "Unable to undo transpose.");
}

/** Sostituisce la progressione, con possibilità di annullare. */
function replaceProgression(next, message) {
  state.history.push({ progression: ui.progression.value, sections: structure.get(), endChord: ui.endChord.value });
  if (state.history.length > MAX_PROGRESSION_HISTORY) state.history.shift();
  ui.progression.value = next;
  updateControls();
  attempt(() => {
    refreshProgression(message);
    toast(message);
    restartIfPlaying();
  }, "Invalid progression.");
}

function generate() {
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
  ui.endChord.value = "";
  replaceProgression(text, `New ${GENRES[genre].name} progression in ${tonic} ${mode} ✓`);
  ui.genRomans.textContent = romans;
}

function reharmonizeCurrent() {
  attempt(() => {
    parseProgression(ui.progression.value);
    const next = reharmonize(tokenizeProgression(ui.progression.value), Math.floor(Math.random() * 2 ** 31));
    ui.genRomans.textContent = "";
    replaceProgression(next, "Progression reharmonized ✓");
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
    const rendered = await renderSong(currentSong(), { bpm, mix: currentMix(), repeats: EXPORT_LOOP_REPEATS });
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
    const song = currentSong();
    const bytes = createMidiFile({ events: buildTimeline(song, exportOptions(song, 1)).events, bpm, timeSignature: song.timeSignature, instruments: song.instruments });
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
  else setStatus(`Chord duration set to ${label}.`);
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
onClick(ui.showNotesBtn, () => {
  state.showNotes = !state.showNotes;
  updateControls();
  render();
});

onChange(ui.presetProgression, () => {
  if (!ui.presetProgression.value) return;
  ui.progression.value = ui.presetProgression.value;
  ui.presetProgression.value = "";
  ui.endChord.value = "";
  attempt(() => {
    refreshProgression("Preset loaded.");
    toast("Preset loaded ✓");
    restartIfPlaying();
  }, "Unable to load preset.");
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
onChange(ui.chordLength, () => restartIfPlaying());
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
ui.progression.addEventListener("blur", () => {
  attempt(() => {
    const expanded = expandRoman(ui.progression.value);
    if (expanded) {
      replaceProgression(expanded, "Roman numerals converted ✓");
      return;
    }
    refreshProgression("Progression is valid.");
    reschedule();
  }, "Invalid progression.");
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
  1: () => setChordLength("1m", "1 bar"),
  2: () => setChordLength("2m", "2 bars"),
  3: () => setChordLength("2n", "2 beats"),
  4: () => setChordLength("4n", "1 beat"),
  b: cycleViewKey,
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
  applySettings(session);
  updateControls();
  ui.tapValue.textContent = ui.bpm.value;
  attempt(() => {
    refreshProgression(`Session “${session.name}” loaded.`);
    replaceUrl();
    restartIfPlaying();
  }, "Unable to load the session.");
}

structure = initStructure({
  getProgression: () => ui.progression.value,
  getIntensity: () => Number(ui.intensity.value),
  onChange: () => {
    attempt(() => {
      refreshProgression();
      reschedule();
    }, "Invalid section.");
  },
});

initTabs();
initGuide();
initLibrary({ getSettings: collectSettings, loadSettings: loadSession, download: downloadBlob });
initPwa({
  onPlay: () => { if (!player.isPlaying()) void start(); },
  onStop: () => { if (player.isPlaying()) stop(); },
});

function fillStyleList(selected) {
  ui.beatStyle.innerHTML = "";
  allStyles().forEach((style) => ui.beatStyle.add(new Option(style.custom ? `★ ${style.name}` : style.name, style.id)));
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
