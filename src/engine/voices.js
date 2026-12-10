// Pool di voci per il render offline (puro).
// Creare un synth per ogni evento rende il render quadratico; riusarlo mentre sta ancora
// suonando riaccavalla gli inviluppi. Si riusa quindi solo una voce già libera.

/**
 * @param create costruisce una voce nuova
 * `acquire(start, end)` va chiamata in ordine di `start`; `end` è quando la voce torna libera.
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
