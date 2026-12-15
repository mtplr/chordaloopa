import test from "node:test";
import assert from "node:assert/strict";
import { arrowPaths } from "../src/ui/harmonyarrows.js";

const edges = { left: 4, right: 796 };
const symbol = (left, top, lane) => ({ left, right: left + 40, top, bottom: top + 30, lane });

test("same row: one arrow that stays in the lane above the text", () => {
  const from = symbol(100, 50, 30);
  const to = symbol(300, 52, 30);
  const [arrow] = arrowPaths(from, to, edges);
  assert.equal(arrowPaths(from, to, edges).length, 1);
  assert.equal(arrow.head, "full");
  const [start, c1, c2, end] = arrow.points;
  assert.ok(start[0] > from.right && start[0] < to.left);
  assert.ok(c1[1] < Math.min(from.top, to.top) && c2[1] < Math.min(from.top, to.top));
  assert.ok(end[1] < to.top);
  assert.ok(end[0] >= to.left);
});

test("different rows: exits right, re-enters from the left, never crosses the grid", () => {
  const from = symbol(700, 50, 30);
  const to = symbol(60, 150, 130);
  const [out, into] = arrowPaths(from, to, edges);
  assert.equal(out.head, "open");
  assert.equal(into.head, "full");
  assert.equal(out.points[3][0], edges.right);
  assert.equal(into.points[0][0], edges.left);
  assert.ok(out.points.slice(1).every(([, y]) => y === from.lane), "the exit stays in its own lane");
  assert.ok(into.points.slice(0, 3).every(([, y]) => y === to.lane), "the entry stays in its own lane");
  assert.ok(into.points[3][1] < to.top);
});

test("an exit control point never overshoots the grid edge", () => {
  const from = symbol(770, 50, 30);
  const [out] = arrowPaths(from, symbol(10, 150, 130), edges);
  assert.ok(out.points[2][0] <= edges.right);
});
