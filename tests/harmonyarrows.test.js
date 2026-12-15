import test from "node:test";
import assert from "node:assert/strict";
import { arrowPaths } from "../src/ui/harmonyarrows.js";

const edges = { left: 4, right: 796 };
const symbol = (left, top, lane) => ({ left, right: left + 40, top, bottom: top + 30, lane });

test("same row: one arrow in the lane above the text, landing on the top-left corner", () => {
  const from = symbol(100, 50, 30);
  const to = symbol(300, 52, 30);
  const paths = arrowPaths(from, to, edges);
  assert.equal(paths.length, 1);
  const [arrow] = paths;
  assert.equal(arrow.head, "full");
  const [start, c1, c2] = arrow.points;
  assert.ok(start[0] > from.right && start[0] < to.left);
  assert.ok(c1[1] < Math.min(from.top, to.top) && c2[1] < Math.min(from.top, to.top));
  const [tip] = arrow.headPoints;
  assert.deepEqual(tip, [to.left - 1, to.top + 2]);
});

test("the head is aligned with the line: the curve ends in the notch, heading down-right", () => {
  const [arrow] = arrowPaths(symbol(100, 50, 30), symbol(300, 52, 30), edges);
  const [tip, , notch] = arrow.headPoints;
  assert.deepEqual(arrow.points[3], notch);
  assert.ok(tip[0] > notch[0] && tip[1] > notch[1], "tip is past the notch, down and to the right");
  const [, , c2, end] = arrow.points;
  assert.ok(end[0] > c2[0] && end[1] > c2[1], "the last segment arrives diagonally from the top-left");
});

test("different rows: exits right with a chevron, re-enters from the left, never crosses the grid", () => {
  const from = symbol(700, 50, 30);
  const to = symbol(60, 150, 130);
  const [out, into] = arrowPaths(from, to, edges);
  assert.equal(out.head, "open");
  assert.equal(into.head, "full");
  assert.equal(out.points[3][0], edges.right);
  assert.deepEqual(out.headPoints[1], [edges.right, from.lane]);
  assert.equal(into.points[0][0], edges.left);
  assert.ok(out.points.slice(1).every(([, y]) => y === from.lane), "the exit stays in its own lane");
  assert.equal(into.points[0][1], to.lane);
  assert.equal(into.points[1][1], to.lane);
  assert.deepEqual(into.headPoints[0], [to.left - 1, to.top + 2]);
});

test("the entry never doubles back on itself, even for a chord at the left edge", () => {
  const [, into] = arrowPaths(symbol(700, 50, 30), symbol(20, 150, 130), edges);
  const xs = into.points.map(([x]) => x);
  assert.ok(xs.every((x, i) => i === 0 || x >= xs[i - 1]), "x never decreases along the curve");
});

test("an exit control point never overshoots the grid edge", () => {
  const [out] = arrowPaths(symbol(770, 50, 30), symbol(10, 150, 130), edges);
  assert.ok(out.points[2][0] <= edges.right);
});
