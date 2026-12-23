// Metronome click with its own AudioContext: it does not touch Tone.Transport (loop tempo and stop)
// or the mixer, and keeps going during exports.
import { clickAt, clickInterval } from "../engine/metronome.js";

const SOUNDS = { accent: [1760, 0.9], beat: [1175, 0.6], sub: [880, 0.25] };

let context = null;
let output = null;
let timer = null;
let settings = null;
let index = 0;
let nextTime = 0;
let queue = []; // clicks scheduled and not yet played, for the animation
let current = null; // last beat that started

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
  // in the background timers slow down to one tick per second: schedule further ahead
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

/** New values while playing: they apply from the next click. */
export function update(next) {
  if (next.beats !== settings?.beats || next.subdivision !== settings?.subdivision) index = 0;
  settings = next;
}

export function stop() {
  clearInterval(timer);
  timer = null;
  queue = [];
  current = null;
  output?.disconnect(); // also silences the clicks already scheduled
  output = null;
}

/** The last beat that started (not subdivisions) and how much of it has elapsed. */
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
