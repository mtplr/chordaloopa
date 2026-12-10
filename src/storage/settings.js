// Impostazioni: default, query string e localStorage. Le dipendenze del browser sono passate come argomento.
import { INSTRUMENT_KEYS, tokenizeProgression } from "../theory/chords.js";

export const SETTINGS_KEY = "loopTrainerSettingsV2";

export const DEFAULT_SETTINGS = Object.freeze({
  bpm: "90",
  beatStyle: "rock",
  chordLength: "1m",
  instrument: "auto",
  timeSignature: "4/4",
  progression: "| Am | F | G | E |",
  chordVolume: "80",
  rhythmVolume: "78",
  viewKey: "C",
  voicingMode: "auto",
  swingAmount: "62",
  bassNote: true,
  tempoChange: "",
  tempoChangeRate: "5",
  modalContext: "",
  endChord: "",
  showScales: false,
  showNotes: true,
  intensity: "3",
  humanize: "50",
  kit: "auto",
  bassSound: "auto",
  bassVolume: "80",
  padVolume: "60",
  reverb: "25",
  muteDrums: false,
  muteBass: false,
  muteComp: false,
  mutePad: false,
  countIn: false,
  tempoEvery: "1",
  keyCycle: false,
  dropout: "",
  earTraining: false,
  sections: Object.freeze([]),
});

/** Sezioni del brano da un array o da JSON (URL, file importati). */
export function normalizeSections(value) {
  let list = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch (_error) {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const bounded = (n, min, max, fallback) => Math.min(max, Math.max(min, Math.round(Number(n)) || fallback));
  return list
    .filter((section) => section && typeof section.progression === "string")
    .slice(0, 32)
    .map((section) => ({
      name: String(section.name || "Section").slice(0, 40),
      progression: section.progression,
      repeat: bounded(section.repeat, 1, 16, 1),
      intensity: bounded(section.intensity, 1, 5, 3),
      fill: normalizeBoolean(section.fill, true),
    }));
}

// chiave impostazione → parametro URL
const URL_KEYS = {
  progression: "prog", bpm: "bpm", beatStyle: "style", chordLength: "len", instrument: "inst",
  timeSignature: "ts", chordVolume: "cv", rhythmVolume: "rv", viewKey: "key", endChord: "end",
  voicingMode: "voicing", swingAmount: "swing", bassNote: "bass", tempoChange: "tempoChange",
  tempoChangeRate: "tempoChangeRate", modalContext: "modalContext", showScales: "showScales",
  showNotes: "notes", intensity: "int", humanize: "hum", kit: "kit",
  bassSound: "bsnd", bassVolume: "bv", padVolume: "pv", reverb: "rev",
  muteDrums: "md", muteBass: "mb", muteComp: "mc", mutePad: "mp", countIn: "ci", sections: "song", tempoEvery: "every", keyCycle: "kc", dropout: "drop",
  earTraining: "ear",
};

export function normalizeBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
}

/** Applica default e tipi a un oggetto impostazioni salvato o parziale. */
export function normalizeSettings(raw) {
  const settings = { ...DEFAULT_SETTINGS };
  Object.keys(DEFAULT_SETTINGS).forEach((key) => {
    const value = raw?.[key];
    if (value === undefined || value === null) return;
    if (key === "sections") {
      settings[key] = normalizeSections(value);
      return;
    }
    settings[key] = typeof DEFAULT_SETTINGS[key] === "boolean"
      ? normalizeBoolean(value, DEFAULT_SETTINGS[key])
      : String(value);
  });
  if (!Object.hasOwn(INSTRUMENT_KEYS, settings.viewKey)) settings.viewKey = "C";
  ["tempoChange", "modalContext"].forEach((key) => {
    if (settings[key] === "none") settings[key] = "";
  });
  return settings;
}

export function progressionToQueryValue(progression) {
  return tokenizeProgression(progression).join("-");
}

export function queryValueToProgression(value) {
  const tokens = String(value || "").split("-").map((token) => token.trim()).filter(Boolean);
  return tokens.length > 0 ? `| ${tokens.join(" | ")} |` : "";
}

export function settingsToParams(settings) {
  const params = new URLSearchParams();
  Object.entries(URL_KEYS).forEach(([key, param]) => {
    const value = settings[key];
    if (key === "sections") {
      if (value?.length) params.set(param, JSON.stringify(value));
    } else if (key === "progression") params.set(param, progressionToQueryValue(value));
    else if (typeof value === "boolean") params.set(param, value ? "1" : "0");
    else if (value !== "") params.set(param, String(value));
  });
  return params;
}

/** Restituisce null se la query è vuota; i parametri mancanti vengono presi da `base`. */
export function settingsFromQuery(search, base) {
  const params = new URLSearchParams(search);
  if ([...params.keys()].length === 0) return null;
  const merged = { ...DEFAULT_SETTINGS, ...base };
  Object.entries(URL_KEYS).forEach(([key, param]) => {
    const value = params.get(param);
    if (!value) return;
    if (key === "progression") merged[key] = queryValueToProgression(value) || merged[key];
    else merged[key] = value;
  });
  // un link senza sezioni non deve ereditare il brano salvato nel browser
  if (!params.has(URL_KEYS.sections)) merged.sections = [];
  if (params.has("bassNote")) merged.bassNote = params.get("bassNote"); // link generati da sessions.html
  return normalizeSettings(merged);
}

export function readStoredSettings(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(SETTINGS_KEY));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (error) {
    console.error("Settings parse error:", error);
    return null;
  }
}

export function writeStoredSettings(storage, settings) {
  storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
