// Catena audio (bus, riverbero, compressore, limiter) condivisa da play e render.
import { DRUMS } from "../engine/drums.js";
import { BANKS, loadBank } from "./banks.js";
import { DRUM_SYNTHS, SYNTHS } from "./instruments.js";

const TRACKS = ["drums", "bass", "comp", "pad"];
const SEND = { drums: 0.3, bass: 0.08, comp: 1, pad: 1.3 };
const TRIM_DB = { drums: -3, bass: 0, comp: 1, pad: 0 };
const VELOCITY = { piano: 0.82, epiano: 0.85, organ: 0.75, guitar: 0.8 };
const SAMPLE_VELOCITY_SPLIT = 0.6;

export const sliderValueToDb = (value) => -36 + (Number(value) / 100) * 42;
const noteName = (midi) => Tone.Frequency(midi, "midi").toNote();

/**
 * @param oneShot true nel render offline: un synth nuovo per ogni evento, così gli inviluppi
 *                non si sovrappongono (decisione 2026-06-28). I sampler sono polifonici e condivisi.
 */
export function createRig({ oneShot = false } = {}) {
  const limiter = new Tone.Limiter(-1).toDestination();
  const master = new Tone.Compressor(-18, 2.5).connect(limiter);
  const reverb = new Tone.Reverb({ decay: 2.2, wet: 1 }).connect(master);
  const buses = {};
  const sends = {};
  TRACKS.forEach((track) => {
    buses[track] = new Tone.Volume(0).connect(master);
    sends[track] = new Tone.Gain(0).connect(reverb);
    buses[track].connect(sends[track]);
  });

  const tremolo = new Tone.Tremolo({ frequency: 4.5, depth: 0.35, spread: 120 }).connect(buses.comp).start();
  const leslie = new Tone.Chorus({ frequency: 5.5, delayTime: 2.5, depth: 0.5, wet: 0.6 }).connect(buses.comp).start();
  const padFilter = new Tone.Filter(1700, "lowpass").connect(
    new Tone.Chorus({ frequency: 0.8, delayTime: 4, depth: 0.7 }).connect(buses.pad).start(),
  );
  const inputs = {
    piano: buses.comp, epiano: tremolo, organ: leslie, guitar: buses.comp,
    pad: padFilter, bass: buses.bass, drums: buses.drums,
  };

  const samplers = {};
  const synths = new Map();
  const lastHit = new Map();

  async function loadSampler(name) {
    if (!BANKS[name] || samplers[name]) return true;
    try {
      const urls = await loadBank(name);
      if (samplers[name]) return true;
      const destination = name.startsWith("kit-") ? buses.drums : ["finger", "upright"].includes(name) ? buses.bass : buses.comp;
      const sampler = new Tone.Sampler({ urls, release: BANKS[name].release }).connect(destination);
      sampler.volume.value = BANKS[name].volume;
      samplers[name] = sampler;
      return true;
    } catch (error) {
      console.error(`Sample bank "${name}" unavailable:`, error);
      return false;
    }
  }

  function synthFor(key, factory, destination) {
    if (oneShot) return factory(destination);
    if (!synths.has(key)) synths.set(key, factory(destination));
    return synths.get(key);
  }

  function hitDrum(event, time, kit) {
    const { midi } = DRUMS[event.inst];
    const soft = samplers["kit-soft"];
    const hard = samplers["kit-hard"];
    if (kit === "acoustic" && soft && hard && BANKS["kit-hard"].urls[midi]) {
      if (midi === 42 || midi === 44) {
        soft.triggerRelease(noteName(46), time);
        hard.triggerRelease(noteName(46), time);
      }
      (event.vel < SAMPLE_VELOCITY_SPLIT ? soft : hard).triggerAttack(noteName(midi), time, event.vel);
      return;
    }
    const factory = DRUM_SYNTHS[event.inst];
    if (!factory) return;
    if (!oneShot) {
      // i synth a una voce non accettano due colpi allo stesso istante
      if (time <= (lastHit.get(event.inst) ?? -1)) return;
      lastHit.set(event.inst, time);
    }
    synthFor(`drum-${event.inst}`, factory, inputs.drums).trigger(time, event.vel);
  }

  return {
    /** Carica i campioni richiesti; risolve con i banchi non disponibili. */
    async load({ comp, bass, kit }) {
      const wanted = [comp, bass, ...(kit === "acoustic" ? ["kit-soft", "kit-hard"] : [])].filter((n) => BANKS[n]);
      const results = await Promise.all(wanted.map(loadSampler));
      await reverb.ready;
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
      const node = samplers[name] ?? synthFor(`${event.track}-${synthName}`, SYNTHS[synthName] ?? SYNTHS.piano, inputs[synthName] ?? buses.comp);
      const velocity = event.track === "comp" ? (VELOCITY[name] ?? 0.65) : event.vel;
      const frequencies = event.notes.map((midi) => Tone.Frequency(midi, "midi").toFrequency());

      if (event.track === "comp" && name === "guitar") {
        const ordered = event.strum < 0 ? [...frequencies].reverse() : frequencies;
        const seconds = Tone.Time(duration).toSeconds();
        ordered.forEach((frequency, i) => {
          node.triggerAttackRelease(frequency, Math.max(0.05, seconds - i * 0.018), time + i * 0.018, velocity);
        });
        return;
      }
      node.triggerAttackRelease(frequencies, duration, time, velocity);
    },
  };
}
