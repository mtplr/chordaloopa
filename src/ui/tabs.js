// Side panel tabs and closing the Export menu with a click outside.
export function initTabs(root = document) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];

  tabs.forEach((tab) => tab.addEventListener("click", () => {
    tabs.forEach((other) => other.setAttribute("aria-selected", String(other === tab)));
    panels.forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
  }));

  // the side panel stops under the bar, which can wrap to more rows
  const bar = document.querySelector(".transport");
  // on phones the main buttons are at the bottom: panels stop above them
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
