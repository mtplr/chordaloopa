// Editor della struttura del brano: sezioni con progressione, ripetizioni, intensità e fill.
import { toast } from "./toast.js";

const NAMES = ["Intro", "Verse", "Chorus", "Bridge", "Solo", "Outro"];

function element(tag, properties = {}, children = []) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export function initStructure({ getProgression, getIntensity, onChange }) {
  const list = document.getElementById("sectionList");
  const addButton = document.getElementById("addSectionBtn");
  const nameSelect = document.getElementById("sectionKind");
  NAMES.forEach((name) => nameSelect.add(new Option(name, name)));
  nameSelect.value = "Verse";
  let sections = [];

  function changed(message) {
    render();
    onChange();
    if (message) toast(message);
  }

  function field(label, control) {
    return element("label", { className: "section-field" }, [label, control]);
  }

  function render() {
    list.innerHTML = "";
    sections.forEach((section, index) => {
      const name = element("input", { type: "text", value: section.name, maxLength: 40 });
      name.addEventListener("change", () => {
        section.name = name.value.trim() || "Section";
        changed(`Section renamed to “${section.name}”`);
      });
      const progression = element("textarea", { rows: 2, value: section.progression });
      progression.addEventListener("change", () => {
        section.progression = progression.value;
        changed("Section updated ✓");
      });
      const repeat = element("input", { type: "number", min: 1, max: 16, value: section.repeat });
      repeat.addEventListener("change", () => {
        section.repeat = Math.min(16, Math.max(1, Number(repeat.value) || 1));
        changed("Section updated ✓");
      });
      const intensity = element("input", { type: "number", min: 1, max: 5, value: section.intensity });
      intensity.addEventListener("change", () => {
        section.intensity = Math.min(5, Math.max(1, Number(intensity.value) || 3));
        changed("Section updated ✓");
      });
      const fill = element("input", { type: "checkbox", checked: section.fill });
      fill.addEventListener("change", () => {
        section.fill = fill.checked;
        changed("Section updated ✓");
      });

      const move = (delta, label, title) => {
        const button = element("button", { type: "button", className: "secondary small-btn", textContent: label, title });
        button.disabled = index + delta < 0 || index + delta >= sections.length;
        button.addEventListener("click", () => {
          [sections[index], sections[index + delta]] = [sections[index + delta], sections[index]];
          changed(`Moved “${section.name}”`);
        });
        return button;
      };
      const remove = element("button", { type: "button", className: "secondary small-btn", textContent: "Delete" });
      remove.addEventListener("click", () => {
        if (!window.confirm(`Delete section “${section.name}”?`)) return;
        sections.splice(index, 1);
        changed(`Deleted “${section.name}”`);
      });

      list.appendChild(element("li", {}, [
        element("div", { className: "section-head" }, [name, move(-1, "↑", "Move up"), move(1, "↓", "Move down"), remove]),
        progression,
        element("div", { className: "section-options" }, [
          field("Repeat", repeat),
          field("Intensity", intensity),
          element("label", { className: "inline-toggle" }, [fill, "Fill at end"]),
        ]),
      ]));
    });
  }

  addButton.addEventListener("click", () => {
    sections.push({
      name: nameSelect.value,
      progression: getProgression(),
      repeat: 1,
      intensity: getIntensity(),
      fill: true,
    });
    changed(`Added “${nameSelect.value}” section`);
  });

  return {
    get: () => sections.map((section) => ({ ...section })),
    set(next) {
      sections = (next || []).map((section) => ({ ...section }));
      render();
    },
    highlight(index) {
      [...list.children].forEach((item, i) => item.classList.toggle("active", i === index));
    },
  };
}
