// Bootstrap e binding della UI.
import { parseProgression, parseTimeSignature, rewriteProgression } from "./theory/chords.js";
import { buildEvents } from "./engine/arrangement.js";
import { hashString } from "./engine/random.js";
import { createMidiFile } from "./midi/smf.js";
import * as player from "./audio/player.js";
import { renderSong } from "./audio/render.js";
import { encodeAudioBufferToMp3, getBufferPeak } from "./audio/encode.js";
import {
  normalizeSettings, readStoredSettings, settingsFromQuery, settingsToParams, writeStoredSettings,
} from "./storage/settings.js";
import { renderChordList, renderModalBadge } from "./ui/chordlist.js";
import { toast } from "./ui/toast.js";
import { initLibrary } from "./ui/library.js";
import { initPwa, setPlaybackState } from "./ui/pwa.js";

const EXPORT_LOOP_REPEATS = 4;
const MAX_PROGRESSION_HISTORY = 10;
const FILE_PREFIX = "chordaloopa";

const ui = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((element) => [element.id, element]),
);

const state = {
  chords: [],
  activeIndex: -1,
  seed: 0,
  showScales: false,
  showGuideTones: false,
  midiUrl: null,
  tapHits: [],
  history: [],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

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
    bpm: ui.bpm.value,
    beatStyle: ui.beatStyle.value,
    chordLength: ui.chordLength.value,
    instrument: ui.instrument.value,
    timeSignature: ui.timeSignature.value,
    progression: ui.progression.value,
    chordVolume: ui.chordVolume.value,
    rhythmVolume: ui.rhythmVolume.value,
    transposeBb: ui.transposeBb.checked,
    voicingMode: ui.voicingMode.value,
    swingAmount: ui.swingAmount.value,
    bassNote: ui.bassNote.checked,
    tempoChange: ui.tempoChange.value,
    tempoChangeRate: ui.tempoChangeRate.value,
    modalContext: ui.modalContext.value,
    showScales: state.showScales,
    showGuideTones: state.showGuideTones,
  };
}

function applySettings(raw) {
  const settings = normalizeSettings(raw);
  ["bpm", "beatStyle", "chordLength", "instrument", "timeSignature", "progression", "chordVolume",
    "rhythmVolume", "voicingMode", "swingAmount", "tempoChange", "tempoChangeRate", "modalContext",
  ].forEach((key) => { ui[key].value = settings[key]; });
  ui.transposeBb.checked = settings.transposeBb;
  ui.bassNote.checked = settings.bassNote;
  state.showScales = settings.showScales;
  state.showGuideTones = settings.showGuideTones;
}

/** La "song" corrente nel formato del motore. */
function currentSong() {
  return {
    progression: parseProgression(ui.progression.value),
    chordLength: ui.chordLength.value,
    timeSignature: parseTimeSignature(ui.timeSignature.value),
    style: ui.beatStyle.value,
    swingAmount: ui.swingAmount.value,
    voicingMode: ui.voicingMode.value,
    transpose: ui.transposeBb.checked ? -2 : 0,
    bass: ui.bassNote.checked,
    seed: state.seed,
  };
}

function newSeed() {
  state.seed = hashString(`${ui.beatStyle.value}|${ui.timeSignature.value}|${ui.progression.value}|${Date.now()}`);
}

function render() {
  renderChordList(ui.chordList, state.chords, state.activeIndex, state);
  renderModalBadge(ui.modalBadge, state.chords, state.activeIndex, ui.modalContext.value, state.showScales);
}

function updateControls() {
  ui.showScalesBtn.textContent = state.showScales ? "Scales ●" : "Scales ○";
  ui.showGuideTonesBtn.textContent = state.showGuideTones ? "Guide tones ●" : "Guide tones ○";
  ui.showScalesBtn.classList.toggle("active", state.showScales);
  ui.showGuideTonesBtn.classList.toggle("active", state.showGuideTones);
  ui.swingAmountValue.textContent = `${ui.swingAmount.value}%`;
  ui.swingAmountWrap.classList.toggle("hidden", ui.beatStyle.value !== "swing");
  ui.tempoChangeRateValue.textContent = ui.tempoChangeRate.value;
  ui.tempoChangeRateWrap.classList.toggle("hidden", !ui.tempoChange.value);
  ui.undoTransposeBtn.disabled = state.history.length === 0;
  ui.playBtn.disabled = player.isPlaying();
  ui.stopBtn.disabled = !player.isPlaying();
  setPlaybackState(player.isPlaying());
}

function refreshProgression(statusMessage = "") {
  state.chords = parseProgression(ui.progression.value);
  state.activeIndex = -1;
  render();
  if (statusMessage) setStatus(statusMessage);
}

function showPlayingStatus() {
  const transpose = ui.transposeBb.checked ? " | transpose Bb (-2 st)" : "";
  setStatus(
    `Playing ${ui.beatStyle.value} | ${ui.instrument.value} | ${state.chords.length} chords @ ${ui.bpm.value} BPM (${ui.timeSignature.value})${transpose}`,
  );
}

let tempoLimitNotice = "";

function applyTempoChange() {
  if (!ui.tempoChange.value) return;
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
  getInstrument: () => ui.instrument.value,
  onCycle: applyTempoChange,
  onChord: (index) => {
    if (!player.isPlaying()) return;
    state.activeIndex = index;
    render();
  },
};

const volumes = () => [ui.chordVolume.value, ui.rhythmVolume.value];

async function start() {
  try {
    if (!window.Tone) throw new Error("Tone.js is not loaded. Reload the page.");
    const bpm = readBpm();
    parseTimeSignature(ui.timeSignature.value);
    refreshProgression();
    newSeed();
    await player.unlockAudio(volumes());
    if (ui.instrument.value === "piano") {
      setStatus("Loading piano samples...");
      if (!(await player.preloadPiano())) toast("Piano samples unavailable, using synth.", { error: true });
      await Tone.loaded();
    }
    player.start(currentSong(), bpm, playerHandlers);
    tempoLimitNotice = "";
    updateControls();
    replaceUrl();
    showPlayingStatus();
  } catch (error) {
    console.error(error);
    setStatus(error.message || "Startup error.", true);
  }
}

function stop() {
  player.stop();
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
    const previous = ui.progression.value;
    ui.progression.value = rewriteProgression(previous, semitones);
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
  ui.progression.value = state.history.pop();
  updateControls();
  attempt(() => {
    refreshProgression("Transpose undone.");
    toast("Transpose undone.");
    restartIfPlaying();
  }, "Unable to undo transpose.");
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

async function exportMp3() {
  ui.exportBtn.disabled = true;
  ui.playBtn.disabled = true;
  setStatus("Rendering MP3...");
  try {
    const bpm = readBpm();
    if (!state.seed) newSeed();
    const rendered = await renderSong(currentSong(), {
      bpm,
      instrument: ui.instrument.value,
      chordVolume: ui.chordVolume.value,
      rhythmVolume: ui.rhythmVolume.value,
      repeats: EXPORT_LOOP_REPEATS,
    });
    const peak = getBufferPeak(rendered);
    if (peak < 0.0001) console.warn("Rendered buffer peak is very low:", peak);
    downloadBlob(encodeAudioBufferToMp3(rendered), `${FILE_PREFIX}-${timestamp()}.mp3`);
    setStatus("MP3 export complete.");
    toast("MP3 downloaded ✓");
  } catch (error) {
    console.error(error);
    setStatus(error.message || "MP3 export error.", true);
    toast("MP3 export failed.", { error: true });
  } finally {
    ui.exportBtn.disabled = false;
    ui.playBtn.disabled = player.isPlaying();
  }
}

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
    const bytes = createMidiFile({ events: buildEvents(song), bpm, timeSignature: song.timeSignature });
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
onClick(ui.exportMidiBtn, exportMidi);
onClick(ui.copyLinkBtn, () => void copyLink());
onClick(ui.saveSettingsBtn, saveSettings);
onClick(ui.tapBtn, () => attempt(registerTapTempo, "Tap tempo error."));
onClick(ui.transposeDownBtn, () => transposeProgression(-1));
onClick(ui.transposeUpBtn, () => transposeProgression(1));
onClick(ui.undoTransposeBtn, undoTranspose);
onClick(ui.showScalesBtn, () => {
  state.showScales = !state.showScales;
  updateControls();
  render();
});
onClick(ui.showGuideTonesBtn, () => {
  state.showGuideTones = !state.showGuideTones;
  updateControls();
  render();
});

onChange(ui.presetProgression, () => {
  if (!ui.presetProgression.value) return;
  ui.progression.value = ui.presetProgression.value;
  ui.presetProgression.value = "";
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
ui.chordVolume.addEventListener("input", () => player.setVolumes(...volumes()));
ui.rhythmVolume.addEventListener("input", () => player.setVolumes(...volumes()));
onChange(ui.beatStyle, () => {
  updateControls();
  if (!reschedule({ reseed: true })) setStatus(`Selected beat style: ${ui.beatStyle.value}`);
});
ui.swingAmount.addEventListener("input", () => {
  updateControls();
  reschedule();
});
onChange(ui.timeSignature, () => restartIfPlaying());
ui.timeSignature.addEventListener("blur", () => {
  attempt(() => {
    ui.timeSignature.value = parseTimeSignature(ui.timeSignature.value).join("/");
    setStatus("Time signature is valid.");
  }, "Invalid time signature.");
});
onChange(ui.chordLength, () => restartIfPlaying());
onChange(ui.instrument, () => {
  if (ui.instrument.value === "piano" && player.isPlaying()) void player.preloadPiano();
  if (player.isPlaying()) showPlayingStatus();
});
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
ui.progression.addEventListener("blur", () => {
  attempt(() => {
    refreshProgression("Progression is valid.");
    reschedule();
  }, "Invalid progression.");
});
onChange(ui.transposeBb, () => {
  if (!reschedule()) {
    setStatus(ui.transposeBb.checked ? "Bb transpose enabled: playback -1 whole step." : "Bb transpose disabled.");
  }
});

ui.midiDownloadLink.addEventListener("dragstart", (event) => {
  if (!state.midiUrl) return;
  event.dataTransfer.effectAllowed = "copy";
  event.dataTransfer.setData("DownloadURL", `audio/midi:${ui.midiDownloadLink.download}:${state.midiUrl}`);
  event.dataTransfer.setData("text/uri-list", state.midiUrl);
  event.dataTransfer.setData("text/plain", ui.midiDownloadLink.download);
});

const isTypingContext = (target) =>
  Boolean(target?.closest?.("input, textarea, select") || target?.isContentEditable);

const SHORTCUTS = {
  p: () => (player.isPlaying() ? stop() : void start()),
  "+": () => transposeProgression(1),
  "=": () => transposeProgression(1),
  "-": () => transposeProgression(-1),
  1: () => setChordLength("1m", "1 bar"),
  2: () => setChordLength("2m", "2 bars"),
  3: () => setChordLength("2n", "2 beats"),
  4: () => setChordLength("4n", "1 beat"),
  b: () => {
    ui.transposeBb.checked = !ui.transposeBb.checked;
    ui.transposeBb.dispatchEvent(new Event("change"));
  },
  s: saveSettings,
};

window.addEventListener("keydown", (event) => {
  if (ui.library.open) return;
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTypingContext(event.target)) return;
  if (event.code === "Space") {
    event.preventDefault();
    attempt(registerTapTempo, "Tap tempo error.");
    return;
  }
  const action = SHORTCUTS[event.key.toLowerCase()];
  if (action) {
    event.preventDefault();
    action();
  }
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

initLibrary({ getSettings: collectSettings, loadSettings: loadSession, download: downloadBlob });
initPwa({
  onPlay: () => { if (!player.isPlaying()) void start(); },
  onStop: () => { if (player.isPlaying()) stop(); },
});

const stored = readStoredSettings(localStorage);
const fromUrl = settingsFromQuery(window.location.search, stored);
if (fromUrl || stored) {
  applySettings(fromUrl || stored);
  setStatus(fromUrl ? "Settings loaded from the URL." : "Settings loaded from the browser.");
}
updateControls();
ui.tapValue.textContent = ui.bpm.value;
attempt(() => refreshProgression(), "Initial parsing error.");
