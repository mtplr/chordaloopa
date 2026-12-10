// Pattern di batteria procedurali (puro).
import { createSeededRandom } from "./random.js";

export const DRUMS = {
  kick: { note: "C1", midi: 36, synth: "kick", durationBeats: 0.45, durationNotation: "8n", velocityScale: 1 },
  snare: { note: "D1", midi: 38, synth: "snare", durationBeats: 0.18, durationNotation: "16n", velocityScale: 1 },
  ghostSnare: { note: "D1", midi: 38, synth: "snare", durationBeats: 0.12, durationNotation: "32n", velocityScale: 0.52 },
  hihat: { note: "F#1", midi: 42, synth: "hihat", durationBeats: 0.12, durationNotation: "32n", velocityScale: 0.72 },
  openhat: { note: "A#1", midi: 46, synth: "openhat", durationBeats: 0.45, durationNotation: "8n", velocityScale: 0.76 },
  ride: { note: "D#2", midi: 51, synth: "ride", durationBeats: 0.2, durationNotation: "16n", velocityScale: 0.82 },
  clickStrong: { note: "C6", midi: 84, synth: "click", durationBeats: 0.06, durationNotation: "64n", velocityScale: 1 },
  clickWeak: { note: "A5", midi: 81, synth: "click", durationBeats: 0.06, durationNotation: "64n", velocityScale: 0.8 },
};

function pushDrumEvent(events, beat, inst, velocity, durationBeats, options = {}) {
  events.push({
    beat,
    inst,
    velocity,
    durationBeats: durationBeats !== undefined ? durationBeats : (DRUMS[inst] ? DRUMS[inst].durationBeats : 0.12),
    accent: Boolean(options.accent),
    tighten: Boolean(options.tighten),
  });
}

function addStraightHiHats(events, beatsPerBar, velocityA, velocityB) {
  for (let beat = 0; beat < beatsPerBar; beat += 1) {
    pushDrumEvent(events, beat, "hihat", velocityA, 0.12, { tighten: true });
    if (beat + 0.5 < beatsPerBar) {
      pushDrumEvent(events, beat + 0.5, "hihat", velocityB, 0.12, { tighten: true });
    }
  }
}

function addSwingRide(events, beatsPerBar, rideVelocity = 0.9) {
  for (let beat = 0; beat < beatsPerBar; beat += 1) {
    pushDrumEvent(events, beat, "ride", rideVelocity, 0.14, { accent: beat % 2 === 0 });
    if (beat + (2 / 3) < beatsPerBar) {
      pushDrumEvent(events, beat + (2 / 3), "ride", rideVelocity * 0.72, 0.12, { tighten: true });
    }
  }
}

export function buildBaseDrumPattern(style, beatsPerBar, seed) {
  const random = createSeededRandom(seed);
  const events = [];
  const middleBeat = Math.max(0, Math.floor(beatsPerBar / 2));
  const backbeats = [];

  for (let beat = 1; beat < beatsPerBar; beat += 2) {
    backbeats.push(beat);
  }
  if (backbeats.length === 0 && beatsPerBar > 1) {
    backbeats.push(1);
  }

  if (style === "metronome") {
    for (let beat = 0; beat < beatsPerBar; beat += 1) {
      pushDrumEvent(events, beat, beat === 0 ? "clickStrong" : "clickWeak", beat === 0 ? 1 : 0.8, 0.06, { tighten: true });
    }
    return events;
  }

  if (style === "pop") {
    pushDrumEvent(events, 0, "kick", 0.96, 0.45, { accent: true });
    if (middleBeat < beatsPerBar) {
      pushDrumEvent(events, middleBeat, "kick", 0.88, 0.4);
    }
    if (beatsPerBar >= 4) {
      pushDrumEvent(events, 2.75, "kick", 0.66, 0.22);
    }
    if (beatsPerBar >= 3 && random() > 0.42) {
      pushDrumEvent(events, Math.min(beatsPerBar - 0.5, beatsPerBar - 0.25), "kick", 0.54, 0.2);
    }
    backbeats.forEach((beat) => pushDrumEvent(events, beat, "snare", 0.82, 0.18, { accent: true }));
    addStraightHiHats(events, beatsPerBar, 0.68, 0.58);
    if (beatsPerBar >= 4) {
      pushDrumEvent(events, 3.5, "openhat", 0.72, 0.34);
    }
    return events;
  }

  if (style === "swing") {
    addSwingRide(events, beatsPerBar, 0.92);
    pushDrumEvent(events, 0, "kick", 0.52, 0.42);
    if (middleBeat < beatsPerBar) {
      pushDrumEvent(events, middleBeat, "kick", 0.44, 0.36);
    }
    backbeats.forEach((beat) => {
      if (beat < beatsPerBar) {
        pushDrumEvent(events, beat, "hihat", 0.58, 0.16, { accent: true });
      }
    });
    if (beatsPerBar >= 4) {
      pushDrumEvent(events, 1 + (2 / 3), "ghostSnare", 0.36, 0.1);
      pushDrumEvent(events, 3 + (2 / 3), "ghostSnare", 0.32, 0.1);
    }
    if (random() > 0.48 && beatsPerBar > 2) {
      pushDrumEvent(events, 2 + (2 / 3), "ghostSnare", 0.28, 0.08);
    }
    return events;
  }

  pushDrumEvent(events, 0, "kick", 0.98, 0.45, { accent: true });
  if (beatsPerBar >= 4) {
    pushDrumEvent(events, 1.5, "kick", 0.76, 0.24);
  }
  if (middleBeat < beatsPerBar) {
    pushDrumEvent(events, middleBeat, "kick", 0.88, 0.4);
  }
  backbeats.forEach((beat) => pushDrumEvent(events, beat, "snare", 0.95, 0.18, { accent: true }));
  addStraightHiHats(events, beatsPerBar, 0.82, 0.74);
  if (beatsPerBar >= 4 && random() > 0.5) {
    pushDrumEvent(events, 3.5, "openhat", 0.55, 0.28);
  }
  return events;
}
