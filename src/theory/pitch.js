// Tuner: pitch detection (YIN) and per-instrument reading. Pure.

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

// low/high: range in concert pitch (MIDI). transpose: semitones to add for the written note.
// Sax: written range B♭3–F♯6 (baritone from A3).
export const TUNER_INSTRUMENTS = Object.freeze({
  chromatic: { label: "Chromatic", low: 23, high: 96, transpose: 0 },
  voice: { label: "Voice", low: 36, high: 84, transpose: 0 },
  soprano: { label: "Soprano sax (B♭)", low: 56, high: 88, transpose: 2 },
  alto: { label: "Alto sax (E♭)", low: 49, high: 81, transpose: 9 },
  tenor: { label: "Tenor sax (B♭)", low: 44, high: 76, transpose: 14 },
  baritone: { label: "Baritone sax (E♭)", low: 36, high: 69, transpose: 21 },
  guitar: { label: "Guitar", low: 38, high: 88, transpose: 0, strings: [40, 45, 50, 55, 59, 64] },
  ukulele: { label: "Ukulele", low: 55, high: 84, transpose: 0, strings: [67, 60, 64, 69] },
  bass: { label: "Bass", low: 23, high: 67, transpose: 0, strings: [28, 33, 38, 43] },
});

const MARGIN = 3; // semitones beyond the range: detuned instruments, altissimo
const STRING_REACH = 2.5; // beyond this distance (semitones) the string is no longer the target

export const noteName = (midi) => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
export const midiToFrequency = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);

const range = ({ low, high }) => [midiToFrequency(low - MARGIN), midiToFrequency(high + MARGIN)];

/** Samples to analyse (power of 2): at least two and a half periods of the lowest note. */
export function tunerWindowSize(instrument, sampleRate) {
  const needed = (2.5 * sampleRate) / range(instrument)[0];
  return Math.min(32768, Math.max(2048, 2 ** Math.ceil(Math.log2(needed))));
}

/** @returns {{frequency: number, clarity: number} | null} null for silence, noise or out of range. */
export function detectPitch(samples, sampleRate, instrument, { minRms = 0.002 } = {}) {
  let energy = 0;
  for (let i = 0; i < samples.length; i += 1) energy += samples[i] * samples[i];
  if (Math.sqrt(energy / samples.length) < minRms) return null;

  const [min, max] = range(instrument);
  const tauMin = Math.max(2, Math.floor(sampleRate / max));
  const tauMax = Math.min(Math.ceil(sampleRate / min), Math.floor(samples.length / 2));
  // one period of the lowest note is enough: more only costs time (slow phones). The latest samples are used.
  const window = Math.min(samples.length - tauMax, Math.max(2048, tauMax));
  const first = samples.length - tauMax - window;

  // cumulative mean normalised difference
  const diff = new Float32Array(tauMax + 1);
  diff[0] = 1;
  let sum = 0;
  for (let tau = 1; tau <= tauMax; tau += 1) {
    let d = 0;
    for (let i = first; i < first + window; i += 1) {
      const delta = samples[i] - samples[i + tau];
      d += delta * delta;
    }
    sum += d;
    diff[tau] = sum ? (d * tau) / sum : 1;
  }

  // the first dip under the threshold avoids picking a multiple of the period (octave below)
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t += 1) {
    if (diff[t] < 0.12) {
      while (t < tauMax && diff[t + 1] < diff[t]) t += 1;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    for (let t = tauMin; t <= tauMax; t += 1) if (tau < 0 || diff[t] < diff[tau]) tau = t;
    if (diff[tau] > 0.25) return null;
  }

  // parabolic interpolation for sub-sample accuracy
  const a = diff[tau - 1];
  const b = diff[tau];
  const c = diff[Math.min(tauMax, tau + 1)];
  const curve = a - 2 * b + c;
  const shift = curve > 0 ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * curve))) : 0;
  return { frequency: sampleRate / (tau + shift), clarity: 1 - diff[tau] };
}

/**
 * What to show for a frequency.
 * @returns midi = written note, concert = real note, cents = offset from the target, string = string index or null.
 */
export function readPitch(frequency, instrumentId, { a4 = 440, string = null } = {}) {
  const instrument = TUNER_INSTRUMENTS[instrumentId] ?? TUNER_INSTRUMENTS.chromatic;
  const exact = 69 + 12 * Math.log2(frequency / a4);
  let target = Math.round(exact);
  let index = null;
  if (instrument.strings) {
    const distance = (i) => Math.abs(instrument.strings[i] - exact);
    const nearest = instrument.strings.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0);
    if (string !== null || distance(nearest) <= STRING_REACH) {
      index = string ?? nearest;
      target = instrument.strings[index];
    }
  }
  return { midi: target + instrument.transpose, concert: target, cents: (exact - target) * 100, string: index };
}
