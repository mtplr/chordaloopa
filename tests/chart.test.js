import test from "node:test";
import assert from "node:assert/strict";
import { parseChart } from "../src/chart/parse.js";
import { serializeChart } from "../src/chart/serialize.js";
import { unrollChart } from "../src/chart/unroll.js";
import { compileChart } from "../src/chart/compile.js";
import { legacyToChart } from "../src/chart/legacy.js";
import { applyPalette, copyBars, deleteBars, moveBars } from "../src/chart/edit.js";

const SPECIAL = `[A] |: E9 | G-6 | E9 | G-6 |
| D | D7 Db7 C7 B7 |1. E9 | A7 Bb7 A7 :|
|2. E9 | A7 D6 ||
[B] | D7 | % | G6 | % | E7 | % | A7 | % ||
[A] | E9 | G-6 | E9 | G-6 | D | D7 Db7 C7 B7 | E9 | A7 D6 |]`;

const play = (text) => {
  const model = parseChart(text);
  assert.deepEqual(model.errors, []);
  return unrollChart(model).order.map(({ si, bi }) => `${si}.${bi}`);
};

test("legge sezioni, ritornelli e volte di 9.20 Special", () => {
  const model = parseChart(SPECIAL);
  assert.deepEqual(model.errors, []);
  assert.deepEqual(model.sections.map((s) => [s.label, s.bars.length]), [["A", 10], ["B", 8], ["A", 8]]);
  assert.equal(model.sections[0].bars[0].repeatStart, true);
  assert.deepEqual(model.sections[0].bars.map((b) => b.volta), [null, null, null, null, null, null, 1, 1, 2, 2]);
  assert.equal(model.sections[0].bars[7].close, ":|");
  assert.equal(model.sections[0].bars[5].chords.length, 4);
});

test("lo svolgimento di 9.20 Special è di 32 battute", () => {
  const { order } = unrollChart(parseChart(SPECIAL));
  assert.equal(order.length, 32);
  const first = order.filter((item) => item.si === 0).map((item) => item.bi);
  assert.deepEqual(first, [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 8, 9]);
});

test("serialize è idempotente e conserva la struttura", () => {
  const once = serializeChart(parseChart(SPECIAL));
  const twice = serializeChart(parseChart(once));
  assert.equal(twice, once);
  assert.deepEqual(play(once), play(SPECIAL));
});

test("sintassi: %, %%, N.C., volte alla iReal, conteggio", () => {
  assert.equal(compileChart(parseChart("| C | % | G | % |")).progression.length, 4);
  assert.deepEqual(play("{ C | F } | G"), ["0.0", "0.1", "0.0", "0.1", "0.2"]);
  assert.deepEqual(play("|: C | F :| x3"), ["0.0", "0.1", "0.0", "0.1", "0.0", "0.1"]);
  const nc = compileChart(parseChart("| C N.C. | G!  >D |"), {});
  assert.equal(nc.progression[1].nc, true);
  assert.equal(nc.progression[2].hit, true);
  assert.equal(nc.progression[3].push, true);
  const split = compileChart(parseChart("| C . . F |"), {}).progression;
  assert.deepEqual(split.map((c) => c.share), [0.75, 0.25]);
  const pairs = compileChart(parseChart("| A | B | C | %% |"), {}).progression;
  assert.deepEqual(pairs.map((c) => c.symbol), ["A", "B", "C", "B", "C"]);
});

test("Segno, Coda, D.S. e D.C.", () => {
  const ds = "[A] | C | Segno F | G To Coda | Am D.S. al Coda | [B] | Coda E |";
  assert.deepEqual(play(ds).join(" "), "0.0 0.1 0.2 0.3 0.1 0.2 1.0");
  assert.deepEqual(play("| C | F Fine | G D.C. al Fine |").join(" "), "0.0 0.1 0.2 0.0 0.1");
  assert.deepEqual(play("| C | F D.C. |").join(" "), "0.0 0.1 0.0 0.1");
  const warned = unrollChart(parseChart("| C | F D.S. |"));
  assert.match(warned.warnings[0], /Segno/);
});

test("dopo un salto i ritornelli suonano solo l'ultima volta", () => {
  const order = play("|: C | F |1. G :| |2. A D.C. al Fine");
  assert.equal(order.join(" "), "0.0 0.1 0.2 0.0 0.1 0.3 0.0 0.1 0.3");
});

test("sezioni ripetute e opzioni", () => {
  const model = parseChart("[Intro x2 int=1 fill=off] | Am | [Verse style=bossa] | C | G |");
  assert.deepEqual(model.errors, []);
  assert.equal(model.sections[0].label, "Intro");
  assert.equal(model.sections[0].repeat, 2);
  assert.equal(model.sections[0].opts.fill, false);
  const { sections, plain } = compileChart(model, { timeSignature: "4/4" });
  assert.equal(plain, false);
  assert.equal(sections[0].progression.length, 2);
  assert.equal(sections[1].style, "bossa");
});

test("un loop semplice resta tale; il metro cambia segmento", () => {
  assert.equal(compileChart(parseChart("| Am | F | G | E |")).plain, true);
  const { sections } = compileChart(parseChart("| C | T3/4 F | G |"), { timeSignature: "4/4" });
  assert.deepEqual(sections.map((s) => s.timeSignature ?? "4/4"), ["4/4", "3/4"]);
});

test("errori con riga e colonna", () => {
  const { errors } = parseChart("| C | Hx |\n| G ? |");
  assert.equal(errors.length, 2);
  assert.deepEqual([errors[1].line, errors[1].col], [2, 5]);
  assert.match(parseChart("").errors[0].msg, /at least one chord/);
});

test("C7(b9) resta un accordo solo", () => {
  assert.equal(parseChart("| C7(b9) |").sections[0].bars[0].chords[0].sym, "C7b9");
});

test("migrazione dal vecchio formato", () => {
  assert.equal(compileChart(parseChart(legacyToChart({ progression: "| Dm7 G7 | Cmaj7_A7 |" }))).progression.length, 4);
  const chart = legacyToChart({
    progression: "| C |",
    sections: [{ name: "Intro", progression: "| Am |", repeat: 2, intensity: 1, fill: false }, { name: "Chorus", progression: "F G C", repeat: 1, intensity: 4, fill: true }],
  });
  const compiled = compileChart(parseChart(chart));
  assert.deepEqual(compiled.sections.map((s) => [s.name, s.progression.length, s.intensity, s.fill]), [["Intro", 2, 1, false], ["Chorus", 3, 4, true]]);
});

test("modifiche della griglia", () => {
  const model = parseChart("| A | B | C | D |");
  moveBars(model, [{ si: 0, bi: 0 }], { si: 0, bi: 3 });
  assert.equal(serializeChart(model), "| B | C | A | D |");
  copyBars(model, [{ si: 0, bi: 0 }], { si: 0, bi: 4 });
  assert.equal(serializeChart(model), "| B | C | A | D\n| B |");
  deleteBars(model, [{ si: 0, bi: 1 }, { si: 0, bi: 2 }]);
  assert.equal(serializeChart(model), "| B | D | B |");
  applyPalette(model, "repeatEnd", { si: 0, bi: 1 });
  applyPalette(model, "segno", { si: 0, bi: 0 });
  assert.equal(serializeChart(model), "| Segno B | D :| B |");
});
