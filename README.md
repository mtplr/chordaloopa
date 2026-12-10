# Chordaloopa

Chordaloopa is a browser app to practice ear training and improvisation with chord progressions in a continuous loop.

## Features

- Installable PWA that works offline, with update notification
- Session library: save, load, duplicate, delete, import/export JSON
- `avvia.command` (macOS) / `avvia.sh` (Linux): start a local server and open the app

- Song structure: named sections with their own progression, repeats and intensity, end-of-section fills, count-in, ending on export
- Pattern editor: edit drum, bass and chord patterns on a step grid and save your own styles (JSON import/export)
- Progression generator and reharmonizer by key, genre and complexity; roman numeral input such as `ii V7 Imaj7 @Bb`
- Practice tools: count-in, speed trainer, 12-key cycle, silent bars, ear training
- Export to MP3, WAV and multitrack MIDI
- Chord progression input with extended symbols such as `G7`, `Gm7`, `A6`, `Ddim7`, `A7b9`, `B7+`
- Adjustable tempo (`BPM`) with `Tap` button and space-bar tap tempo capture
- 16 styles with matching drums, bass and comping: rock, pop, funk, disco, blues shuffle, jazz swing, jazz ballad, bossa nova, samba, reggae, hip-hop, country, latin son, waltz, slow 6/8, metronome
- Generated walking bass, voice-led chord voicings, drum fills, intensity (1-5) and humanize controls
- Sampled acoustic drum kit, electric and upright bass, grand piano and guitar; synthesized 808 kit, electric piano, organ, pad and synth bass
- Time signature input in `X/X` format (default `4/4`)
- Chord, bass and drum kit sound selectors, plus a mixer with volume and mute per track and reverb
- `Bb` checkbox to transpose playback down 1 tone (`-2 semitones`) while keeping written chords unchanged
- `+` / `-` semitone buttons to rewrite the written progression instantly
- Save current settings in browser (`Save Settings`)
- MP3 export of 4 full loop cycles
- MIDI export with chord, bass and drum tracks, plus drag-and-drop ready download chip for DAW import
- Live chord list with active chord highlight while playing
- Explicit runtime/resource error reporting in the status area

## Tech Stack

- HTML
- CSS
- JavaScript
- [Tone.js](https://tonejs.github.io/)

## Run Locally

1. Clone/download this repository.
2. Start a local static server from the project folder:

```bash
python3 -m http.server 5173
```

3. Open `http://localhost:5173`.
4. Click `Play`.

No backend is required. Run the tests with `npm test` (Node 22+, no dependencies).

## Usage

1. Set `BPM` or use `Tap` / space bar.
2. Choose a beat style.
3. Choose chord duration.
4. Select instrument.
5. Enter time signature (for example `4/4`, `3/4`, `5/4`).
6. Write your progression, for example:

```text
| Am | F | G | E |
```

7. Optional: use `+` / `-` to transpose the written progression by semitone.
8. Optional: enable `Bb` to hear everything 1 tone lower without changing the written symbols.
9. Click `Play` to start the loop.
10. Optional: export `MP3` or `MIDI`.
11. Optional: click `Save Settings` to store current values in browser local storage.

## Time Signature Validation

- Format must be `X/X` (e.g. `4/4`).
- Numerator: `1` to `12`
- Denominator: `1`, `2`, `4`, `8`, or `16`

If invalid, the app shows an explicit error in the status area.

## Notes

- If a sample bank fails to load, a synth patch is used instead.
- Sample and library licenses: [vendor/LICENSES.md](vendor/LICENSES.md).
- MP3 export uses local `lamejs` encoder in-browser.
- MIDI export generates a standard `.mid` file in-browser.
- Saved settings are auto-loaded on next page open in the same browser.
- If MP3 export is silent, check the mixer volumes and mute boxes.
- First playback may take a moment while audio assets load.
