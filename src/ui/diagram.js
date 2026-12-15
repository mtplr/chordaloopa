// Pianoforte e chitarra per l'accordo in corso.
import { getChordTones, parseChord } from "../theory/chords.js";
import { guitarShape } from "../theory/fretboard.js";

const NS = "http://www.w3.org/2000/svg";
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK = { 1: 0.65, 3: 1.65, 6: 3.65, 8: 4.65, 10: 5.65 }; // semitono → posizione in tasti bianchi

function svg(tag, attributes = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  node.append(...children);
  return node;
}

const color = (degree) => (/^b?3$/.test(degree) ? "var(--third)" : /^[b#]?5$/.test(degree) ? "var(--fifth)" : degree === "1" ? "var(--accent)" : "#9be28a");

function piano(chord, degrees) {
  const first = 48; // C3
  const whites = 15; // fino a C5
  const width = 22;
  const picture = svg("svg", { viewBox: `0 0 ${whites * width} 92`, class: "piano", role: "img", "aria-label": "Piano" });
  const byPitch = new Map();
  chord.notes.forEach((note, i) => byPitch.set(note, degrees[i]));
  const paint = (midi) => (byPitch.has(midi) ? color(byPitch.get(midi)) : null);
  for (let w = 0; w < whites; w += 1) {
    const octave = Math.floor(w / 7);
    const midi = first + octave * 12 + WHITE[w % 7];
    picture.append(svg("rect", { x: w * width, y: 0, width: width - 1, height: 90, rx: 3, fill: paint(midi) ?? "#f4f6fa", stroke: "#222" }));
  }
  for (let octave = 0; octave < 3; octave += 1) {
    Object.entries(BLACK).forEach(([semitone, position]) => {
      const x = (octave * 7 + position) * width;
      const midi = first + octave * 12 + Number(semitone);
      if (x + 14 > whites * width) return;
      picture.append(svg("rect", { x, y: 0, width: 14, height: 56, rx: 2, fill: paint(midi) ?? "#1b1f2a", stroke: "#000" }));
    });
  }
  return picture;
}

function guitar(shape) {
  const frets = 5;
  const picture = svg("svg", { viewBox: "0 0 120 130", class: "guitar", role: "img", "aria-label": "Guitar" });
  const left = 20;
  const top = 26;
  const gap = 16;
  const row = 17;
  const start = Math.max(1, shape.base || 1);
  for (let s = 0; s < 6; s += 1) picture.append(svg("line", { x1: left + s * gap, y1: top, x2: left + s * gap, y2: top + frets * row, stroke: "#c9d3e6", "stroke-width": 1 }));
  for (let f = 0; f <= frets; f += 1) {
    picture.append(svg("line", { x1: left, y1: top + f * row, x2: left + 5 * gap, y2: top + f * row, stroke: "#c9d3e6", "stroke-width": f === 0 && start === 1 ? 4 : 1 }));
  }
  if (start > 1) picture.append(svg("text", { x: 2, y: top + row * 0.7, fill: "#c9d3e6", "font-size": 11 }, [`${start}fr`]));
  shape.frets.forEach((fret, s) => {
    const x = left + s * gap;
    if (fret === null) picture.append(svg("text", { x: x - 4, y: top - 8, fill: "#c9d3e6", "font-size": 12 }, ["×"]));
    else if (fret === 0) picture.append(svg("circle", { cx: x, cy: top - 11, r: 4, fill: "none", stroke: "#c9d3e6" }));
    else picture.append(svg("circle", { cx: x, cy: top + (fret - start + 0.5) * row, r: 6, fill: "var(--accent)" }));
  });
  return picture;
}

export function initDiagram(container) {
  let last = "";
  return {
    /** Mostra l'accordo; senza accordo spiega cosa fare. */
    update(symbol) {
      if (container.hidden) return;
      if (symbol === last) return;
      last = symbol ?? "";
      if (!symbol) {
        container.replaceChildren(Object.assign(document.createElement("p"), { className: "hint", textContent: "Press Play, or select a bar in Edit mode, to see the chord here." }));
        return;
      }
      try {
        const chord = parseChord(symbol);
        const tones = getChordTones(chord);
        const title = document.createElement("strong");
        title.textContent = `${symbol} · ${tones.map((tone) => tone.name).join(" ")}`;
        const shape = guitarShape(symbol);
        const row = document.createElement("div");
        row.className = "diagram-row";
        row.append(piano(chord, tones.map((tone) => tone.degree)));
        if (shape) row.append(guitar(shape));
        container.replaceChildren(title, row);
      } catch (_error) {
        container.replaceChildren(Object.assign(document.createElement("p"), { className: "hint", textContent: `No diagram for “${symbol}”.` }));
      }
    },
    show(visible) {
      container.hidden = !visible;
      last = "\u0000"; // forza il ridisegno alla prossima chiamata
    },
  };
}
