// Tuner: rilevamento dell'altezza (YIN) e lettura per strumento. Puro.

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

// low/high: estensione in suono reale (MIDI). transpose: semitoni da aggiungere per la nota scritta.
// Sax: estensione scritta Si♭3–Fa♯6 (baritono dal La3).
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

const MARGIN = 3; // semitoni oltre l'estensione: strumenti scordati, sovracuti
const STRING_REACH = 2.5; // oltre questa distanza (semitoni) la corda non è più il bersaglio

export const noteName = (midi) => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
export const midiToFrequency = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);

const range = ({ low, high }) => [midiToFrequency(low - MARGIN), midiToFrequency(high + MARGIN)];

/** Campioni da analizzare (potenza di 2): almeno due periodi e mezzo della nota più grave. */
export function tunerWindowSize(instrument, sampleRate) {
  const needed = (2.5 * sampleRate) / range(instrument)[0];
  return Math.min(32768, Math.max(2048, 2 ** Math.ceil(Math.log2(needed))));
}

/** @returns {{frequency: number, clarity: number} | null} null se silenzio, rumore o fuori estensione. */
export function detectPitch(samples, sampleRate, instrument, { minRms = 0.002 } = {}) {
  let energy = 0;
  for (let i = 0; i < samples.length; i += 1) energy += samples[i] * samples[i];
  if (Math.sqrt(energy / samples.length) < minRms) return null;

  const [min, max] = range(instrument);
  const tauMin = Math.max(2, Math.floor(sampleRate / max));
  const tauMax = Math.min(Math.ceil(sampleRate / min), Math.floor(samples.length / 2));
  // basta un periodo della nota più grave: di più costa soltanto (telefoni lenti). Si usano i campioni recenti.
  const window = Math.min(samples.length - tauMax, Math.max(2048, tauMax));
  const first = samples.length - tauMax - window;

  // differenza normalizzata sulla media cumulata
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

  // il primo avvallamento sotto soglia evita di prendere un multiplo del periodo (ottava sotto)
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

  // interpolazione parabolica per la precisione sotto il campione
  const a = diff[tau - 1];
  const b = diff[tau];
  const c = diff[Math.min(tauMax, tau + 1)];
  const curve = a - 2 * b + c;
  const shift = curve > 0 ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * curve))) : 0;
  return { frequency: sampleRate / (tau + shift), clarity: 1 - diff[tau] };
}

/**
 * Cosa mostrare per una frequenza.
 * @returns midi = nota scritta, concert = nota reale, cents = scarto dal bersaglio, string = indice corda o null.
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
