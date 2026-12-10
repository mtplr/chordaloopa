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
