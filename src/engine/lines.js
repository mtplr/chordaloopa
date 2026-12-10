// Linee di basso e ritmiche di accompagnamento (puro). Tempi in quarti.

/** Note di una griglia di una battuta: [{at, len, token}] in frazioni di battuta; "-" prolunga. */
export function parseLine(line) {
  const notes = [];
  let open = null;
  [...line].forEach((step, index) => {
    const at = index / line.length;
    if (step === "-") {
      if (open) open.len += 1 / line.length;
      return;
    }
    open = step === "." ? null : { at, len: 1 / line.length, token: step };
    if (open) notes.push(open);
  });
  return notes;
}

/** Ripete una battuta di griglia fino a coprire `length` quarti. */
function repeatLine(line, bar, length) {
  const notes = parseLine(line);
  const result = [];
  for (let start = 0; start < length - 1e-9; start += bar) {
    notes.forEach((note) => {
      const time = start + note.at * bar;
      if (time < length - 1e-9) result.push({ time, dur: note.len * bar, token: note.token });
    });
  }
  return result;
}

/** Fondamentale (o basso del rivolto) nel registro E1..D#2. */
export function bassRoot(chord, transpose = 0) {
  const pitchClass = (((chord.bassPc ?? chord.rootMidi % 12) + transpose) % 12 + 12) % 12;
  return 28 + ((pitchClass - 4 + 12) % 12);
}

function degree(chord, token) {
  const find = (...options) => chord.intervals.find((i) => options.includes(i));
  if (token === "3") return find(3, 4, 2, 5) ?? 4;
  if (token === "5") return find(7, 6, 8) ?? 7;
  if (token === "6") return 9;
  if (token === "7") return find(10, 11, 9) ?? 10;
  if (token === "8") return 12;
  return 0;
}

function bassNote(chord, token, transpose) {
  const root = bassRoot(chord, transpose);
  if (token === "R") return root;
  // gradi riferiti alla fondamentale dell'accordo, anche quando il basso è un rivolto
  const chordRoot = bassRoot({ rootMidi: chord.rootMidi }, transpose);
  return chordRoot + degree(chord, token);
}

/**
 * Basso da pattern. `slots` = [{time, dur, chord, chordIndex}].
 * La prima nota di ogni accordo è la fondamentale; ogni accordo suona almeno una volta.
 */
export function patternBass(line, slots, bar, length, transpose) {
  const hits = repeatLine(line, bar, length);
  return slots.flatMap((slot) => {
    const end = slot.time + slot.dur;
    const inside = hits.filter((hit) => hit.time >= slot.time - 1e-9 && hit.time < end - 1e-9);
    const chosen = inside.length ? inside : [{ time: slot.time, dur: slot.dur, token: "R" }];
    return chosen.map((hit, index) => ({
      track: "bass",
      time: hit.time,
      dur: Math.min(hit.dur, end - hit.time),
      chordIndex: slot.chordIndex,
      notes: [bassNote(slot.chord, index === 0 ? "R" : hit.token, transpose)],
      vel: index === 0 ? 0.9 : 0.78,
    }));
  });
}

/** Walking bass: fondamentale, note dell'accordo e avvicinamento cromatico al prossimo accordo. */
export function walkingBass(slots, transpose, random) {
  return slots.flatMap((slot, slotIndex) => {
    const next = slots[(slotIndex + 1) % slots.length].chord;
    const beats = Math.max(1, Math.round(slot.dur));
    const root = bassRoot(slot.chord, transpose);
    const chordRoot = bassRoot({ rootMidi: slot.chord.rootMidi }, transpose);
    let previous = root;
    return Array.from({ length: beats }, (_, beat) => {
      let note = root;
      if (beat === beats - 1 && beats > 1) {
        const target = bassRoot(next, transpose);
        note = target + (random() < 0.5 ? -1 : 1);
        if (note === previous) note = target + (note < target ? 1 : -1);
      } else if (beat > 0) {
        const tones = [degree(slot.chord, "3"), degree(slot.chord, "5"), 2, 12]
          .map((interval) => chordRoot + interval)
          .filter((tone) => tone !== previous);
        tones.sort((a, b) => Math.abs(a - previous) - Math.abs(b - previous));
        note = tones[random() < 0.7 ? 0 : 1];
      }
      previous = note;
      const dur = slot.dur / beats;
      return {
        track: "bass",
        time: slot.time + beat * dur,
        dur: dur * 0.92,
        chordIndex: slot.chordIndex,
        notes: [note],
        vel: beat === 0 ? 0.9 : 0.75,
      };
    });
  });
}

/** Ritmica dell'accompagnamento: ogni accordo suona almeno una volta. */
export function compHits(line, slots, bar, length) {
  const hits = line ? repeatLine(line, bar, length) : [];
  return slots.flatMap((slot) => {
    const end = slot.time + slot.dur;
    const inside = hits.filter((hit) => hit.time >= slot.time - 1e-9 && hit.time < end - 1e-9);
    const chosen = inside.length ? inside : [{ time: slot.time, dur: slot.dur, token: "x" }];
    return chosen.map((hit) => ({
      slot,
      time: hit.time,
      dur: Math.min(hit.dur, end - hit.time),
      strum: hit.token === "D" ? 1 : hit.token === "U" ? -1 : 0,
    }));
  });
}
