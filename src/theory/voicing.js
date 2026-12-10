// Voicing degli accordi (puro).
export function getClosedVoicingNotes(chord) {
  const pitchClasses = [];
  chord.intervals.forEach((interval) => {
    const pitchClass = ((interval % 12) + 12) % 12;
    if (!pitchClasses.includes(pitchClass)) {
      pitchClasses.push(pitchClass);
    }
  });
  pitchClasses.sort((a, b) => a - b);
  return pitchClasses.map((interval) => chord.rootMidi + interval);
}

export function applyVoicing(_midiNotes, mode, chord) {
  const closed = getClosedVoicingNotes(chord);
  if (mode === "open") {
    return closed
      .map((note, index) => note + (index % 2 === 1 ? 12 : 0))
      .sort((a, b) => a - b);
  }
  if (mode === "drop2") {
    if (closed.length < 2) {
      return closed;
    }
    const voiced = [...closed];
    voiced[voiced.length - 2] -= 12;
    return voiced.sort((a, b) => a - b);
  }
  if (mode === "shell") {
    const root = chord.rootMidi;
    const thirdInterval = chord.intervals.find((interval) => interval === 3 || interval === 4);
    const seventhInterval = chord.intervals.find((interval) => interval === 9 || interval === 10 || interval === 11);
    const shell = [root];
    if (thirdInterval !== undefined) {
      shell.push(root + thirdInterval);
    }
    if (seventhInterval !== undefined) {
      const note = root + seventhInterval;
      if (!shell.includes(note)) {
        shell.push(note);
      }
    }
    return shell.sort((a, b) => a - b);
  }
  return closed;
}

export function chordMidiNotes(chord, mode = "closed", semitones = 0) {
  return applyVoicing(chord.notes, mode, chord).map((note) => note + semitones);
}

/** Note essenziali: con più di 4 suoni si tolgono prima la quinta e poi la fondamentale. */
function essentialPitchClasses(chord, semitones) {
  let intervals = [...chord.intervals];
  if (intervals.length > 4) intervals = intervals.filter((i) => i !== 7);
  if (intervals.length > 4) intervals = intervals.filter((i) => i !== 0);
  return [...new Set(intervals.slice(0, 4).map((i) => (((chord.rootMidi + i + semitones) % 12) + 12) % 12))];
}

/**
 * Voicing con voice leading: tra tutti i rivolti intorno al Do centrale sceglie
 * quello più vicino all'accordo precedente.
 */
export function voiceLead(chord, previous, semitones = 0, center = 60) {
  const pitchClasses = essentialPitchClasses(chord, semitones).sort((a, b) => a - b);
  const mean = (notes) => notes.reduce((sum, n) => sum + n, 0) / notes.length;
  const distance = (from, to) => from.reduce(
    (sum, note) => sum + Math.min(...to.map((other) => Math.abs(other - note))), 0);

  let best = null;
  let bestCost = Infinity;
  for (let inversion = 0; inversion < pitchClasses.length; inversion += 1) {
    for (let octave = 3; octave <= 5; octave += 1) {
      const notes = [];
      pitchClasses.forEach((_, i) => {
        const pc = pitchClasses[(inversion + i) % pitchClasses.length];
        let note = octave * 12 + pc;
        while (notes.length && note <= notes[notes.length - 1]) note += 12;
        notes.push(note);
      });
      const movement = previous ? distance(notes, previous) + distance(previous, notes) : 0;
      const cost = movement + Math.abs(mean(notes) - center) * 1.5;
      if (cost < bestCost) {
        best = notes;
        bestCost = cost;
      }
    }
  }
  return best;
}
