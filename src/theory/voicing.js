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
