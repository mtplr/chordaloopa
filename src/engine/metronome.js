// Metronomo: valori ammessi e sequenza dei click. Puro.
export const METRONOME_LIMITS = { bpm: [30, 300], beats: [1, 12] };
export const SUBDIVISIONS = [1, 2, 3, 4];

const clampInt = (value, [min, max], fallback) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

export function normalizeMetronome(value = {}) {
  return {
    bpm: clampInt(value.bpm ?? 90, METRONOME_LIMITS.bpm, 90),
    beats: clampInt(value.beats ?? 4, METRONOME_LIMITS.beats, 4),
    subdivision: SUBDIVISIONS.includes(Number(value.subdivision)) ? Number(value.subdivision) : 1,
    accent: value.accent !== false,
  };
}

/** Secondi tra un click e il successivo. */
export const clickInterval = ({ bpm, subdivision }) => 60 / bpm / subdivision;

/** L'n-esimo click: movimento della battuta e tipo (accent, beat, sub). */
export function clickAt(index, { beats, subdivision, accent }) {
  const beat = Math.floor(index / subdivision) % beats;
  if (index % subdivision) return { beat, kind: "sub" };
  return { beat, kind: accent && beat === 0 ? "accent" : "beat" };
}

/**
 * Il BPM del brano è riferito al quarto. Nei tempi composti (6/8, 9/8, 12/8) si batte il quarto puntato
 * diviso in tre; negli altri si batte il valore del denominatore.
 * @returns `clamped` se il tempo del brano è fuori dai limiti del metronomo.
 */
export function fromSongTempo(bpm, [beats, denominator]) {
  const compound = denominator === 8 && beats >= 6 && beats % 3 === 0;
  const exact = Math.round(compound ? bpm / 1.5 : (bpm * denominator) / 4);
  const value = normalizeMetronome({ bpm: exact, beats: compound ? beats / 3 : beats, subdivision: compound ? 3 : 1 });
  return { bpm: value.bpm, beats: value.beats, subdivision: value.subdivision, clamped: value.bpm !== exact };
}
