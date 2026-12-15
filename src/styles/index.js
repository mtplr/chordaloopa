// Libreria degli stili (solo dati).
//
// Ogni stringa descrive una battuta nel metro dello stile, divisa in `grid` passi uguali.
//   batteria:  x = forte, o = medio, g = ghost, . = pausa
//   basso:     R fondamentale, 3 terza, 5 quinta, 7 settima, 8 ottava, - prolunga, . pausa
//   comping:   x = accordo, D/U = pennata giù/su, - prolunga, . pausa
// swing: "triplet" sposta la terzina, "8n"/"16n" ritarda gli ottavi/sedicesimi in levare.

export const STYLES = [
  {
    id: "rock", name: "Rock", meter: "4/4", grid: 16, tempo: 100,
    kit: "acoustic", bass: "finger", comp: "piano",
    drums: {
      A: { kick: "x.....o.x.......", snare: "....x.......x...", hihat: "x.o.x.o.x.o.x.o." },
      B: { kick: "x.....o.x.o.....", snare: "....x.......x...", openhat: "x.o.x.o.x.o.x.o." },
      fill: { kick: "x.......x.......", snare: "....x.......x.x.", tomhi: "........x.x.....", tomlow: "..............xx", hihat: "x.o.x.o........." },
    },
    bassLine: "R.R.R.R.R.R.R.R.",
    compLine: "x-------x-------",
  },
  {
    id: "pop", name: "Pop", meter: "4/4", grid: 16, tempo: 95,
    kit: "acoustic", bass: "finger", comp: "piano",
    drums: {
      A: { kick: "x.......x..o....", snare: "....x.......x...", hihat: "x.o.x.o.x.o.x...", openhat: "..............o." },
      B: { kick: "x.....o.x..o....", snare: "....x.......x..g", hihat: "xgogxgogxgogxgog" },
      fill: { kick: "x.......x.......", snare: "....x.......xxxx", hihat: "x.o.x.o.x.o.....", tomhi: "..........x.x..." },
    },
    bassLine: "R-----R.R---5-8.",
    compLine: "x---x---x---x---",
  },
  {
    id: "funk", name: "Funk", meter: "4/4", grid: 16, tempo: 100, swing: "16n",
    kit: "acoustic", bass: "finger", comp: "epiano",
    drums: {
      A: { kick: "x.x.......x..o..", snare: "....x..g.g..x..g", hihat: "xoxoxoxoxoxoxoxo" },
      B: { kick: "x.x....o..xx....", snare: "....x..g.g..x.g.", hihat: "xoxoxoxoxoxo..xo", openhat: "............x..." },
      fill: { kick: "x.x.....x.......", snare: "....x...x.xxx.xx", tomlow: "...............x", hihat: "xoxoxoxo........" },
    },
    bassLine: "R..R..8...R.5.7.",
    compLine: "..x..x.x..x...x.",
  },
  {
    id: "disco", name: "Disco", meter: "4/4", grid: 16, tempo: 120,
    kit: "acoustic", bass: "finger", comp: "epiano",
    drums: {
      A: { kick: "x...x...x...x...", snare: "....x.......x...", hihat: "x...x...x...x...", openhat: "..o...o...o...o." },
      B: { kick: "x...x...x...x...", clap: "....x.......x...", hihat: "xg.gxg.gxg.gxg.g", openhat: "..o...o...o...o." },
      fill: { kick: "x...x...x...x...", snare: "....x...x.x.xxxx", openhat: "..o...o........." },
    },
    bassLine: "R.8.R.8.R.8.R.8.",
    compLine: "..x...x...x...x.",
  },
  {
    id: "shuffle", name: "Blues Shuffle", meter: "4/4", grid: 12, tempo: 105, swing: "triplet",
    kit: "acoustic", bass: "finger", comp: "organ",
    drums: {
      A: { kick: "x.....x.....", snare: "...x.....x..", ride: "x.ox.ox.ox.o" },
      B: { kick: "x....ox.....", snare: "...x.....x.g", ride: "x.ox.ox.ox.o" },
      fill: { kick: "x.....x.....", snare: "...x..xxxxxx", ride: "x.ox.o......" },
    },
    bassLine: "R.33.55.66.5",
    compLine: "..x..x..x..x",
  },
  {
    id: "swing", name: "Jazz Swing", meter: "4/4", grid: 12, tempo: 130, swing: "triplet",
    kit: "acoustic", bass: "upright", comp: "piano",
    drums: {
      A: { ride: "o..x.oo..x.o", hhpedal: "...x.....x..", kick: "g..g..g..g.." },
      B: { ride: "o..x.oo..x.o", hhpedal: "...x.....x..", snare: ".....g.....g", kick: "g..g..g..g.." },
      fill: { ride: "o..x.o......", hhpedal: "...x........", snare: "......g.ogox", kick: "g..g......x." },
    },
    bass_mode: "walking",
    compLine: "x----x......",
  },
  {
    id: "ballad", name: "Jazz Ballad", meter: "4/4", grid: 12, tempo: 70, swing: "triplet",
    kit: "acoustic", bass: "upright", comp: "piano",
    drums: {
      A: { ride: "g..o.gg..o.g", hhpedal: "...o.....o..", rim: ".........g..", kick: "g.....g....." },
      B: { ride: "g..o.gg..o.g", hhpedal: "...o.....o..", rim: "...g.....g..", kick: "g.....g....." },
      fill: { ride: "g..o.g......", hhpedal: "...o........", tomlow: "........g.go" },
    },
    bassLine: "R-----5-----",
    compLine: "x-----x--x--",
  },
  {
    id: "bossa", name: "Bossa Nova", meter: "4/4", grid: 16, tempo: 130,
    kit: "acoustic", bass: "upright", comp: "guitar",
    drums: {
      A: { rim: "x..x..x...x..x..", hihat: "oooooooooooooooo", kick: "x..ox..ox..ox..o" },
      B: { rim: "x..x..x...x..x..", ride: "o.o.o.o.o.o.o.o.", kick: "x..ox..ox..ox..o" },
      fill: { rim: "x..x..x.x.x.x...", tomlow: "............o.oo", kick: "x..ox..ox..o...." },
    },
    bassLine: "R-----.5R-----.5",
    compLine: "x..x..x...x..x..",
  },
  {
    id: "samba", name: "Samba", meter: "4/4", grid: 16, tempo: 100,
    kit: "acoustic", bass: "finger", comp: "guitar",
    drums: {
      A: { kick: "x..ox..ox..ox..o", rim: "x.x..x.xx.x..x.x", shaker: "xgoxxgoxxgoxxgox" },
      B: { kick: "x..ox..ox..ox..o", rim: "x.x..x.xx.x..x.x", shaker: "xgoxxgoxxgoxxgox", tomlow: "....o.......o..." },
      fill: { kick: "x..ox..ox..ox...", tomhi: "x.xx.x..........", tomlow: "........x.xx.xxx" },
    },
    bassLine: "R...5--.R...5--.",
    compLine: "x.x..x.x..x.x.x.",
  },
  {
    id: "reggae", name: "Reggae One Drop", meter: "4/4", grid: 16, tempo: 78, swing: "16n",
    kit: "acoustic", bass: "finger", comp: "organ",
    drums: {
      A: { kick: "........x.......", rim: "........x.......", hihat: "o.x.o.x.o.x.o.x." },
      B: { kick: "........x.......", rim: "........x.....g.", hihat: "o.x.o.x.o.x.oxxx" },
      fill: { kick: "........x.......", snare: "............x...", tomhi: "..........xx....", tomlow: "..............xx", hihat: "o.x.o.x.o......." },
    },
    bassLine: "....R.R.5---..3.",
    compLine: "....x.......x...",
  },
  {
    id: "hiphop", name: "Hip-Hop / Lo-fi", meter: "4/4", grid: 16, tempo: 82, swing: "16n",
    kit: "electronic", bass: "synth", comp: "epiano",
    drums: {
      A: { kick: "x......x..x.....", snare: "....x.......x...", hihat: "x.o.x.o.x.o.x.o." },
      B: { kick: "x.x....x..x..x..", clap: "....x.......x...", hihat: "x.o.x.o.x.o.xgog" },
      fill: { kick: "x......x..x...x.", snare: "....x.......x.xx", hihat: "x.o.x.o.x......." },
    },
    bassLine: "R------R..R---5.",
    compLine: "x------x-----x--",
  },
  {
    id: "country", name: "Country Train", meter: "4/4", grid: 16, tempo: 110,
    kit: "acoustic", bass: "upright", comp: "guitar",
    drums: {
      A: { kick: "x...x...x...x...", snare: "ggxgggxgggxgggxg" },
      B: { kick: "x...x...x...x...", snare: "ggxgggxgggxgggxg", tambourine: "....x.......x..." },
      fill: { kick: "x...x...x...x...", snare: "ggxgggxgxxxxxxxx" },
    },
    bassLine: "R---....5---....",
    compLine: "....D.U.....D.U.",
  },
  {
    id: "son", name: "Latin Son", meter: "4/4", grid: 16, tempo: 105,
    kit: "acoustic", bass: "finger", comp: "piano",
    drums: {
      A: { rim: "x..x..x...x.x...", bell: "x...x.x.x...x.x.", shaker: "xoxoxoxoxoxoxoxo", tomlow: "......o.......oo" },
      B: { rim: "x..x..x...x.x...", bell: "x.xxx.x.x.xxx.x.", shaker: "xoxoxoxoxoxoxoxo", tomlow: "......o.......oo", kick: "......x.......x." },
      fill: { rim: "x..x..x.........", tomhi: "........x.xx....", tomlow: "............x.xx" },
    },
    bassLine: "......5---..R---",
    compLine: "x.x..x.x.x.x.x.x",
  },
  {
    id: "waltz", name: "Waltz", meter: "3/4", grid: 12, tempo: 90,
    kit: "acoustic", bass: "upright", comp: "piano",
    drums: {
      A: { kick: "x...........", hhpedal: "....o...o...", ride: "o...o...o..." },
      B: { kick: "x...........", rim: "....o...o...", ride: "o...o..oo..." },
      fill: { kick: "x...........", snare: "....o...oooo", hhpedal: "....o......." },
    },
    bassLine: "R-----------",
    compLine: "....x...x...",
  },
  {
    id: "slow68", name: "Slow 6/8", meter: "6/8", grid: 6, tempo: 60,
    kit: "acoustic", bass: "finger", comp: "piano",
    drums: {
      A: { kick: "x.....", snare: "...x..", hihat: "xooxoo" },
      B: { kick: "x....o", snare: "...x..", ride: "xooxoo" },
      fill: { kick: "x.....", snare: "...x..", tomhi: "....x.", tomlow: ".....x", hihat: "xoo..." },
    },
    bassLine: "R--5--",
    compLine: "xxxxxx",
  },
  {
    id: "rnb", name: "R&B", meter: "4/4", grid: 16, tempo: 82, swing: "16n",
    kit: "acoustic", bass: "finger", comp: "epiano",
    drums: {
      A: { kick: "x.....g...x.g...", snare: "....x.......x..g", hihat: "x.xgx.xgx.xgx.xg" },
      B: { kick: "x.....g..gx.....", snare: "....x..g....x..g", hihat: "xgxgxgxgxgxgxgxg", openhat: "..............o." },
      fill: { kick: "x.....g.........", snare: "....x...x.x.xxxx", hihat: "x.xgx.xg........" },
    },
    bassLine: "R..R....R.5.R...",
    compLine: "x.....x...x.....",
  },
  {
    id: "even8", name: "Even 8ths", meter: "4/4", grid: 8, tempo: 110,
    kit: "acoustic", bass: "finger", comp: "piano",
    drums: {
      A: { kick: "x...x...", snare: "..x...x.", hihat: "xxxxxxxx" },
      B: { kick: "x..xx...", snare: "..x...x.", ride: "xxxxxxxx" },
      fill: { kick: "x...x...", snare: "..x.x.xx", tomhi: "......x.", hihat: "xxxx...." },
    },
    bassLine: "R.R.R.R.",
    compLine: "x-x-x-x-",
  },
  {
    id: "even16", name: "Even 16ths", meter: "4/4", grid: 16, tempo: 100,
    kit: "acoustic", bass: "finger", comp: "epiano",
    drums: {
      A: { kick: "x.....x...x.....", snare: "....x.......x...", hihat: "xgogxgogxgogxgog" },
      B: { kick: "x...x.x...x...x.", snare: "....x.......x..g", hihat: "xgogxgogxgogxgog", openhat: "..o...........o." },
      fill: { kick: "x.....x.........", snare: "....x...x.x.xxxx", hihat: "xgogxgog........" },
    },
    bassLine: "R..R..R...R.R...",
    compLine: "x..x..x...x..x..",
  },
  {
    id: "rock128", name: "Rock 12/8", meter: "12/8", grid: 12, tempo: 64,
    kit: "acoustic", bass: "finger", comp: "organ",
    drums: {
      A: { kick: "x.....x.....", snare: "...x.....x..", hihat: "xoxxoxxoxxox" },
      B: { kick: "x.....x...x.", snare: "...x.....x..", ride: "xoxxoxxoxxox" },
      fill: { kick: "x.....x.....", snare: "...x..xxxxxx", tomhi: ".........x..", hihat: "xoxxox......" },
    },
    bassLine: "R..R..R..R..",
    compLine: "x..x..x..x..",
  },
  {
    id: "balladdt", name: "Ballad Double Time", meter: "4/4", grid: 12, tempo: 140, swing: "triplet",
    kit: "acoustic", bass: "upright", comp: "piano",
    drums: {
      A: { ride: "o.oo.oo.oo.o", hhpedal: "...x.....x..", snare: "......g.....", kick: "g.....g....." },
      B: { ride: "o.oo.oo.oo.o", hhpedal: "...x.....x..", snare: "...g..g..g..", kick: "g..g..g....." },
      fill: { ride: "o.oo.o......", hhpedal: "...x........", snare: "......g.ogox", kick: "g.....g....x" },
    },
    bass_mode: "walking",
    compLine: "x-----x-----",
  },
  {
    id: "metronome", name: "Metronome", meter: null, grid: null, tempo: 90,
    kit: "electronic", bass: "synth", comp: "piano",
    drums: null,
    bassLine: null,
    compLine: null,
  },
];

let customStyles = [];

export function registerCustomStyles(styles) {
  customStyles = styles;
}

/** Gruppi per il menu degli stili. */
export const STYLE_GROUPS = [
  ["Pop / Rock", ["rock", "pop", "even8", "even16", "rnb", "rock128", "country"]],
  ["Funk / Dance", ["funk", "disco", "hiphop"]],
  ["Jazz / Blues", ["swing", "ballad", "balladdt", "shuffle"]],
  ["Latin", ["bossa", "samba", "son"]],
  ["Other", ["reggae", "waltz", "slow68", "metronome"]],
];

export const allStyles = () => [...STYLES, ...customStyles];
export const getStyle = (id) => allStyles().find((style) => style.id === id) || STYLES[0];

/** "auto" = il suono previsto dallo stile. */
export function resolveInstruments(styleId, { instrument = "auto", bassSound = "auto", kit = "auto" } = {}) {
  const style = getStyle(styleId);
  return {
    comp: instrument === "auto" ? style.comp : instrument,
    bass: bassSound === "auto" ? style.bass : bassSound,
    kit: kit === "auto" ? style.kit : kit,
  };
}
