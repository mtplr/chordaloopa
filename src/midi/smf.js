// Writer Standard MIDI File (puro): restituisce un Uint8Array.
import { DRUMS } from "../engine/drums.js";

export const MIDI_PPQ = 480;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function bytesFromString(value) {
  return Array.from(String(value), (char) => char.charCodeAt(0));
}

function numberToBytes(value, byteCount) {
  const bytes = new Array(byteCount);
  for (let index = byteCount - 1; index >= 0; index -= 1) {
    bytes[index] = value & 0xff;
    value >>= 8;
  }
  return bytes;
}

export function encodeVariableLength(value) {
  let buffer = value & 0x7f;
  const bytes = [];
  while ((value >>= 7) > 0) {
    buffer <<= 8;
    buffer |= ((value & 0x7f) | 0x80);
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) {
      buffer >>= 8;
    } else {
      break;
    }
  }
  return bytes;
}

function concatByteArrays(arrays) {
  const totalLength = arrays.reduce((sum, array) => sum + array.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  arrays.forEach((array) => {
    output.set(array, offset);
    offset += array.length;
  });
  return output;
}

function createMetaEvent(type, data) {
  return [0xff, type, ...encodeVariableLength(data.length), ...data];
}

function createTrackChunk(events) {
  const sorted = [...events].sort((a, b) => {
    if (a.tick !== b.tick) {
      return a.tick - b.tick;
    }
    return (a.order || 0) - (b.order || 0);
  });

  const bytes = [];
  let lastTick = 0;
  sorted.forEach((event) => {
    const delta = Math.max(0, event.tick - lastTick);
    bytes.push(...encodeVariableLength(delta), ...event.bytes);
    lastTick = event.tick;
  });
  bytes.push(...encodeVariableLength(0), 0xff, 0x2f, 0x00);

  const data = new Uint8Array(bytes);
  return concatByteArrays([
    Uint8Array.from([0x4d, 0x54, 0x72, 0x6b]),
    Uint8Array.from(numberToBytes(data.length, 4)),
    data,
  ]);
}

const PROGRAMS = { piano: 0, epiano: 4, organ: 16, guitar: 25, pad: 89, upright: 32, finger: 33, synth: 38 };
const TRACKS = [
  { id: "comp", name: "Chords", channel: 0, velocity: 88 },
  { id: "bass", name: "Bass", channel: 1, velocity: 96 },
  { id: "pad", name: "Pad", channel: 2, velocity: 64 },
  { id: "drums", name: "Drums", channel: 9 },
];

export function createMidiFile({ events, bpm, timeSignature, instruments = {}, meters = [] }) {
  const tempo = Math.round(60000000 / bpm);
  const metaTrack = createTrackChunk([
    { tick: 0, order: 0, bytes: createMetaEvent(0x03, bytesFromString("Chordaloopa")) },
    { tick: 0, order: 1, bytes: createMetaEvent(0x51, numberToBytes(tempo, 3)) },
    { tick: 0, order: 2, bytes: createMetaEvent(0x58, [timeSignature[0], Math.round(Math.log2(timeSignature[1])), 24, 8]) },
    // cambi di metro a metà brano: [{time (quarti), timeSignature:[n, d]}]
    ...meters.filter((meter) => meter.time > 0).map((meter) => ({
      tick: Math.round(meter.time * MIDI_PPQ),
      order: 2,
      bytes: createMetaEvent(0x58, [meter.timeSignature[0], Math.round(Math.log2(meter.timeSignature[1])), 24, 8]),
    })),
  ]);

  const chunks = [metaTrack];
  TRACKS.forEach((track) => {
    const trackEvents = events.filter((event) => event.track === track.id);
    if (trackEvents.length === 0) return;

    const midiEvents = [{ tick: 0, order: 0, bytes: createMetaEvent(0x03, bytesFromString(track.name)) }];
    if (track.id !== "drums") {
      const program = PROGRAMS[track.id === "pad" ? "pad" : instruments[track.id]] ?? (track.id === "bass" ? 33 : 0);
      midiEvents.push({ tick: 0, order: 1, bytes: [0xc0 | track.channel, program] });
    }
    trackEvents.forEach((event) => {
      const tick = Math.round(event.time * MIDI_PPQ);
      const offTick = Math.max(tick + 1, Math.round((event.time + event.dur) * MIDI_PPQ));
      const notes = track.id === "drums" ? [DRUMS[event.inst].midi] : event.notes;
      const velocity = track.id === "drums" ? clamp(Math.round(event.vel * 127), 1, 127) : track.velocity;
      notes.forEach((note) => {
        const midiNote = clamp(note, 0, 127);
        midiEvents.push({ tick, order: 3, bytes: [0x90 | track.channel, midiNote, velocity] });
        midiEvents.push({ tick: offTick, order: 2, bytes: [0x80 | track.channel, midiNote, 0] });
      });
    });
    chunks.push(createTrackChunk(midiEvents));
  });

  const header = Uint8Array.from([
    0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x01,
    ...numberToBytes(chunks.length, 2),
    ...numberToBytes(MIDI_PPQ, 2),
  ]);
  return concatByteArrays([header, ...chunks]);
}
