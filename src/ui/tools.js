// Tuner e metronomo dalla barra in alto: pannelli non modali, uno alla volta, e chi può suonare insieme.
import { readToolSettings, writeToolSettings } from "../storage/tools.js";
import { initMetronome } from "./metronome.js";
import { setKeepAwake } from "./pwa.js";
import { toast } from "./toast.js";
import { initTuner } from "./tuner.js";

/** @returns {{onLoopStart: () => void}} da chiamare quando parte il loop. */
export function initTools({ songTempo, stopLoop }) {
  const el = (id) => document.getElementById(id);
  const settings = readToolSettings(localStorage);
  const save = () => writeToolSettings(localStorage, settings);
  const tools = {
    tuner: { button: el("tunerBtn"), panel: el("tunerPanel") },
    metronome: { button: el("metroBtn"), panel: el("metroPanel") },
  };
  let open = null;

  const tuner = initTuner({ settings, save });
  const metronome = initMetronome({
    settings,
    save,
    songTempo,
    beforeStart: () => {
      if (stopLoop()) toast("Loop stopped: the metronome has its own tempo.");
      if (open === "tuner") hide();
    },
    onToggle: (running) => tools.metronome.button.classList.toggle("running", running),
  });

  function hide() {
    if (!open) return;
    const { button, panel } = tools[open];
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (open === "tuner") {
      tuner.close();
      setKeepAwake("tuner", false);
      toast("Tuner off: microphone released.");
    }
    open = null;
  }

  function show(name) {
    hide();
    open = name;
    tools[name].panel.hidden = false;
    tools[name].button.setAttribute("aria-expanded", "true");
    if (name === "metronome") metronome.refresh();
    if (name === "tuner") {
      // il microfono sentirebbe anche loop e click
      const loop = stopLoop();
      const beat = metronome.stop({ silent: true });
      if (loop || beat) toast(`${loop ? "Loop" : "Metronome"} stopped so the tuner hears only you.`);
      setKeepAwake("tuner", true);
      void tuner.open();
    }
  }

  Object.entries(tools).forEach(([name, { button, panel }]) => {
    button.addEventListener("click", () => (open === name ? hide() : show(name)));
    panel.querySelector(".tool-switch").addEventListener("click", (event) => show(event.currentTarget.dataset.tool));
    panel.querySelector(".tool-close").addEventListener("click", () => { hide(); button.focus(); });
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open && !document.querySelector("dialog[open]")) hide();
  });

  return {
    onLoopStart() {
      metronome.stop({ silent: false });
      if (open === "tuner") hide();
    },
  };
}
