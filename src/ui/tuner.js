// Pannello tuner: arco con lancetta, nota scritta per lo strumento, corde per gli strumenti a corda.
import { openMic } from "../audio/mic.js";
import { detectPitch, noteName, readPitch, TUNER_INSTRUMENTS, tunerWindowSize } from "../theory/pitch.js";
import { A4_RANGE } from "../storage/tools.js";
import { toast } from "./toast.js";

const FRAME_MS = 45;
const HOLD_MS = 1200;
const IN_TUNE = 5; // cent
const ANGLE = 1.4; // gradi di lancetta per cent (±50 cent = ±70°)

/** Tacche dell'arco, disegnate una volta. */
function drawTicks(group) {
  for (let cent = -50; cent <= 50; cent += 5) {
    const major = cent % 25 === 0;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", "150");
    line.setAttribute("x2", "150");
    line.setAttribute("y1", "22");
    line.setAttribute("y2", major ? "40" : "32");
    line.setAttribute("class", major ? "tick major" : "tick");
    line.setAttribute("transform", `rotate(${cent * ANGLE} 150 160)`);
    group.append(line);
  }
}

export function initTuner({ settings, save }) {
  const el = (id) => document.getElementById(id);
  const [panel, select, note, concert, detail, strings, hint, needle, a4Value] = [
    "tunerPanel", "tunerInstrument", "tunerNote", "tunerConcert", "tunerDetail", "tunerStrings",
    "tunerHint", "tunerNeedle", "tunerA4",
  ].map(el);

  let mic = null;
  let session = 0; // cambia a ogni apertura/chiusura: scarta i permessi arrivati tardi
  let timer = null;
  let locked = null;
  let history = [];
  let lastHeard = 0;

  Object.entries(TUNER_INSTRUMENTS).forEach(([id, { label }]) => select.append(new Option(label, id)));
  select.value = settings.instrument;
  drawTicks(el("tunerTicks"));

  function idle() {
    note.textContent = "–";
    concert.textContent = "";
    detail.textContent = "";
    needle.style.transform = "rotate(0deg)";
    panel.classList.remove("in-tune", "live", "held");
    strings.querySelectorAll("button").forEach((button) => button.classList.remove("nearest", "in-tune"));
  }

  function renderStrings() {
    const list = TUNER_INSTRUMENTS[settings.instrument].strings ?? [];
    strings.replaceChildren(...list.map((midi, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary string-chip";
      button.textContent = noteName(midi);
      button.setAttribute("aria-pressed", String(locked === i));
      button.addEventListener("click", () => {
        locked = locked === i ? null : i;
        renderStrings();
        toast(locked === null ? "String detection: automatic." : `Tuning the ${noteName(midi)} string.`);
      });
      return button;
    }));
  }

  function show(frequency) {
    const reading = readPitch(frequency, settings.instrument, { a4: settings.a4, string: locked });
    const cents = Math.round(reading.cents);
    const good = Math.abs(cents) <= IN_TUNE;
    const transposing = reading.midi !== reading.concert;
    note.textContent = noteName(reading.midi);
    concert.textContent = transposing ? `concert ${noteName(reading.concert)}` : "";
    detail.textContent = `${frequency.toFixed(1)} Hz · ${cents > 0 ? "+" : ""}${cents} cents · ${good ? "in tune ✓" : cents < 0 ? "flat: tune up" : "sharp: tune down"}`;
    needle.style.transform = `rotate(${Math.max(-50, Math.min(50, reading.cents)) * ANGLE}deg)`;
    panel.classList.add("live");
    panel.classList.remove("held");
    panel.classList.toggle("in-tune", good);
    [...strings.children].forEach((button, i) => {
      button.classList.toggle("nearest", i === reading.string);
      button.classList.toggle("in-tune", i === reading.string && good);
    });
  }

  function listen() {
    if (!mic) return;
    const instrument = TUNER_INSTRUMENTS[settings.instrument];
    const buffer = new Float32Array(tunerWindowSize(instrument, mic.sampleRate));
    mic.read(buffer);
    const found = detectPitch(buffer, mic.sampleRate, instrument);
    const now = performance.now();
    if (found) {
      const midi = 69 + 12 * Math.log2(found.frequency / 440);
      // nota nuova: si riparte, così la lancetta non attraversa i valori intermedi
      if (history.length && Math.abs(midi - history[history.length - 1]) > 0.6) history = [];
      history.push(midi);
      if (history.length > 5) history.shift();
      lastHeard = now;
      if (history.length > 1) {
        const median = [...history].sort((a, b) => a - b)[Math.floor(history.length / 2)];
        show(440 * 2 ** ((median - 69) / 12));
      }
    } else if (now - lastHeard > HOLD_MS) {
      history = [];
      idle();
    } else {
      panel.classList.add("held");
    }
    timer = setTimeout(listen, FRAME_MS);
  }

  async function open() {
    const current = ++session;
    idle();
    hint.textContent = "Allow the microphone to start tuning…";
    hint.classList.remove("error");
    try {
      const opened = await openMic();
      if (current !== session) {
        opened.close();
        return;
      }
      mic = opened;
      hint.textContent = "Play a note.";
      toast("Tuner on: listening ✓");
      listen();
    } catch (error) {
      if (current !== session) return;
      hint.textContent = error.message;
      hint.classList.add("error");
      toast(error.message, { error: true });
    }
  }

  function close() {
    session += 1;
    clearTimeout(timer);
    mic?.close();
    mic = null;
    history = [];
    idle();
  }

  function changed(message) {
    history = [];
    a4Value.textContent = `${settings.a4} Hz`;
    idle();
    save();
    toast(message);
  }

  select.addEventListener("change", () => {
    settings.instrument = select.value;
    locked = null;
    renderStrings();
    changed(`Tuner set for ${TUNER_INSTRUMENTS[settings.instrument].label}.`);
  });
  [["tunerA4Down", -1], ["tunerA4Up", 1]].forEach(([id, step]) => el(id).addEventListener("click", () => {
    settings.a4 = Math.max(A4_RANGE[0], Math.min(A4_RANGE[1], settings.a4 + step));
    changed(`Reference A4 = ${settings.a4} Hz.`);
  }));
  document.addEventListener("visibilitychange", () => {
    if (mic && !document.hidden) void mic.resume();
  });

  a4Value.textContent = `${settings.a4} Hz`;
  renderStrings();
  idle();

  return { open, close };
}
