// Il riepilogo dell'analisi armonica: tonalità, aree, conteggi e cadenze (pannello e stampa).
function create(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/** "G minor" → "E minor" per uno strumento traspositore; `mapSymbol` è quello della griglia. */
export function keyLabel(key, mapSymbol = (symbol) => symbol) {
  const [root, ...rest] = String(key).split(" ");
  let shown = root;
  try {
    shown = mapSymbol(root);
  } catch (_error) {
    shown = root;
  }
  return [shown, ...rest].join(" ");
}

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** @param result l'analisi di analyzeChart */
export function buildHarmonySummary(result, { mapSymbol } = {}) {
  const box = create("div", "harmony-summary");
  if (!result.songKey) {
    box.append(create("p", "hint", "No chords to analyse."));
    return box;
  }
  box.append(create("strong", "", `Key: ${keyLabel(result.songKey, mapSymbol)}`));
  if (result.areas.length > 1) {
    box.append(create("p", "harmony-areas", `Key areas: ${result.areas.map((area) => keyLabel(area.key, mapSymbol)).join(" → ")}`));
  }
  const { counts } = result;
  const items = [
    counts.iiV && plural(counts.iiV, "ii–V"),
    counts.secondary && plural(counts.secondary, "secondary dominant"),
    counts.tritone && plural(counts.tritone, "tritone substitution"),
    counts.borrowed && plural(counts.borrowed, "borrowed chord"),
    counts.modal && `${counts.modal} modal passage${counts.modal === 1 ? "" : "s"}`,
    result.cadences.length && plural(result.cadences.length, "cadence"),
  ].filter(Boolean);
  box.append(create("p", "harmony-counts", items.length ? items.join(" · ") : "Only diatonic chords."));
  const legend = create("p", "harmony-legend");
  [["T", "tonic"], ["SD", "subdominant"], ["D", "dominant"]].forEach(([code, name]) => {
    legend.append(create("span", `chord-numeral fn-${code}`, `${code} ${name}`));
  });
  box.append(legend);
  if (result.warnings.length) box.append(create("p", "hint", result.warnings.slice(0, 2).join(" · ")));
  return box;
}
