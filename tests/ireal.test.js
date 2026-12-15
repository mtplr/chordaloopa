import test from "node:test";
import assert from "node:assert/strict";
import { exportIReal, parseIReal, parseMusic, QUALITIES, unscramble } from "../src/storage/ireal.js";
import { parseChart } from "../src/chart/parse.js";
import { unrollChart } from "../src/chart/unroll.js";
import { parseChord } from "../src/theory/chords.js";

// intervalli che ogni qualità iReal deve produrre (almeno questi, e nessun'altra terza o settima)
const EXPECTED = {
  "": [4, 7], 5: [7], 2: [2, 7], add9: [4, 7, 14], "+": [4, 8], o: [3, 6], h: [3, 6, 10], sus: [5, 7],
  "^": [4, 7, 11], "-": [3, 7], "^7": [4, 7, 11], "-7": [3, 7, 10], 7: [4, 7, 10], "7sus": [5, 7, 10],
  h7: [3, 6, 10], o7: [3, 6, 9], "^9": [4, 11, 14], "^13": [4, 11, 21], 6: [4, 7, 9], 69: [4, 9, 14],
  "^7#11": [4, 11, 18], "^9#11": [4, 11, 14, 18], "^7#5": [4, 8, 11], "-6": [3, 7, 9], "-69": [3, 9, 14],
  "-^7": [3, 7, 11], "-^9": [3, 11, 14], "-9": [3, 10, 14], "-11": [3, 10, 17], "-7b5": [3, 6, 10],
  h9: [3, 6, 10, 14], "-b6": [3, 8], "-#5": [3, 8], 9: [4, 10, 14], "7b9": [4, 10, 13], "7#9": [4, 10, 15],
  "7#11": [4, 10, 18], "7b5": [4, 6, 10], "7#5": [4, 8, 10], "9#11": [4, 10, 14, 18], "9b5": [4, 6, 10, 14],
  "9#5": [4, 8, 10, 14], "7b13": [4, 10, 20], "7#9#5": [4, 8, 10, 15], "7#9b5": [4, 6, 10, 15],
  "7#9#11": [4, 10, 15, 18], "7b9#11": [4, 10, 13, 18], "7b9b5": [4, 6, 10, 13], "7b9#5": [4, 8, 10, 13],
  "7b9#9": [4, 10, 13, 15], "7b9b13": [4, 10, 13, 20], "7alt": [4, 8, 10, 15], 13: [4, 10, 21],
  "13#11": [4, 10, 18, 21], "13b9": [4, 10, 13, 21], "13#9": [4, 10, 15, 21], "7b9sus": [5, 10, 13],
  "7susadd3": [5, 10], "9sus": [5, 10, 14], "13sus": [5, 10, 21], "7b13sus": [5, 10, 20], 11: [4, 10, 17],
  min13: [3, 10, 21], "min^11": [3, 11, 17], "min^13": [3, 11, 21], "maj13#11": [4, 11, 18, 21],
  maj7b5: [4, 6, 11], "maj7#9": [4, 11, 15], min7b6: [3, 8, 10], min9b6: [3, 8, 10, 14],
  "maj(add4)": [4, 7, 17], "min(add4)": [3, 7, 17], "7(add13)": [4, 10, 21], "o^7": [3, 6, 11], "-add9": [3, 7, 14],
};

test("ogni qualità del protocollo iReal suona con le note giuste", () => {
  assert.deepEqual(Object.keys(QUALITIES).sort(), Object.keys(EXPECTED).sort());
  Object.entries(QUALITIES).forEach(([quality, mapped]) => {
    const { intervals } = parseChord(`C${mapped}`);
    EXPECTED[quality].forEach((n) => assert.ok(intervals.includes(n), `${quality} → ${mapped}: manca ${n} in ${intervals}`));
    [3, 4, 10, 11].filter((n) => !EXPECTED[quality].includes(n))
      .forEach((n) => assert.ok(!intervals.includes(n), `${quality} → ${mapped}: ${n} di troppo in ${intervals}`));
  });
});

const MUSIC_CHART = "[A] |: Cmaj7 | Dm7 G7 |1. Em7 | A7 :| |2. Fmaj7 | % ||\n[B] | N.C. | C6 |]";
const link = (scheme, body) => `<a href="${scheme}://${encodeURIComponent(body)}">x</a>`;
const MUSIC = "*A{T44C^7 |A-7 |D-7 G7|N1C^7 |A7b9 }N2C^6 | x |*B[F^7 |h|Bh7 E7alt]Z";

/** Gli accordi di una chart nell'ordine in cui suonano, uno per battuta (con _ per le battute da più accordi). */
const played = (chart) => {
  const model = parseChart(chart);
  assert.deepEqual(model.errors, [], chart);
  return unrollChart(model).order.map(({ si, bi }) => model.sections[si].bars[bi])
    .map((bar) => (bar.rep ? "%" : bar.chords.map((c) => (c.nc ? "N.C." : c.sym)).join("_")));
};
const first = (text, scheme = "irealbook") => parseIReal(link(scheme, text));

test("ritornelli, volte e sezioni restano strutture e si svolgono nell'ordine giusto", () => {
  const { bars, meter } = parseMusic(MUSIC.replace("|h|", "|F-6 |"));
  assert.equal(meter, "4/4");
  assert.equal(bars.length, 5 + 1 + 1 + 3); // niente espansione: A (5 battute + 2ª volta + x) e B
  assert.equal(bars[0].repeatStart, true);
  assert.deepEqual(bars.filter((b) => b.voltaStart).map((b) => b.volta), [1, 2]);
  const { songs } = first(`Mine=Rossi=Medium Swing=A-=n=${MUSIC.replace("|h|", "|F-6 |")}`);
  assert.deepEqual(played(songs[0].settings.chart),
    ["Cmaj7", "Am7", "Dm7_G7", "Cmaj7", "A7b9", "Cmaj7", "Am7", "Dm7_G7", "C", "%", "Fmaj7", "Fm6", "Bm7b5_E7#9#5"]);
});

test("il riempimento dopo il ritornello non è una battuta", () => {
  const { bars } = parseMusic("{C |N1D }XyQXyQ LZN2E Z");
  assert.deepEqual(bars.map((b) => b.chords[0]), ["C", "D", "E"]);
  assert.equal(bars[1].close, ":|");
});

test("irealbook in chiaro: brano completo", () => {
  const { songs } = first(`Mine=Rossi Mario=Medium Swing=A-=n=${MUSIC.replace("|h|", "|F-6 |")}`);
  assert.equal(songs[0].name, "Mine (Rossi Mario)");
  const { settings } = songs[0];
  assert.equal(settings.beatStyle, "swing");
  assert.equal(settings.endChord, "Am");
  const model = parseChart(settings.chart);
  assert.deepEqual(model.errors, []);
  assert.deepEqual(model.sections.map((s) => s.label), ["A", "B"]);
  assert.match(settings.chart, /^\[A\] \|: Cmaj7 \| Am7 \| Dm7 G7 \|1\. Cmaj7\s+\| A7b9 :\|2\./);
  assert.equal(played(settings.chart).length, 13);
});

// l'offuscamento a blocchi è l'inverso di sé stesso: serve per costruire un brano irealb di prova
test("irealb offuscato, playlist e compositore sconosciuto", () => {
  const music = "{*AT34C^7 XyQ|F^7 XyQ|G7sus XyQ|C^7 XyQ|D-7 G7 |C6 XyQ|E-7 A7 |D-9 XyQ}";
  const scrambled = unscramble(music);
  assert.notEqual(scrambled, music);
  const song = (title, composer) => `${title}=${composer}==Waltz=F==1r34LbKcu7${scrambled}==0=3`;
  const { songs } = parseIReal(link("irealb", `${song("One", "Bianchi")}===${song("Two", "Unknown")}===My list`));
  assert.deepEqual(songs.map((s) => s.name), ["One (Bianchi)", "Two"]);
  const { settings } = songs[1];
  assert.equal(settings.beatStyle, "waltz");
  assert.equal(settings.timeSignature, "3/4");
  assert.equal(settings.bpm, "90");
  assert.equal(settings.endChord, "F");
  assert.equal(parseChord(parseChart(settings.chart).sections[0].bars[0].chords[0].sym).symbol, "Cmaj7");
});

test("W, ripetizione di due battute e testo non valido", () => {
  const { bars } = parseMusic("[C |W/E |D |r|XyQ|G Z");
  assert.deepEqual(bars.map((b) => b.chords[0] ?? "%"), ["C", "C/E", "D", "%", "%", "G"]);
  assert.deepEqual(played(first("X=Y=Swing=C=n=[T44C |W/E |D |r|XyQ|G Z").songs[0].settings.chart),
    ["C", "C/E", "D", "%", "%", "G"]);
  const { songs } = first("X=Y=Swing=Cb=n=[T44Cb^7 |Fb7/Cb Z");
  assert.equal(parseChart(songs[0].settings.chart).sections[0].bars.map((b) => b.chords[0].sym).join(" "), "Bmaj7 E7/B");
  assert.equal(songs[0].settings.endChord, "B");
  assert.throws(() => parseIReal("<html>niente</html>"), /No iReal/);
});

test("Segno, Coda, D.S., N.C. e cambi di metro si importano e si svolgono", () => {
  const { songs, warnings } = first("X=Y=Swing=C=n=*A[T44C |S F |G Q|A- <D.S. al Coda>|*BQC |n |T34D |E Z");
  const model = parseChart(songs[0].settings.chart);
  assert.deepEqual(model.errors, []);
  assert.deepEqual(played(songs[0].settings.chart), ["C", "F", "G", "Am", "F", "G", "C", "N.C.", "D", "E"]);
  assert.equal(model.sections[1].bars.find((b) => b.meter)?.meter, "3/4");
  assert.deepEqual(warnings, []);
});

test("un salto che non si risolve lascia un avviso", () => {
  const { warnings } = first("X=Y=Swing=C=n=[T44C |F <D.S. al Coda>|G Z");
  assert.ok(warnings.some((w) => /Segno/.test(w)));
});

test("export irealbook e ritorno", () => {
  const settings = { chart: MUSIC_CHART, beatStyle: "swing", endChord: "C", timeSignature: "4/4" };
  const text = exportIReal({ name: "Giro", ...settings });
  assert.match(text, /^irealbook:\/\//);
  const { songs } = parseIReal(text);
  assert.equal(songs[0].name, "Giro");
  assert.deepEqual(played(songs[0].settings.chart), played(MUSIC_CHART));
});
