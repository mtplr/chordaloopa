<p align="center"><img src="icons/logo.svg" alt="Chordaloopa" width="360" /></p>

<p align="center"><b>Backing tracks from a chord chart, right in your browser.</b><br />
For improvisation, ear training and practice. No account, no backend, works offline.</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-orange" />
  <img alt="No build step" src="https://img.shields.io/badge/build-none-success" />
</p>

[Versione italiana](README.it.md)

![Chordaloopa playing a funk loop](docs/screenshot.png)

## Features

**Band**
- 16 styles with matching drums, bass and comping: rock, pop, funk, disco, blues shuffle, jazz swing, jazz ballad, bossa nova, samba, reggae, hip-hop, country, latin son, waltz, slow 6/8, metronome
- Sampled acoustic drums, electric and upright bass, grand piano and guitar; synthesized 808 kit, electric piano, organ, pad and synth bass
- Walking bass, voice-led chord voicings, fills, intensity (1–5), swing and humanize
- Mixer with volume and mute per track, plus reverb

**Writing**
- Chord symbols with extensions (`Gm7`, `A7b9`, `Ddim7`, `B7+`) or roman numerals with a key (`ii V7 Imaj7 @Bb`)
- Progression generator and reharmonizer by key, genre and complexity
- Song structure: sections with their own progression, repeats and intensity
- Step pattern editor with your own saved styles (JSON import/export)

**Practice**
- Count-in, tap tempo, speed trainer
- Cycle through all 12 keys, random silent bars, ear training with hidden chords
- Scale suggestions and guide tones

**Take it with you**
- Export MP3, WAV or multitrack MIDI
- Session library and shareable links
- Installable PWA that works offline

## Quick start

Download or clone the repository, then:

| System | Command |
|---|---|
| macOS | double-click `avvia.command` |
| Linux | `./avvia.sh` |
| Anything | `python3 -m http.server 5173`, then open <http://localhost:5173> |

The app needs a server: opening `index.html` as a file will not work.

**Install as an app:** use *Install app* (Chrome, Edge, Android) or *Share → Add to Home Screen* (iOS Safari). Installation requires HTTPS or `localhost`.

## Writing progressions

```text
| Am7 | Dm7 G7 | Cmaj7 | E7 |
ii V7 Imaj7 vim7 @Eb
```

Supported: `m`, `m7`, `maj7`, `7`, `7+`, `m7b5`, `dim`, `aug`, `6`, `9`, `11`, `13`, `b5`, `#5`, `b9`, `#9`, `#11`, `add9`, `sus`. Time signatures use `X/X` (numerator 1–12, denominator 1, 2, 4, 8 or 16).

## Pattern editor

<img src="docs/pattern-editor.png" alt="Step pattern editor" width="520" />

## Project layout

```text
src/theory     chords, voicing and voice leading
src/engine     styles + progression → timed events (live, audio export and MIDI share it)
src/generator  progression generator, roman numerals
src/styles     style library and custom styles
src/audio      Tone.js playback, offline render, MP3/WAV
src/midi       MIDI file writer
src/ui         DOM
```

Plain ES modules, no bundler, no npm dependencies. See [architecture.md](architecture.md) (Italian).

## Tests

```bash
npm test   # Node 22+
```

## Roadmap

Open items live in [backlog.md](backlog.md): sampled electric piano, brush kit, mixer solo/pan, stem export, Web MIDI.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and licenses

Code: [MIT](LICENSE).

Third-party files in `vendor/` keep their own licenses ([details](vendor/LICENSES.md)):

- [Tone.js](https://tonejs.github.io/) (MIT) and [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0)
- Piano: *Salamander Grand Piano V2* by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Drums, bass and guitar samples (CC0): Versilian Studios, FreePats, Karoryfer Samples
