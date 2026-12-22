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

  /** Applica e salva. */
  function change(patch) {
    values = normalizeMetronome({ ...values, ...patch });
    settings.metronome = values;
    if (click.isRunning()) click.update(values);
    render();
    save();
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

  function stop() {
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
    return true;
  }

  function start() {
    beforeStart();
    click.start(values);
    setKeepAwake("metronome", true);
    render();
    onToggle(true);
    animate();
  }

  toggle.addEventListener("click", () => (click.isRunning() ? stop() : start()));
  el("metroDown").addEventListener("click", () => change({ bpm: values.bpm - 1 }));
  el("metroUp").addEventListener("click", () => change({ bpm: values.bpm + 1 }));
  slider.addEventListener("input", () => change({ bpm: slider.value }));
  bpm.addEventListener("change", () => change({ bpm: bpm.value || values.bpm }));
  beats.addEventListener("change", () => change({ beats: beats.value }));
  subdivision.addEventListener("change", () => change({ subdivision: subdivision.value }));
  accent.addEventListener("change", () => change({ accent: accent.checked }));
  el("metroFromSong").addEventListener("click", () => {
    const song = songTempo();
    change(song);
    // l'unico avviso che serve: il valore mostrato non è quello del brano
    if (song.clamped) toast(`The song tempo is out of range: set to ${song.bpm} BPM.`, { error: true });
  });
  tap.addEventListener("click", () => {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2200) taps = [];
    taps = [...taps.slice(-5), now];
    if (taps.length > 1) change({ bpm: (60000 * (taps.length - 1)) / (now - taps[0]) });
  });

  /** Finché non è stato toccato, segue il tempo del brano. */
  function refresh() {
    if (!settings.metronome && !click.isRunning()) values = normalizeMetronome(songTempo());
    render();
  }

  render();
  return { stop, refresh };
}
