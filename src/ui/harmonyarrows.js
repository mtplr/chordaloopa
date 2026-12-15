// Le frecce di risoluzione: dalla dominante secondaria (o dalla sostituzione di tritono) all'accordo che risolve.
const NS = "http://www.w3.org/2000/svg";

function svg(tag, attributes = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  node.append(...children);
  return node;
}

/**
 * La geometria delle frecce, senza DOM. `from` e `to` sono i rettangoli del simbolo dell'accordo più `lane`,
 * la quota della corsia libera sopra la battuta (la fascia di `.bar-top`); `left`/`right` sono i bordi della griglia.
 * Le frecce corrono nella corsia, mai sopra il testo; se il bersaglio è su un'altra riga la freccia
 * esce a destra e rientra da sinistra, invece di attraversare in diagonale la griglia.
 * @returns [{ head: "full" | "open", points: [[x, y] ×4] }] (curve cubiche)
 */
export function arrowPaths(from, to, { left, right }) {
  const sx = from.right + 2;
  const sy = from.top + 3;
  const ex = to.left + Math.min(6, (to.right - to.left) / 3);
  const ey = to.top - 1;
  if (Math.abs(from.lane - to.lane) < 10) {
    const lane = Math.min(from.lane, to.lane);
    return [{ head: "full", points: [[sx, sy], [sx, lane], [ex, lane], [ex, ey]] }];
  }
  return [
    { head: "open", points: [[sx, sy], [sx, from.lane], [Math.min(sx + 24, right), from.lane], [right, from.lane]] },
    { head: "full", points: [[left, to.lane], [left + Math.max(24, (ex - left) / 2), to.lane], [ex, to.lane], [ex, ey]] },
  ];
}

const curve = ([a, b, c, d]) => `M${a[0]} ${a[1]} C${b[0]} ${b[1]}, ${c[0]} ${c[1]}, ${d[0]} ${d[1]}`;

const cellOf = (grid, key) => {
  const [si, bi, ci] = key.split(":");
  return grid.querySelector(`.bar[data-si="${si}"][data-bi="${bi}"] .cell[data-ci="${ci}"]`);
};

/** L'ingombro del solo testo dell'accordo (l'elemento è a tutta larghezza), con la corsia e i bordi della sua riga. */
function anchor(cell, place) {
  const main = cell.querySelector(".chord-main") ?? cell;
  const range = document.createRange();
  range.selectNodeContents(main);
  const text = range.getBoundingClientRect();
  const rect = place(text.width ? text : main.getBoundingClientRect());
  const bar = place(cell.closest(".bar").getBoundingClientRect());
  const row = place(cell.closest(".bar-grid").getBoundingClientRect());
  return { ...rect, lane: bar.top + 9, rowLeft: row.left + 4, rowRight: row.right - 4 };
}

/** Ridisegna lo strato SVG delle frecce sopra la griglia. Senza `harmony` (o con `visible` falso) lo toglie. */
export function drawArrows(grid, harmony, visible = true) {
  grid.querySelector(".harmony-arrows")?.remove();
  if (!harmony || !visible || !grid.isConnected || !grid.clientWidth) return;
  const base = grid.getBoundingClientRect();
  const place = (rect) => ({
    left: rect.left - base.left + grid.scrollLeft, right: rect.right - base.left + grid.scrollLeft,
    top: rect.top - base.top + grid.scrollTop, bottom: rect.bottom - base.top + grid.scrollTop,
  });
  const layer = svg("svg", { class: "harmony-arrows", width: grid.scrollWidth, height: grid.scrollHeight, "aria-hidden": "true" });
  const defs = svg("defs");
  ["T", "SD", "D"].forEach((fn) => {
    defs.append(
      svg("marker", { id: `arrowhead-${fn}`, viewBox: "0 0 8 8", refX: 7, refY: 4, markerWidth: 10, markerHeight: 10, markerUnits: "userSpaceOnUse", orient: "auto" },
        [svg("path", { d: "M0 0 L8 4 L0 8 z", class: `arrowhead fn-${fn}` })]),
      svg("marker", { id: `arrowopen-${fn}`, viewBox: "0 0 8 8", refX: 6, refY: 4, markerWidth: 10, markerHeight: 10, markerUnits: "userSpaceOnUse", orient: "auto" },
        [svg("path", { d: "M1 0.5 L6 4 L1 7.5", class: `arrowhead-open fn-${fn}` })]),
    );
  });
  layer.append(defs);

  harmony.chords.forEach((reading, key) => {
    if (!reading.resolvesTo) return;
    const fromNode = cellOf(grid, key);
    const toNode = cellOf(grid, reading.resolvesTo);
    if (!fromNode || !toNode) return;
    const from = anchor(fromNode, place);
    const to = anchor(toNode, place);
    const fn = reading.function || "D";
    const tritone = reading.source === "tritone substitute" ? " tritone" : "";
    arrowPaths(from, to, { left: to.rowLeft, right: from.rowRight }).forEach(({ head, points }) => {
      const d = curve(points);
      layer.append(
        svg("path", { d, class: "harmony-arrow-halo" }),
        svg("path", { d, class: `harmony-arrow fn-${fn}${tritone}`, "marker-end": `url(#${head === "open" ? "arrowopen" : "arrowhead"}-${fn})` }),
      );
    });
  });
  grid.append(layer);
}
