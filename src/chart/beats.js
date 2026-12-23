// Beats inside a bar (pure): how much room each chord takes and where the meter changes.

/** Beats in a meter: "6/8" → 6, "4/4" → 4. */
export function meterBeats(meter) {
  const numerator = Number(String(meter ?? "").split("/")[0]);
  return Number.isInteger(numerator) && numerator > 0 ? numerator : 4;
}

/**
 * The meter of every bar, in written order. `show` is true on the first bar and at every change.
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
 * For each chord: `share` (fraction of the bar, the same used for playback) and `slots`,
 * the beats it takes, or null if durations do not fall on the beats of the meter (no slashes).
 */
export function beatLayout(bar, beatsInBar) {
  const chords = bar.chords;
  const total = chords.reduce((sum, chord) => sum + (chord.beats ?? 1), 0) || 1;
  const slots = chords.map((chord) => ((chord.beats ?? 1) * beatsInBar) / total);
  const whole = slots.every((value) => Number.isInteger(value));
  return chords.map((chord, index) => ({ share: (chord.beats ?? 1) / total, slots: whole ? slots[index] : null }));
}

/**
 * Lengthens (+1) or shortens (-1) a chord. The bar total never exceeds `maxBeats`, each chord lasts at least 1.
 * @returns the new number of beats, or null if nothing changes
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
