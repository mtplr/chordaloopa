// I tempi dentro la battuta (puro): quanto spazio occupa ogni accordo e dove si cambia metro.

/** Numero di tempi di un metro: "6/8" → 6, "4/4" → 4. */
export function meterBeats(meter) {
  const numerator = Number(String(meter ?? "").split("/")[0]);
  return Number.isInteger(numerator) && numerator > 0 ? numerator : 4;
}

/**
 * Il metro di ogni battuta, nell'ordine di scrittura. `show` è vero sulla prima battuta e a ogni cambio.
 * @returns Map "si:bi" → { meter, beats, show }
 */
export function barMeters(model, timeSignature = "4/4") {
  const out = new Map();
  let meter = timeSignature;
  let first = true;
  model.sections.forEach((section, si) => section.bars.forEach((bar, bi) => {
    const changed = Boolean(bar.meter) && bar.meter !== meter;
    if (bar.meter) meter = bar.meter;
    out.set(`${si}:${bi}`, { meter, beats: meterBeats(meter), show: first || changed });
    first = false;
  }));
  return out;
}

/**
 * Per ogni accordo: `share` (frazione della battuta, la stessa usata per suonare) e `slots`,
 * i tempi che occupa, o null se le durate non cadono sui tempi del metro (niente barrette).
 */
export function beatLayout(bar, beatsInBar) {
  const chords = bar.chords;
  const total = chords.reduce((sum, chord) => sum + (chord.beats ?? 1), 0) || 1;
  const slots = chords.map((chord) => ((chord.beats ?? 1) * beatsInBar) / total);
  const whole = slots.every((value) => Number.isInteger(value));
  return chords.map((chord, index) => ({ share: (chord.beats ?? 1) / total, slots: whole ? slots[index] : null }));
}

/**
 * Allunga (+1) o accorcia (-1) un accordo. Il totale della battuta non supera `maxBeats`, ogni accordo dura almeno 1.
 * @returns il nuovo numero di tempi, o null se non cambia nulla
 */
export function setChordBeats(model, { si, bi, ci }, delta, maxBeats) {
  const bar = model.sections[si]?.bars[bi];
  const chord = bar?.chords[ci];
  if (!chord || bar.rep) return null;
  const total = bar.chords.reduce((sum, item) => sum + (item.beats ?? 1), 0);
  const next = (chord.beats ?? 1) + delta;
  if (next < 1 || total + delta > Math.max(maxBeats, total)) return null;
  chord.beats = next;
  return next;
}
