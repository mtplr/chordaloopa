// Practice modes, applied at playback time (pure).
import { hashString, createSeededRandom } from "./random.js";

/** Transposition of chorus `pass` in the cycle of fourths, between -5 and +6 semitones. */
export function keyCycleShift(pass) {
  const shift = (pass * 5) % 12;
  return shift > 6 ? shift - 12 : shift;
}

/** About one bar in four is silent; never in the first chorus. */
export function isSilentBar(pass, barIndex, seed = 0) {
  if (pass < 1) return false;
  return createSeededRandom(hashString(`${seed}|${pass}|${barIndex}`))() < 0.25;
}

/**
 * @returns the event to play (possibly transposed) or null if it must stay silent.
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
