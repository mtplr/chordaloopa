// Resolution arrows: from a secondary dominant (or tritone substitution) to the chord it resolves to.
const NS = "http://www.w3.org/2000/svg";

function svg(tag, attributes = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  node.append(...children);
  return node;
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const LAND = (() => { const n = Math.hypot(1, 1.4); return [1 / n, 1.4 / n]; })(); // the head arrives diagonally from the top left
const HEAD = { length: 10, half: 4.5, notch: 7 };

/** The solid head (notched): the stroke ends in the notch, so line and head meet. */
function solidHead(tip, [ux, uy]) {
  const [nx, ny] = [-uy, ux];
  const at = (back, side) => [tip[0] - ux * back + nx * side, tip[1] - uy * back + ny * side];
  return { points: [tip, at(HEAD.length, HEAD.half), at(HEAD.notch, 0), at(HEAD.length, -HEAD.half)], end: at(HEAD.notch, 0) };
}

/**
 * Arrow geometry, without the DOM. `from` and `to` are the chord symbol rectangles plus `lane`,
 * the height of the free lane above the bar (the `.bar-top` band); `left`/`right` are the grid edges.
 * Arrows run in the lane, never over the text, and land on the top-left corner of the symbol;
 * if the target is on another row the arrow exits right and re-enters from the left, instead of crossing the grid.
 * @returns [{ head: "full" | "open", points: [[x, y] ×4] (cubic curve), headPoints }]
 */
export function arrowPaths(from, to, { left, right }) {
  const sx = from.right + 2;
  const sy = from.top + 3;
  const landing = solidHead([to.left - 1, to.top + 2], LAND);
  const [ex, ey] = landing.end;
  const reach = (lane) => clamp((ey - lane) / LAND[1], 8, 20);
  const control = (lane) => [ex - LAND[0] * reach(lane), ey - LAND[1] * reach(lane)];
  if (Math.abs(from.lane - to.lane) < 10) {
    const lane = Math.min(from.lane, to.lane);
    return [{ head: "full", points: [[sx, sy], [sx, lane], control(lane), [ex, ey]], headPoints: landing.points }];
  }
  const chevron = [[right - 6, from.lane - 4], [right, from.lane], [right - 6, from.lane + 4]];
  const enter = control(to.lane);
  enter[0] = Math.max(enter[0], left); // near the left edge the curve does not double back
  return [
    { head: "open", points: [[sx, sy], [sx, from.lane], [Math.min(sx + 24, right), from.lane], [right, from.lane]], headPoints: chevron },
    { head: "full", points: [[left, to.lane], [left + (enter[0] - left) * 0.7, to.lane], enter, [ex, ey]], headPoints: landing.points },
  ];
}

const curve = ([a, b, c, d]) => `M${a[0]} ${a[1]} C${b[0]} ${b[1]}, ${c[0]} ${c[1]}, ${d[0]} ${d[1]}`;
const list = (points) => points.map(([x, y]) => `${x},${y}`).join(" ");

const cellOf = (grid, key) => {
  const [si, bi, ci] = key.split(":");
  return grid.querySelector(`.bar[data-si="${si}"][data-bi="${bi}"] .cell[data-ci="${ci}"]`);
};

/** The box of the chord text alone (the element is full width), with the lane and edges of its row. */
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

/** Redraws the SVG arrow layer over the grid. Without `harmony` (or with `visible` false) removes it. */
export function drawArrows(grid, harmony, visible = true) {
  grid.querySelector(".harmony-arrows")?.remove();
  if (!harmony || !visible || !grid.isConnected || !grid.clientWidth) return;
  const base = grid.getBoundingClientRect();
  const place = (rect) => ({
    left: rect.left - base.left + grid.scrollLeft, right: rect.right - base.left + grid.scrollLeft,
    top: rect.top - base.top + grid.scrollTop, bottom: rect.bottom - base.top + grid.scrollTop,
  });
  const layer = svg("svg", { class: "harmony-arrows", width: grid.scrollWidth, height: grid.scrollHeight, "aria-hidden": "true" });
  harmony.chords.forEach((reading, key) => {
    if (!reading.resolvesTo) return;
    const fromNode = cellOf(grid, key);
    const toNode = cellOf(grid, reading.resolvesTo);
    if (!fromNode || !toNode) return;
    const from = anchor(fromNode, place);
    const to = anchor(toNode, place);
    const fn = reading.function || "D";
    const tritone = reading.source === "tritone substitute" ? " tritone" : "";
    arrowPaths(from, to, { left: to.rowLeft, right: from.rowRight }).forEach(({ head, points, headPoints }) => {
      const d = curve(points);
      layer.append(
        svg("path", { d, class: "harmony-arrow-halo" }),
        svg("path", { d, class: `harmony-arrow fn-${fn}${tritone}` }),
        head === "open"
          ? svg("polyline", { points: list(headPoints), class: `harmony-chevron fn-${fn}` })
          : svg("polygon", { points: list(headPoints), class: `harmony-head fn-${fn}` }),
      );
    });
  });
  grid.append(layer);
}
