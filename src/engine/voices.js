// Voice pool for the offline render (pure).
// Creating a synth per event makes the render quadratic; reusing one while it is still
// sounding piles up envelopes. So only a voice that is already free is reused.

/**
 * @param create builds a new voice
 * `acquire(start, end)` must be called in order of `start`; `end` is when the voice is free again.
 */
export function createVoicePool(create) {
  const voices = [];
  return {
    acquire(start, end) {
      let item = voices.find((candidate) => candidate.freeAt <= start);
      if (!item) {
        item = { voice: create() };
        voices.push(item);
      }
      item.freeAt = end;
      return item.voice;
    },
    get size() {
      return voices.length;
    },
  };
}
