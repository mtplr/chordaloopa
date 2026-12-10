// Service worker: app in network-first (aggiornamenti subito), vendor in cache-first (file grossi e immutabili).
// Incrementare CACHE_VERSION a ogni release.
const CACHE_VERSION = "v4";
const CACHE = `chordaloopa-${CACHE_VERSION}`;

const APP_SHELL = [
  "./",
  "index.html",
  "style.css",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/logo.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "src/audio/banks.js",
  "src/audio/encode.js",
  "src/audio/instruments.js",
  "src/audio/player.js",
  "src/audio/render.js",
  "src/audio/rig.js",
  "src/audio/wav.js",
  "src/engine/arrangement.js",
  "src/engine/drums.js",
  "src/engine/lines.js",
  "src/engine/practice.js",
  "src/engine/random.js",
  "src/engine/song.js",
  "src/generator/progressions.js",
  "src/generator/roman.js",
  "src/main.js",
  "src/midi/smf.js",
  "src/storage/sessions.js",
  "src/storage/songs.js",
  "src/storage/settings.js",
  "src/styles/custom.js",
  "src/styles/index.js",
  "src/theory/chords.js",
  "src/theory/voicing.js",
  "src/ui/chordlist.js",
  "src/ui/library.js",
  "src/ui/guide.js",
  "src/ui/markdown.js",
  "README.md",
  "docs/screenshot.png",
  "docs/pattern-editor.png",
  "src/ui/pwa.js",
  "src/ui/tabs.js",
  "src/ui/sequencer.js",
  "src/ui/structure.js",
  "src/ui/toast.js",
  "vendor/tone/Tone.js",
  "vendor/lamejs/lame.min.js",
  "vendor/samples/bass-finger/A1.mp3",
  "vendor/samples/bass-finger/As1.mp3",
  "vendor/samples/bass-finger/B1.mp3",
  "vendor/samples/bass-finger/C2.mp3",
  "vendor/samples/bass-finger/Cs2.mp3",
  "vendor/samples/bass-finger/D2.mp3",
  "vendor/samples/bass-finger/Ds2.mp3",
  "vendor/samples/bass-finger/E1.mp3",
  "vendor/samples/bass-finger/F1.mp3",
  "vendor/samples/bass-finger/Fs1.mp3",
  "vendor/samples/bass-finger/G1.mp3",
  "vendor/samples/bass-finger/Gs1.mp3",
  "vendor/samples/bass-upright/a1.mp3",
  "vendor/samples/bass-upright/a2.mp3",
  "vendor/samples/bass-upright/c1.mp3",
  "vendor/samples/bass-upright/c2.mp3",
  "vendor/samples/bass-upright/c3.mp3",
  "vendor/samples/bass-upright/eb1.mp3",
  "vendor/samples/bass-upright/eb2.mp3",
  "vendor/samples/bass-upright/gb1.mp3",
  "vendor/samples/bass-upright/gb2.mp3",
  "vendor/samples/drums-acoustic/bell-hard.wav",
  "vendor/samples/drums-acoustic/bell-soft.wav",
  "vendor/samples/drums-acoustic/crash-hard.wav",
  "vendor/samples/drums-acoustic/crash-soft.wav",
  "vendor/samples/drums-acoustic/hhclosed-hard.wav",
  "vendor/samples/drums-acoustic/hhclosed-soft.wav",
  "vendor/samples/drums-acoustic/hhopen-hard.wav",
  "vendor/samples/drums-acoustic/hhopen-soft.wav",
  "vendor/samples/drums-acoustic/hhpedal-hard.wav",
  "vendor/samples/drums-acoustic/hhpedal-soft.wav",
  "vendor/samples/drums-acoustic/kick-hard.wav",
  "vendor/samples/drums-acoustic/kick-soft.wav",
  "vendor/samples/drums-acoustic/ride-hard.wav",
  "vendor/samples/drums-acoustic/ride-soft.wav",
  "vendor/samples/drums-acoustic/rim-hard.wav",
  "vendor/samples/drums-acoustic/rim-soft.wav",
  "vendor/samples/drums-acoustic/shaker-hard.wav",
  "vendor/samples/drums-acoustic/shaker-soft.wav",
  "vendor/samples/drums-acoustic/snare-hard.wav",
  "vendor/samples/drums-acoustic/snare-soft.wav",
  "vendor/samples/drums-acoustic/tambourine-hard.wav",
  "vendor/samples/drums-acoustic/tambourine-soft.wav",
  "vendor/samples/drums-acoustic/tomhi-hard.wav",
  "vendor/samples/drums-acoustic/tomhi-soft.wav",
  "vendor/samples/drums-acoustic/tomlow-hard.wav",
  "vendor/samples/drums-acoustic/tomlow-soft.wav",
  "vendor/samples/guitar/a3.mp3",
  "vendor/samples/guitar/a4.mp3",
  "vendor/samples/guitar/a5.mp3",
  "vendor/samples/guitar/c4.mp3",
  "vendor/samples/guitar/c5.mp3",
  "vendor/samples/guitar/e3.mp3",
  "vendor/samples/guitar/eb4.mp3",
  "vendor/samples/guitar/eb5.mp3",
  "vendor/samples/guitar/gb4.mp3",
  "vendor/samples/guitar/gb5.mp3",
  "vendor/samples/salamander/A1.mp3",
  "vendor/samples/salamander/A2.mp3",
  "vendor/samples/salamander/A3.mp3",
  "vendor/samples/salamander/A4.mp3",
  "vendor/samples/salamander/A5.mp3",
  "vendor/samples/salamander/C2.mp3",
  "vendor/samples/salamander/C3.mp3",
  "vendor/samples/salamander/C4.mp3",
  "vendor/samples/salamander/C5.mp3",
  "vendor/samples/salamander/C6.mp3",
  "vendor/samples/salamander/Ds2.mp3",
  "vendor/samples/salamander/Ds3.mp3",
  "vendor/samples/salamander/Ds4.mp3",
  "vendor/samples/salamander/Ds5.mp3",
  "vendor/samples/salamander/Fs2.mp3",
  "vendor/samples/salamander/Fs3.mp3",
  "vendor/samples/salamander/Fs4.mp3",
  "vendor/samples/salamander/Fs5.mp3",
  "vendor/samples/tree.txt",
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

async function fromNetwork(request, options) {
  const response = await fetch(request, options);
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
    // "no-cache" rivalida col server: senza, la cache HTTP può mescolare moduli vecchi e nuovi
    event.respondWith(fromNetwork(request, { cache: "no-cache" }).catch(async () => (await cached()) || Response.error()));
  }
});
