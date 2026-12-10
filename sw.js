// Service worker: app in network-first (aggiornamenti subito), vendor in cache-first (file grossi e immutabili).
// Incrementare CACHE_VERSION a ogni release.
const CACHE_VERSION = "v1";
const CACHE = `chordaloopa-${CACHE_VERSION}`;

const APP_SHELL = [
  "./",
  "index.html",
  "style.css",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/logo.svg",
  "icons/icon-192.png",
  "src/main.js",
  "src/audio/encode.js",
  "src/audio/instruments.js",
  "src/audio/player.js",
  "src/audio/render.js",
  "src/engine/arrangement.js",
  "src/engine/drums.js",
  "src/engine/random.js",
  "src/midi/smf.js",
  "src/storage/sessions.js",
  "src/storage/settings.js",
  "src/theory/chords.js",
  "src/theory/voicing.js",
  "src/ui/chordlist.js",
  "src/ui/library.js",
  "src/ui/pwa.js",
  "src/ui/toast.js",
  "vendor/tone/Tone.js",
  "vendor/lamejs/lame.min.js",
  "vendor/samples/salamander/C3.mp3",
  "vendor/samples/salamander/C4.mp3",
  "vendor/samples/salamander/C5.mp3",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") void self.skipWaiting();
});

async function fromNetwork(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const cached = () => caches.match(request, { ignoreSearch: true });
  if (url.pathname.includes("/vendor/")) {
    event.respondWith(cached().then((hit) => hit || fromNetwork(request)));
  } else {
    event.respondWith(fromNetwork(request).catch(async () => (await cached()) || Response.error()));
  }
});
