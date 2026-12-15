// Service worker: app in network-first (aggiornamenti subito), vendor in cache-first (file grossi e immutabili).
// Incrementare CACHE_VERSION a ogni release.
const CACHE_VERSION = "v9";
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
  "src/chart/compile.js",
  "src/chart/edit.js",
  "src/chart/legacy.js",
  "src/chart/model.js",
  "src/chart/parse.js",
  "src/chart/serialize.js",
  "src/chart/unroll.js",
  "src/engine/arrangement.js",
  "src/engine/drums.js",
  "src/engine/lines.js",
  "src/engine/practice.js",
  "src/engine/random.js",
  "src/engine/song.js",
  "src/engine/voices.js",
  "src/generator/progressions.js",
  "src/generator/roman.js",
  "src/main.js",
  "src/midi/smf.js",
  "src/storage/ireal.js",
  "src/storage/sessions.js",
  "src/storage/songs.js",
  "src/storage/settings.js",
  "src/styles/custom.js",
  "src/styles/index.js",
  "src/theory/chords.js",
  "src/theory/voicing.js",
  "src/ui/chordlist.js",
  "src/ui/clipboard.js",
  "src/ui/library.js",
  "src/ui/session-store.js",
  "src/ui/guide.js",
  "src/ui/markdown.js",
  "README.md",
  "docs/screenshot.png",
  "docs/pattern-editor.png",
  "src/ui/pwa.js",
  "src/ui/tabs.js",
  "src/ui/sequencer.js",
  "src/ui/chartview.js",
  "src/ui/charteditor.js",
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
  "vendor/samples/drums-acoustic/bell-1-1.wav",
  "vendor/samples/drums-acoustic/bell-1-2.wav",
  "vendor/samples/drums-acoustic/bell-2-1.wav",
  "vendor/samples/drums-acoustic/bell-2-2.wav",
  "vendor/samples/drums-acoustic/crash-1-1.wav",
  "vendor/samples/drums-acoustic/crash-2-1.wav",
  "vendor/samples/drums-acoustic/hhclosed-1-1.wav",
  "vendor/samples/drums-acoustic/hhclosed-1-2.wav",
  "vendor/samples/drums-acoustic/hhclosed-2-1.wav",
  "vendor/samples/drums-acoustic/hhclosed-2-2.wav",
  "vendor/samples/drums-acoustic/hhclosed-3-1.wav",
  "vendor/samples/drums-acoustic/hhclosed-3-2.wav",
  "vendor/samples/drums-acoustic/hhclosed-4-1.wav",
  "vendor/samples/drums-acoustic/hhclosed-4-2.wav",
  "vendor/samples/drums-acoustic/hhopen-1-1.wav",
  "vendor/samples/drums-acoustic/hhopen-1-2.wav",
  "vendor/samples/drums-acoustic/hhopen-2-1.wav",
  "vendor/samples/drums-acoustic/hhopen-2-2.wav",
  "vendor/samples/drums-acoustic/hhopen-3-1.wav",
  "vendor/samples/drums-acoustic/hhopen-3-2.wav",
  "vendor/samples/drums-acoustic/hhpedal-1-1.wav",
  "vendor/samples/drums-acoustic/hhpedal-1-2.wav",
  "vendor/samples/drums-acoustic/hhpedal-2-1.wav",
  "vendor/samples/drums-acoustic/hhpedal-2-2.wav",
  "vendor/samples/drums-acoustic/hhpedal-3-1.wav",
  "vendor/samples/drums-acoustic/hhpedal-3-2.wav",
  "vendor/samples/drums-acoustic/kick-1-1.wav",
  "vendor/samples/drums-acoustic/kick-1-2.wav",
  "vendor/samples/drums-acoustic/kick-2-1.wav",
  "vendor/samples/drums-acoustic/kick-2-2.wav",
  "vendor/samples/drums-acoustic/kick-3-1.wav",
  "vendor/samples/drums-acoustic/kick-3-2.wav",
  "vendor/samples/drums-acoustic/kick-4-1.wav",
  "vendor/samples/drums-acoustic/kick-4-2.wav",
  "vendor/samples/drums-acoustic/ride-1-1.wav",
  "vendor/samples/drums-acoustic/ride-1-2.wav",
  "vendor/samples/drums-acoustic/ride-2-1.wav",
  "vendor/samples/drums-acoustic/ride-2-2.wav",
  "vendor/samples/drums-acoustic/ride-3-1.wav",
  "vendor/samples/drums-acoustic/ride-3-2.wav",
  "vendor/samples/drums-acoustic/rim-1-1.wav",
  "vendor/samples/drums-acoustic/rim-1-2.wav",
  "vendor/samples/drums-acoustic/rim-2-1.wav",
  "vendor/samples/drums-acoustic/rim-2-2.wav",
  "vendor/samples/drums-acoustic/rim-3-1.wav",
  "vendor/samples/drums-acoustic/rim-3-2.wav",
  "vendor/samples/drums-acoustic/rim-4-1.wav",
  "vendor/samples/drums-acoustic/rim-4-2.wav",
  "vendor/samples/drums-acoustic/shaker-1-1.wav",
  "vendor/samples/drums-acoustic/shaker-1-2.wav",
  "vendor/samples/drums-acoustic/shaker-2-1.wav",
  "vendor/samples/drums-acoustic/shaker-2-2.wav",
  "vendor/samples/drums-acoustic/snare-1-1.wav",
  "vendor/samples/drums-acoustic/snare-1-2.wav",
  "vendor/samples/drums-acoustic/snare-2-1.wav",
  "vendor/samples/drums-acoustic/snare-2-2.wav",
  "vendor/samples/drums-acoustic/snare-3-1.wav",
  "vendor/samples/drums-acoustic/snare-3-2.wav",
  "vendor/samples/drums-acoustic/snare-4-1.wav",
  "vendor/samples/drums-acoustic/snare-4-2.wav",
  "vendor/samples/drums-acoustic/tambourine-1-1.wav",
  "vendor/samples/drums-acoustic/tambourine-1-2.wav",
  "vendor/samples/drums-acoustic/tambourine-2-1.wav",
  "vendor/samples/drums-acoustic/tambourine-2-2.wav",
  "vendor/samples/drums-acoustic/tomhi-1-1.wav",
  "vendor/samples/drums-acoustic/tomhi-1-2.wav",
  "vendor/samples/drums-acoustic/tomhi-2-1.wav",
  "vendor/samples/drums-acoustic/tomhi-2-2.wav",
  "vendor/samples/drums-acoustic/tomhi-3-1.wav",
  "vendor/samples/drums-acoustic/tomhi-3-2.wav",
  "vendor/samples/drums-acoustic/tomlow-1-1.wav",
  "vendor/samples/drums-acoustic/tomlow-1-2.wav",
  "vendor/samples/drums-acoustic/tomlow-2-1.wav",
  "vendor/samples/drums-acoustic/tomlow-2-2.wav",
  "vendor/samples/drums-acoustic/tomlow-3-1.wav",
  "vendor/samples/drums-acoustic/tomlow-3-2.wav",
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
