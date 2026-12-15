// Import dei chart di iReal Pro, link irealb:// e irealbook:// (puro).
// Il de-offuscamento segue pianosnake/ireal-reader (MIT, Florin Alexandrescu), a sua volta
// basato sulle indicazioni di ironss/accompaniser.
import { getStyle } from "../styles/index.js";
import { blankBar, blankSection } from "../chart/model.js";
import { parseChart } from "../chart/parse.js";
import { serializeChart } from "../chart/serialize.js";
import { unrollChart } from "../chart/unroll.js";

const MUSIC_PREFIX = "1r34LbKcu7";

// qualità del protocollo ufficiale iReal → sigla che il parser dell'app legge giusta
export const QUALITIES = {
  "": "", 5: "no3", 2: "sus2", add9: "add9", "+": "aug", o: "dim", h: "m7b5", sus: "sus", "^": "maj7", "-": "m",
  "^7": "maj7", "-7": "m7", 7: "7", "7sus": "7sus", h7: "m7b5", o7: "dim7", "^9": "maj9", "^13": "maj13",
  6: "6", 69: "69", "^7#11": "maj7#11", "^9#11": "maj9#11", "^7#5": "maj7#5", "-6": "m6", "-69": "m69",
  "-^7": "mmaj7", "-^9": "mmaj9", "-9": "m9", "-11": "m11", "-7b5": "m7b5", h9: "m7b5add9", "-b6": "m#5",
  "-#5": "m#5", 9: "9", "7b9": "7b9", "7#9": "7#9", "7#11": "7#11", "7b5": "7b5", "7#5": "7#5",
  "9#11": "9#11", "9b5": "9b5", "9#5": "9#5", "7b13": "7b13", "7#9#5": "7#9#5", "7#9b5": "7#9b5",
  "7#9#11": "7#9#11", "7b9#11": "7b9#11", "7b9b5": "7b9b5", "7b9#5": "7b9#5", "7b9#9": "7b9#9",
  "7b9b13": "7b9b13", "7alt": "7#9#5", 13: "13", "13#11": "13#11", "13b9": "13b9", "13#9": "13#9",
  "7b9sus": "7susb9", "7susadd3": "7sus", "9sus": "7sus9", "13sus": "7sus13", "7b13sus": "7susb13", 11: "11",
  min13: "m13", "min^11": "mmaj11", "min^13": "mmaj13", "maj13#11": "maj13#11", maj7b5: "maj7b5",
  "maj7#9": "maj7#9", min7b6: "m7#5", min9b6: "m9#5", "maj(add4)": "add11", "min(add4)": "madd11",
  "7(add13)": "7add13",
  // fuori dalla tabella ufficiale, ma presenti nelle playlist vere
  "o^7": "mmaj7b5", "-add9": "madd9",
};

// iReal usa anche Cb, Fb, E#, B#: l'app li legge come le note equivalenti
const ENHARMONIC = { Cb: "B", Fb: "E", "E#": "F", "B#": "C" };

function unscrambleBlock(block) {
  const chars = block.split("");
  const swap = (from, to) => {
    for (let i = from; i < to; i += 1) {
      chars[49 - i] = block[i];
      chars[i] = block[49 - i];
    }
  };
  swap(0, 5);
  swap(10, 24);
  return chars.join("");
}

export function unscramble(text) {
  let rest = text;
  let result = "";
  while (rest.length > 50) {
    const block = rest.slice(0, 50);
    rest = rest.slice(50);
    result += rest.length < 2 ? block : unscrambleBlock(block);
  }
  return result + rest;
}

const TOKEN = new RegExp([
  "(?<comment><[^>]*>)",
  "\\*(?<section>\\w)",
  "T(?<meter>\\d\\d)",
  "N(?<ending>\\d)",
  "(?<alternate>\\([^)]*\\))",
  "(?<chord>(?:[A-G][b#]?|W)(?:sus|add\\d+|alt|maj|min|\\(add\\d+\\)|[\\^\\-+oh#b0-9])*(?:\\/[A-G][b#]?)?)",
  "(?<bar>[|\\[\\]{}Z])",
  "(?<mark>[xrnSQ])",
  "(?<skip>.)",
].join("|"), "gs");

/**
 * Dal testo di un brano alle battute, con ritornelli, volte e salti come strutture (non espansi).
 * Ogni battuta ha il formato delle battute della chart, con gli accordi ancora in notazione iReal.
 */
export function parseMusic(music, warnings = new Set()) {
  const text = music.replace(/XyQ/g, "   ").replace(/Kcl/g, "| x ").replace(/LZ/g, " |");
  const bars = [];
  let meter = null;
  let chords = [];
  let marks = [];
  let cells = 0; // spazi: distinguono una battuta vuota da due barre accostate
  let section = null;
  let next = { repeatStart: false, volta: null, meter: null }; // proprietà della prossima battuta
  let repeatTimes = 2;
  let codaSeen = 0;
  let skipEmpty = 0; // battute vuote già coperte da una ripetizione

  const lastChord = () => bars.findLast((bar) => bar.chords.length && !bar.rep)?.chords.findLast((c) => c !== "N.C.");
  const makeBar = (extra) => {
    const bar = {
      chords, rep: 0, section, repeatStart: next.repeatStart, close: "|", times: 2,
      volta: next.volta, voltaStart: next.volta != null, marks, meter: next.meter, ...extra,
    };
    section = null;
    next = { repeatStart: false, volta: null, meter: null };
    chords = [];
    marks = [];
    return bar;
  };
  const push = (extra) => bars.push(makeBar(extra));
  /** Un segno di fine battuta scritto dopo la barra appartiene alla battuta che precede. */
  const markEnd = (mark) => {
    if (chords.length || !bars.length) marks.push(mark);
    else bars.at(-1).marks.push(mark);
  };
  const closing = { "}": ":|", "]": "||", Z: "|]" };
  const close = (kind) => {
    if (chords.length) push({ close: closing[kind] ?? "|", times: repeatTimes });
    else if (skipEmpty) skipEmpty -= 1;
    else if (cells >= 2 && kind === "|" && bars.length) {
      const again = lastChord();
      if (again) {
        chords = [again];
        push({});
      }
    }
    if (!chords.length) {
      // la barra segue una battuta già emessa: ne cambia la chiusura
      const last = bars.at(-1);
      if (last && kind === "}") {
        last.close = ":|";
        last.times = repeatTimes;
      } else if (last && closing[kind] && last.close === "|") last.close = closing[kind];
      else if (last && kind === "[" && last.close === "|") last.close = "||";
    }
    cells = 0;
  };

  for (const match of text.matchAll(TOKEN)) {
    const { comment, section: mark, meter: time, ending, chord, bar, mark: symbol, skip } = match.groups;
    if (chord) {
      let name = chord;
      if (chord.startsWith("W")) {
        // "W/G": l'accordo precedente con un altro basso
        const previous = chords.at(-1) ?? lastChord();
        if (!previous) continue;
        name = `${previous.split("/")[0]}${chord.slice(1)}`;
      }
      chords.push(name);
      skipEmpty = 0;
    } else if (skip === " ") cells += 1;
    else if (mark) section = mark;
    else if (time) {
      const value = time === "12" ? "12/8" : `${time[0]}/${time[1]}`;
      if (!meter) meter = value;
      else if (meter !== value) {
        next.meter = value;
        meter = value;
      }
    } else if (ending) next.volta = Number(ending);
    else if (comment) {
      const times = comment.match(/(\d+)x/);
      if (times) repeatTimes = Math.min(16, Number(times[1]));
      const jump = comment.match(/d\.([cs])\.(?:\s*al\s*(fine|coda))?/i);
      if (jump) markEnd(`d${jump[1].toLowerCase()}${jump[2] ? jump[2].toLowerCase() : ""}`);
      else if (/\bfine\b/i.test(comment)) markEnd("fine");
      else if (/\bcoda\b/i.test(comment)) marks.push("coda");
    } else if (symbol === "x") {
      const previous = bars.at(-1);
      if (previous) push({ rep: 1, chords: [] });
      skipEmpty = 1;
    } else if (symbol === "r") {
      if (bars.length >= 2) {
        push({ rep: 2, repFirst: true, chords: [] });
        push({ rep: 2, repFirst: false, chords: [] });
      }
      cells = 0;
      skipEmpty = 2;
    } else if (symbol === "n") {
      chords.push("N.C.");
      skipEmpty = 0;
    } else if (symbol === "S") marks.push("segno");
    else if (symbol === "Q") {
      // la prima Q è "To Coda" (a fine battuta), la seconda la Coda (a inizio battuta)
      if (codaSeen === 0) markEnd("tocoda");
      else marks.push("coda");
      codaSeen += 1;
    } else if (bar) {
      close(bar);
      // dopo "}" gli spazi prima del finale successivo sono solo impaginazione
      skipEmpty = bar === "}" ? 1 : "{[".includes(bar) ? 0 : skipEmpty;
      if (bar === "{") {
        next.repeatStart = true;
        repeatTimes = 2;
      }
      if (bar === "}") repeatTimes = 2;
    }
  }
  close("|");
  if (marks.length && bars.length) bars.at(-1).marks.push(...marks);
  return { bars, meter: meter ?? "4/4" };
}

function convertChord(symbol, warnings) {
  const [, root, quality, bass = ""] = symbol.match(/^([A-G][b#]?)(.*?)(\/[A-G][b#]?)?$/);
  let mapped = QUALITIES[quality];
  if (mapped === undefined) {
    warnings.add(`unknown chord quality "${quality}" simplified`);
    mapped = /^(-|min)/.test(quality) ? "m" : "";
  }
  const note = (name) => ENHARMONIC[name] ?? name;
  return `${note(root)}${mapped}${bass && `/${note(bass.slice(1))}`}`;
}

const STYLE_KEYWORDS = [
  [/ballad/, "ballad"], [/bossa/, "bossa"], [/samba/, "samba"], [/waltz/, "waltz"], [/funk/, "funk"],
  [/shuffle|blues/, "shuffle"], [/reggae/, "reggae"], [/disco/, "disco"], [/hip/, "hiphop"],
  [/country/, "country"], [/latin|salsa|cuban|\bson\b/, "son"], [/swing|jazz/, "swing"], [/pop/, "pop"],
  [/rock|even/, "rock"],
];

function appStyle(description, meter) {
  if (meter === "3/4") return "waltz";
  if (meter === "6/8" || meter === "12/8") return "slow68";
  const text = description.toLowerCase();
  return STYLE_KEYWORDS.find(([pattern]) => pattern.test(text))?.[1] ?? "swing";
}

const SECTION_NAMES = { i: "Intro", v: "Verse" };

/** Le battute lette da iReal come testo di una chart. */
function toChartText(bars, warnings) {
  const model = { sections: [], warnings: [], errors: [] };
  bars.forEach((source) => {
    if (!model.sections.length || source.section) {
      model.sections.push(blankSection(SECTION_NAMES[source.section] ?? source.section ?? "A"));
    }
    const bar = {
      ...blankBar(),
      chords: source.chords.map((symbol) => (symbol === "N.C." ? { sym: "", nc: true, beats: 1 } : { sym: convertChord(symbol, warnings), beats: 1 })),
      rep: source.rep, repFirst: Boolean(source.repFirst), repeatStart: source.repeatStart,
      close: source.close, times: source.times, volta: source.volta, voltaStart: source.voltaStart,
      marks: [...new Set(source.marks)], meter: source.meter,
    };
    model.sections.at(-1).bars.push(bar);
  });
  const text = serializeChart(model);
  unrollChart(parseChart(text)).warnings.forEach((warning) => warnings.add(warning));
  return text;
}

function toSong({ title, composer, style, key, music, compStyle = "", bpm }, warnings) {
  const { bars, meter } = parseMusic(music, warnings);
  if (!bars.some((bar) => bar.chords.length || bar.rep)) return null;
  const chart = toChartText(bars, warnings);
  const beatStyle = appStyle(`${compStyle} ${style}`, meter);
  const tempo = Number(bpm) > 0 ? Math.min(260, Math.max(40, Math.round(Number(bpm)))) : getStyle(beatStyle).tempo;
  const tonic = String(key).match(/^[A-G][b#]?/)?.[0];
  return {
    name: composer && composer !== "Unknown" ? `${title} (${composer})` : title,
    // da fondere con le impostazioni correnti, come i brani inclusi
    settings: {
      chordLength: "1m", intensity: "3", tempoChange: "", modalContext: "",
      instrument: "auto", bassSound: "auto", kit: "auto",
      chart,
      formRepeats: "2",
      beatStyle,
      bpm: String(tempo),
      timeSignature: meter,
      endChord: tonic ? `${ENHARMONIC[tonic] ?? tonic}${/-$/.test(key) ? "m" : ""}` : "",
    },
  };
}

/** Campi di ogni brano nei due formati. */
function readSongs(scheme, body) {
  if (scheme === "irealbook") {
    // protocollo ufficiale: 6 campi per brano, tutto separato da "="
    const fields = body.split("=");
    const songs = [];
    for (let i = 0; i + 5 < fields.length; i += 6) {
      const [title, composer, style, key, , music] = fields.slice(i, i + 6);
      songs.push({ title, composer, style, key, music });
    }
    return songs;
  }
  return body.split("===").flatMap((record) => {
    const fields = record.split("=");
    // il campo musica si riconosce dal prefisso: contare i campi sbaglia se uno è vuoto
    const at = fields.findIndex((field) => field.startsWith(MUSIC_PREFIX));
    if (at < 0) return [];
    const [title, composer = "", , style = "", key = ""] = fields;
    return [{
      title, composer, style, key,
      music: unscramble(fields[at].slice(MUSIC_PREFIX.length)),
      compStyle: fields[at + 1], bpm: fields[at + 2],
    }];
  });
}

function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch (_error) {
    return text.replace(/(?:%[0-9a-f]{2})+/gi, (run) => {
      try {
        return decodeURIComponent(run);
      } catch (_inner) {
        return run;
      }
    });
  }
}

/**
 * @param text la pagina HTML esportata da iReal Pro, oppure un link incollato
 * @returns {songs: [{name, settings}], warnings: [string]}
 */
export function parseIReal(text) {
  const links = [...String(text).matchAll(/(irealbook|irealb):\/\/([^"]+)/g)];
  const warnings = new Set();
  const songs = links
    .flatMap(([, scheme, body]) => readSongs(scheme, decode(body.split(/[<>]/)[0].trim())))
    .map((song) => toSong(song, warnings))
    .filter(Boolean);
  if (!songs.length) throw new Error("No iReal Pro songs found. Export the chart from iReal Pro as HTML, or paste its irealb:// link.");
  return { songs, warnings: [...warnings] };
}

// ---- export in un link irealbook:// (formato in chiaro, non offuscato)

const FROM_APP = { maj7: "^7", m7: "-7", m: "-", m7b5: "h7", dim: "o", dim7: "o7", aug: "+", maj9: "^9", m9: "-9", m6: "-6", m11: "-11", mmaj7: "-^7" };
const REVERSE = new Map(Object.entries(QUALITIES).map(([quality, mapped]) => [mapped, quality]).reverse());

function toIRealChord(symbol) {
  const [, root, quality, bass = ""] = symbol.match(/^([A-G][b#]?)(.*?)(\/[A-G][b#]?)?$/) ?? [];
  if (!root) return symbol;
  const fallback = quality.replace(/^maj/, "^").replace(/^m(?!aj)/, "-").replace(/dim/g, "o");
  return `${root}${FROM_APP[quality] ?? REVERSE.get(quality) ?? fallback}${bass}`;
}

const IREAL_STYLES = {
  swing: "Medium Swing", bossa: "Bossa Nova", ballad: "Ballad Swing", samba: "Samba", waltz: "Waltz", funk: "Funk",
  shuffle: "Blues Shuffle", reggae: "Reggae", disco: "Disco", hiphop: "Hip-Hop", country: "Country", son: "Latin",
  pop: "Pop", rock: "Rock Pop", slow68: "Slow 12/8",
};
const END_TEXT = { fine: "<Fine>", dc: "<D.C.>", dcfine: "<D.C. al Fine>", dccoda: "<D.C. al Coda>", ds: "<D.S.>", dsfine: "<D.S. al Fine>", dscoda: "<D.S. al Coda>" };
const CLOSE_TOKEN = { "|": "|", "||": "]", "|]": "Z", ":|": "}" };

/** Una chart come link irealbook:// da incollare in iReal Pro. */
export function exportIReal({ name, composer = "", chart, beatStyle = "swing", endChord = "", timeSignature = "4/4" }) {
  const model = parseChart(chart);
  if (model.errors.length) throw new Error("Fix the errors in the chart before exporting it.");
  let music = "";
  const all = model.sections.flatMap((section, si) => section.bars.map((bar, bi) => ({ bar, si, bi, section })));
  all.forEach(({ bar, si, bi, section }, index) => {
    const previous = all[index - 1]?.bar;
    if (bar.rep === 2 && !bar.repFirst) return; // il %% è già stato scritto
    if (index === 0) music += bar.repeatStart ? "{" : "[";
    else if (bar.repeatStart) music += "{";
    else if (previous && ["||", "|]"].includes(previous.close)) music += "[";
    if (bi === 0 && section.label) music += `*${(SECTION_NAMES.Intro === section.label ? "i" : SECTION_NAMES.Verse === section.label ? "v" : section.label[0]).replace(/[^A-Za-z0-9]/g, "A")}`;
    if (index === 0) music += `T${timeSignature.replace("/", "").padStart(2, "4")}`.replace(/^T(\d)(\d{2})$/, (_m, a, b) => `T${a}${b}`);
    if (bar.meter) music += `T${bar.meter.replace("/", "")}`;
    if (bar.voltaStart) music += `N${bar.volta}`;
    if (bar.marks.includes("segno")) music += "S";
    if (bar.marks.includes("coda")) music += "Q";
    if (bar.rep === 1) music += "x ";
    else if (bar.rep === 2) music += "r|XyQ";
    else music += `${bar.chords.map((chord) => (chord.nc ? "n" : toIRealChord(chord.sym))).join(" ")} `;
    if (bar.marks.includes("tocoda")) music += "Q";
    bar.marks.forEach((mark) => { if (END_TEXT[mark]) music += END_TEXT[mark]; });
    const last = index === all.length - 1;
    const closing = all[index + (bar.rep === 2 ? 1 : 0)]?.bar.close ?? bar.close;
    if (closing === ":|" && bar.times > 2) music += `<${bar.times}x>`;
    music += CLOSE_TOKEN[last && closing === "|" ? "|]" : closing];
  });
  const first = chordSymbolsOf(model)[0] ?? "C";
  const tonicSource = endChord || first;
  const tonic = tonicSource.match(/^[A-G][b#]?/)?.[0] ?? "C";
  const key = `${tonic}${/^[A-G][b#]?m(?!aj)/.test(tonicSource) ? "-" : ""}`;
  const clean = (text) => String(text).replace(/=/g, "-");
  return `irealbook://${encodeURIComponent([clean(name), clean(composer || "Unknown"), IREAL_STYLES[beatStyle] ?? "Medium Swing", key, "n", music].join("="))}`;
}

const chordSymbolsOf = (model) => model.sections.flatMap((s) => s.bars.flatMap((b) => b.chords.filter((c) => !c.nc).map((c) => c.sym)));
