// Monitor degli accordi in loop.
import { getGuideTones, getSuggestedScales, midiToNoteName, MODE_DEFINITIONS } from "../theory/chords.js";

function small(className, text) {
  const element = document.createElement("small");
  element.className = className;
  element.textContent = text;
  return element;
}

export function renderChordList(listElement, chords, activeIndex, { showScales, showGuideTones }) {
  listElement.innerHTML = "";
  chords.forEach((chord, index) => {
    const li = document.createElement("li");
    const title = document.createElement("div");
    title.className = "chord-main";
    title.textContent = `${index + 1}. ${chord.symbol}`;
    li.appendChild(title);

    if (showScales) li.appendChild(small("chord-scales", getSuggestedScales(chord).join(", ")));
    if (showGuideTones) {
      const { third, seventh } = getGuideTones(chord);
      const parts = [third && `3rd: ${third}`, seventh && `7th: ${seventh}`].filter(Boolean);
      if (parts.length) li.appendChild(small("chord-guide-tones", `Guide tones: ${parts.join("  ")}`));
    }

    li.classList.toggle("active", index === activeIndex);
    listElement.appendChild(li);
  });
}

export function renderModalBadge(badge, chords, activeIndex, mode, visible) {
  const definition = MODE_DEFINITIONS[mode];
  const chord = chords[Math.max(0, activeIndex)];
  const show = Boolean(visible && definition && chord);
  badge.classList.toggle("hidden", !show);
  if (!show) {
    badge.textContent = "";
    return;
  }
  const preferFlats = chord.root.includes("b");
  const scale = definition.intervals.map((i) => midiToNoteName(chord.rootMidi + i, preferFlats)).join(" ");
  badge.textContent = `Mode: ${definition.label} — home scale: ${scale}`;
}
