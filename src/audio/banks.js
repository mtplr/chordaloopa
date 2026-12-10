// Banchi di campioni. I buffer sono decodificati una volta e riusati anche nel render offline.
import { KIT } from "../engine/drums.js";

const BASE = new URL("../../vendor/samples/", import.meta.url).toString();

const files = (names, extension = "mp3") =>
  Object.fromEntries(Object.entries(names).map(([note, file]) => [note, `${file}.${extension}`]));

const PIANO_NOTES = ["A1", "C2", "D#2", "F#2", "A2", "C3", "D#3", "F#3", "A3", "C4", "D#4", "F#4", "A4",
  "C5", "D#5", "F#5", "A5", "C6"];

const kitUrls = () => Object.fromEntries(
  Object.values(KIT).flatMap(({ piece, layers, takes }) =>
    Array.from({ length: layers * takes }, (_, i) => {
      const key = `${piece}-${Math.floor(i / takes) + 1}-${(i % takes) + 1}`;
      return [key, `${key}.wav`];
    })),
);

export const BANKS = {
  piano: { dir: "salamander", release: 1.1, volume: -4, urls: files(Object.fromEntries(PIANO_NOTES.map((n) => [n, n.replace("#", "s")]))) },
  // i file della chitarra sono scritti un'ottava sopra il suono reale
  guitar: { dir: "guitar", release: 0.35, volume: -6, urls: files({ E2: "e3", A2: "a3", C3: "c4", "D#3": "eb4", "F#3": "gb4", A3: "a4", C4: "c5", "D#4": "eb5", "F#4": "gb5", A4: "a5" }) },
  finger: { dir: "bass-finger", release: 0.22, volume: -3, urls: files({ E1: "E1", F1: "F1", "F#1": "Fs1", G1: "G1", "G#1": "Gs1", A1: "A1", "A#1": "As1", B1: "B1", C2: "C2", "C#2": "Cs2", D2: "D2", "D#2": "Ds2" }) },
  upright: { dir: "bass-upright", release: 0.4, volume: -1, urls: files({ C1: "c1", "D#1": "eb1", "F#1": "gb1", A1: "a1", C2: "c2", "D#2": "eb2", "F#2": "gb2", A2: "a2", C3: "c3" }) },
  kit: { dir: "drums-acoustic", urls: kitUrls() },
};

const cache = new Map();

function loadBuffer(url) {
  if (!cache.has(url)) {
    const promise = new Tone.ToneAudioBuffer().load(url);
    promise.catch(() => cache.delete(url));
    cache.set(url, promise);
  }
  return cache.get(url);
}

/** Buffer di un banco, indicizzati per nota. Rifiuta se un file manca. */
export async function loadBank(name) {
  const bank = BANKS[name];
  const entries = await Promise.all(
    Object.entries(bank.urls).map(async ([note, file]) => [note, await loadBuffer(`${BASE}${bank.dir}/${file}`)]),
  );
  return Object.fromEntries(entries);
}
