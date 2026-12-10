// Catena audio (bus, riverbero, compressore, limiter) condivisa da play e render.
import { DRUMS, pickDrumSample } from "../engine/drums.js";
import { createVoicePool } from "../engine/voices.js";
import { BANKS, loadBank } from "./banks.js";
import { DRUM_SYNTHS, SYNTHS } from "./instruments.js";

const TRACKS = ["drums", "bass", "comp", "pad"];
const SEND = { drums: 0.3, bass: 0.08, comp: 1, pad: 1.3 };
const TRIM_DB = { drums: -3, bass: 0, comp: 1, pad: 0 };
const VELOCITY = { piano: 0.82, epiano: 0.85, organ: 0.75, guitar: 0.8 };
const TAIL_SECONDS = 1.5; // margine per il rilascio prima di riusare una voce nel render
const ROLL_SECONDS = { piano: 0.007, epiano: 0.005 }; // le note di un accordo non attaccano insieme

export const sliderValueToDb = (value) => -36 + (Number(value) / 100) * 42;
const noteName = (midi) => Tone.Frequency(midi, "midi").toNote();

/**
 * @param oneShot true nel render offline: ogni evento prende un synth libero da un pool, così
 *                gli inviluppi non si sovrappongono (decisione 2026-06-28). I sampler sono
 *                polifonici e condivisi.
 */
export function createRig({ oneShot = false } = {}) {
  const limiter = new Tone.Limiter(-1).toDestination();
  const master = new Tone.Compressor(-18, 2.5).connect(limiter);
  const rumble = new Tone.Filter(32, "highpass").connect(master);
  const reverb = new Tone.Reverb({ decay: 2.2, preDelay: 0.02, wet: 1 }).connect(rumble);
  const buses = {};
  const sends = {};
  TRACKS.forEach((track) => {
    buses[track] = new Tone.Volume(0).connect(rumble);
    sends[track] = new Tone.Gain(0).connect(reverb);
    buses[track].connect(sends[track]);
  });

  const tremolo = new Tone.Tremolo({ frequency: 4.5, depth: 0.35, spread: 120 }).connect(buses.comp).start();
  const leslie = new Tone.Chorus({ frequency: 5.5, delayTime: 2.5, depth: 0.5, wet: 0.6 }).connect(buses.comp).start();
  const padFilter = new Tone.Filter(1700, "lowpass").connect(
    new Tone.Chorus({ frequency: 0.8, delayTime: 4, depth: 0.7 }).connect(buses.pad).start(),
  );
  new Tone.LFO(0.08, 900, 2400).connect(padFilter.frequency).start();
  const vibrato = new Tone.Vibrato(6, 0.06).connect(leslie);

  // bus batteria: un filo di saturazione, compressione "glue" e una stanza corta
  const drumGlue = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.01, release: 0.14 }).connect(buses.drums);
  const room = new Tone.Reverb({ decay: 0.45, preDelay: 0.006, wet: 1 }).connect(buses.drums);
  const roomSend = new Tone.Gain(0.16).connect(room);
  const drumInput = new Tone.Distortion({ distortion: 0.12, wet: 0.2, oversample: "2x" });
  drumInput.fan(drumGlue, roomSend);
  const bassInput = new Tone.Compressor({ threshold: -20, ratio: 4, attack: 0.012, release: 0.15 }).connect(buses.bass);

  const inputs = {
    piano: buses.comp, epiano: tremolo, organ: vibrato, guitar: buses.comp,
    pad: padFilter, bass: bassInput, drums: drumInput,
  };

  const samplers = {};
  const synths = new Map(); // dal vivo un synth per chiave, nel render un pool per chiave
  const lastHit = new Map();
  const takes = new Map(); // contatore per il round-robin
  let kitBuffers = null;
  let openHat = null;

  async function loadSampler(name) {
    if (name === "kit") {
      try {
        kitBuffers ??= await loadBank(name);
        return true;
      } catch (error) {
        console.error("Drum samples unavailable:", error);
        return false;
      }
    }
    if (!BANKS[name] || samplers[name]) return true;
    try {
      const urls = await loadBank(name);
      if (samplers[name]) return true;
      const destination = ["finger", "upright"].includes(name) ? bassInput : buses.comp;
      const sampler = new Tone.Sampler({ urls, release: BANKS[name].release }).connect(destination);
      sampler.volume.value = BANKS[name].volume;
      samplers[name] = sampler;
      return true;
    } catch (error) {
      console.error(`Sample bank "${name}" unavailable:`, error);
      return false;
    }
  }

  function synthFor(key, factory, destination, time, seconds) {
    if (!synths.has(key)) {
      const create = () => factory(destination);
      synths.set(key, oneShot ? createVoicePool(create) : create());
    }
    const entry = synths.get(key);
    return oneShot ? entry.acquire(time, time + seconds + TAIL_SECONDS) : entry;
  }

  /** Un colpo campionato: sorgente usa e getta su un buffer condiviso. */
  function playSample(buffer, time, gain) {
    const output = new Tone.Gain(gain).connect(drumInput);
    // minima variazione di intonazione: due colpi non sono mai identici
    const source = new Tone.ToneBufferSource({ url: buffer, playbackRate: 1 + (Math.random() - 0.5) * 0.018, fadeOut: 0.04 })
      .connect(output);
    if (!oneShot) source.onended = () => { source.dispose(); output.dispose(); };
    source.start(time);
    return source;
  }

  function hitDrum(event, time, kit) {
    const { midi } = DRUMS[event.inst];
    const sample = kit === "acoustic" && kitBuffers && pickDrumSample(midi, event.vel, takes.get(midi) ?? 0);
    if (sample) {
      takes.set(midi, (takes.get(midi) ?? 0) + 1);
      // il charleston chiuso (a bacchetta o a pedale) smorza quello aperto
      if (midi === 42 || midi === 44) {
        if (openHat && !openHat.disposed) openHat.stop(time);
        openHat = null;
      }
      const source = playSample(kitBuffers[sample.key], time, sample.gain);
      if (midi === 46) openHat = source;
      return;
    }
    const factory = DRUM_SYNTHS[event.inst];
    if (!factory) return;
    if (!oneShot) {
      // i synth a una voce non accettano due colpi allo stesso istante
      if (time <= (lastHit.get(event.inst) ?? -1)) return;
      lastHit.set(event.inst, time);
    }
    synthFor(`drum-${event.inst}`, factory, inputs.drums, time, 0.5).trigger(time, event.vel);
  }

  return {
    /** Carica i campioni richiesti; risolve con i banchi non disponibili. */
    async load({ comp, bass, kit }) {
      const wanted = [comp, bass, ...(kit === "acoustic" ? ["kit"] : [])].filter((n) => BANKS[n]);
      const results = await Promise.all(wanted.map(loadSampler));
      await Promise.all([reverb.ready, room.ready]);
      return wanted.filter((_, i) => !results[i]);
    },

    /** mix = { drums: {volume, mute}, bass, comp, pad, reverb } con valori 0-100. */
    setMix(mix) {
      TRACKS.forEach((track) => {
        buses[track].volume.value = mix[track].mute ? -Infinity : sliderValueToDb(mix[track].volume) + TRIM_DB[track];
        sends[track].gain.value = (Number(mix.reverb) / 100) * 0.6 * SEND[track];
      });
    },

    /** Suona un evento del motore; `duration` e `time` in secondi (o notazione Tone). */
    play(event, time, duration, instruments) {
      if (event.track === "drums") {
        hitDrum(event, time, instruments.kit);
        return;
      }
      const name = event.track === "comp" ? instruments.comp : event.track === "bass" ? instruments.bass : "pad";
      const synthName = event.track === "bass" ? "bass" : name;
      const node = samplers[name] ?? synthFor(
        `${event.track}-${synthName}`, SYNTHS[synthName] ?? SYNTHS.piano, inputs[synthName] ?? buses.comp,
        time, oneShot ? Tone.Time(duration).toSeconds() : 0,
      );
      // l'accento arriva dal motore (0.8 = normale)
      const velocity = event.track === "comp" ? Math.min(1, (VELOCITY[name] ?? 0.65) * (event.vel / 0.8)) : event.vel;
      const frequencies = event.notes.map((midi) => Tone.Frequency(midi, "midi").toFrequency());

      if (event.track === "comp" && name === "guitar") {
        const ordered = event.strum < 0 ? [...frequencies].reverse() : frequencies;
        const seconds = Tone.Time(duration).toSeconds();
        ordered.forEach((frequency, i) => {
          node.triggerAttackRelease(frequency, Math.max(0.05, seconds - i * 0.018), time + i * 0.018, velocity);
        });
        return;
      }
      const roll = event.track === "comp" ? ROLL_SECONDS[name] : 0;
      if (roll) {
        const seconds = Tone.Time(duration).toSeconds();
        const start = Tone.Time(time).toSeconds();
        frequencies.forEach((frequency, i) => {
          node.triggerAttackRelease(frequency, Math.max(0.05, seconds - i * roll), start + i * roll, velocity);
        });
        return;
      }
      node.triggerAttackRelease(frequencies, duration, time, velocity);
    },
  };
}
