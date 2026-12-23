// Printing (or PDF from the print dialog) of one or more charts, lead-sheet style.
import { parseChart } from "../chart/parse.js";
import { getStyle } from "../styles/index.js";
import { renderGrid } from "./chartview.js";
import { buildHarmonySummary } from "./harmonysummary.js";

/** @param entries [{name, settings}] one page per song */
export function printCharts(entries, { analyze = null } = {}) {
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  const area = document.createElement("div");
  area.id = "printArea";
  entries.forEach(({ name, settings }) => {
    const model = parseChart(settings.chart);
    const page = document.createElement("section");
    page.className = "print-page";
    const title = document.createElement("h2");
    title.textContent = name;
    const meta = document.createElement("p");
    meta.textContent = [getStyle(settings.beatStyle)?.name, settings.bpm && `${settings.bpm} BPM`, settings.timeSignature]
      .filter(Boolean).join(" · ");
    page.append(title, meta);
    if (model.errors.length) {
      page.append(Object.assign(document.createElement("p"), { textContent: "This chart has errors and cannot be printed." }));
    } else {
      const grid = document.createElement("div");
      grid.className = "chart-grid";
      const harmony = analyze ? analyze(model) : null;
      renderGrid(grid, model, {
        harmony,
        timeSignature: settings.timeSignature || "4/4",
        mapSymbol: (symbol) => symbol, hidden: false, showNotes: false, showScales: false,
        chordStyle: settings.chordStyle ?? "text", roman: false,
      });
      page.append(grid);
      if (harmony) page.append(buildHarmonySummary(harmony));
    }
    area.append(page);
  });
  document.body.append(area);
  document.body.classList.add("printing");
  const done = () => {
    area.remove();
    document.body.classList.remove("printing");
  };
  window.addEventListener("afterprint", done, { once: true });
  setTimeout(() => window.print(), 50);
}
