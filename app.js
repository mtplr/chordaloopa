const ui = {
  bpm: document.getElementById("bpm"),
  beatStyle: document.getElementById("beatStyle"),
  swingAmountWrap: document.getElementById("swingAmountWrap"),
  swingAmount: document.getElementById("swingAmount"),
  swingAmountValue: document.getElementById("swingAmountValue"),
  chordLength: document.getElementById("chordLength"),
  instrument: document.getElementById("instrument"),
  timeSignature: document.getElementById("timeSignature"),
  modalContext: document.getElementById("modalContext"),
  progression: document.getElementById("progression"),
  presetProgression: document.getElementById("presetProgression"),
  chordVolume: document.getElementById("chordVolume"),
  rhythmVolume: document.getElementById("rhythmVolume"),
  voicingMode: document.getElementById("voicingMode"),
  transposeBb: document.getElementById("transposeBb"),
  transposeDownBtn: document.getElementById("transposeDownBtn"),
  transposeUpBtn: document.getElementById("transposeUpBtn"),
  undoTransposeBtn: document.getElementById("undoTransposeBtn"),
  bassNote: document.getElementById("bassNote"),
  tempoChange: document.getElementById("tempoChange"),
  tempoChangeRateWrap: document.getElementById("tempoChangeRateWrap"),
  tempoChangeRate: document.getElementById("tempoChangeRate"),
  tempoChangeRateValue: document.getElementById("tempoChangeRateValue"),
  tapBtn: document.getElementById("tapBtn"),
  tapValue: document.getElementById("tapValue"),
  playBtn: document.getElementById("playBtn"),
  stopBtn: document.getElementById("stopBtn"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
  copyLinkBtn: document.getElementById("copyLinkBtn"),
  exportBtn: document.getElementById("exportBtn"),
  exportMidiBtn: document.getElementById("exportMidiBtn"),
  showScalesBtn: document.getElementById("showScalesBtn"),
  showGuideTonesBtn: document.getElementById("showGuideTonesBtn"),
  modalBadge: document.getElementById("modalBadge"),
  midiExportPanel: document.getElementById("midiExportPanel"),
  midiExportTitle: document.getElementById("midiExportTitle"),
  midiExportMeta: document.getElementById("midiExportMeta"),
  midiExportProgressBar: document.getElementById("midiExportProgressBar"),
  midiDownloadLink: document.getElementById("midiDownloadLink"),
  status: document.getElementById("status"),
  chordList: document.getElementById("chordList"),
};

window.__LOOP_TRAINER_BOOTED__ = true;

const NOTE_TO_SEMITONE = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

const SHARP_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NOTES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const TONE_PPQ = 192;
const MIDI_PPQ = 480;
const EXPORT_LOOP_REPEATS = 4;
const EXPORT_CHORD_RELEASE_SAFETY_SECONDS = 0.03;
const EXPORT_DRUM_RELEASE_SAFETY_SECONDS = 0.005;
const SETTINGS_STORAGE_KEY = "loopTrainerSettingsV2";
const MAX_PROGRESSION_HISTORY = 10;
const DEFAULT_SETTINGS = {
  bpm: "90",
  beatStyle: "rock",
  chordLength: "1m",
  instrument: "piano",
  timeSignature: "4/4",
  progression: "| Am | F | G | E |",
  chordVolume: "80",
  rhythmVolume: "78",
  transposeBb: false,
  voicingMode: "closed",
  swingAmount: "62",
  bassNote: true,
  tempoChange: "",
  tempoChangeRate: "5",
  modalContext: "",
  showScales: false,
  showGuideTones: false,
};
const MODE_DEFINITIONS = {
  ionian: { label: "Ionian", intervals: [0, 2, 4, 5, 7, 9, 11] },
  dorian: { label: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10] },
  phrygian: { label: "Phrygian", intervals: [0, 1, 3, 5, 7, 8, 10] },
  lydian: { label: "Lydian", intervals: [0, 2, 4, 6, 7, 9, 11] },
  mixolydian: { label: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10] },
  aeolian: { label: "Aeolian", intervals: [0, 2, 3, 5, 7, 8, 10] },
  locrian: { label: "Locrian", intervals: [0, 1, 3, 5, 6, 8, 10] },
};
const DRUMS = {
  kick: { note: "C1", midi: 36, synth: "kick", durationBeats: 0.45, durationNotation: "8n", velocityScale: 1 },
  snare: { note: "D1", midi: 38, synth: "snare", durationBeats: 0.18, durationNotation: "16n", velocityScale: 1 },
  ghostSnare: { note: "D1", midi: 38, synth: "snare", durationBeats: 0.12, durationNotation: "32n", velocityScale: 0.52 },
  hihat: { note: "F#1", midi: 42, synth: "hihat", durationBeats: 0.12, durationNotation: "32n", velocityScale: 0.72 },
  openhat: { note: "A#1", midi: 46, synth: "openhat", durationBeats: 0.45, durationNotation: "8n", velocityScale: 0.76 },
  ride: { note: "D#2", midi: 51, synth: "ride", durationBeats: 0.2, durationNotation: "16n", velocityScale: 0.82 },
  clickStrong: { note: "C6", midi: 84, synth: "click", durationBeats: 0.06, durationNotation: "64n", velocityScale: 1 },
  clickWeak: { note: "A5", midi: 81, synth: "click", durationBeats: 0.06, durationNotation: "64n", velocityScale: 0.8 },
};

const audio = {};
let chordLoopPart = null;
let drumsPart = null;
let parsedProgression = [];
let isPlaying = false;
let currentBeatStyle = "rock";
let currentGrooveSeed = 0;
let midiDownloadUrl = null;
let activeChordIndex = -1;
let completedChordTriggers = 0;
let tempoLimitNotice = "";
const progressionHistory = [];
const monitorState = {
  showScales: false,
  showGuideTones: false,
};
const tapState = { hits: [] };
const PIANO_SAMPLE_URLS = {
  C3: "C3.mp3",
  C4: "C4.mp3",
  C5: "C5.mp3",
};

function setStatus(text, isError = false) {
  ui.status.textContent = text;
  ui.status.style.color = isError ? "#ff8f8f" : "";
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function shortSourceName(source) {
  if (!source) {
    return "unknown source";
  }
  try {
    const url = new URL(source, window.location.href);
    return url.pathname.split("/").filter(Boolean).slice(-2).join("/") || url.pathname || url.href;
  } catch (_error) {
    return String(source);
  }
}

window.addEventListener("error", (event) => {
  if (event.target && event.target !== window) {
    const target = event.target;
    const resource = target.currentSrc || target.src || target.href || target.baseURI || "unknown resource";
    setStatus(`Resource load error: ${shortSourceName(resource)}`, true);
    return;
  }

  const message = (event && event.error && event.error.message)
    || (event && event.message)
    || "Unknown runtime error.";
  const location = event && event.filename
    ? ` (${shortSourceName(event.filename)}:${event.lineno || 0}:${event.colno || 0})`
    : "";
  setStatus(`Runtime error: ${message}${location}`, true);
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event && event.reason;
  const message = typeof reason === "string"
    ? reason
    : (reason && reason.message) || "Unhandled promise rejection.";
  setStatus(`Runtime error: ${message}`, true);
});

function ensureToneLoaded() {
  if (!window.Tone) {
    throw new Error("Tone.js is not loaded. Reload the page and verify vendor/tone/Tone.js is reachable.");
  }
}

function normalizeBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return value !== 0;
  }
  const normalized = String(value).trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on";
}

function normalizeOptionalSetting(value) {
  return value === "none" ? "" : value;
}

function updateMonitorToggleLabels() {
  ui.showScalesBtn.textContent = monitorState.showScales ? "Scales ●" : "Scales ○";
  ui.showGuideTonesBtn.textContent = monitorState.showGuideTones ? "Guide tones ●" : "Guide tones ○";
  ui.showScalesBtn.classList.toggle("active", monitorState.showScales);
  ui.showGuideTonesBtn.classList.toggle("active", monitorState.showGuideTones);
}

function updateSwingUi() {
  const value = String(ui.swingAmount.value || DEFAULT_SETTINGS.swingAmount);
  ui.swingAmountValue.textContent = `${value}%`;
  ui.swingAmountWrap.classList.toggle("hidden", ui.beatStyle.value !== "swing");
}

function updateTempoChangeUi() {
  const value = String(ui.tempoChangeRate.value || DEFAULT_SETTINGS.tempoChangeRate);
  ui.tempoChangeRateValue.textContent = value;
  ui.tempoChangeRateWrap.classList.toggle("hidden", !ui.tempoChange.value);
  tempoLimitNotice = "";
}

function updateUndoButton() {
  ui.undoTransposeBtn.disabled = progressionHistory.length === 0;
}

function progressionToQueryValue(progression) {
  return tokenizeProgression(progression)
    .map((token) => token.replace(/\s+/g, "-"))
    .join("-");
}

function queryValueToProgression(value) {
  if (!value) {
    return "";
  }
  const tokens = String(value)
    .split("-")
    .map((token) => token.trim())
    .filter(Boolean);
  return tokens.length > 0 ? `| ${tokens.join(" | ")} |` : "";
}

function buildUrlParamsFromSettings(settings) {
  const params = new URLSearchParams();
  params.set("prog", progressionToQueryValue(settings.progression));
  params.set("bpm", String(settings.bpm));
  params.set("style", String(settings.beatStyle));
  params.set("len", String(settings.chordLength));
  params.set("inst", String(settings.instrument));
  params.set("ts", String(settings.timeSignature));
  params.set("cv", String(settings.chordVolume));
  params.set("rv", String(settings.rhythmVolume));
  params.set("bb", settings.transposeBb ? "1" : "0");
  params.set("voicing", String(settings.voicingMode));
  params.set("swing", String(settings.swingAmount));
  params.set("bass", settings.bassNote ? "1" : "0");
  if (settings.tempoChange) {
    params.set("tempoChange", String(settings.tempoChange));
  }
  params.set("tempoChangeRate", String(settings.tempoChangeRate));
  if (settings.modalContext) {
    params.set("modalContext", String(settings.modalContext));
  }
  params.set("showScales", settings.showScales ? "1" : "0");
  params.set("showGuideTones", settings.showGuideTones ? "1" : "0");
  return params;
}

function replaceUrlFromCurrentSettings() {
  const settings = collectSettingsFromUi();
  const params = buildUrlParamsFromSettings(settings);
  const nextUrl = `${window.location.pathname}?${params.toString()}`;
  history.replaceState({}, "", nextUrl);
  return window.location.href;
}

function readStoredSettingsObject() {
  const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (error) {
    console.error("Settings parse error:", error);
    return null;
  }
}

function readSettingsFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (Array.from(params.keys()).length === 0) {
    return null;
  }

  const storedSettings = readStoredSettingsObject();
  const baseSettings = storedSettings ? { ...DEFAULT_SETTINGS, ...storedSettings } : DEFAULT_SETTINGS;
  const settings = {
    bpm: params.get("bpm") || baseSettings.bpm,
    beatStyle: params.get("style") || baseSettings.beatStyle,
    chordLength: params.get("len") || baseSettings.chordLength,
    instrument: params.get("inst") || baseSettings.instrument,
    timeSignature: params.get("ts") || baseSettings.timeSignature,
    progression: queryValueToProgression(params.get("prog")) || baseSettings.progression,
    chordVolume: params.get("cv") || baseSettings.chordVolume,
    rhythmVolume: params.get("rv") || baseSettings.rhythmVolume,
    transposeBb: normalizeBoolean(params.get("bb"), baseSettings.transposeBb),
    voicingMode: params.get("voicing") || baseSettings.voicingMode,
    swingAmount: params.get("swing") || baseSettings.swingAmount,
    bassNote: normalizeBoolean(params.get("bass"), baseSettings.bassNote),
    tempoChange: normalizeOptionalSetting(params.get("tempoChange") || baseSettings.tempoChange),
    tempoChangeRate: params.get("tempoChangeRate") || baseSettings.tempoChangeRate,
    modalContext: normalizeOptionalSetting(params.get("modalContext") || baseSettings.modalContext),
    showScales: normalizeBoolean(params.get("showScales"), baseSettings.showScales),
    showGuideTones: normalizeBoolean(params.get("showGuideTones"), baseSettings.showGuideTones),
  };

  if (params.has("bassNote")) {
    settings.bassNote = normalizeBoolean(params.get("bassNote"), settings.bassNote);
  }
  return settings;
}

function collectSettingsFromUi() {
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
    showScales: monitorState.showScales,
    showGuideTones: monitorState.showGuideTones,
  };
}

function applySettingsToUi(settings) {
  if (!settings || typeof settings !== "object") {
    return;
  }

  const merged = { ...DEFAULT_SETTINGS, ...settings };

  if (merged.bpm) ui.bpm.value = merged.bpm;
  if (merged.beatStyle) ui.beatStyle.value = merged.beatStyle;
  if (merged.chordLength) ui.chordLength.value = merged.chordLength;
  if (merged.instrument) ui.instrument.value = merged.instrument;
  if (merged.timeSignature) ui.timeSignature.value = merged.timeSignature;
  if (merged.progression) ui.progression.value = merged.progression;
  if (merged.chordVolume !== undefined) ui.chordVolume.value = merged.chordVolume;
  if (merged.rhythmVolume !== undefined) ui.rhythmVolume.value = merged.rhythmVolume;
  if (merged.voicingMode) ui.voicingMode.value = merged.voicingMode;
  if (merged.swingAmount !== undefined) ui.swingAmount.value = merged.swingAmount;
  if (merged.tempoChange !== undefined) ui.tempoChange.value = normalizeOptionalSetting(merged.tempoChange);
  if (merged.tempoChangeRate !== undefined) ui.tempoChangeRate.value = merged.tempoChangeRate;
  if (merged.modalContext !== undefined) ui.modalContext.value = normalizeOptionalSetting(merged.modalContext);
  ui.transposeBb.checked = normalizeBoolean(merged.transposeBb, DEFAULT_SETTINGS.transposeBb);
  ui.bassNote.checked = normalizeBoolean(merged.bassNote, DEFAULT_SETTINGS.bassNote);
  monitorState.showScales = normalizeBoolean(merged.showScales, DEFAULT_SETTINGS.showScales);
  monitorState.showGuideTones = normalizeBoolean(merged.showGuideTones, DEFAULT_SETTINGS.showGuideTones);
  updateMonitorToggleLabels();
  updateSwingUi();
  updateTempoChangeUi();
}

function saveSettingsToStorage() {
  const settings = collectSettingsFromUi();
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

function loadSettingsFromStorage() {
  const parsed = readStoredSettingsObject();
  if (!parsed) {
    return false;
  }
  applySettingsToUi(parsed);
  return true;
}

function buildPianoSampler(baseUrl, destinationNode = audio.reverb) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let sampler = null;

    sampler = new Tone.Sampler({
      urls: PIANO_SAMPLE_URLS,
      release: 1.1,
      baseUrl,
      onload: () => {
        if (settled) {
          return;
        }
        settled = true;
        resolve(sampler);
      },
      onerror: (err) => {
        if (settled) {
          return;
        }
        settled = true;
        if (sampler) {
          sampler.dispose();
        }
        reject(err);
      },
    }).connect(destinationNode);
    sampler.volume.value = -4;
  });
}

function initPianoSampler() {
  if (audio.pianoLoaded) {
    return Promise.resolve(true);
  }
  if (audio.pianoLoadPromise) {
    return audio.pianoLoadPromise;
  }

  audio.pianoLoaded = false;
  const localBaseUrl = new URL("./vendor/samples/salamander/", window.location.href).toString();
  const sources = [
    { label: "local", baseUrl: localBaseUrl },
    { label: "remote", baseUrl: "https://tonejs.github.io/audio/salamander/" },
  ];

  audio.pianoLoadPromise = new Promise((resolve) => {
    let sourceIndex = 0;

    function tryNextSource() {
      if (sourceIndex >= sources.length) {
        audio.piano = null;
        audio.pianoLoaded = false;
        if (window.location.protocol === "file:") {
          setStatus("Piano samples failed to load. Open via http://localhost (not file://).", true);
        } else {
          setStatus("Piano samples failed to load, using fallback synth.", true);
        }
        resolve(false);
        return;
      }

      const source = sources[sourceIndex];
      sourceIndex += 1;

      setStatus(`Loading piano samples (${source.label})...`);
      buildPianoSampler(source.baseUrl)
        .then((sampler) => {
          audio.piano = sampler;
          audio.pianoLoaded = true;
          if (!isPlaying) {
            setStatus("Ready.");
          }
          resolve(true);
        })
        .catch((err) => {
          console.error(`Sampler load error (${source.label}):`, err);
          tryNextSource();
        });
    }

    tryNextSource();
  });

  audio.pianoLoadPromise.finally(() => {
    if (!audio.pianoLoaded) {
      audio.pianoLoadPromise = null;
    }
  });

  return audio.pianoLoadPromise;
}

function tokenizeProgression(raw) {
  return raw
    .replace(/\|/g, " ")
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function addInterval(intervals, value) {
  if (!intervals.includes(value)) {
    intervals.push(value);
  }
}

function removeInterval(intervals, value) {
  const index = intervals.indexOf(value);
  if (index >= 0) {
    intervals.splice(index, 1);
  }
}

function normalizeDescriptor(descriptorRaw) {
  let descriptor = String(descriptorRaw || "")
    .replace(/\s+/g, "")
    .replace(/Δ/g, "maj")
    .replace(/ø/g, "m7b5")
    .replace(/°/g, "dim")
    .replace(/min/gi, "m")
    .replace(/major/gi, "maj")
    .replace(/-/g, "m");

  descriptor = descriptor.replace(/(maj\d*)\+/gi, "$1#5");
  descriptor = descriptor.replace(/(m?\d+)\+/gi, "$1#5");
  descriptor = descriptor.replace(/^\+/, "aug");
  descriptor = descriptor.replace(/\+$/g, "aug");
  descriptor = descriptor.replace(/\+/g, "#5");

  return descriptor.toLowerCase();
}

function getBaseIntervals(descriptor) {
  const hasExtensions = /(?:^|[^0-9])(9|11|13)/.test(descriptor);
  if (!descriptor) {
    return [0, 4, 7];
  }
  if (descriptor.includes("m7b5")) {
    return [0, 3, 6, 10];
  }
  if (descriptor.includes("dim7")) {
    return [0, 3, 6, 9];
  }
  if (descriptor.includes("dim")) {
    return [0, 3, 6];
  }
  if (descriptor.includes("aug")) {
    if (descriptor.includes("maj7")) {
      return [0, 4, 8, 11];
    }
    if (/\d*7/.test(descriptor)) {
      return [0, 4, 8, 10];
    }
    return [0, 4, 8];
  }
  if (descriptor.includes("sus2")) {
    if (descriptor.includes("maj7")) {
      return [0, 2, 7, 11];
    }
    if (/\d*7/.test(descriptor)) {
      return [0, 2, 7, 10];
    }
    return [0, 2, 7];
  }
  if (descriptor.includes("sus")) {
    if (descriptor.includes("maj7")) {
      return [0, 5, 7, 11];
    }
    if (/\d*7/.test(descriptor)) {
      return [0, 5, 7, 10];
    }
    return [0, 5, 7];
  }
  if (descriptor.includes("mmaj7") || descriptor.includes("mmaj9") || descriptor.includes("mmaj11") || descriptor.includes("mmaj13")) {
    return [0, 3, 7, 11];
  }
  if (descriptor.includes("maj7") || descriptor.includes("maj9") || descriptor.includes("maj11") || descriptor.includes("maj13")) {
    return [0, 4, 7, 11];
  }

  const isMinor = descriptor.startsWith("m");
  if (isMinor) {
    if (/\d*7/.test(descriptor) || hasExtensions) {
      return [0, 3, 7, 10];
    }
    if (descriptor.includes("6")) {
      return [0, 3, 7, 9];
    }
    return [0, 3, 7];
  }

  if (/\d*7/.test(descriptor) || hasExtensions) {
    return [0, 4, 7, 10];
  }
  if (descriptor.includes("6")) {
    return [0, 4, 7, 9];
  }
  return [0, 4, 7];
}

function applyChordModifiers(baseIntervals, descriptor) {
  const intervals = [...baseIntervals];

  if (descriptor.includes("sus2") || descriptor.includes("sus")) {
    removeInterval(intervals, 3);
    removeInterval(intervals, 4);
  }
  if (descriptor.includes("no3")) {
    removeInterval(intervals, 3);
    removeInterval(intervals, 4);
  }
  if (descriptor.includes("no5")) {
    removeInterval(intervals, 6);
    removeInterval(intervals, 7);
    removeInterval(intervals, 8);
  }
  if (descriptor.includes("b5")) {
    removeInterval(intervals, 7);
    addInterval(intervals, 6);
  }
  if (descriptor.includes("#5")) {
    removeInterval(intervals, 7);
    addInterval(intervals, 8);
  }
  if (descriptor.includes("b9")) {
    addInterval(intervals, 13);
  }
  if (descriptor.includes("#9")) {
    addInterval(intervals, 15);
  }
  const hasPlain9 = descriptor.includes("9") && !descriptor.includes("b9") && !descriptor.includes("#9");
  if (hasPlain9 || descriptor.includes("add9")) {
    addInterval(intervals, 14);
  }
  const hasPlain11 = descriptor.includes("11") && !descriptor.includes("#11");
  if (hasPlain11 || descriptor.includes("add11")) {
    addInterval(intervals, 17);
  }
  if (descriptor.includes("#11")) {
    addInterval(intervals, 18);
  }
  if (descriptor.includes("b13")) {
    addInterval(intervals, 20);
  }
  const hasPlain13 = descriptor.includes("13") && !descriptor.includes("b13");
  if (hasPlain13 || descriptor.includes("add13")) {
    addInterval(intervals, 21);
  }

  intervals.sort((a, b) => a - b);
  return intervals;
}

function parseChordSymbolParts(chordSymbol) {
  const match = String(chordSymbol || "").trim().match(/^([A-G](?:#|b)?)([^/\s]*)(?:\/([A-G](?:#|b)?))?$/i);
  if (!match) {
    throw new Error(`Invalid chord: ${chordSymbol}`);
  }
  const rootRaw = match[1];
  const root = rootRaw[0].toUpperCase() + (rootRaw[1] || "");
  const descriptor = match[2] || "";
  const bassRaw = match[3] || "";
  const bass = bassRaw ? bassRaw[0].toUpperCase() + (bassRaw[1] || "") : "";
  return { root, descriptor, bass };
}

function parseChord(chordSymbol) {
  const { root, descriptor: descriptorRaw } = parseChordSymbolParts(chordSymbol);
  const descriptor = normalizeDescriptor(descriptorRaw);

  if (NOTE_TO_SEMITONE[root] === undefined) {
    throw new Error(`Unsupported root: ${root}`);
  }

  const baseIntervals = getBaseIntervals(descriptor);
  const intervals = applyChordModifiers(baseIntervals, descriptor);
  const rootMidi = 48 + NOTE_TO_SEMITONE[root];
  const notes = intervals.map((interval) => rootMidi + interval);

  return {
    symbol: chordSymbol,
    root,
    descriptor,
    rootMidi,
    intervals,
    notes,
  };
}

function parseProgression(raw) {
  const tokens = tokenizeProgression(raw);
  if (tokens.length === 0) {
    throw new Error("Please enter at least one chord.");
  }
  return tokens.map(parseChord);
}

function parseTimeSignature(signature) {
  const normalized = String(signature || "").trim();
  const match = normalized.match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!match) {
    throw new Error("Invalid time signature. Use format X/X (e.g. 4/4).");
  }

  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  const validDenominators = new Set([1, 2, 4, 8, 16]);

  if (!Number.isInteger(numerator) || numerator < 1 || numerator > 12) {
    throw new Error("Time signature numerator must be between 1 and 12.");
  }
  if (!validDenominators.has(denominator)) {
    throw new Error("Time signature denominator must be 1, 2, 4, 8, or 16.");
  }

  return [numerator, denominator];
}

function getPlaybackTransposeSemitones() {
  return ui.transposeBb.checked ? -2 : 0;
}

function midiToNoteName(midiNote, preferFlats = false) {
  return semitoneToNoteName(midiNote, preferFlats);
}

function getClosedVoicingNotes(chord) {
  const pitchClasses = [];
  chord.intervals.forEach((interval) => {
    const pitchClass = ((interval % 12) + 12) % 12;
    if (!pitchClasses.includes(pitchClass)) {
      pitchClasses.push(pitchClass);
    }
  });
  pitchClasses.sort((a, b) => a - b);
  return pitchClasses.map((interval) => chord.rootMidi + interval);
}

function applyVoicing(_midiNotes, mode, chord) {
  const closed = getClosedVoicingNotes(chord);
  if (mode === "open") {
    return closed
      .map((note, index) => note + (index % 2 === 1 ? 12 : 0))
      .sort((a, b) => a - b);
  }
  if (mode === "drop2") {
    if (closed.length < 2) {
      return closed;
    }
    const voiced = [...closed];
    voiced[voiced.length - 2] -= 12;
    return voiced.sort((a, b) => a - b);
  }
  if (mode === "shell") {
    const root = chord.rootMidi;
    const thirdInterval = chord.intervals.find((interval) => interval === 3 || interval === 4);
    const seventhInterval = chord.intervals.find((interval) => interval === 9 || interval === 10 || interval === 11);
    const shell = [root];
    if (thirdInterval !== undefined) {
      shell.push(root + thirdInterval);
    }
    if (seventhInterval !== undefined) {
      const note = root + seventhInterval;
      if (!shell.includes(note)) {
        shell.push(note);
      }
    }
    return shell.sort((a, b) => a - b);
  }
  return closed;
}

function chordToPlayableMidiNotes(chord, semitones = getPlaybackTransposeSemitones(), voicingMode = ui.voicingMode.value) {
  const voiced = applyVoicing(chord.notes, voicingMode, chord);
  return voiced.map((note) => note + semitones);
}

function chordToPlayableFrequencies(chord, semitones = getPlaybackTransposeSemitones(), voicingMode = ui.voicingMode.value) {
  return chordToPlayableMidiNotes(chord, semitones, voicingMode).map((note) => Tone.Frequency(note, "midi"));
}

function getChordQuality(chord) {
  const descriptor = chord.descriptor;
  if (descriptor.includes("m7b5")) {
    return "m7b5";
  }
  if (descriptor.includes("dim7") || descriptor.includes("dim")) {
    return "dim";
  }
  if (descriptor.includes("maj7#5") || descriptor.includes("maj9#5") || descriptor.includes("aug")) {
    return "aug";
  }
  if (descriptor.includes("sus2") || descriptor.includes("sus")) {
    return "sus";
  }
  if (descriptor.startsWith("m")) {
    return "minor";
  }
  if (descriptor.includes("maj") || descriptor === "" || descriptor.includes("6")) {
    return "major";
  }
  if (/\d*7/.test(descriptor) || /(?:^|[^0-9])(9|11|13)/.test(descriptor)) {
    return "dominant";
  }
  return "major";
}

function getSuggestedScales(chord) {
  const quality = getChordQuality(chord);
  if (quality === "major") {
    return ["Ionian", "Lydian"];
  }
  if (quality === "dominant") {
    return ["Mixolydian", "Lydian b7", "HW Diminished"];
  }
  if (quality === "minor") {
    return ["Dorian", "Aeolian", "Minor pentatonic"];
  }
  if (quality === "m7b5") {
    return ["Locrian", "Locrian #2"];
  }
  if (quality === "dim") {
    return ["HW Diminished", "WH Diminished"];
  }
  if (quality === "aug") {
    return ["Whole tone", "Lydian augmented"];
  }
  if (quality === "sus") {
    return ["Mixolydian", "Suspended pentatonic"];
  }
  return ["Ionian"];
}

function getGuideTones(chord) {
  const preferFlats = chord.root.includes("b");
  const thirdInterval = chord.intervals.find((interval) => interval === 3 || interval === 4);
  const seventhInterval = chord.intervals.find((interval) => interval === 9 || interval === 10 || interval === 11);
  return {
    third: thirdInterval !== undefined ? midiToNoteName(chord.rootMidi + thirdInterval, preferFlats) : "",
    seventh: seventhInterval !== undefined ? midiToNoteName(chord.rootMidi + seventhInterval, preferFlats) : "",
  };
}

function updateModalBadge(chords, activeIndex, options) {
  const shouldShow = Boolean(options.showScales && ui.modalContext.value && chords.length > 0);
  ui.modalBadge.classList.toggle("hidden", !shouldShow);
  if (!shouldShow) {
    ui.modalBadge.textContent = "";
    return;
  }

  const mode = MODE_DEFINITIONS[ui.modalContext.value];
  const chord = chords[activeIndex >= 0 ? activeIndex : 0];
  if (!mode || !chord) {
    ui.modalBadge.textContent = "";
    return;
  }

  const preferFlats = chord.root.includes("b");
  const homeScale = mode.intervals
    .map((interval) => midiToNoteName(chord.rootMidi + interval, preferFlats))
    .join(" ");
  ui.modalBadge.textContent = `Mode: ${mode.label} — home scale: ${homeScale}`;
}

function renderChordList(chords, activeIndex = -1, options = {}) {
  const mergedOptions = {
    showScales: Boolean(options.showScales),
    showGuideTones: Boolean(options.showGuideTones),
  };
  ui.chordList.innerHTML = "";
  chords.forEach((chord, index) => {
    const li = document.createElement("li");
    const title = document.createElement("div");
    title.className = "chord-main";
    title.textContent = `${index + 1}. ${chord.symbol}`;
    li.appendChild(title);

    if (mergedOptions.showScales) {
      const scales = document.createElement("small");
      scales.className = "chord-scales";
      scales.textContent = getSuggestedScales(chord).join(", ");
      li.appendChild(scales);
    }

    if (mergedOptions.showGuideTones) {
      const guide = getGuideTones(chord);
      const parts = [];
      if (guide.third) {
        parts.push(`3rd: ${guide.third}`);
      }
      if (guide.seventh) {
        parts.push(`7th: ${guide.seventh}`);
      }
      if (parts.length > 0) {
        const guideLine = document.createElement("small");
        guideLine.className = "chord-guide-tones";
        guideLine.textContent = `Guide tones: ${parts.join("  ")}`;
        li.appendChild(guideLine);
      }
    }

    if (index === activeIndex) {
      li.classList.add("active");
    }
    ui.chordList.appendChild(li);
  });
  updateModalBadge(chords, activeIndex, mergedOptions);
}

function renderCurrentChordList(activeIndex = activeChordIndex) {
  renderChordList(parsedProgression, activeIndex, monitorState);
}

function refreshParsedProgression(statusMessage = "") {
  parsedProgression = parseProgression(ui.progression.value);
  activeChordIndex = -1;
  renderCurrentChordList(-1);
  if (statusMessage) {
    setStatus(statusMessage);
  }
  return parsedProgression;
}

function sliderValueToDb(value) {
  const normalized = Number(value) / 100;
  return -36 + normalized * 42;
}

function chordDurationToBeats(chordDuration, beatsPerBar) {
  if (chordDuration.endsWith("m")) {
    return Number(chordDuration.slice(0, -1)) * beatsPerBar;
  }
  if (chordDuration.endsWith("n")) {
    const noteValue = Number(chordDuration.slice(0, -1));
    return noteValue > 0 ? (4 / noteValue) : beatsPerBar;
  }
  return beatsPerBar;
}

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGrooveSeed() {
  const base = `${ui.beatStyle.value}|${ui.timeSignature.value}|${ui.progression.value}|${ui.bpm.value}|${Date.now()}`;
  return hashString(base);
}

function pushDrumEvent(events, beat, inst, velocity, durationBeats, options = {}) {
  events.push({
    beat,
    inst,
    velocity,
    durationBeats: durationBeats !== undefined ? durationBeats : (DRUMS[inst] ? DRUMS[inst].durationBeats : 0.12),
    accent: Boolean(options.accent),
    tighten: Boolean(options.tighten),
  });
}

function addStraightHiHats(events, beatsPerBar, velocityA, velocityB) {
  for (let beat = 0; beat < beatsPerBar; beat += 1) {
    pushDrumEvent(events, beat, "hihat", velocityA, 0.12, { tighten: true });
    if (beat + 0.5 < beatsPerBar) {
      pushDrumEvent(events, beat + 0.5, "hihat", velocityB, 0.12, { tighten: true });
    }
  }
}

function addSwingRide(events, beatsPerBar, rideVelocity = 0.9) {
  for (let beat = 0; beat < beatsPerBar; beat += 1) {
    pushDrumEvent(events, beat, "ride", rideVelocity, 0.14, { accent: beat % 2 === 0 });
    if (beat + (2 / 3) < beatsPerBar) {
      pushDrumEvent(events, beat + (2 / 3), "ride", rideVelocity * 0.72, 0.12, { tighten: true });
    }
  }
}

function buildBaseDrumPattern(style, beatsPerBar, seed) {
  const random = createSeededRandom(seed);
  const events = [];
  const middleBeat = Math.max(0, Math.floor(beatsPerBar / 2));
  const backbeats = [];

  for (let beat = 1; beat < beatsPerBar; beat += 2) {
    backbeats.push(beat);
  }
  if (backbeats.length === 0 && beatsPerBar > 1) {
    backbeats.push(1);
  }

  if (style === "metronome") {
    for (let beat = 0; beat < beatsPerBar; beat += 1) {
      pushDrumEvent(events, beat, beat === 0 ? "clickStrong" : "clickWeak", beat === 0 ? 1 : 0.8, 0.06, { tighten: true });
    }
    return events;
  }

  if (style === "pop") {
    pushDrumEvent(events, 0, "kick", 0.96, 0.45, { accent: true });
    if (middleBeat < beatsPerBar) {
      pushDrumEvent(events, middleBeat, "kick", 0.88, 0.4);
    }
    if (beatsPerBar >= 4) {
      pushDrumEvent(events, 2.75, "kick", 0.66, 0.22);
    }
    if (beatsPerBar >= 3 && random() > 0.42) {
      pushDrumEvent(events, Math.min(beatsPerBar - 0.5, beatsPerBar - 0.25), "kick", 0.54, 0.2);
    }
    backbeats.forEach((beat) => pushDrumEvent(events, beat, "snare", 0.82, 0.18, { accent: true }));
    addStraightHiHats(events, beatsPerBar, 0.68, 0.58);
    if (beatsPerBar >= 4) {
      pushDrumEvent(events, 3.5, "openhat", 0.72, 0.34);
    }
    return events;
  }

  if (style === "swing") {
    addSwingRide(events, beatsPerBar, 0.92);
    pushDrumEvent(events, 0, "kick", 0.52, 0.42);
    if (middleBeat < beatsPerBar) {
      pushDrumEvent(events, middleBeat, "kick", 0.44, 0.36);
    }
    backbeats.forEach((beat) => {
      if (beat < beatsPerBar) {
        pushDrumEvent(events, beat, "hihat", 0.58, 0.16, { accent: true });
      }
    });
    if (beatsPerBar >= 4) {
      pushDrumEvent(events, 1 + (2 / 3), "ghostSnare", 0.36, 0.1);
      pushDrumEvent(events, 3 + (2 / 3), "ghostSnare", 0.32, 0.1);
    }
    if (random() > 0.48 && beatsPerBar > 2) {
      pushDrumEvent(events, 2 + (2 / 3), "ghostSnare", 0.28, 0.08);
    }
    return events;
  }

  pushDrumEvent(events, 0, "kick", 0.98, 0.45, { accent: true });
  if (beatsPerBar >= 4) {
    pushDrumEvent(events, 1.5, "kick", 0.76, 0.24);
  }
  if (middleBeat < beatsPerBar) {
    pushDrumEvent(events, middleBeat, "kick", 0.88, 0.4);
  }
  backbeats.forEach((beat) => pushDrumEvent(events, beat, "snare", 0.95, 0.18, { accent: true }));
  addStraightHiHats(events, beatsPerBar, 0.82, 0.74);
  if (beatsPerBar >= 4 && random() > 0.5) {
    pushDrumEvent(events, 3.5, "openhat", 0.55, 0.28);
  }
  return events;
}

function humanizeDrumEvents(events, style, seed, beatsPerBar, ppq) {
  const random = createSeededRandom(seed ^ 0x9e3779b9);
  const humanizeConfig = {
    rock: { timing: 0.018, velocity: 0.1 },
    pop: { timing: 0.012, velocity: 0.07 },
    swing: { timing: 0.024, velocity: 0.14 },
    metronome: { timing: 0, velocity: 0 },
  }[style] || { timing: 0.016, velocity: 0.08 };
  const barTicks = beatsPerBar * ppq;

  return events
    .map((event, index) => {
      let beat = event.beat;
      let velocity = event.velocity;

      if (style !== "metronome") {
        const timingJitter = (random() - 0.5) * humanizeConfig.timing;
        const velocityJitter = (random() - 0.5) * humanizeConfig.velocity;
        beat += event.tighten ? timingJitter * 0.55 : timingJitter;
        velocity = clamp(velocity + velocityJitter, 0.15, 1);

        if (style === "swing") {
          const fractional = ((event.beat % 1) + 1) % 1;
          if (Math.abs(fractional - (2 / 3)) < 0.06) {
            beat += 0.014 + random() * 0.01;
          }
        }
      }

      const ticks = clamp(Math.round(beat * ppq), 0, Math.max(0, barTicks - 1));
      const durationTicks = Math.max(12, Math.round(event.durationBeats * ppq));
      return {
        ...event,
        velocity,
        ticks,
        durationTicks,
        sortKey: ticks * 100 + index,
      };
    })
    .sort((a, b) => a.sortKey - b.sortKey);
}

function generateDrumPattern(style, beatsPerBar, seed, ppq = TONE_PPQ) {
  const normalizedStyle = style || "rock";
  const base = buildBaseDrumPattern(normalizedStyle, beatsPerBar, seed);
  return humanizeDrumEvents(base, normalizedStyle, seed, beatsPerBar, ppq);
}

function ticksToTransportTime(ticks) {
  return `${Math.round(ticks)}i`;
}

function getDrumMix(style) {
  if (style === "rock") {
    return { kick: -2, snare: -7, hihat: -12, openhat: -13, ride: -22 };
  }
  if (style === "pop") {
    return { kick: -1, snare: -8, hihat: -16, openhat: -12, ride: -26 };
  }
  if (style === "swing") {
    return { kick: -12, snare: -18, hihat: -16, openhat: -24, ride: -5 };
  }
  return { kick: -30, snare: -30, hihat: -30, openhat: -30, ride: -30 };
}

function applyBusVolumes() {
  if (!audio.initialized) {
    return;
  }
  audio.chordsBus.volume.value = sliderValueToDb(ui.chordVolume.value);
  audio.rhythmBus.volume.value = sliderValueToDb(ui.rhythmVolume.value);
}

function initAudioGraph() {
  if (audio.initialized) {
    return;
  }

  audio.masterComp = new Tone.Compressor(-18, 2).toDestination();
  audio.chordsBus = new Tone.Volume(0).connect(audio.masterComp);
  audio.rhythmBus = new Tone.Volume(0).connect(audio.masterComp);
  audio.reverb = new Tone.Reverb({ decay: 2.2, wet: 0.12 }).connect(audio.chordsBus);

  audio.pianoFallback = createPianoFallback(audio.reverb);

  audio.piano = null;
  audio.pianoLoaded = false;
  audio.pianoLoadPromise = null;
  void initPianoSampler();

  audio.epiano = createEpiano(audio.reverb);
  audio.pad = createPad(audio.reverb);

  audio.kick = new Tone.MembraneSynth({
    pitchDecay: 0.03,
    octaves: 5,
    oscillator: { type: "sine" },
    envelope: { attack: 0.001, decay: 0.35, sustain: 0.01, release: 0.1 },
  }).connect(audio.rhythmBus);
  audio.kick.volume.value = -4;

  audio.snare = new Tone.NoiseSynth({
    noise: { type: "white" },
    envelope: { attack: 0.001, decay: 0.12, sustain: 0 },
  }).connect(audio.rhythmBus);
  audio.snare.volume.value = -11;

  audio.hihat = new Tone.MetalSynth({
    frequency: 260,
    envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
    harmonicity: 5.2,
    modulationIndex: 32,
    resonance: 3000,
    octaves: 1.5,
  }).connect(audio.rhythmBus);
  audio.hihat.volume.value = -17;

  audio.openhat = new Tone.MetalSynth({
    frequency: 320,
    envelope: { attack: 0.001, decay: 0.18, release: 0.05 },
    harmonicity: 5.8,
    modulationIndex: 24,
    resonance: 2600,
    octaves: 1.6,
  }).connect(audio.rhythmBus);
  audio.openhat.volume.value = -15;

  audio.ride = new Tone.MetalSynth({
    frequency: 420,
    envelope: { attack: 0.001, decay: 0.12, release: 0.03 },
    harmonicity: 6.5,
    modulationIndex: 18,
    resonance: 2800,
    octaves: 1.2,
  }).connect(audio.rhythmBus);
  audio.ride.volume.value = -13;

  audio.click = new Tone.Synth({
    oscillator: { type: "square" },
    envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
  }).connect(audio.rhythmBus);
  audio.click.volume.value = -9;

  audio.bass = createBassSynth(audio.chordsBus);

  applyBusVolumes();
  audio.initialized = true;
}

function triggerChord(time, chord, duration) {
  const notes = chordToPlayableFrequencies(chord);
  const instrument = ui.instrument.value;

  if (instrument === "epiano") {
    audio.epiano.triggerAttackRelease(notes, duration, time, 0.85);
    return;
  }
  if (instrument === "pad") {
    audio.pad.triggerAttackRelease(notes, duration, time, 0.65);
  } else if (audio.pianoLoaded) {
    audio.piano.triggerAttackRelease(notes, duration, time, 0.82);
  } else {
    audio.pianoFallback.triggerAttackRelease(notes, duration, time, 0.78);
  }

  if (ui.bassNote.checked) {
    audio.bass.triggerAttackRelease(
      Tone.Frequency(chord.rootMidi + getPlaybackTransposeSemitones() - 12, "midi"),
      duration,
      time,
      0.85,
    );
  }
}

function applyDrumMixToNodes(style, nodes) {
  const mix = getDrumMix(style);
  nodes.kick.volume.value = mix.kick;
  nodes.snare.volume.value = mix.snare;
  nodes.hihat.volume.value = mix.hihat;
  nodes.openhat.volume.value = mix.openhat;
  nodes.ride.volume.value = mix.ride;
}

function createPianoFallback(destinationNode) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.01, decay: 0.22, sustain: 0.45, release: 0.45 },
  }).connect(destinationNode);
  synth.volume.value = -10;
  return synth;
}

function createEpiano(destinationNode) {
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 2.2,
    modulationIndex: 8,
    oscillator: { type: "sine" },
    envelope: { attack: 0.005, decay: 0.22, sustain: 0.35, release: 0.35 },
    modulation: { type: "triangle" },
    modulationEnvelope: { attack: 0.01, decay: 0.16, sustain: 0.1, release: 0.25 },
  }).connect(destinationNode);
  synth.volume.value = -9;
  return synth;
}

function createPad(destinationNode) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "sine" },
    envelope: { attack: 0.22, decay: 0.45, sustain: 0.65, release: 1.1 },
  });
  const filter = new Tone.Filter(1500, "lowpass").connect(destinationNode);
  synth.connect(filter);
  synth._loopTrainerFilter = filter;
  synth.volume.value = -15;
  return synth;
}

function createBassSynth(destinationNode) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.005, decay: 0.3, sustain: 0.4, release: 0.5 },
  }).connect(destinationNode);
  synth.volume.value = -8;
  return synth;
}

function createDrumNode(inst, destinationNode, style) {
  const mix = getDrumMix(style);
  if (inst === "kick") {
    const node = new Tone.MembraneSynth({
      pitchDecay: 0.03,
      octaves: 5,
      oscillator: { type: "sine" },
      envelope: { attack: 0.001, decay: 0.35, sustain: 0.01, release: 0.1 },
    }).connect(destinationNode);
    node.volume.value = mix.kick;
    return node;
  }
  if (inst === "snare" || inst === "ghostSnare") {
    const node = new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.001, decay: 0.12, sustain: 0 },
    }).connect(destinationNode);
    node.volume.value = mix.snare;
    return node;
  }
  if (inst === "hihat") {
    const node = new Tone.MetalSynth({
      frequency: 260,
      envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
      harmonicity: 5.2,
      modulationIndex: 32,
      resonance: 3000,
      octaves: 1.5,
    }).connect(destinationNode);
    node.volume.value = mix.hihat;
    return node;
  }
  if (inst === "openhat") {
    const node = new Tone.MetalSynth({
      frequency: 320,
      envelope: { attack: 0.001, decay: 0.18, release: 0.05 },
      harmonicity: 5.8,
      modulationIndex: 24,
      resonance: 2600,
      octaves: 1.6,
    }).connect(destinationNode);
    node.volume.value = mix.openhat;
    return node;
  }
  if (inst === "ride") {
    const node = new Tone.MetalSynth({
      frequency: 420,
      envelope: { attack: 0.001, decay: 0.12, release: 0.03 },
      harmonicity: 6.5,
      modulationIndex: 18,
      resonance: 2800,
      octaves: 1.2,
    }).connect(destinationNode);
    node.volume.value = mix.ride;
    return node;
  }
  if (inst === "clickStrong" || inst === "clickWeak") {
    const node = new Tone.Synth({
      oscillator: { type: "square" },
      envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
    }).connect(destinationNode);
    node.volume.value = -9;
    return node;
  }
  return null;
}

function triggerDrumEvent(time, event, nodes) {
  const drum = DRUMS[event.inst];
  if (!drum) {
    return;
  }
  const velocity = clamp(event.velocity * drum.velocityScale, 0.08, 1);
  const duration = event.durationTicks !== undefined
    ? ticksToTransportTime(event.durationTicks)
    : drum.durationNotation;
  if (event.inst === "kick") {
    nodes.kick.triggerAttackRelease(drum.note, duration, time, velocity);
    return;
  }
  if (event.inst === "snare" || event.inst === "ghostSnare") {
    nodes.snare.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "hihat") {
    nodes.hihat.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "openhat") {
    nodes.openhat.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "ride") {
    nodes.ride.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "clickStrong" || event.inst === "clickWeak") {
    nodes.click.triggerAttackRelease(drum.note, duration, time, velocity);
  }
}

function triggerDrumEventAtSeconds(time, event, nodes, durationSeconds) {
  const drum = DRUMS[event.inst];
  if (!drum) {
    return;
  }
  const velocity = clamp(event.velocity * drum.velocityScale, 0.08, 1);
  const duration = Math.max(0.001, durationSeconds);
  if (event.inst === "kick") {
    nodes.kick.triggerAttackRelease(drum.note, duration, time, velocity);
    return;
  }
  if (event.inst === "snare" || event.inst === "ghostSnare") {
    nodes.snare.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "hihat") {
    nodes.hihat.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "openhat") {
    nodes.openhat.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "ride") {
    nodes.ride.triggerAttackRelease(duration, time, velocity);
    return;
  }
  if (event.inst === "clickStrong" || event.inst === "clickWeak") {
    nodes.click.triggerAttackRelease(drum.note, duration, time, velocity);
  }
}

function triggerOneShotDrumEventAtSeconds(time, event, destinationNode, style, durationSeconds) {
  const drum = DRUMS[event.inst];
  const node = createDrumNode(event.inst, destinationNode, style);
  if (!drum || !node) {
    return null;
  }
  const velocity = clamp(event.velocity * drum.velocityScale, 0.08, 1);
  const duration = Math.max(0.001, durationSeconds);
  if (event.inst === "kick") {
    node.triggerAttackRelease(drum.note, duration, time, velocity);
    return node;
  }
  if (event.inst === "snare" || event.inst === "ghostSnare" || event.inst === "hihat" || event.inst === "openhat" || event.inst === "ride") {
    node.triggerAttackRelease(duration, time, velocity);
    return node;
  }
  if (event.inst === "clickStrong" || event.inst === "clickWeak") {
    node.triggerAttackRelease(drum.note, duration, time, velocity);
  }
  return node;
}

function getSafeScheduledDuration(durationSeconds, remainingSeconds, safetySeconds) {
  const maxDuration = Math.max(0.001, remainingSeconds - safetySeconds);
  return Math.max(0.001, Math.min(durationSeconds, maxDuration));
}

function getToneSwingAmount() {
  return clamp((Number(ui.swingAmount.value) - 50) / 25, 0, 1);
}

function applyTempoChangeAfterLoop() {
  if (!ui.tempoChange.value || parsedProgression.length === 0) {
    return;
  }

  const rate = Number(ui.tempoChangeRate.value);
  const delta = ui.tempoChange.value === "accelerando" ? rate : -rate;
  const currentBpm = Number(Tone.Transport.bpm.value);
  const nextBpm = clamp(currentBpm + delta, 40, 260);

  if (nextBpm === currentBpm) {
    const message = ui.tempoChange.value === "accelerando"
      ? "Accelerando reached the maximum BPM limit (260)."
      : "Ritardando reached the minimum BPM limit (40).";
    if (tempoLimitNotice !== message) {
      tempoLimitNotice = message;
      setStatus(message);
    }
    return;
  }

  tempoLimitNotice = "";
  Tone.Transport.bpm.value = nextBpm;
  ui.bpm.value = String(Math.round(nextBpm));
  updatePlayingStatus(Math.round(nextBpm), parseTimeSignature(ui.timeSignature.value));
}

function scheduleDrums(style) {
  const [beatsPerBar] = parseTimeSignature(ui.timeSignature.value);
  const groove = generateDrumPattern(style, beatsPerBar, currentGrooveSeed, TONE_PPQ);
  applyDrumMixToNodes(style, audio);

  drumsPart = new Tone.Part((time, event) => {
    triggerDrumEvent(time, event, audio);
  }, groove.map((event) => [ticksToTransportTime(event.ticks), event]));

  drumsPart.loop = true;
  drumsPart.loopEnd = ticksToTransportTime(beatsPerBar * TONE_PPQ);
  drumsPart.start(0);

  currentBeatStyle = style;
  Tone.Transport.swingSubdivision = "8n";
  Tone.Transport.swing = style === "swing" ? getToneSwingAmount() : 0;
}

function updatePlayingStatus(bpmValue, timeSignature) {
  const transposeLabel = ui.transposeBb.checked ? " | transpose Bb (-2 st)" : "";
  setStatus(
    `Playing ${currentBeatStyle} | ${ui.instrument.value} | ${parsedProgression.length} chords @ ${bpmValue} BPM (${timeSignature[0]}/${timeSignature[1]}) | groove humanized${transposeLabel}`,
  );
}

function applyBeatStyleLive() {
  updateSwingUi();
  if (!isPlaying) {
    currentBeatStyle = ui.beatStyle.value;
    setStatus(`Selected beat style: ${currentBeatStyle}`);
    return;
  }
  currentGrooveSeed = createGrooveSeed();
  if (drumsPart) {
    drumsPart.dispose();
    drumsPart = null;
  }
  scheduleDrums(ui.beatStyle.value);
  const bpmValue = Number(ui.bpm.value);
  const timeSignature = parseTimeSignature(ui.timeSignature.value);
  updatePlayingStatus(bpmValue, timeSignature);
}

function scheduleChords(chords, chordDuration) {
  let activeIndex = 0;
  completedChordTriggers = 0;
  activeChordIndex = -1;
  tempoLimitNotice = "";

  chordLoopPart = new Tone.Loop((time) => {
    const currentIndex = activeIndex;
    const chord = chords[activeIndex];
    triggerChord(time, chord, chordDuration);
    completedChordTriggers += 1;
    if (completedChordTriggers % chords.length === 0) {
      applyTempoChangeAfterLoop();
    }
    Tone.Draw.schedule(() => {
      activeChordIndex = currentIndex;
      renderChordList(chords, currentIndex, monitorState);
    }, time);
    activeIndex = (activeIndex + 1) % chords.length;
  }, chordDuration);

  chordLoopPart.start(0);
}

function clearTransport() {
  Tone.Transport.stop();
  Tone.Transport.cancel(0);
  Tone.Transport.position = 0;
  Tone.Transport.loop = false;
  Tone.Transport.swing = 0;
  activeChordIndex = -1;
  completedChordTriggers = 0;

  if (drumsPart) {
    drumsPart.dispose();
    drumsPart = null;
  }
  if (chordLoopPart) {
    chordLoopPart.dispose();
    chordLoopPart = null;
  }
}

function arraysEqual(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function runChordParserSelfCheck() {
  const checks = [
    { chord: "Em7", expected: [0, 3, 7, 10] },
    { chord: "A7", expected: [0, 4, 7, 10] },
    { chord: "Dmaj7", expected: [0, 4, 7, 11] },
    { chord: "Gmaj7", expected: [0, 4, 7, 11] },
    { chord: "C#m7b5", expected: [0, 3, 6, 10] },
    { chord: "F#7", expected: [0, 4, 7, 10] },
    { chord: "Bm", expected: [0, 3, 7] },
    { chord: "Cdim", expected: [0, 3, 6] },
    { chord: "C°7", expected: [0, 3, 6, 9] },
    { chord: "Caug", expected: [0, 4, 8] },
    { chord: "C6", expected: [0, 4, 7, 9] },
    { chord: "Cm6", expected: [0, 3, 7, 9] },
    { chord: "C7b9", expected: [0, 4, 7, 10, 13] },
    { chord: "C7#9", expected: [0, 4, 7, 10, 15] },
    { chord: "Cmaj9", expected: [0, 4, 7, 11, 14] },
    { chord: "B7+", expected: [0, 4, 8, 10] },
  ];

  const failures = [];
  for (const check of checks) {
    try {
      const parsed = parseChord(check.chord);
      const relative = parsed.notes.map((note) => note - parsed.notes[0]);
      if (!arraysEqual(relative, check.expected)) {
        failures.push({ chord: check.chord, got: relative, expected: check.expected });
      }
    } catch (error) {
      failures.push({ chord: check.chord, error: error.message || String(error) });
    }
  }

  if (failures.length > 0) {
    console.error("Chord parser self-check failed", failures);
    setStatus(`Chord parser self-check failed on ${failures[0].chord}. Check console.`, true);
  } else {
    console.log("Chord parser self-check passed");
  }
}

function floatTo16BitPCM(float32Array) {
  const output = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    output[i] = s < 0 ? s * 32768 : s * 32767;
  }
  return output;
}

function encodeAudioBufferToMp3(audioBuffer) {
  if (!window.lamejs) {
    throw new Error("lamejs not loaded.");
  }
  const sampleRate = audioBuffer.sampleRate;
  const channels = Math.min(2, audioBuffer.numberOfChannels);
  const encoder = new window.lamejs.Mp3Encoder(channels, sampleRate, 192);
  const left = audioBuffer.getChannelData(0);
  const right = channels === 2 ? audioBuffer.getChannelData(1) : null;
  const blockSize = 1152;
  const mp3Chunks = [];

  for (let i = 0; i < left.length; i += blockSize) {
    const leftChunk = floatTo16BitPCM(left.subarray(i, i + blockSize));
    let mp3buf;
    if (channels === 2 && right) {
      const rightChunk = floatTo16BitPCM(right.subarray(i, i + blockSize));
      mp3buf = encoder.encodeBuffer(leftChunk, rightChunk);
    } else {
      mp3buf = encoder.encodeBuffer(leftChunk);
    }
    if (mp3buf.length > 0) {
      mp3Chunks.push(new Uint8Array(mp3buf));
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    mp3Chunks.push(new Uint8Array(tail));
  }

  return new Blob(mp3Chunks, { type: "audio/mpeg" });
}

function getBufferPeak(audioBuffer) {
  let peak = 0;
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const abs = Math.abs(data[i]);
      if (abs > peak) {
        peak = abs;
      }
    }
  }
  return peak;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function createOfflinePiano(reverb) {
  const localBaseUrl = new URL("./vendor/samples/salamander/", window.location.href).toString();
  const sourceUrls = [localBaseUrl, "https://tonejs.github.io/audio/salamander/"];
  let sourceIndex = 0;

  function tryNextSource() {
    if (sourceIndex >= sourceUrls.length) {
      return Promise.resolve(null);
    }

    const baseUrl = sourceUrls[sourceIndex];
    sourceIndex += 1;

    return buildPianoSampler(baseUrl, reverb).catch((error) => {
      console.error(`Offline sampler load error (${baseUrl}):`, error);
      return tryNextSource();
    });
  }

  return tryNextSource();
}

function nextFrame() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

function updateMidiExportUi(progress, title, meta, isError = false) {
  ui.midiExportPanel.hidden = false;
  ui.midiExportProgressBar.style.width = `${clamp(progress, 0, 100)}%`;
  ui.midiExportTitle.textContent = title;
  ui.midiExportMeta.textContent = meta;
  ui.midiExportMeta.style.color = isError ? "#ff8f8f" : "";
}

function setMidiDownload(blob, filename) {
  if (midiDownloadUrl) {
    URL.revokeObjectURL(midiDownloadUrl);
  }
  midiDownloadUrl = URL.createObjectURL(blob);
  ui.midiDownloadLink.hidden = false;
  ui.midiDownloadLink.href = midiDownloadUrl;
  ui.midiDownloadLink.download = filename;
  ui.midiDownloadLink.textContent = `Drag or download ${filename}`;
}

function bytesFromString(value) {
  return Array.from(String(value), (char) => char.charCodeAt(0));
}

function numberToBytes(value, byteCount) {
  const bytes = new Array(byteCount);
  for (let index = byteCount - 1; index >= 0; index -= 1) {
    bytes[index] = value & 0xff;
    value >>= 8;
  }
  return bytes;
}

function encodeVariableLength(value) {
  let buffer = value & 0x7f;
  const bytes = [];
  while ((value >>= 7) > 0) {
    buffer <<= 8;
    buffer |= ((value & 0x7f) | 0x80);
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) {
      buffer >>= 8;
    } else {
      break;
    }
  }
  return bytes;
}

function concatByteArrays(arrays) {
  const totalLength = arrays.reduce((sum, array) => sum + array.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  arrays.forEach((array) => {
    output.set(array, offset);
    offset += array.length;
  });
  return output;
}

function createMetaEvent(type, data) {
  return [0xff, type, ...encodeVariableLength(data.length), ...data];
}

function createTrackChunk(events) {
  const sorted = [...events].sort((a, b) => {
    if (a.tick !== b.tick) {
      return a.tick - b.tick;
    }
    return (a.order || 0) - (b.order || 0);
  });

  const bytes = [];
  let lastTick = 0;
  sorted.forEach((event) => {
    const delta = Math.max(0, event.tick - lastTick);
    bytes.push(...encodeVariableLength(delta), ...event.bytes);
    lastTick = event.tick;
  });
  bytes.push(...encodeVariableLength(0), 0xff, 0x2f, 0x00);

  const data = new Uint8Array(bytes);
  return concatByteArrays([
    Uint8Array.from([0x4d, 0x54, 0x72, 0x6b]),
    Uint8Array.from(numberToBytes(data.length, 4)),
    data,
  ]);
}

function createMidiBlob(config) {
  const { bpmValue, timeSignature, progression, beatsPerBar, chordLength, style, transposeSemitones, grooveSeed } = config;
  const chordBeats = chordDurationToBeats(chordLength, beatsPerBar);
  const totalLoopBeats = progression.length * chordBeats;
  const totalLoopTicks = Math.round(totalLoopBeats * MIDI_PPQ);
  const tempoMicroseconds = Math.round(60000000 / bpmValue);
  const denominatorPower = Math.round(Math.log2(timeSignature[1]));

  const metaTrackEvents = [
    { tick: 0, order: 0, bytes: createMetaEvent(0x03, bytesFromString("Loop Trainer Meta")) },
    { tick: 0, order: 1, bytes: createMetaEvent(0x51, numberToBytes(tempoMicroseconds, 3)) },
    { tick: 0, order: 2, bytes: createMetaEvent(0x58, [timeSignature[0], denominatorPower, 24, 8]) },
  ];

  const chordTrackEvents = [
    { tick: 0, order: 0, bytes: createMetaEvent(0x03, bytesFromString("Chords")) },
    { tick: 0, order: 1, bytes: [0xc0, 0x00] },
  ];

  progression.forEach((chord, index) => {
    const startTick = Math.round(index * chordBeats * MIDI_PPQ);
    const endTick = Math.min(totalLoopTicks, startTick + Math.round(chordBeats * MIDI_PPQ));
    chord.notes.forEach((note) => {
      const midiNote = clamp(note + transposeSemitones, 0, 127);
      chordTrackEvents.push({ tick: startTick, order: 2, bytes: [0x90, midiNote, 88] });
      chordTrackEvents.push({ tick: endTick, order: 1, bytes: [0x80, midiNote, 0] });
    });
  });

  const drumsTrackEvents = [
    { tick: 0, order: 0, bytes: createMetaEvent(0x03, bytesFromString(`Drums ${style}`)) },
  ];

  const totalBars = Math.max(1, Math.ceil(totalLoopBeats / beatsPerBar));
  for (let barIndex = 0; barIndex < totalBars; barIndex += 1) {
    const barStartBeat = barIndex * beatsPerBar;
    const groove = generateDrumPattern(style, beatsPerBar, grooveSeed + (barIndex * 7919), MIDI_PPQ);
    groove.forEach((event) => {
      const absoluteBeat = barStartBeat + (event.ticks / MIDI_PPQ);
      if (absoluteBeat >= totalLoopBeats) {
        return;
      }
      const drum = DRUMS[event.inst];
      if (!drum) {
        return;
      }
      const tick = Math.round(barStartBeat * MIDI_PPQ) + event.ticks;
      const offTick = Math.min(totalLoopTicks, tick + event.durationTicks);
      const velocity = clamp(Math.round(event.velocity * 127 * drum.velocityScale), 1, 127);
      drumsTrackEvents.push({ tick, order: 2, bytes: [0x99, drum.midi, velocity] });
      drumsTrackEvents.push({ tick: offTick, order: 1, bytes: [0x89, drum.midi, 0] });
    });
  }

  const headerChunk = Uint8Array.from([
    0x4d, 0x54, 0x68, 0x64,
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x01,
    0x00, 0x03,
    ...numberToBytes(MIDI_PPQ, 2),
  ]);

  const midiFile = concatByteArrays([
    headerChunk,
    createTrackChunk(metaTrackEvents),
    createTrackChunk(chordTrackEvents),
    createTrackChunk(drumsTrackEvents),
  ]);

  return new Blob([midiFile], { type: "audio/midi" });
}

function exportLoopMp3() {
  ui.exportBtn.disabled = true;
  ui.playBtn.disabled = true;
  setStatus("Rendering MP3...");

  let renderConfig = null;

  return Promise.resolve()
    .then(() => {
      ensureToneLoaded();

      const bpmValue = Number(ui.bpm.value);
      if (!Number.isFinite(bpmValue) || bpmValue < 40 || bpmValue > 260) {
        throw new Error("Invalid BPM (40-260).");
      }

      const timeSignature = parseTimeSignature(ui.timeSignature.value);
      const progression = parseProgression(ui.progression.value);
      const beatsPerBar = timeSignature[0];
      const chordBeats = chordDurationToBeats(ui.chordLength.value, beatsPerBar);
      const oneLoopBeats = progression.length * chordBeats;
      const totalExportBeats = oneLoopBeats * EXPORT_LOOP_REPEATS;
      const renderSeconds = ((oneLoopBeats * EXPORT_LOOP_REPEATS) / bpmValue) * 60 + 0.8;
      const grooveSeed = currentGrooveSeed || createGrooveSeed();

      renderConfig = {
        bpmValue,
        timeSignature,
        progression,
        beatsPerBar,
        chordBeats,
        totalExportBeats,
        renderSeconds,
        style: ui.beatStyle.value,
        instrument: ui.instrument.value,
        transposeSemitones: getPlaybackTransposeSemitones(),
        chordVolumeDb: sliderValueToDb(ui.chordVolume.value),
        rhythmVolumeDb: sliderValueToDb(ui.rhythmVolume.value),
        chordLength: ui.chordLength.value,
        voicingMode: ui.voicingMode.value,
        swingAmount: ui.swingAmount.value,
        bassNote: ui.bassNote.checked,
        grooveSeed,
      };

      return Tone.Offline(() => {
        const masterComp = new Tone.Compressor(-18, 2).toDestination();
        const chordsBus = new Tone.Volume(renderConfig.chordVolumeDb).connect(masterComp);
        const rhythmBus = new Tone.Volume(renderConfig.rhythmVolumeDb).connect(masterComp);
        const reverb = new Tone.Reverb({ decay: 2.2, wet: 0.12 }).connect(chordsBus);

        const pianoPromise = renderConfig.instrument === "piano"
          ? createOfflinePiano(reverb)
          : Promise.resolve(null);

        return pianoPromise.then((piano) => {
          const offlineNodes = [];
          const secondsPerBeat = 60 / renderConfig.bpmValue;
          const chordIntervalSeconds = renderConfig.chordBeats * secondsPerBeat;
          const chordDurationSeconds = Math.max(0.001, chordIntervalSeconds - EXPORT_CHORD_RELEASE_SAFETY_SECONDS);

          for (let repeatIndex = 0; repeatIndex < EXPORT_LOOP_REPEATS; repeatIndex += 1) {
            renderConfig.progression.forEach((chord, chordIndex) => {
              const absoluteBeat = ((repeatIndex * renderConfig.progression.length) + chordIndex) * renderConfig.chordBeats;
              const time = absoluteBeat * secondsPerBeat;
              const remainingSeconds = Math.max(0.001, renderConfig.renderSeconds - time);
              const safeChordDuration = getSafeScheduledDuration(
                chordDurationSeconds,
                remainingSeconds,
                EXPORT_CHORD_RELEASE_SAFETY_SECONDS,
              );
              const notes = chordToPlayableFrequencies(chord, renderConfig.transposeSemitones, renderConfig.voicingMode);

              if (renderConfig.instrument === "epiano") {
                const epiano = createEpiano(reverb);
                offlineNodes.push(epiano);
                epiano.triggerAttackRelease(notes, safeChordDuration, time, 0.85);
              } else if (renderConfig.instrument === "pad") {
                const pad = createPad(reverb);
                offlineNodes.push(pad);
                pad.triggerAttackRelease(notes, safeChordDuration, time, 0.65);
              } else if (piano) {
                piano.triggerAttackRelease(notes, safeChordDuration, time, 0.82);
              } else {
                const pianoFallback = createPianoFallback(reverb);
                offlineNodes.push(pianoFallback);
                pianoFallback.triggerAttackRelease(notes, safeChordDuration, time, 0.78);
              }
              if (renderConfig.bassNote) {
                const bass = createBassSynth(chordsBus);
                offlineNodes.push(bass);
                bass.triggerAttackRelease(
                  Tone.Frequency(chord.rootMidi + renderConfig.transposeSemitones - 12, "midi"),
                  safeChordDuration,
                  time,
                  0.85,
                );
              }
            });
          }

          const drumEvents = generateDrumPattern(renderConfig.style, renderConfig.beatsPerBar, renderConfig.grooveSeed, TONE_PPQ);
          const totalBars = Math.max(1, Math.ceil(renderConfig.totalExportBeats / renderConfig.beatsPerBar));
          for (let barIndex = 0; barIndex < totalBars; barIndex += 1) {
            const barStartBeat = barIndex * renderConfig.beatsPerBar;
            drumEvents.forEach((event) => {
              const absoluteBeat = barStartBeat + (event.ticks / TONE_PPQ);
              if (absoluteBeat >= renderConfig.totalExportBeats) {
                return;
              }
              const time = absoluteBeat * secondsPerBeat;
              const durationSeconds = (event.durationTicks / TONE_PPQ) * secondsPerBeat;
              const remainingSeconds = Math.max(0.001, renderConfig.renderSeconds - time);
              const safeDuration = getSafeScheduledDuration(
                durationSeconds,
                remainingSeconds,
                EXPORT_DRUM_RELEASE_SAFETY_SECONDS,
              );
              const drumNode = triggerOneShotDrumEventAtSeconds(time, event, rhythmBus, renderConfig.style, safeDuration);
              if (drumNode) {
                offlineNodes.push(drumNode);
              }
            });
          }
        });
      }, renderConfig.renderSeconds);
    })
    .then((rendered) => {
      const peak = getBufferPeak(rendered);
      if (peak < 0.0001) {
        console.warn("Rendered buffer peak is very low:", peak);
      }

      const mp3Blob = encodeAudioBufferToMp3(rendered);
      const safeDate = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      downloadBlob(mp3Blob, `loop-trainer-${safeDate}.mp3`);
      setStatus("MP3 export complete.");
    })
    .catch((error) => {
      setStatus(error.message || "MP3 export error.", true);
      console.error(error);
    })
    .then(() => {
      ui.exportBtn.disabled = false;
      ui.playBtn.disabled = isPlaying;
    });
}

function exportLoopMidi() {
  ui.exportMidiBtn.disabled = true;
  ui.playBtn.disabled = true;
  ui.midiDownloadLink.hidden = true;

  return Promise.resolve()
    .then(async () => {
      updateMidiExportUi(12, "Preparing MIDI", "Validating progression and groove...");
      await nextFrame();

      const bpmValue = Number(ui.bpm.value);
      if (!Number.isFinite(bpmValue) || bpmValue < 40 || bpmValue > 260) {
        throw new Error("Invalid BPM (40-260).");
      }

      const timeSignature = parseTimeSignature(ui.timeSignature.value);
      const progression = parseProgression(ui.progression.value);
      const beatsPerBar = timeSignature[0];
      const grooveSeed = currentGrooveSeed || createGrooveSeed();

      updateMidiExportUi(45, "Building MIDI", "Creating chord and drum tracks...");
      await nextFrame();

      const blob = createMidiBlob({
        bpmValue,
        timeSignature,
        progression,
        beatsPerBar,
        chordLength: ui.chordLength.value,
        style: ui.beatStyle.value,
        transposeSemitones: getPlaybackTransposeSemitones(),
        grooveSeed,
      });

      updateMidiExportUi(82, "Encoding MIDI", "Packing the browser file for drag and drop...");
      await nextFrame();

      const safeDate = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const filename = `loop-trainer-${safeDate}.mid`;
      setMidiDownload(blob, filename);
      updateMidiExportUi(100, filename, "Ready. Drag this chip into your DAW or click to download.");
      setStatus("MIDI export complete.");
    })
    .catch((error) => {
      console.error(error);
      updateMidiExportUi(100, "MIDI export failed", error.message || "Unknown MIDI export error.", true);
      setStatus(error.message || "MIDI export error.", true);
    })
    .then(() => {
      ui.exportMidiBtn.disabled = false;
      ui.playBtn.disabled = isPlaying;
    });
}

function start() {
  return Promise.resolve()
    .then(() => {
      ensureToneLoaded();
      const bpmValue = Number(ui.bpm.value);
      if (!Number.isFinite(bpmValue) || bpmValue < 40 || bpmValue > 260) {
        throw new Error("Invalid BPM (40-260).");
      }

      const timeSignature = parseTimeSignature(ui.timeSignature.value);
      refreshParsedProgression();
      currentGrooveSeed = createGrooveSeed();

      return { bpmValue, timeSignature };
    })
    .then(({ bpmValue, timeSignature }) => {
      return Tone.start().then(() => {
        initAudioGraph();

        const pianoReadyPromise = ui.instrument.value === "piano"
          ? initPianoSampler()
            .then(() => Tone.loaded())
            .catch((error) => {
              console.error(error);
            })
          : Promise.resolve();

        return pianoReadyPromise.then(() => {
          clearTransport();

          Tone.Transport.timeSignature = timeSignature;
          Tone.Transport.PPQ = TONE_PPQ;
          Tone.Transport.bpm.value = bpmValue;
          scheduleDrums(ui.beatStyle.value);
          scheduleChords(parsedProgression, ui.chordLength.value);

          Tone.Transport.start("+0.05");
          isPlaying = true;
          ui.playBtn.disabled = true;
          ui.stopBtn.disabled = false;
          replaceUrlFromCurrentSettings();
          updatePlayingStatus(bpmValue, timeSignature);
        });
      });
    })
    .catch((error) => {
      setStatus(error.message || "Startup error.", true);
    });
}

function stop() {
  clearTransport();
  isPlaying = false;
  ui.playBtn.disabled = false;
  ui.stopBtn.disabled = true;
  renderCurrentChordList(-1);
  setStatus("Stopped.");
}

function restartIfPlaying() {
  if (!isPlaying) {
    return Promise.resolve();
  }
  return start();
}

function noteNameToSemitone(noteName) {
  const normalized = noteName[0].toUpperCase() + (noteName[1] || "");
  if (NOTE_TO_SEMITONE[normalized] === undefined) {
    throw new Error(`Unsupported note name: ${noteName}`);
  }
  return NOTE_TO_SEMITONE[normalized];
}

function semitoneToNoteName(semitone, preferFlats) {
  const names = preferFlats ? FLAT_NOTES : SHARP_NOTES;
  return names[((semitone % 12) + 12) % 12];
}

function transposeSingleNote(noteName, semitones, directionHint = 1) {
  const preferFlats = noteName.includes("b") || (!noteName.includes("#") && directionHint < 0);
  return semitoneToNoteName(noteNameToSemitone(noteName) + semitones, preferFlats);
}

function transposeChordToken(token, semitones) {
  try {
    const { root, descriptor, bass } = parseChordSymbolParts(token);
    const directionHint = semitones >= 0 ? 1 : -1;
    const nextRoot = transposeSingleNote(root, semitones, directionHint);
    const nextBass = bass ? transposeSingleNote(bass, semitones, directionHint) : "";
    return `${nextRoot}${descriptor}${nextBass ? `/${nextBass}` : ""}`;
  } catch (_error) {
    return token;
  }
}

function rewriteProgressionBySemitone(semitones) {
  const parts = ui.progression.value.split(/(\||[\s,;]+)/);
  let changed = false;
  const rewritten = parts.map((part) => {
    if (!part || /^(\||[\s,;]+)$/.test(part)) {
      return part;
    }
    const next = transposeChordToken(part, semitones);
    if (next !== part) {
      changed = true;
    }
    return next;
  }).join("");

  if (!changed) {
    throw new Error("No transposable chord symbols found in the progression.");
  }

  ui.progression.value = rewritten;
  refreshParsedProgression();
  return rewritten;
}

function pushProgressionHistorySnapshot() {
  const current = ui.progression.value;
  if (progressionHistory[progressionHistory.length - 1] === current) {
    return;
  }
  progressionHistory.push(current);
  if (progressionHistory.length > MAX_PROGRESSION_HISTORY) {
    progressionHistory.shift();
  }
  updateUndoButton();
}

function transposeWrittenProgression(semitones) {
  try {
    pushProgressionHistorySnapshot();
    rewriteProgressionBySemitone(semitones);
    const label = semitones > 0 ? "+1 semitone" : "-1 semitone";
    setStatus(`Progression transposed ${label}.`);
    void restartIfPlaying();
  } catch (error) {
    if (progressionHistory[progressionHistory.length - 1] === ui.progression.value) {
      progressionHistory.pop();
      updateUndoButton();
    }
    setStatus(error.message || "Unable to transpose progression.", true);
  }
}

function undoTranspose() {
  if (progressionHistory.length === 0) {
    return;
  }
  ui.progression.value = progressionHistory.pop();
  updateUndoButton();
  try {
    refreshParsedProgression("Transpose undone.");
    void restartIfPlaying();
  } catch (error) {
    setStatus(error.message || "Unable to undo transpose.", true);
  }
}

function saveCurrentSettings() {
  parseTimeSignature(ui.timeSignature.value);
  refreshParsedProgression();
  saveSettingsToStorage();
  replaceUrlFromCurrentSettings();
  setStatus("Settings saved in the browser.");
}

function copyCurrentLink() {
  const href = replaceUrlFromCurrentSettings();
  const originalLabel = ui.copyLinkBtn.textContent;
  const copyPromise = navigator.clipboard && navigator.clipboard.writeText
    ? navigator.clipboard.writeText(href)
    : Promise.reject(new Error("Clipboard API unavailable."));

  return copyPromise
    .then(() => {
      ui.copyLinkBtn.textContent = "Copied ✓";
      setTimeout(() => {
        ui.copyLinkBtn.textContent = originalLabel;
      }, 1200);
    })
    .catch(() => {
      const helper = document.createElement("textarea");
      helper.value = href;
      helper.setAttribute("readonly", "readonly");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
      ui.copyLinkBtn.textContent = "Copied ✓";
      setTimeout(() => {
        ui.copyLinkBtn.textContent = originalLabel;
      }, 1200);
    });
}

function registerTapTempo() {
  const now = performance.now();
  const lastTap = tapState.hits[tapState.hits.length - 1];
  if (lastTap && now - lastTap > 2200) {
    tapState.hits = [];
  }

  tapState.hits.push(now);
  if (tapState.hits.length > 6) {
    tapState.hits.shift();
  }

  if (tapState.hits.length < 2) {
    ui.tapValue.textContent = "...";
    setStatus("Tap tempo: keep tapping the pulse.");
    return;
  }

  const intervals = [];
  for (let index = 1; index < tapState.hits.length; index += 1) {
    const interval = tapState.hits[index] - tapState.hits[index - 1];
    if (interval >= 180 && interval <= 1500) {
      intervals.push(interval);
    }
  }

  if (intervals.length === 0) {
    throw new Error("Tap tempo is too irregular. Retry with a steadier pulse.");
  }

  const average = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  const bpmValue = clamp(Math.round(60000 / average), 40, 260);
  ui.bpm.value = String(bpmValue);
  ui.tapValue.textContent = `${bpmValue}`;

  if (window.Tone && Tone.Transport.state === "started") {
    Tone.Transport.bpm.rampTo(bpmValue, 0.05);
    const timeSignature = parseTimeSignature(ui.timeSignature.value);
    updatePlayingStatus(bpmValue, timeSignature);
  } else {
    setStatus(`Tap tempo captured: ${bpmValue} BPM.`);
  }
}

function isTypingContext(target) {
  if (!target) {
    return false;
  }
  const tagName = target.tagName ? target.tagName.toLowerCase() : "";
  return tagName === "textarea" || tagName === "input" || target.isContentEditable;
}

function setChordLengthSelection(value, label) {
  ui.chordLength.value = value;
  if (isPlaying) {
    void restartIfPlaying();
  } else {
    setStatus(`Chord duration set to ${label}.`);
  }
}

ui.playBtn.addEventListener("click", () => {
  if (!isPlaying) {
    void start();
  }
});

ui.stopBtn.addEventListener("click", () => {
  if (isPlaying) {
    stop();
  }
});

ui.exportBtn.addEventListener("click", () => {
  void exportLoopMp3();
});

ui.exportMidiBtn.addEventListener("click", () => {
  void exportLoopMidi();
});

ui.copyLinkBtn.addEventListener("click", () => {
  void copyCurrentLink();
});

ui.tapBtn.addEventListener("click", () => {
  try {
    registerTapTempo();
  } catch (error) {
    setStatus(error.message || "Tap tempo error.", true);
  }
});

ui.transposeDownBtn.addEventListener("click", () => {
  transposeWrittenProgression(-1);
});

ui.transposeUpBtn.addEventListener("click", () => {
  transposeWrittenProgression(1);
});

ui.undoTransposeBtn.addEventListener("click", () => {
  undoTranspose();
});

ui.saveSettingsBtn.addEventListener("click", () => {
  try {
    saveCurrentSettings();
  } catch (error) {
    setStatus(error.message || "Unable to save settings.", true);
  }
});

ui.showScalesBtn.addEventListener("click", () => {
  monitorState.showScales = !monitorState.showScales;
  updateMonitorToggleLabels();
  renderCurrentChordList(activeChordIndex);
});

ui.showGuideTonesBtn.addEventListener("click", () => {
  monitorState.showGuideTones = !monitorState.showGuideTones;
  updateMonitorToggleLabels();
  renderCurrentChordList(activeChordIndex);
});

ui.presetProgression.addEventListener("change", () => {
  if (!ui.presetProgression.value) {
    return;
  }
  ui.progression.value = ui.presetProgression.value;
  ui.presetProgression.value = "";
  try {
    refreshParsedProgression("Preset loaded.");
    void restartIfPlaying();
  } catch (error) {
    setStatus(error.message || "Unable to load preset.", true);
  }
});

ui.bpm.addEventListener("change", () => {
  const bpmValue = Number(ui.bpm.value);
  if (window.Tone && Tone.Transport.state === "started") {
    Tone.Transport.bpm.rampTo(bpmValue, 0.05);
    const timeSignature = parseTimeSignature(ui.timeSignature.value);
    updatePlayingStatus(bpmValue, timeSignature);
  }
});

ui.chordVolume.addEventListener("input", () => {
  applyBusVolumes();
});

ui.rhythmVolume.addEventListener("input", () => {
  applyBusVolumes();
});

ui.beatStyle.addEventListener("change", () => {
  applyBeatStyleLive();
});

ui.beatStyle.addEventListener("input", () => {
  applyBeatStyleLive();
});

ui.swingAmount.addEventListener("input", () => {
  applyBeatStyleLive();
});

ui.timeSignature.addEventListener("change", () => {
  void restartIfPlaying();
});

ui.timeSignature.addEventListener("blur", () => {
  try {
    const [n, d] = parseTimeSignature(ui.timeSignature.value);
    ui.timeSignature.value = `${n}/${d}`;
    setStatus("Time signature is valid.");
  } catch (error) {
    setStatus(error.message || "Invalid time signature.", true);
  }
});

ui.chordLength.addEventListener("change", () => {
  void restartIfPlaying();
});

ui.instrument.addEventListener("change", () => {
  if (ui.instrument.value === "piano" && !audio.pianoLoaded) {
    void initPianoSampler();
  }
  if (isPlaying) {
    const bpmValue = Number(ui.bpm.value);
    const timeSignature = parseTimeSignature(ui.timeSignature.value);
    updatePlayingStatus(bpmValue, timeSignature);
  }
});

ui.voicingMode.addEventListener("change", () => {
  setStatus(`Voicing set to ${ui.voicingMode.value}.`);
});

ui.bassNote.addEventListener("change", () => {
  setStatus(ui.bassNote.checked ? "Bass note enabled." : "Bass note disabled.");
});

ui.tempoChange.addEventListener("change", () => {
  updateTempoChangeUi();
  setStatus(ui.tempoChange.value ? `Tempo change set to ${ui.tempoChange.value}.` : "Tempo change disabled.");
});

ui.tempoChangeRate.addEventListener("input", () => {
  updateTempoChangeUi();
});

ui.modalContext.addEventListener("change", () => {
  renderCurrentChordList(activeChordIndex);
});

ui.progression.addEventListener("blur", () => {
  try {
    refreshParsedProgression("Progression is valid.");
  } catch (error) {
    setStatus(error.message || "Invalid progression.", true);
  }
});

ui.transposeBb.addEventListener("change", () => {
  if (isPlaying) {
    const bpmValue = Number(ui.bpm.value);
    const timeSignature = parseTimeSignature(ui.timeSignature.value);
    updatePlayingStatus(bpmValue, timeSignature);
  } else {
    setStatus(ui.transposeBb.checked ? "Bb transpose enabled: playback -1 whole step." : "Bb transpose disabled.");
  }
});

ui.midiDownloadLink.addEventListener("dragstart", (event) => {
  if (!midiDownloadUrl) {
    return;
  }
  event.dataTransfer.effectAllowed = "copy";
  event.dataTransfer.setData("DownloadURL", `audio/midi:${ui.midiDownloadLink.download}:${midiDownloadUrl}`);
  event.dataTransfer.setData("text/uri-list", midiDownloadUrl);
  event.dataTransfer.setData("text/plain", ui.midiDownloadLink.download);
});

window.addEventListener("keydown", (event) => {
  const isSpace = event.code === "Space";
  if (isSpace && !event.repeat) {
    if (isTypingContext(event.target)) {
      return;
    }
    event.preventDefault();
    try {
      registerTapTempo();
    } catch (error) {
      setStatus(error.message || "Tap tempo error.", true);
    }
    return;
  }

  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTypingContext(event.target)) {
    return;
  }

  const key = String(event.key || "").toLowerCase();
  if (key === "p") {
    event.preventDefault();
    if (isPlaying) {
      stop();
    } else {
      void start();
    }
    return;
  }
  if (key === "+" || key === "=") {
    event.preventDefault();
    transposeWrittenProgression(1);
    return;
  }
  if (key === "-") {
    event.preventDefault();
    transposeWrittenProgression(-1);
    return;
  }
  if (key === "1") {
    event.preventDefault();
    setChordLengthSelection("1m", "1 bar");
    return;
  }
  if (key === "2") {
    event.preventDefault();
    setChordLengthSelection("2m", "2 bars");
    return;
  }
  if (key === "3") {
    event.preventDefault();
    setChordLengthSelection("2n", "2 beats");
    return;
  }
  if (key === "4") {
    event.preventDefault();
    setChordLengthSelection("4n", "1 beat");
    return;
  }
  if (key === "b") {
    event.preventDefault();
    ui.transposeBb.checked = !ui.transposeBb.checked;
    ui.transposeBb.dispatchEvent(new Event("change"));
    return;
  }
  if (key === "s") {
    event.preventDefault();
    try {
      saveCurrentSettings();
    } catch (error) {
      setStatus(error.message || "Unable to save settings.", true);
    }
  }
});

const urlSettings = readSettingsFromUrl();
if (urlSettings) {
  applySettingsToUi(urlSettings);
  setStatus("Settings loaded from the URL.");
} else if (loadSettingsFromStorage()) {
  setStatus("Settings loaded from the browser.");
}

updateMonitorToggleLabels();
updateSwingUi();
updateTempoChangeUi();
updateUndoButton();
ui.tapValue.textContent = ui.bpm.value;

try {
  refreshParsedProgression();
} catch (error) {
  setStatus(error.message || "Initial parsing error.", true);
}

runChordParserSelfCheck();
