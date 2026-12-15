// La griglia della chart, in stile lead sheet: sezioni, battute, ritornelli, volte, segni.
import { getChordTones, getSuggestedScales, parseChord } from "../theory/chords.js";
import { chordToRoman } from "../generator/roman.js";
import { isShadow, MARK_TEXT, START_MARKS, END_MARKS } from "../chart/model.js";

const PER_ROW = 4;

function create(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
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

function buildCell(chord, ci, options) {
  const cell = create("div", "cell");
  cell.dataset.ci = String(ci);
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
  if (chord.alt) cell.append(create("span", "chord-alt", `(${chord.alt})`));
  if (chord.hit || chord.push) cell.append(create("span", "chord-flag", chord.hit ? "◆" : "›"));
  if (options.showNotes || options.showScales) {
    try {
      const parsed = parseChord(shown);
      if (options.showNotes) {
        const notes = create("span", "chord-notes");
        notes.append(...getChordTones(parsed).map(({ name, degree }) => create("span", toneClass(degree), name)));
        cell.append(notes);
      }
      if (options.showScales) cell.append(create("small", "chord-scales", getSuggestedScales(parsed).join(", ")));
    } catch (_error) {
      // una sigla non leggibile resta senza note
    }
  }
  return cell;
}

function buildBar(bar, si, bi, layout, options) {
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

  const top = create("div", "bar-top");
  if (bar.voltaStart) top.append(create("span", "volta-label", `${bar.volta}.`));
  if (bar.meter) top.append(create("span", "bar-meter", bar.meter));
  bar.marks.filter((m) => START_MARKS.includes(m)).forEach((m) => {
    top.append(create("span", `bar-mark mark-${m}`, m === "segno" ? "Segno" : "Coda"));
  });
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
    body.append(...bar.chords.map((chord, ci) => buildCell(chord, ci, options)));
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
  return head;
}

/** Ricostruisce la griglia. `options`: mapSymbol, showNotes, showScales, hidden, chordStyle, roman, tonicFor(si). */
export function renderGrid(grid, model, options) {
  const frame = document.createDocumentFragment();
  model.sections.forEach((section, si) => {
    const wrapper = create("section", "chart-section");
    wrapper.dataset.si = String(si);
    wrapper.append(sectionHead(section, si, options));
    const rows = create("div", "bar-grid");
    const layout = layoutSection(section);
    const sectionOptions = { ...options, tonic: options.tonicFor?.(si) };
    section.bars.forEach((bar, bi) => rows.append(buildBar(bar, si, bi, layout[bi], sectionOptions)));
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
