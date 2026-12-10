// Strumenti Tone.js e caricamento campioni (usa il global Tone).
import { DRUMS } from "../engine/drums.js";

const PIANO_SAMPLE_URLS = { C3: "C3.mp3", C4: "C4.mp3", C5: "C5.mp3" };
const PIANO_SOURCES = [
  new URL("../../vendor/samples/salamander/", import.meta.url).toString(),
  "https://tonejs.github.io/audio/salamander/",
];
const midiToFrequency = (note) => Tone.Frequency(note, "midi").toFrequency();

export function createReverb(destination) {
  return new Tone.Reverb({ decay: 2.2, wet: 0.12 }).connect(destination);
}

function buildPianoSampler(baseUrl, destination) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const sampler = new Tone.Sampler({
      urls: PIANO_SAMPLE_URLS,
      release: 1.1,
      baseUrl,
      onload: () => {
        if (settled) return;
        settled = true;
        resolve(sampler);
      },
      onerror: (error) => {
        if (settled) return;
        settled = true;
        sampler.dispose();
        reject(error);
      },
    }).connect(destination);
    sampler.volume.value = -4;
  });
}

/** Piano campionato (locale, poi remoto). Risolve null se non disponibile. */
export async function loadPiano(destination) {
  for (const baseUrl of PIANO_SOURCES) {
    try {
      return await buildPianoSampler(baseUrl, destination);
    } catch (error) {
      console.error(`Sampler load error (${baseUrl}):`, error);
    }
  }
  return null;
}

export function createPianoFallback(destinationNode) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.01, decay: 0.22, sustain: 0.45, release: 0.45 },
  }).connect(destinationNode);
  synth.volume.value = -10;
  return synth;
}

export function createEpiano(destinationNode) {
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 2.2,
    modulationIndex: 8,
    oscillator: { type: "sine" },
    envelope: { attack: 0.005, decay: 0.22, sustain: 0.35, release: 0.35 },
    modulation: { type: "triangle" },
    modulationEnvelope: { attack: 0.01, decay: 0.16, sustain: 0.1, release: 0.25 },
  }).connect(destinationNode);
  synth.volume.value = -9;
  return synth;
}

export function createPad(destinationNode) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "sine" },
    envelope: { attack: 0.22, decay: 0.45, sustain: 0.65, release: 1.1 },
  });
  const filter = new Tone.Filter(1500, "lowpass").connect(destinationNode);
  synth.connect(filter);
  synth._loopTrainerFilter = filter;
  synth.volume.value = -15;
  return synth;
}

export function createBassSynth(destinationNode) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.005, decay: 0.3, sustain: 0.4, release: 0.5 },
  }).connect(destinationNode);
  synth.volume.value = -8;
  return synth;
}

const COMP_VELOCITY = { epiano: 0.85, pad: 0.65, piano: 0.82, fallback: 0.78 };

export function createCompSynth(instrument, destination) {
  if (instrument === "epiano") return createEpiano(destination);
  if (instrument === "pad") return createPad(destination);
  return createPianoFallback(destination);
}

export function playNotes(node, velocityKey, midiNotes, duration, time) {
  node.triggerAttackRelease(midiNotes.map(midiToFrequency), duration, time, COMP_VELOCITY[velocityKey] ?? 0.85);
}

export function getDrumMix(style) {
  if (style === "rock") return { kick: -2, snare: -7, hihat: -12, openhat: -13, ride: -22, click: -9 };
  if (style === "pop") return { kick: -1, snare: -8, hihat: -16, openhat: -12, ride: -26, click: -9 };
  if (style === "swing") return { kick: -12, snare: -18, hihat: -16, openhat: -24, ride: -5, click: -9 };
  return { kick: -30, snare: -30, hihat: -30, openhat: -30, ride: -30, click: -9 };
}

// Piatti come rumore filtrato: Tone.MetalSynth (14.8.49) lancia un errore quando viene ritriggerato.
const cymbal = (filterType, frequency, decay) => () => {
  const synth = new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay, sustain: 0 } });
  const filter = new Tone.Filter(frequency, filterType);
  synth.connect(filter);
  return { synth, output: filter };
};

const single = (create) => () => {
  const synth = create();
  return { synth, output: synth };
};

const DRUM_FACTORIES = {
  kick: single(() => new Tone.MembraneSynth({
    pitchDecay: 0.03,
    octaves: 5,
    oscillator: { type: "sine" },
    envelope: { attack: 0.001, decay: 0.35, sustain: 0.01, release: 0.1 },
  })),
  snare: single(() => new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, decay: 0.12, sustain: 0 } })),
  hihat: cymbal("highpass", 7000, 0.05),
  openhat: cymbal("highpass", 6000, 0.22),
  ride: cymbal("bandpass", 5200, 0.16),
  click: single(() => new Tone.Synth({
    oscillator: { type: "square" },
    envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
  })),
};

export function createDrumSynth(voice, destination, style) {
  const { synth, output } = DRUM_FACTORIES[voice]();
  output.connect(destination);
  synth.volume.value = getDrumMix(style)[voice];
  return synth;
}

export function createDrumKit(destination) {
  return Object.fromEntries(
    Object.keys(DRUM_FACTORIES).map((voice) => [voice, createDrumSynth(voice, destination, "rock")]),
  );
}

export function hitDrum(node, inst, duration, time, velocity) {
  const { synth, note } = DRUMS[inst];
  if (synth === "kick" || synth === "click") {
    node.triggerAttackRelease(note, duration, time, velocity);
  } else {
    node.triggerAttackRelease(duration, time, velocity);
  }
}
