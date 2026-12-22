// Preferenze di tuner e metronomo, separate dalle impostazioni del brano (non finiscono in link e sessioni).
import { normalizeMetronome } from "../engine/metronome.js";
import { TUNER_INSTRUMENTS } from "../theory/pitch.js";

export const TOOLS_KEY = "chordaloopaTools";
export const A4_RANGE = [415, 466];

export function readToolSettings(storage) {
  let data = {};
  try {
    data = JSON.parse(storage.getItem(TOOLS_KEY)) || {};
  } catch (_error) {
    // dati illeggibili: si riparte dai default
  }
  const a4 = Number(data.a4);
  return {
    instrument: Object.hasOwn(TUNER_INSTRUMENTS, data.instrument) ? data.instrument : "chromatic",
    a4: a4 >= A4_RANGE[0] && a4 <= A4_RANGE[1] ? a4 : 440,
    // null = mai usato: il metronomo parte dal tempo del brano
    metronome: data.metronome ? normalizeMetronome(data.metronome) : null,
  };
}

export function writeToolSettings(storage, settings) {
  try {
    storage.setItem(TOOLS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn("Tool settings not saved:", error.message);
  }
}
