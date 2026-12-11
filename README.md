<p align="center"><img src="icons/logo.svg" alt="Chordaloopa" width="360" /></p>

<p align="center"><b>Backing tracks from a chord chart, right in your browser.</b><br />
For improvisation, ear training and practice. No account, no backend, works offline.<br />

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-orange" />
  <img alt="No build step" src="https://img.shields.io/badge/build-none-success" />
</p>

**[Open the app](https://mtplr.github.io/chordaloopa/)** · [Versione italiana](README.it.md)

![Chordaloopa playing Autumn Leaves](docs/screenshot.png)

## Features

**Band**
- 16 styles with matching drums, bass and comping: rock, pop, funk, disco, blues shuffle, jazz swing, jazz ballad, bossa nova, samba, reggae, hip-hop, country, latin son, waltz, slow 6/8, metronome
- Sampled acoustic drums with velocity layers and round-robin, electric and upright bass, grand piano and guitar; synthesized 808 kit, electric piano, organ, pad and synth bass
- Walking bass, voice-led chord voicings, fills, intensity (1–5), swing and humanize
- Mixer with volume and mute per track, plus reverb

**Writing**
- Import your **iReal Pro** charts and playlists
- Chord symbols with extensions (`Gm7`, `A7b9`, `Ddim7`, `B7+`) or roman numerals with a key (`ii V7 Imaj7 @Bb`)
- Progression generator and reharmonizer by key, genre and complexity
- Song structure: sections with their own progression, repeats and intensity
- Step pattern editor with your own saved styles (JSON import/export)

**Practice**
- Count-in, tap tempo, speed trainer
- Cycle through all 12 keys, random silent bars, ear training with hidden chords
- Every chord spelled out under its symbol, 3rd and 5th highlighted; optional scale suggestions
- Chart written for transposing instruments (B♭, E♭, A) while the band stays in concert pitch

**Take it with you**
- Export MP3, WAV or multitrack MIDI
- Library with four standards ready to play (Autumn Leaves, Fly Me to the Moon, Blue Bossa, Summertime), your own sessions and shareable links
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

## How to use

1. Type a chord chart in **Progression**, pick a preset, or open **Library** and load a standard.
2. Pick a **Style** and a tempo in the top bar, then press **Play** (or the space bar).
3. The chart fills up as each chord plays and moves on to the next one. Under every chord you see its notes: the **3rd in yellow**, the **5th in blue**.

The tabs next to the chart hold the rest: **Sound** (instruments and mixer), **Groove** (chord duration, intensity, swing), **Write** (progression generator), **Practice** (count-in, 12 keys, ear training, speed trainer). **Export** saves MP3, WAV or MIDI.

| Key | Does |
|---|---|
| `Space` or `P` | Play or stop |
| `Enter` | Tap tempo |
| `+` / `-` | Transpose a semitone up or down |
| `1` `2` `3` `4` | Chord duration: 1 bar, 2 bars, 2 beats, 1 beat |
| `B` | Write the chart in C, B♭, E♭ or A |
| `S` | Save settings |

## Transposing instruments

The **Key** button above the chart cycles through `C`, `Bb`, `Eb` and `A`. It rewrites what you read (chords, notes and scales) for your instrument: trumpet and tenor sax in `Bb`, alto and baritone sax in `Eb`, clarinet in `A`. The sound, the progression you typed and the exports stay in concert pitch. To transpose the music itself use `+` and `-`.

## Importing from iReal Pro

1. In iReal Pro share a song or a playlist as **HTML**, or copy its `irealb://` link.
2. Open **Library**, then **Open exported file**, or paste the link and press **Import**.
3. The songs appear in **My sessions** with their sections, repeats, tempo and ending chord. Use the search box to find one.

Your sessions stay in this browser (IndexedDB), so large playlists fit. Clearing the site data removes them: use **Export** in the Library to keep a backup.

Chords that share a bar are split in equal parts. D.C., D.S., coda jumps and mid-song meter changes are not followed: the app tells you when a chart has them. Only import charts you are allowed to use; the app keeps them in your browser and sends them nowhere.

## Writing progressions

Each chord lasts as long as **Chord duration** says; bar lines are only for reading. To put two chords in one bar join them with an underscore: `| Dm7 | G7 | Cmaj7_A7 |`.

```text
| Am7 | Dm7 G7 | Cmaj7 | E7 |
ii V7 Imaj7 vim7 @Eb
```

Supported: `m`, `m7`, `maj7`, `7`, `7+`, `m7b5`, `dim`, `aug`, `6`, `9`, `11`, `13`, `b5`, `#5`, `b9`, `#9`, `#11`, `add9`, `sus`. Time signatures use `X/X` (numerator 1–12, denominator 1, 2, 4, 8 or 16).

## Ending

Songs with sections, and any chart with an **Ending chord** (under the progression), close the MP3, WAV and MIDI exports with one held bar and a crash. Leave the field empty to let a plain loop export as a loop.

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
src/storage    settings, sessions, built-in songs, iReal Pro import
src/ui         DOM
```

Plain ES modules, no bundler, no npm dependencies.

## Tests

```bash
npm test   # Node 22+
```

## Roadmap

Ideas for later: sampled electric piano, brush kit, mixer solo/pan, stem export, Web MIDI. Requests and bug reports go in the [issues](https://github.com/mtplr/chordaloopa/issues).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and licenses

Chordaloopa is made by [Matteo Paolieri](https://matteopaolieri.com). Code: [MIT](LICENSE).

Third-party files in `vendor/` keep their own licenses ([details](vendor/LICENSES.md)):

- [Tone.js](https://tonejs.github.io/) (MIT) and [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0)
- Piano: *Salamander Grand Piano V2* by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Drums, bass and guitar samples (CC0): Versilian Studios, FreePats, Karoryfer Samples
- iReal Pro link decoding follows [pianosnake/ireal-reader](https://github.com/pianosnake/ireal-reader) (MIT), based on notes by [ironss/accompaniser](https://github.com/ironss/accompaniser). iReal Pro is a trademark of its owner; this project is not affiliated with it.
