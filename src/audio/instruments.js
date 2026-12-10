// Patch sintetiche (usa il global Tone). Servono per i suoni senza campioni e come riserva.

const poly = (voice, options, volume) => (destination) => {
  const synth = new Tone.PolySynth(voice, options).connect(destination);
  synth.volume.value = volume;
  // nel render offline Tone "ripulisce" le voci senza eliminarle e ne crea di nuove:
  // il grafo cresce di continuo e l'export rallenta in modo quadratico
  if (synth.context.isOffline) synth.context.clearInterval(synth._gcTimeout);
  return synth;
};

/** Più voci suonate insieme come un solo strumento. */
const layered = (...factories) => (destination) => {
  const voices = factories.map((factory) => factory(destination));
  return {
    triggerAttackRelease: (...args) => voices.forEach((voice) => voice.triggerAttackRelease(...args)),
    dispose: () => voices.forEach((voice) => voice.dispose()),
  };
};

export const SYNTHS = {
  piano: poly(Tone.Synth, { oscillator: { type: "triangle" }, envelope: { attack: 0.01, decay: 0.22, sustain: 0.45, release: 0.45 } }, -10),
  // Rhodes: corpo caldo più la "campanella" del tine, che decade in fretta
  epiano: layered(
    poly(Tone.FMSynth, {
      harmonicity: 1,
      modulationIndex: 1.8,
      oscillator: { type: "sine" },
      envelope: { attack: 0.004, decay: 2.2, sustain: 0.12, release: 0.45 },
      modulation: { type: "sine" },
      modulationEnvelope: { attack: 0.002, decay: 0.5, sustain: 0.1, release: 0.3 },
    }, -9),
    poly(Tone.FMSynth, {
      harmonicity: 14,
      modulationIndex: 1.2,
      oscillator: { type: "sine" },
      envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.2 },
      modulation: { type: "sine" },
      modulationEnvelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.1 },
    }, -27),
  ),
  // armoniche in stile drawbar, con il "click" dei tasti
  organ: layered(
    poly(Tone.Synth, {
      oscillator: { type: "custom", partials: [1, 0.8, 0.55, 0.3, 0, 0.25, 0, 0.18] },
      envelope: { attack: 0.006, decay: 0.05, sustain: 0.95, release: 0.07 },
    }, -17),
    poly(Tone.Synth, {
      oscillator: { type: "square" },
      envelope: { attack: 0.001, decay: 0.012, sustain: 0, release: 0.01 },
    }, -30),
  ),
  guitar: poly(Tone.Synth, { oscillator: { type: "triangle" }, envelope: { attack: 0.002, decay: 0.7, sustain: 0.05, release: 0.2 } }, -10),
  pad: poly(Tone.Synth, {
    oscillator: { type: "fatsawtooth", count: 3, spread: 24 },
    envelope: { attack: 0.35, decay: 0.5, sustain: 0.8, release: 1.2 },
  }, -20),
  bass: poly(Tone.MonoSynth, {
    oscillator: { type: "square" },
    filter: { Q: 1, type: "lowpass", rolloff: -24 },
    envelope: { attack: 0.005, decay: 0.25, sustain: 0.6, release: 0.15 },
    filterEnvelope: { attack: 0.004, decay: 0.18, sustain: 0.25, release: 0.2, baseFrequency: 90, octaves: 3 },
  }, -12),
};

function noise(destination, { type = "white", decay, filterType, frequency, volume }) {
  const filter = new Tone.Filter(frequency, filterType).connect(destination);
  const synth = new Tone.NoiseSynth({ noise: { type }, envelope: { attack: 0.001, decay, sustain: 0 } }).connect(filter);
  synth.volume.value = volume;
  return { trigger: (time, velocity) => synth.triggerAttackRelease(decay, time, velocity), dispose: () => synth.dispose() };
}

function tone(destination, { note, duration, volume, options, Voice = Tone.Synth }) {
  const synth = new Voice(options).connect(destination);
  synth.volume.value = volume;
  return { trigger: (time, velocity) => synth.triggerAttackRelease(note, duration, time, velocity), dispose: () => synth.dispose() };
}

// Hi-hat e piatti sono rumore filtrato: Tone.MetalSynth 14.8.49 va in errore se ritriggerato.
const cymbal = (frequency, decay, volume, filterType = "highpass") =>
  (destination) => noise(destination, { decay, filterType, frequency, volume });

const membrane = (note, duration, volume, decay = 0.35, pitchDecay = 0.04) => (destination) =>
  tone(destination, {
    Voice: Tone.MembraneSynth,
    note,
    duration,
    volume,
    options: { pitchDecay, octaves: 5, envelope: { attack: 0.001, decay, sustain: 0.01, release: 0.1 } },
  });

/** Due elementi colpiti insieme: attacco e corpo di un tamburo. */
const stack = (...factories) => (destination) => {
  const parts = factories.map((factory) => factory(destination));
  return {
    trigger: (time, velocity) => parts.forEach((part) => part.trigger(time, velocity)),
    dispose: () => parts.forEach((part) => part.dispose()),
  };
};

const click = (note, volume) => (destination) =>
  tone(destination, {
    note,
    duration: 0.02,
    volume,
    options: { oscillator: { type: "square" }, envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 } },
  });

/** Kit "elettronico" (stile 808), usato anche per i pezzi senza campione. */
export const DRUM_SYNTHS = {
  kick: stack(
    membrane("A0", 0.3, -3, 0.55, 0.05),
    (destination) => noise(destination, { decay: 0.008, filterType: "highpass", frequency: 2500, volume: -20 }),
  ),
  rim: (destination) => tone(destination, {
    note: "A4", duration: 0.02, volume: -14,
    options: { oscillator: { type: "triangle" }, envelope: { attack: 0.001, decay: 0.025, sustain: 0, release: 0.01 } },
  }),
  snare: stack(
    (destination) => noise(destination, { decay: 0.18, filterType: "bandpass", frequency: 2600, volume: -6 }),
    membrane("G3", 0.08, -14, 0.12, 0.02),
  ),
  clap: (destination) => noise(destination, { type: "pink", decay: 0.18, filterType: "bandpass", frequency: 1300, volume: -4 }),
  hihat: cymbal(8000, 0.045, -16),
  hhpedal: cymbal(7000, 0.04, -20),
  openhat: cymbal(7000, 0.25, -17),
  ride: cymbal(5200, 0.2, -16, "bandpass"),
  bell: click("A5", -20),
  crash: cymbal(4500, 1.4, -15),
  tomhi: membrane("D3", 0.2, -8, 0.3),
  tomlow: membrane("G2", 0.25, -7, 0.4),
  tambourine: cymbal(9000, 0.09, -14),
  shaker: cymbal(6500, 0.06, -20, "bandpass"),
  clickStrong: click("C6", -9),
  clickWeak: click("A5", -9),
};
