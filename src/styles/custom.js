// Stili personali: validazione e persistenza (puro, lo storage è passato come argomento).
import { DRUMS } from "../engine/drums.js";
import { registerCustomStyles, STYLES } from "./index.js";

export const CUSTOM_STYLES_KEY = "chordaloopaStyles";
export const VARIATIONS = ["A", "B", "fill"];
export const STEP_CYCLE = [".", "x", "o", "g", "?"];

const KITS = ["acoustic", "electronic"];
const COMPS = ["piano", "epiano", "organ", "guitar", "pad"];
const BASSES = ["finger", "upright", "synth"];

const fitLine = (line, grid, allowed) =>
  [...String(line ?? "")].map((c) => (allowed.includes(c) ? c : ".")).join("").slice(0, grid).padEnd(grid, ".");

/** Rende sicuro uno stile letto da storage o file. Lancia se non è utilizzabile. */
export function normalizeStyle(raw) {
  if (!raw || typeof raw !== "object" || !raw.drums) throw new Error("This is not a Chordaloopa style.");
  const grid = Number(raw.grid);
  if (![6, 12, 16, 24].includes(grid)) throw new Error("Unsupported style grid.");
  if (!/^(\d{1,2})\/(1|2|4|8|16)$/.test(raw.meter)) throw new Error("Unsupported style meter.");

  const drums = Object.fromEntries(VARIATIONS.map((variation) => [
    variation,
    Object.fromEntries(
      Object.entries(raw.drums[variation] ?? {})
        .filter(([inst]) => Object.hasOwn(DRUMS, inst))
        .map(([inst, line]) => [inst, fitLine(line, grid, STEP_CYCLE)]),
    ),
  ]));
  const name = String(raw.name || "My style").slice(0, 40);
  const id = String(raw.id || "").startsWith("user-") ? String(raw.id) : `user-${Date.now().toString(36)}`;

  return {
    id,
    name,
    custom: true,
    meter: raw.meter,
    grid,
    tempo: Math.min(260, Math.max(40, Number(raw.tempo) || 100)),
    swing: ["8n", "16n", "triplet"].includes(raw.swing) ? raw.swing : undefined,
    kit: KITS.includes(raw.kit) ? raw.kit : "acoustic",
    comp: COMPS.includes(raw.comp) ? raw.comp : "piano",
    bass: BASSES.includes(raw.bass) ? raw.bass : "finger",
    bass_mode: raw.bass_mode === "walking" ? "walking" : undefined,
    drums,
    bassLine: raw.bassLine ? fitLine(raw.bassLine, grid, ["R", "3", "5", "6", "7", "8", "-", "."]) : undefined,
    compLine: raw.compLine ? fitLine(raw.compLine, grid, ["x", "D", "U", "-", "."]) : undefined,
  };
}

export function readCustomStyles(storage) {
  let list = [];
  try {
    list = JSON.parse(storage.getItem(CUSTOM_STYLES_KEY) || "[]");
  } catch (error) {
    console.error("Custom styles parse error:", error);
  }
  return (Array.isArray(list) ? list : []).flatMap((item) => {
    try {
      return [normalizeStyle(item)];
    } catch (_error) {
      return [];
    }
  });
}

function write(storage, styles) {
  storage.setItem(CUSTOM_STYLES_KEY, JSON.stringify(styles));
  registerCustomStyles(styles);
}

export function loadCustomStyles(storage) {
  const styles = readCustomStyles(storage);
  registerCustomStyles(styles);
  return styles;
}

export function saveCustomStyle(storage, style) {
  const clean = normalizeStyle(style);
  write(storage, [...readCustomStyles(storage).filter((item) => item.id !== clean.id), clean]);
  return clean;
}

export function deleteCustomStyle(storage, id) {
  write(storage, readCustomStyles(storage).filter((item) => item.id !== id));
}

/** Copia modificabile di uno stile (anche di serie). */
export function draftFrom(styleId) {
  const source = STYLES.find((s) => s.id === styleId);
  if (!source) return null;
  return structuredClone(source);
}
