import test from "node:test";
import assert from "node:assert/strict";
import { buildEvents } from "../src/engine/arrangement.js";
import { deleteCustomStyle, draftFrom, loadCustomStyles, normalizeStyle, saveCustomStyle } from "../src/styles/custom.js";
import { getStyle } from "../src/styles/index.js";
import { parseProgression } from "../src/theory/chords.js";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
};

test("salva, usa ed elimina uno stile personale", () => {
  const storage = memory();
  const draft = draftFrom("rock");
  draft.drums.A = { kick: "?".repeat(16) };
  const saved = saveCustomStyle(storage, { ...draft, name: "Mio", id: "" });
  assert.match(saved.id, /^user-/);
  assert.equal(getStyle(saved.id).name, "Mio");
  assert.equal(getStyle("rock").name, "Rock");
  assert.equal(loadCustomStyles(storage).length, 1);

  const song = {
    progression: parseProgression("C"), chordLength: "2m", timeSignature: [4, 4], style: saved.id,
    swingAmount: 62, voicingMode: "auto", transpose: 0, bass: true, intensity: 3, humanize: 0, seed: 3,
  };
  const kicks = buildEvents(song).filter((e) => e.inst === "kick").length;
  assert.ok(kicks > 4 && kicks < 28, `passi casuali: ${kicks}`);
  assert.equal(buildEvents({ ...song, previewPattern: "fill" }).filter((e) => e.inst === "tomlow").length, 4);

  deleteCustomStyle(storage, saved.id);
  assert.equal(getStyle(saved.id).id, "rock");
});

test("dati non validi vengono rifiutati o ripuliti", () => {
  assert.throws(() => normalizeStyle({ name: "x" }));
  assert.throws(() => normalizeStyle({ drums: {}, grid: 7, meter: "4/4" }));
  const style = normalizeStyle({
    grid: 16, meter: "4/4", kit: "<script>", drums: { A: { kick: "xxZ", constructor: "x", boh: "x" } },
  });
  assert.deepEqual(Object.keys(style.drums.A), ["kick"]);
  assert.equal(style.drums.A.kick, "xx..............");
  assert.equal(style.kit, "acoustic");
});
