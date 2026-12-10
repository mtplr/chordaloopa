// Mappa General MIDI, lettura delle griglie e pattern procedurale per i metri non coperti (puro).

export const DRUMS = {
  kick: { midi: 36, durationBeats: 0.45, velocityScale: 1 },
  rim: { midi: 37, durationBeats: 0.2, velocityScale: 0.9 },
  snare: { midi: 38, durationBeats: 0.18, velocityScale: 1 },
  clap: { midi: 39, durationBeats: 0.18, velocityScale: 0.85 },
  hihat: { midi: 42, durationBeats: 0.12, velocityScale: 0.8 },
  hhpedal: { midi: 44, durationBeats: 0.12, velocityScale: 0.8 },
  tomlow: { midi: 45, durationBeats: 0.5, velocityScale: 0.95 },
  openhat: { midi: 46, durationBeats: 0.45, velocityScale: 0.8 },
  crash: { midi: 49, durationBeats: 2, velocityScale: 0.85 },
  tomhi: { midi: 50, durationBeats: 0.4, velocityScale: 0.95 },
  ride: { midi: 51, durationBeats: 0.2, velocityScale: 0.85 },
  bell: { midi: 53, durationBeats: 0.2, velocityScale: 0.75 },
  tambourine: { midi: 54, durationBeats: 0.15, velocityScale: 0.8 },
  shaker: { midi: 70, durationBeats: 0.1, velocityScale: 0.75 },
  clickStrong: { midi: 84, durationBeats: 0.06, velocityScale: 1 },
  clickWeak: { midi: 81, durationBeats: 0.06, velocityScale: 0.8 },
};

const STEP_VELOCITY = { x: 0.95, o: 0.7, g: 0.35, "?": 0.6 };

/** Colpi di una battuta come frazioni (0..1) della battuta. */
export function gridHits(pattern) {
  const hits = [];
  Object.entries(pattern).forEach(([inst, steps]) => {
    [...steps].forEach((step, index) => {
      if (STEP_VELOCITY[step]) {
        hits.push({ inst, at: index / steps.length, velocity: STEP_VELOCITY[step], ghost: step === "g", chance: step === "?" ? 0.5 : 1 });
      }
    });
  });
  return hits.sort((a, b) => a.at - b.at);
}

/** Pattern per metri che lo stile non prevede, e per il metronomo. `at` è frazione della battuta. */
export function proceduralHits(styleId, beatsPerBar) {
  const hits = [];
  const add = (beat, inst, velocity) => hits.push({ inst, at: beat / beatsPerBar, velocity });
  for (let beat = 0; beat < beatsPerBar; beat += 1) {
    if (styleId === "metronome") {
      add(beat, beat === 0 ? "clickStrong" : "clickWeak", beat === 0 ? 1 : 0.8);
      continue;
    }
    if (beat === 0 || beat === Math.floor(beatsPerBar / 2)) add(beat, "kick", beat === 0 ? 0.95 : 0.8);
    if (beat % 2 === 1) add(beat, "snare", 0.85);
    add(beat, "hihat", 0.75);
    add(beat + 0.5, "hihat", 0.55);
  }
  return hits.sort((a, b) => a.at - b.at);
}

// Campioni acustici in vendor/samples/drums-acoustic: pezzo-livello-take.wav
export const KIT = {
  36: { piece: "kick", layers: 4, takes: 2 },
  37: { piece: "rim", layers: 4, takes: 2 },
  38: { piece: "snare", layers: 4, takes: 2 },
  42: { piece: "hhclosed", layers: 4, takes: 2 },
  44: { piece: "hhpedal", layers: 3, takes: 2 },
  45: { piece: "tomlow", layers: 3, takes: 2 },
  46: { piece: "hhopen", layers: 3, takes: 2 },
  49: { piece: "crash", layers: 2, takes: 1 },
  50: { piece: "tomhi", layers: 3, takes: 2 },
  51: { piece: "ride", layers: 3, takes: 2 },
  53: { piece: "bell", layers: 2, takes: 2 },
  54: { piece: "tambourine", layers: 2, takes: 2 },
  70: { piece: "shaker", layers: 2, takes: 2 },
};

/**
 * Sceglie il campione per un colpo: il livello dalla velocity, il take a rotazione.
 * `gain` raccorda le velocity all'interno di uno stesso livello.
 */
export function pickDrumSample(midi, velocity, counter) {
  const entry = KIT[midi];
  if (!entry) return null;
  const { piece, layers, takes } = entry;
  const level = Math.min(layers - 1, Math.max(0, Math.floor(velocity * layers)));
  const center = (level + 0.5) / layers;
  const gain = Math.min(1.25, Math.max(0.65, (velocity / center) ** 0.8));
  return { key: `${piece}-${level + 1}-${(counter % takes) + 1}`, gain };
}
