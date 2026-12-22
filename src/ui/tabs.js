// Tab del pannello laterale e chiusura del menu Export cliccando fuori.
export function initTabs(root = document) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];

  tabs.forEach((tab) => tab.addEventListener("click", () => {
    tabs.forEach((other) => other.setAttribute("aria-selected", String(other === tab)));
    panels.forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
  }));

  // il pannello laterale si ferma sotto la barra, che può andare su più righe
  const bar = document.querySelector(".transport");
  // su telefono i pulsanti principali sono in basso: i pannelli si fermano sopra
  const dock = document.querySelector(".transport-main");
  const sizes = new ResizeObserver(() => {
    document.documentElement.style.setProperty("--transport-height", `${bar.offsetHeight}px`);
    document.documentElement.style.setProperty("--dock-height", `${dock.offsetHeight}px`);
  });
  sizes.observe(bar);
  sizes.observe(dock);

  document.addEventListener("click", (event) => {
    root.querySelectorAll("details.menu[open]").forEach((menu) => {
      if (!menu.contains(event.target)) menu.open = false;
    });
  });
}
