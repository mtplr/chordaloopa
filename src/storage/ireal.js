// Import dei chart di iReal Pro, link irealb:// e irealbook:// (puro).
// Il de-offuscamento segue pianosnake/ireal-reader (MIT, Florin Alexandrescu), a sua volta
// basato sulle indicazioni di ironss/accompaniser.
import { getStyle } from "../styles/index.js";

const MUSIC_PREFIX = "1r34LbKcu7";
const MAX_SECTIONS = 32;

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

/** Dal testo di un brano alla sequenza di battute, con ripetizioni e finali già svolti. */
export function parseMusic(music, warnings = new Set()) {
  const text = music.replace(/XyQ/g, "   ").replace(/Kcl/g, "| x ").replace(/LZ/g, " |");
  const bars = [];
  let meter = null;
  let chords = [];
  let cells = 0; // spazi: distinguono una battuta vuota da due barre accostate
  let section = null;
  let repeat = { start: 0, firstEnding: null, times: 2 };
  let skipEmpty = 0; // battute vuote già coperte da una ripetizione

  const lastChord = () => bars.findLast((bar) => bar.chords.length)?.chords.at(-1);
  const push = (list) => {
    bars.push({ chords: list, section });
    section = null;
  };
  const close = (barline) => {
    if (chords.length) push(chords);
    else if (skipEmpty) skipEmpty -= 1;
    else if (cells >= 2 && barline === "|" && bars.length) push([lastChord()].filter(Boolean));
    chords = [];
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
      const next = time === "12" ? "12/8" : `${time[0]}/${time[1]}`;
      if (meter && meter !== next) warnings.add("time signature changes ignored");
      meter ??= next;
    } else if (ending) {
      if (ending === "1") repeat.firstEnding = bars.length;
    } else if (comment) {
      const times = comment.match(/(\d+)x/);
      if (times) repeat.times = Math.min(16, Number(times[1]));
      if (/d\.[cs]\.|coda|fine/i.test(comment)) warnings.add("D.C./D.S./coda jumps ignored");
    } else if (symbol === "x") {
      const previous = bars.at(-1);
      if (previous) push([...previous.chords]);
      skipEmpty = 1;
    } else if (symbol === "r") {
      bars.slice(-2).forEach((previous) => push([...previous.chords]));
      cells = 0;
      skipEmpty = 2;
    } else if (symbol === "n") warnings.add("N.C. bars keep the previous chord");
    else if (symbol) warnings.add("D.C./D.S./coda jumps ignored");
    else if (bar) {
      close(bar === "{" || bar === "[" ? bar : "|");
      // dopo "}" gli spazi prima del finale successivo sono solo impaginazione
      skipEmpty = bar === "}" ? 1 : "{[".includes(bar) ? 0 : skipEmpty;
      if (bar === "{") repeat = { start: bars.length, firstEnding: null, times: 2 };
      if (bar === "}") {
        const body = bars.slice(repeat.start, repeat.firstEnding ?? bars.length);
        for (let i = 1; i < repeat.times; i += 1) body.forEach((b) => bars.push({ ...b, chords: [...b.chords] }));
        repeat.times = 2;
      }
    }
  }
  close("|");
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

/** Raggruppa le battute in sezioni; sezioni uguali e consecutive diventano ripetizioni. */
function toSections(bars) {
  const groups = [];
  bars.forEach((bar) => {
    if (!groups.length || bar.section) {
      const name = { i: "Intro", v: "Verse" }[bar.section] ?? bar.section ?? "A";
      groups.push({ name, bars: [] });
    }
    groups.at(-1).bars.push(bar.chords.join("_"));
  });
  const sections = [];
  groups.forEach((group) => {
    const progression = `| ${group.bars.join(" | ")} |`;
    const previous = sections.at(-1);
    if (previous && previous.name === group.name && previous.progression === progression && previous.repeat < 16) {
      previous.repeat += 1;
    } else sections.push({ name: group.name, progression, repeat: 1, intensity: 3, fill: true });
  });
  if (sections.length > MAX_SECTIONS) {
    const extra = sections.splice(MAX_SECTIONS - 1);
    const progression = extra.flatMap((s) => Array(s.repeat).fill(s.progression.slice(1))).join("");
    sections.push({ ...extra[0], repeat: 1, progression: `|${progression}` });
  }
  return sections;
}

function toSong({ title, composer, style, key, music, compStyle = "", bpm }, warnings) {
  const { bars, meter } = parseMusic(music, warnings);
  const filled = bars.filter((bar) => bar.chords.length)
    .map((bar) => ({ ...bar, chords: bar.chords.map((chord) => convertChord(chord, warnings)) }));
  if (!filled.length) return null;
  const sections = toSections(filled);
  const beatStyle = appStyle(`${compStyle} ${style}`, meter);
  const tempo = Number(bpm) > 0 ? Math.min(260, Math.max(40, Math.round(Number(bpm)))) : getStyle(beatStyle).tempo;
  const tonic = String(key).match(/^[A-G][b#]?/)?.[0];
  const simple = sections.length === 1 && sections[0].repeat === 1;
  return {
    name: composer && composer !== "Unknown" ? `${title} (${composer})` : title,
    // da fondere con le impostazioni correnti, come i brani inclusi
    settings: {
      chordLength: "1m", intensity: "3", tempoChange: "", modalContext: "",
      instrument: "auto", bassSound: "auto", kit: "auto",
      progression: sections[0].progression,
      sections: simple ? [] : sections,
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
