// Service worker, installazione, stato offline, Wake Lock, Media Session e sblocco audio.
import { toast } from "./toast.js";

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  let reloading = false;

  navigator.serviceWorker.register("./sw.js").then((registration) => {
    const offerUpdate = (worker) => toast("New version available.", {
      duration: 0,
      action: {
        label: "Reload",
        onClick: () => {
          reloading = true;
          worker.postMessage("skipWaiting");
        },
      },
    });
    if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration.waiting);
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) offerUpdate(worker);
      });
    });
  }).catch((error) => console.error("Service worker:", error));

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) window.location.reload();
  });
}

function initInstallButton(button) {
  let prompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  button.addEventListener("click", async () => {
    if (!prompt) return;
    await prompt.prompt();
    prompt = null;
    button.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    button.hidden = true;
    toast("Chordaloopa installed ✓");
  });
}

function initOfflineBadge(badge) {
  const update = () => { badge.hidden = navigator.onLine; };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
}

let wakeLock = null;
let playing = false;
const awake = new Set(); // chi tiene acceso lo schermo: loop, metronomo, tuner

async function requestWakeLock() {
  try {
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock?.request("screen");
    if (!awake.size) await wakeLock?.release();
  } catch (error) {
    console.warn("Wake lock:", error.message);
  }
}

export function setKeepAwake(source, on) {
  if (on === awake.has(source)) return;
  if (on) awake.add(source);
  else awake.delete(source);
  if (awake.size) void requestWakeLock();
  else void wakeLock?.release();
}

/** Da chiamare a ogni play/stop. */
export function setPlaybackState(isPlaying) {
  if (isPlaying === playing) return;
  playing = isPlaying;
  if (navigator.mediaSession) navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
  setKeepAwake("loop", isPlaying);
}

export function initPwa({ onPlay, onStop }) {
  registerServiceWorker();
  initInstallButton(document.getElementById("installBtn"));
  initOfflineBadge(document.getElementById("offlineBadge"));

  // Il wake lock viene perso quando la pagina va in background.
  document.addEventListener("visibilitychange", () => {
    if (awake.size && document.visibilityState === "visible") void requestWakeLock();
  });

  // iOS richiede che l'audio parta da un gesto dell'utente.
  window.addEventListener("pointerdown", () => { void window.Tone?.start(); }, { once: true });

  if (navigator.mediaSession && window.MediaMetadata) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: "Chordaloopa",
      artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }],
    });
    navigator.mediaSession.setActionHandler("play", onPlay);
    navigator.mediaSession.setActionHandler("pause", onStop);
    navigator.mediaSession.setActionHandler("stop", onStop);
  }
}
