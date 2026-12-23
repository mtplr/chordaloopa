// Tuner and metronome from the top bar: non-modal panels, one at a time, and who may sound together.
import { readToolSettings, writeToolSettings } from "../storage/tools.js";
import { initMetronome } from "./metronome.js";
import { setKeepAwake } from "./pwa.js";
import { initTuner } from "./tuner.js";

/** @returns {{onLoopStart: () => void}} to be called when the loop starts. */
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
      stopLoop();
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
      // the microphone would hear the loop and the click too
      stopLoop();
      metronome.stop();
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
      metronome.stop();
      if (open === "tuner") hide();
    },
  };
}
