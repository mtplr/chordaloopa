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

/** Il BPM del brano è riferito al quarto: nei tempi in ottavi qui si battono gli ottavi. */
export function fromSongTempo(bpm, [beats, denominator]) {
  const { bpm: tempo, beats: count } = normalizeMetronome({ bpm: (bpm * denominator) / 4, beats });
  return { bpm: tempo, beats: count };
}
