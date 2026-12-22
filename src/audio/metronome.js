// Click del metronomo con AudioContext proprio: non tocca Tone.Transport (tempo e stop del loop)
// né il mixer, e continua durante gli export.
import { clickAt, clickInterval } from "../engine/metronome.js";

const SOUNDS = { accent: [1760, 0.9], beat: [1175, 0.6], sub: [880, 0.25] };

let context = null;
let output = null;
let timer = null;
let settings = null;
let index = 0;
let nextTime = 0;
let queue = []; // click programmati e non ancora suonati, per l'animazione
let current = null; // ultimo movimento iniziato

export const isRunning = () => timer !== null;

function click(time, kind) {
  const [frequency, level] = SOUNDS[kind];
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
  oscillator.connect(gain).connect(output);
  oscillator.start(time);
  oscillator.stop(time + 0.06);
}

function tick() {
  // in background i timer rallentano a un colpo al secondo: si programma più avanti
  const horizon = context.currentTime + (document.hidden ? 1.5 : 0.12);
  while (nextTime < horizon) {
    const event = clickAt(index, settings);
    click(nextTime, event.kind);
    queue.push({ ...event, time: nextTime, length: clickInterval(settings) * settings.subdivision });
    nextTime += clickInterval(settings);
    index += 1;
  }
}

export function start(next) {
  stop();
  if (!context) {
    const Context = window.AudioContext || window.webkitAudioContext;
    context = new Context();
  }
  void context.resume();
  output = context.createGain();
  output.connect(context.destination);
  settings = next;
  index = 0;
  nextTime = context.currentTime + 0.08;
  tick();
  timer = setInterval(tick, 25);
}

/** Nuovi valori mentre suona: valgono dal click successivo. */
export function update(next) {
  if (next.beats !== settings?.beats || next.subdivision !== settings?.subdivision) index = 0;
  settings = next;
}

export function stop() {
  clearInterval(timer);
  timer = null;
  queue = [];
  current = null;
  output?.disconnect(); // zittisce anche i click già programmati
  output = null;
}

/** L'ultimo movimento iniziato (non suddivisioni) e quanta parte è trascorsa. */
export function position() {
  if (!timer) return null;
  while (queue.length && queue[0].time <= context.currentTime) {
    const event = queue.shift();
    if (event.kind !== "sub") current = { ...event, count: (current?.count ?? -1) + 1 };
  }
  if (!current) return null;
  return { ...current, progress: Math.min(1, (context.currentTime - current.time) / current.length) };
}

document.addEventListener("visibilitychange", () => { if (timer) tick(); });
