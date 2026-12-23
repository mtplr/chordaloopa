// From the old progression and sections format to the chart (pure).
// A chord of the old format becomes one bar: its length still comes from "Bar length".
import { tokenizeProgression } from "../theory/chords.js";
import { expandRoman } from "../generator/roman.js";
import { blankSection, makeBar } from "./model.js";
import { serializeChart } from "./serialize.js";

function barsFrom(text) {
  let source = String(text ?? "");
  try {
    source = expandRoman(source) ?? source;
  } catch (_error) {
    // keep the text as it is: the error will show when it is read
  }
  return tokenizeProgression(source).map((token) => makeBar(token.split("_").filter(Boolean)));
}

const cleanName = (name) => String(name || "Section").replace(/[[\]]/g, "").replace(/\s+/g, " ").trim() || "Section";

/** @param legacy {progression, sections:[{name, progression, repeat, intensity, fill}]} */
export function legacyToChart({ progression, sections } = {}) {
  const list = (sections ?? []).filter((section) => section && typeof section.progression === "string");
  const model = { sections: [], warnings: [], errors: [] };
  if (list.length) {
    list.forEach((item) => {
      const section = blankSection(cleanName(item.name));
      section.repeat = Math.min(16, Math.max(1, Number(item.repeat) || 1));
      section.opts.int = Math.min(5, Math.max(1, Number(item.intensity) || 3));
      if (item.fill === false) section.opts.fill = false;
      section.bars = barsFrom(item.progression);
      if (section.bars.length) model.sections.push(section);
    });
  }
  if (!model.sections.length) {
    const section = blankSection();
    section.bars = barsFrom(progression || "| Am | F | G | E |");
    model.sections.push(section);
  }
  return serializeChart(model);
}
