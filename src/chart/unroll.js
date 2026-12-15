// L'ordine di esecuzione di una chart: ritornelli, volte, ripetizioni di sezione, Segno/Coda/D.C./D.S. (puro).

const JUMP_MARKS = { dc: ["start", null], dcfine: ["start", "fine"], dccoda: ["start", "coda"],
  ds: ["segno", null], dsfine: ["segno", "fine"], dscoda: ["segno", "coda"] };

/**
 * Dopo un D.C./D.S. i ritornelli non si rifanno e le volte suonano solo l'ultima.
 * @returns {order: [{si, bi, visit}], warnings}  `visit` cambia a ogni salto
 */
export function unrollChart(model, { maxBars = 4096 } = {}) {
  const flat = [];
  model.sections.forEach((section, si) => section.bars.forEach((bar, bi) => flat.push({ si, bi, bar })));
  const warnings = [];
  const sectionStart = (si) => flat.findIndex((item) => item.si === si);
  const segno = flat.findIndex((item) => item.bar.marks.includes("segno"));
  const coda = flat.findIndex((item) => item.bar.marks.includes("coda"));

  // da dove riparte ogni ritornello
  const startOf = new Map();
  let lastStart = null;
  flat.forEach((item, i) => {
    if (item.bi === 0) lastStart = sectionStart(item.si);
    if (item.bar.repeatStart) lastStart = i;
    if (item.bar.close === ":|") {
      startOf.set(i, lastStart ?? sectionStart(item.si));
      lastStart = sectionStart(item.si);
    }
  });

  // a quale ritornello appartiene una volta
  const blockOf = new Map();
  const maxVolta = new Map();
  flat.forEach((item, i) => {
    const v = item.bar.volta;
    if (v == null) return;
    let end;
    if (v > 1) end = flat.findLastIndex((other, j) => j < i && other.bar.close === ":|" && other.si === item.si);
    else end = flat.findIndex((other, j) => j >= i && other.bar.close === ":|" && other.si === item.si);
    blockOf.set(i, end);
    maxVolta.set(end, Math.max(maxVolta.get(end) ?? 1, v));
  });

  const order = [];
  const pass = new Map();
  const sectionPass = new Map();
  let pc = 0;
  let visit = 0;
  let jumped = null;
  let to = null;

  const sectionEnd = (item) => {
    if (item.bi !== model.sections[item.si].bars.length - 1) return false;
    const repeat = model.sections[item.si].repeat;
    const done = sectionPass.get(item.si) ?? 1;
    if (done < repeat) {
      sectionPass.set(item.si, done + 1);
      pass.clear();
      pc = sectionStart(item.si);
      return true;
    }
    sectionPass.delete(item.si);
    return false;
  };

  while (pc < flat.length) {
    if (order.length >= maxBars) {
      warnings.push("The chart is too long or loops forever: playback was cut.");
      break;
    }
    const item = flat[pc];
    const { bar } = item;
    if (bar.volta == null) [...pass.keys()].forEach((e) => { if (e < pc) pass.delete(e); });
    if (bar.volta != null) {
      const block = blockOf.get(pc);
      const wanted = jumped ? (maxVolta.get(block) ?? 1) : (pass.get(block) ?? 1);
      if (bar.volta !== wanted) {
        if (!sectionEnd(item)) pc += 1;
        continue;
      }
    }
    order.push({ si: item.si, bi: item.bi, visit });

    if (jumped && bar.marks.includes("fine")) break;
    if (jumped?.to === "coda" && bar.marks.includes("tocoda") && coda >= 0) {
      visit += 1;
      pc = coda;
      continue;
    }
    const jump = bar.marks.find((mark) => JUMP_MARKS[mark]);
    if (jump && !jumped) {
      const [from, target] = JUMP_MARKS[jump];
      if (from === "segno" && segno < 0) warnings.push("D.S. without a Segno was ignored.");
      else if (target === "coda" && coda < 0) warnings.push("“al Coda” without a Coda was ignored.");
      else {
        jumped = { to: target };
        to = target;
        visit += 1;
        pass.clear();
        sectionPass.clear();
        pc = from === "segno" ? segno : 0;
        continue;
      }
    }
    if (bar.close === ":|" && !jumped) {
      const done = pass.get(pc) ?? 1;
      if (done < bar.times) {
        pass.set(pc, done + 1);
        pc = startOf.get(pc);
        continue;
      }
    }
    if (!sectionEnd(item)) pc += 1;
  }
  if (to === "fine" && !flat.some((item) => item.bar.marks.includes("fine"))) warnings.push("“al Fine” without a Fine: played to the end.");
  return { order, warnings };
}
