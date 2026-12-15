// La griglia della chart, in stile lead sheet: sezioni, battute, ritornelli, volte, segni.
import { getChordTones, parseChord } from "../theory/chords.js";
import { describeScale, pickScale } from "../theory/scales.js";
import { chordToRoman } from "../generator/roman.js";
import { isShadow, MARK_TEXT, START_MARKS, END_MARKS } from "../chart/model.js";
import { barMeters, beatLayout } from "../chart/beats.js";
import { keyColors, keyLabel } from "./harmonysummary.js";

const PER_ROW = 4;

const GLYPHS = {
  segno: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5c-1-2.5-6-2.5-6.5.5C9 8.5 15 10.5 14.5 14.5c-.5 3-5.5 3.5-6.5 1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M18 3L6 21" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="7" cy="8" r="1.4" fill="currentColor"/><circle cx="17" cy="13" r="1.4" fill="currentColor"/></svg>',
  coda: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v20M3 12h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

function markGlyph(name) {
  const node = create("span", `bar-mark mark-${name} mark-glyph`);
  node.innerHTML = GLYPHS[name];
  node.title = MARK_TEXT[name];
  node.setAttribute("role", "img");
  node.setAttribute("aria-label", MARK_TEXT[name]);
  return node;
}

function timeSignature(meter) {
  const [top, bottom] = meter.split("/");
  const node = create("span", "time-sig");
  node.title = meter;
  node.append(create("b", "", top), create("b", "", bottom ?? "4"));
  return node;
}

function create(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

const numeralText = (numeral) => numeral.replace(/(^|\/)b(?=[IViv])/g, "$1♭").replace(/#/g, "♯");

/** Il numero romano dell'analisi armonica, colorato per funzione (T, SD, D). */
function numeralLabel(reading) {
  const node = create("span", `chord-numeral${reading.function ? ` fn-${reading.function}` : ""}`);
  node.append(create("span", "", numeralText(reading.numeral)));
  if (reading.function) node.append(create("sub", "chord-fn", reading.function));
  if (reading.resolvesTo) node.append(create("span", "resolve-mark", "→"));
  if (reading.alt) {
    node.classList.add("has-alt");
    node.append(create("sub", "chord-alt-reading", `(${numeralText(reading.alt)})`));
  }
  node.title = [reading.source, reading.key, reading.alt && `second time: ${reading.alt}`].filter(Boolean).join(" · ");
  return node;
}

const toneClass = (degree) => (/^b?3$/.test(degree) ? "tone-third" : /^[b#]?5$/.test(degree) ? "tone-fifth" : "");
const flatSharp = (text) => text.replace(/b(?=\d)/g, "♭").replace(/#(?=\d)/g, "♯");

/** Radice e qualità separate, per scrivere la qualità più piccola e, se serve, in stile iReal. */
function chordParts(symbol, style) {
  const match = symbol.match(/^([A-G][b#]?)(.*?)(?:\/([A-G][b#]?))?$/);
  if (!match) return { root: symbol, quality: "", bass: "" };
  const [, root, descriptor, bass = ""] = match;
  let quality = descriptor;
  if (style === "ireal") {
    quality = quality.replace(/^maj/, "Δ").replace(/^m7b5/, "ø7").replace(/dim/, "°").replace(/^m(?!aj)/, "−");
  }
  const accidental = (note) => note.replace("b", "♭").replace("#", "♯");
  return { root: accidental(root), quality: flatSharp(quality), bass: bass ? `/${accidental(bass)}` : "" };
}

function chordLabel(symbol, { chordStyle, roman }) {
  const main = create("strong", "chord-main");
  if (roman) {
    main.textContent = roman;
    return main;
  }
  const { root, quality, bass } = chordParts(symbol, chordStyle);
  main.append(root);
  if (quality) main.append(create("span", "chord-q", quality));
  if (bass) main.append(create("span", "chord-bass", bass));
  return main;
}

function buildCell(chord, ci, options, place) {
  const cell = create("div", "cell");
  cell.dataset.ci = String(ci);
  if (place) cell.style.flex = `${place.share} 1 0`;
  const slashes = () => {
    if (!place || place.slots == null || place.slots < 2 || options.hidden) return;
    cell.querySelector(".chord-main")?.after(create("span", "beat-slashes", "/".repeat(place.slots - 1).split("").join(" ")));
  };
  cell.append(create("span", "chord-progress"));
  if (chord.nc) {
    cell.append(create("strong", "chord-main chord-nc", options.hidden ? "?" : "N.C."));
    return cell;
  }
  const shown = options.mapSymbol(chord.sym);
  if (options.hidden) {
    cell.append(create("strong", "chord-main", "?"));
    return cell;
  }
  const roman = options.roman ? chordToRoman(chord.sym, options.tonic) : "";
  cell.append(chordLabel(shown, { chordStyle: options.chordStyle, roman }));
  const cellKey = `${options.si}:${options.bi}:${ci}`;
  const reading = options.harmony?.chords.get(cellKey);
  if (reading) cell.append(numeralLabel(reading));
  const cellColor = reading?.key && reading.key !== options.barKey ? options.keyColors?.get(reading.key) : null;
  if (cellColor) {
    cell.classList.add("keyed-cell");
    cell.style.setProperty("--key", cellColor);
  }
  const bracket = options.brackets?.get(cellKey);
  if (bracket) {
    cell.classList.add("bracket", `bracket-${bracket.pos}`);
    if (bracket.pos === "start") cell.append(create("span", "bracket-label", bracket.label));
  }
  slashes();
  if (chord.alt) cell.append(create("span", "chord-alt", `(${chord.alt})`));
  if (chord.hit) cell.append(create("span", "chord-flag chord-hit", ">"));
  if (chord.push) cell.append(create("span", "chord-flag chord-push", "^"));
  if (options.showNotes || options.showScales) {
    try {
      const parsed = parseChord(shown);
      // con la scala accesa, le sue note prendono il posto delle note dell'accordo (solo se c'è spazio)
      const scaleRow = options.showScales && !options.crowded;
      if (options.showNotes && !scaleRow) {
        const notes = create("span", "chord-notes");
        notes.append(...getChordTones(parsed).map(({ name, degree }) => create("span", toneClass(degree), name)));
        cell.append(notes);
      }
      if (options.showScales) {
        const scale = pickScale(parsed, options.scaleFor?.(chord.sym));
        cell.append(create("small", "chord-scales", scale));
        if (scaleRow) {
          const notes = create("span", "chord-notes scale-notes");
          notes.append(...describeScale(parsed, scale).notes.map(({ name, role }) => create("span", role ? `sn-${role}` : "", name)));
          cell.append(notes);
        }
      }
    } catch (_error) {
      // una sigla non leggibile resta senza note
    }
  }
  return cell;
}

function buildBar(bar, si, bi, layout, options, meterInfo) {
  const node = create("div", "bar");
  node.dataset.si = String(si);
  node.dataset.bi = String(bi);
  node.style.gridRow = String(layout.row + 1);
  node.style.gridColumn = String(layout.col + 1);
  if (bar.repeatStart) node.classList.add("repeat-start");
  if (bar.close === ":|") node.classList.add("repeat-end");
  if (bar.close === "||") node.classList.add("double-end");
  if (bar.close === "|]") node.classList.add("final-end");
  if (bar.volta != null) node.classList.add("in-volta");
  if (bar.voltaStart) node.classList.add("volta-start");
  if (bar.rep) node.classList.add("rep");
  if (isShadow(bar)) node.classList.add("shadow");

  const barColor = options.barKey ? options.keyColors?.get(options.barKey) : null;
  if (barColor) {
    node.classList.add("keyed");
    node.style.setProperty("--key", barColor);
  }
  const top = create("div", "bar-top");
  if (options.keyChange && barColor) {
    const chip = create("span", "key-chip", keyLabel(options.barKey, options.mapSymbol));
    top.append(chip);
  }
  if (bar.voltaStart) {
    top.append(create("span", "volta-hook"), create("span", "volta-label", `${bar.volta}.`));
  }
  if (meterInfo?.show) top.append(timeSignature(meterInfo.meter));
  bar.marks.filter((m) => START_MARKS.includes(m)).forEach((m) => top.append(markGlyph(m)));
  node.append(top);

  const body = create("div", "bar-body");
  if (bar.rep) {
    const cell = create("div", "cell cell-rep");
    cell.dataset.ci = "0";
    cell.append(create("span", "chord-progress"));
    if (!isShadow(bar)) cell.append(create("strong", "chord-main", bar.rep === 2 ? "%%" : "%"));
    body.append(cell);
  } else {
    body.dataset.count = String(bar.chords.length);
    const places = bar.chords.length > 1 ? beatLayout(bar, meterInfo?.beats ?? 4) : [];
    body.append(...bar.chords.map((chord, ci) => buildCell(chord, ci, options, places[ci])));
  }
  node.append(body);

  const ends = bar.marks.filter((m) => END_MARKS.includes(m));
  if (ends.length || bar.note || bar.close === ":|" && bar.times > 2) {
    const foot = create("div", "bar-foot");
    if (bar.close === ":|" && bar.times > 2) foot.append(create("span", "bar-times", `${bar.times}x`));
    ends.forEach((m) => foot.append(create("span", `bar-mark end-${m}`, MARK_TEXT[m])));
    if (bar.note) foot.append(create("span", "bar-note", bar.note));
    node.append(foot);
  }
  return node;
}

/** Posizioni delle battute: quattro per riga; la seconda volta si allinea sotto la prima. */
function layoutSection(section) {
  let row = 0;
  let col = 0;
  let voltaColumn = 0;
  return section.bars.map((bar) => {
    if (bar.voltaStart && bar.volta === 1) voltaColumn = col === PER_ROW ? 0 : col;
    if (bar.voltaStart && bar.volta > 1 && col !== voltaColumn) {
      row += 1;
      col = voltaColumn;
    } else if (col >= PER_ROW) {
      row += 1;
      col = 0;
    }
    const place = { row, col };
    col += 1;
    return place;
  });
}

function sectionHead(section, index, options) {
  const head = create("div", "chart-head");
  head.dataset.si = String(index);
  if (section.label) head.append(create("span", "section-tag", section.label));
  if (section.repeat > 1) head.append(create("span", "section-badge", `${section.repeat}x`));
  if (section.opts.style) head.append(create("span", "section-badge", section.opts.style));
  if (section.opts.int) head.append(create("span", "section-badge", `int ${section.opts.int}`));
  if (section.opts.key) head.append(create("span", "section-badge", options.roman ? `key ${section.opts.key}` : section.opts.key));
  const detected = options.harmony?.sectionKeys[index];
  if (detected) {
    const badge = create("span", "section-badge key-badge", options.harmony.sectionModal[index] ? `${keyLabel(detected, options.mapSymbol)} · modal` : keyLabel(detected, options.mapSymbol));
    const color = options.keyColors?.get(detected);
    if (color) badge.style.setProperty("--key", color);
    head.append(badge);
  }
  return head;
}

/** Ricostruisce la griglia. `options`: timeSignature, mapSymbol, showNotes, showScales, hidden, chordStyle, roman, tonicFor(si). */
export function renderGrid(grid, model, options) {
  const frame = document.createDocumentFragment();
  const meters = barMeters(model, options.timeSignature ?? "4/4");
  const brackets = new Map();
  options.harmony?.brackets.forEach(({ keys, name }) => keys.forEach((key, i) => {
    brackets.set(key, { label: name, pos: i === 0 ? "start" : i === keys.length - 1 ? "end" : "mid" });
  }));
  const colors = keyColors(options.harmony);
  let lastKey = null; // la tonalità della battuta prima: le battute senza lettura (%, N.C.) la ereditano
  model.sections.forEach((section, si) => {
    const wrapper = create("section", "chart-section");
    wrapper.dataset.si = String(si);
    wrapper.append(sectionHead(section, si, options));
    const rows = create("div", "bar-grid");
    const layout = layoutSection(section);
    const sectionOptions = { ...options, tonic: options.tonicFor?.(si) };
    section.bars.forEach((bar, bi) => {
      const read = options.harmony ? bar.chords.map((_chord, ci) => options.harmony.chords.get(`${si}:${bi}:${ci}`)?.key).find(Boolean) : null;
      const barKey = read ?? lastKey;
      // l'etichetta compare dove la tonalità cambia; sulla prima battuta di una sezione c'è già il badge
      const keyChange = Boolean(barKey) && bi > 0 && lastKey !== null && barKey !== lastKey;
      lastKey = barKey;
      rows.append(buildBar(bar, si, bi, layout[bi],
        { ...sectionOptions, crowded: bar.chords.length > 2, si, bi, brackets, barKey, keyChange, keyColors: colors }, meters.get(`${si}:${bi}`)));
    });
    wrapper.append(rows);
    frame.append(wrapper);
  });
  grid.replaceChildren(frame);
}

export function barElement(grid, si, bi) {
  return grid.querySelector(`.bar[data-si="${si}"][data-bi="${bi}"]`);
}

/** Evidenzia la cella in riproduzione; ritorna l'elemento (per la barra di avanzamento). */
export function setActive(grid, cell) {
  grid.querySelectorAll(".bar.active, .cell.active").forEach((node) => {
    node.classList.remove("active");
    node.querySelector?.(".chord-progress")?.style.removeProperty("--progress");
  });
  if (!cell) return null;
  const bar = barElement(grid, cell.si, cell.bi);
  if (!bar) return null;
  const node = bar.querySelector(`.cell[data-ci="${cell.ci}"]`) ?? bar.querySelector(".cell");
  bar.classList.add("active");
  node?.classList.add("active");
  const top = bar.offsetTop;
  if (top + bar.offsetHeight > grid.scrollTop + grid.clientHeight || top < grid.scrollTop) {
    grid.scrollTo({ top: Math.max(0, top - 8), behavior: "smooth" });
  }
  return node;
}

export function setSelection(grid, positions) {
  const keys = new Set(positions.map(({ si, bi }) => `${si}:${bi}`));
  grid.querySelectorAll(".bar").forEach((bar) => {
    bar.classList.toggle("selected", keys.has(`${bar.dataset.si}:${bar.dataset.bi}`));
  });
}
