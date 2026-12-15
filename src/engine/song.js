// Struttura del brano: concatena le sezioni (puro). Senza sezioni è il normale loop.
import { barQuarters, buildEvents, cycleQuarters, loopQuarters } from "./arrangement.js";

/** Un finale: accordo tenuto, cassa e crash. `song.endChord` vince sul primo accordo del brano. */
function endingEvents(song, firstSection, start) {
  const bar = barQuarters(song.timeSignature);
  const events = buildEvents(
    { ...song, progression: [{ ...(song.endChord ?? firstSection.progression[0]), share: 1 }], chordLength: "1m", intensity: 3 },
    { length: bar },
  ).filter((event) => event.time === 0 || (event.track !== "drums" && event.time < 0.001));
  const held = events
    .filter((event) => event.track !== "drums")
    .map((event) => ({ ...event, time: start, dur: bar }));
  return [
    ...held,
    { track: "drums", inst: "kick", time: start, dur: 0.45, vel: 0.95 },
    { track: "drums", inst: "crash", time: start, dur: bar, vel: 0.75 },
  ];
}

/**
 * @param song come per buildEvents, più `sections`: [{name, progression, repeat, intensity, fill}]
 * @param options.cycles ripetizioni dell'intero brano (default: il loop di riproduzione)
 * @param options.ending aggiunge il finale (export)
 * @returns {events, length, sections: [{name, progression, start, end}], meters: [{time, timeSignature}]}
 */
export function buildTimeline(song, { cycles, ending = false } = {}) {
  const parts = song.sections?.length ? song.sections : null;
  let events = [];
  const sections = [];
  const meters = [];
  let length = 0;

  if (!parts) {
    length = cycles ? cycleQuarters(song) * cycles : loopQuarters(song);
    events = buildEvents(song, { length }).map((event) => ({ ...event, sectionIndex: 0 }));
    sections.push({ name: "", progression: song.progression, start: 0, end: length });
  } else {
    for (let pass = 0; pass < (cycles ?? 1); pass += 1) {
      parts.forEach((part, index) => {
        const ownStyle = part.style && part.style !== song.style;
        const partSong = {
          ...song,
          progression: part.progression,
          intensity: part.intensity ?? song.intensity,
          seed: song.seed + index * 101,
          timeSignature: part.timeSignature ?? song.timeSignature,
          style: part.style ?? song.style,
          // la bozza del sequencer vale solo per lo stile che si sta modificando
          styleDef: ownStyle ? undefined : song.styleDef,
        };
        const repeat = Math.max(1, Number(part.repeat) || 1);
        const raw = cycleQuarters(partSong) * repeat;
        // le sezioni finiscono sempre sulla battuta
        const bar = barQuarters(partSong.timeSignature);
        const partLength = Math.ceil(raw / bar - 1e-9) * bar;
        const offset = length;
        events.push(...buildEvents(partSong, { length: partLength, accent: true, fillAtEnd: part.fill !== false })
          .map((event) => ({ ...event, time: event.time + offset, sectionIndex: index })));
        sections[index] ??= { name: part.name, progression: part.progression, start: offset, end: offset + partLength };
        if (pass === 0) meters.push({ time: offset, timeSignature: partSong.timeSignature });
        length += partLength;
      });
    }
  }

  if (ending) {
    // il finale cade sempre sul primo quarto di una battuta
    const bar = barQuarters(song.timeSignature);
    length = Math.ceil(length / bar - 1e-9) * bar;
    const first = parts ? parts[0] : song;
    events.push(...endingEvents(song, first, length).map((event) => ({ ...event, sectionIndex: 0 })));
    length += barQuarters(song.timeSignature);
  }
  return { events, length, sections, meters };
}

/** Opzioni per gli export: un brano suona una volta, il loop `repeats` volte; finale se previsto. */
export function exportOptions(song, repeats) {
  const isSong = Boolean(song.sections?.length);
  return { cycles: isSong ? Math.max(1, Number(song.formRepeats) || 1) : repeats, ending: isSong || Boolean(song.endChord) };
}

/** Una battuta di click prima dell'attacco. */
export function countInEvents(timeSignature) {
  const [beats, denominator] = timeSignature;
  return Array.from({ length: beats }, (_, beat) => ({
    track: "drums",
    inst: beat === 0 ? "clickStrong" : "clickWeak",
    time: (beat * 4) / denominator,
    dur: 0.06,
    vel: beat === 0 ? 1 : 0.7,
  }));
}
