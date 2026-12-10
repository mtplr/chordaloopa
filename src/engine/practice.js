// Modalità di pratica, applicate al momento della riproduzione (puro).
import { hashString, createSeededRandom } from "./random.js";

/** Trasposizione del giro `pass` nel ciclo delle quarte, tra -5 e +6 semitoni. */
export function keyCycleShift(pass) {
  const shift = (pass * 5) % 12;
  return shift > 6 ? shift - 12 : shift;
}

/** Circa una battuta su quattro tace; mai nel primo giro. */
export function isSilentBar(pass, barIndex, seed = 0) {
  if (pass < 1) return false;
  return createSeededRandom(hashString(`${seed}|${pass}|${barIndex}`))() < 0.25;
}

/**
 * @returns l'evento da suonare (eventualmente trasposto) oppure null se deve tacere.
 * @param options {keyCycle, dropout: ""|"drums"|"band", barQuarters, seed}
 */
export function practiceEvent(event, pass, { keyCycle = false, dropout = "", barQuarters = 4, seed = 0 } = {}) {
  const isDrums = event.track === "drums";
  if (dropout && (dropout === "drums") === isDrums) {
    if (isSilentBar(pass, Math.floor(event.time / barQuarters + 1e-6), seed)) return null;
  }
  if (!keyCycle || isDrums || !event.notes) return event;
  const shift = keyCycleShift(pass);
  return { ...event, notes: event.notes.map((note) => note + shift) };
}
