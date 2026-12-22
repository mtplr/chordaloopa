// Pannello metronomo: pendolo, movimenti, tempo proprio (indipendente dal loop).
import * as click from "../audio/metronome.js";
import { fromSongTempo, METRONOME_LIMITS, normalizeMetronome, SUBDIVISIONS } from "../engine/metronome.js";
import { setKeepAwake } from "./pwa.js";
import { toast } from "./toast.js";

const SWING = 28; // gradi

export function initMetronome({ settings, save, songTempo, beforeStart, onToggle }) {
  const el = (id) => document.getElementById(id);
  const [bpm, slider, beats, subdivision, accent, toggle, tap, dots, arm] = [
    "metroBpm", "metroSlider", "metroBeats", "metroSubdivision", "metroAccent", "metroToggle",
    "metroTap", "metroDots", "metroArm",
  ].map(el);

  let values = settings.metronome ?? normalizeMetronome(songTempo());
  let taps = [];
  let frame = 0;
  let shown = -1;

  const [minBpm, maxBpm] = METRONOME_LIMITS.bpm;
  [bpm, slider].forEach((input) => { input.min = minBpm; input.max = maxBpm; });
  for (let count = 1; count <= METRONOME_LIMITS.beats[1]; count += 1) beats.append(new Option(String(count), count));
  const labels = { 1: "None", 2: "Eighths", 3: "Triplets", 4: "Sixteenths" };
  SUBDIVISIONS.forEach((value) => subdivision.append(new Option(labels[value], value)));

  function render() {
    bpm.value = values.bpm;
    slider.value = values.bpm;
    beats.value = values.beats;
    subdivision.value = values.subdivision;
    accent.checked = values.accent;
    toggle.textContent = click.isRunning() ? "Stop" : "Start";
    toggle.classList.toggle("running", click.isRunning());
    if (dots.children.length !== values.beats) {
      dots.replaceChildren(...Array.from({ length: values.beats }, () => document.createElement("span")));
      shown = -1;
    }
    dots.firstElementChild?.classList.toggle("accented", values.accent);
  }

  /** Applica, salva e, se c'è un messaggio, lo conferma. */
  function change(patch, message) {
    values = normalizeMetronome({ ...values, ...patch });
    settings.metronome = values;
    if (click.isRunning()) click.update(values);
    render();
    save();
    if (message) toast(message);
  }

  function animate() {
    const at = click.position();
    if (at) {
      // da un estremo all'altro a ogni movimento, in fase col click
      arm.style.transform = `rotate(${(at.count % 2 ? -1 : 1) * SWING * Math.cos(Math.PI * at.progress)}deg)`;
      if (at.count !== shown) {
        shown = at.count;
        [...dots.children].forEach((dot, i) => dot.classList.toggle("on", i === at.beat));
      }
    }
    frame = click.isRunning() ? requestAnimationFrame(animate) : 0;
  }

  function stop({ silent = false } = {}) {
    if (!click.isRunning()) return false;
    click.stop();
    cancelAnimationFrame(frame);
    frame = 0;
    shown = -1;
    arm.style.transform = "";
    [...dots.children].forEach((dot) => dot.classList.remove("on"));
    setKeepAwake("metronome", false);
    render();
    onToggle(false);
    if (!silent) toast("Metronome stopped.");
    return true;
  }

  function start() {
    beforeStart();
    click.start(values);
    setKeepAwake("metronome", true);
    render();
    onToggle(true);
    animate();
    toast(`Metronome started: ${values.bpm} BPM ✓`);
  }

  toggle.addEventListener("click", () => (click.isRunning() ? stop() : start()));
  el("metroDown").addEventListener("click", () => change({ bpm: values.bpm - 1 }, `Metronome: ${values.bpm - 1 < minBpm ? minBpm : values.bpm - 1} BPM.`));
  el("metroUp").addEventListener("click", () => change({ bpm: values.bpm + 1 }, `Metronome: ${values.bpm + 1 > maxBpm ? maxBpm : values.bpm + 1} BPM.`));
  slider.addEventListener("input", () => change({ bpm: slider.value }));
  slider.addEventListener("change", () => toast(`Metronome: ${values.bpm} BPM.`));
  bpm.addEventListener("change", () => {
    change({ bpm: bpm.value || values.bpm });
    toast(`Metronome: ${values.bpm} BPM.`);
  });
  beats.addEventListener("change", () => change({ beats: beats.value }, `${beats.value} beats per bar.`));
  subdivision.addEventListener("change", () => change({ subdivision: subdivision.value }, `Subdivision: ${labels[subdivision.value].toLowerCase()}.`));
  accent.addEventListener("change", () => change({ accent: accent.checked }, accent.checked ? "Accent on the first beat." : "Accent off."));
  el("metroFromSong").addEventListener("click", () => {
    const song = songTempo();
    change(song, song.clamped
      ? `The song tempo is out of range: set to ${song.bpm} BPM.`
      : `Song tempo: ${song.bpm} BPM, ${song.beats} beats.`);
  });
  tap.addEventListener("click", () => {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2200) taps = [];
    taps = [...taps.slice(-5), now];
    if (taps.length < 2) {
      toast("Keep tapping the pulse.");
      return;
    }
    const average = (now - taps[0]) / (taps.length - 1);
    change({ bpm: 60000 / average }, `Tap tempo: ${Math.min(maxBpm, Math.max(minBpm, Math.round(60000 / average)))} BPM.`);
  });

  /** Finché non è stato toccato, segue il tempo del brano. */
  function refresh() {
    if (!settings.metronome && !click.isRunning()) values = normalizeMetronome(songTempo());
    render();
  }

  render();
  return { stop, refresh };
}
