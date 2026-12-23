// The harmony analysis recap: keys, areas, counts and cadences (panel and print).
function create(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/** "G minor" → "E minor" for a transposing instrument; `mapSymbol` is the grid's. */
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

/** Pastels for the key areas: the song key takes the first, the others follow in order of appearance. */
export const KEY_PALETTE = ["#a8e6cf", "#ffd3b6", "#b5c7ff", "#ffaaa5", "#e0bbff", "#fff1a8", "#a0e7e5", "#ffc6e8"];

/** @returns Map(key → colour); from the ninth key the colours start over */
export function keyColors(result) {
  const colors = new Map();
  [result?.songKey, ...(result?.areas ?? []).map((area) => area.key)].filter(Boolean).forEach((key) => {
    if (!colors.has(key)) colors.set(key, KEY_PALETTE[colors.size % KEY_PALETTE.length]);
  });
  return colors;
}

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** @param result the analysis from analyzeChart */
export function buildHarmonySummary(result, { mapSymbol } = {}) {
  const box = create("div", "harmony-summary");
  if (!result.songKey) {
    box.append(create("p", "hint", "No chords to analyse."));
    return box;
  }
  box.append(create("strong", "", `Key: ${keyLabel(result.songKey, mapSymbol)}`));
  if (result.areas.length > 1) {
    const colors = keyColors(result);
    const areas = create("p", "harmony-areas", "Key areas: ");
    result.areas.forEach((area, i) => {
      if (i) areas.append(" → ");
      const chip = create("span", "key-chip", keyLabel(area.key, mapSymbol));
      chip.style.setProperty("--key", colors.get(area.key));
      areas.append(chip);
    });
    box.append(areas);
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
