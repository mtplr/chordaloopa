<p align="center"><img src="icons/logo.svg" alt="Chordaloopa" width="360" /></p>

<p align="center"><b>Backing tracks from a chord chart, right in your browser.</b><br />
For improvisation, ear training and practice. No account, no backend, works offline.<br />

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-orange" />
  <a href="https://github.com/mtplr/chordaloopa/actions/workflows/pages.yml"><img alt="Build status" src="https://github.com/mtplr/chordaloopa/actions/workflows/pages.yml/badge.svg?branch=main" /></a>
</p>

**[Open the app](https://mtplr.github.io/chordaloopa/)**

![Chordaloopa playing Autumn Leaves](docs/screenshot.png)

## Features

**Band**
- 21 styles with matching drums, bass and comping, grouped by genre: rock, pop, even 8ths and 16ths, R&B, rock 12/8, funk, disco, blues shuffle, jazz swing, jazz ballad (also double time), bossa nova, samba, reggae, hip-hop, country, latin son, waltz, slow 6/8, metronome
- A **tuner** (voice, soprano, alto, tenor and baritone sax with written and concert pitch, guitar, ukulele, bass) and a **metronome** with its own tempo, one tap away in the top bar
- Sampled acoustic drums with velocity layers and round-robin, electric and upright bass, grand piano and guitar; synthesized 808 kit, electric piano, organ, pad and synth bass
- Walking bass, voice-led chord voicings, fills, intensity (1–5), swing and humanize
- Mixer with volume and mute per track, plus reverb

**Writing**
- An iReal Pro-style **chart**: sections (A, B, Verse…), repeats, first and second endings, `%`, Segno, Coda, D.S. al Coda, D.C. al Fine, N.C., hits and meter changes
- Write it as **text** or edit it on the **grid** with drag & drop: the two views stay in sync, with undo and redo
- Paste the text of a **chord page** and get the chart with its Verse, Chorus and other sections
- Import your **iReal Pro** charts and playlists (repeats and jumps are followed, not flattened), and copy any chart back as an iReal Pro link
- Chord symbols with extensions (`Gm7`, `A7b9`, `Ddim7`, `B7+`), lead-sheet shorthand (`G-7`, `CΔ7`, `Bø`, `C^7`) or roman numerals with a key (`ii V7 Imaj7 @Bb`)
- Progression generator and reharmonizer by key, genre and complexity; the result can replace the chart, become a new section or replace the selected bars
- Step pattern editor with your own saved styles (JSON import/export)

**Practice**
- Count-in (1 or 2 bars), tap tempo, speed trainer
- Loop only the bars you select, with the band following the chart
- Piano and guitar diagram of the current chord, chords shown as roman numerals
- Cycle through all 12 keys, random silent bars, ear training with hidden chords
- **Harmony analysis**: the key of each section tinted in pastel colours, roman numerals by function, ii–V–I brackets, secondary dominants and tritone substitutions with arrows to where they resolve
- Every chord spelled out under its symbol, 3rd and 5th highlighted; optional scale suggestions
- Chart written for transposing instruments (B♭, E♭, A) while the band stays in concert pitch

**Take it with you**
- Export MP3, WAV or multitrack MIDI
- Library with four standards ready to play (Autumn Leaves, Fly Me to the Moon, Blue Bossa, Summertime), your own sessions (with folders) and shareable links
- **Setlists** that play song after song on their own, and **Print / PDF** of a chart or a whole setlist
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

1. Type a chart in **Chart**, pick a preset, or open **Library** and load a standard.
2. Pick a **Style** and a tempo in the top bar, then press **Play** (or the space bar).
3. The chart fills up as each chord plays and moves on to the next one. Under every chord you see its notes: the **3rd in yellow**, the **5th in blue**.

Click a chord on the chart, then press Play or Space to start from there; drag across several bars to loop just those (click once to go back to the whole chart).

The tabs next to the chart hold the rest: **Sound** (instruments and mixer), **Groove** (bar length, choruses, play-in key, intensity, swing), **Write** (progression generator), **Practice** (count-in, 12 keys, ear training, speed trainer). **Export** saves MP3, WAV or MIDI.

| Key | Does |
|---|---|
| `Space` or `P` | Play or stop |
| `Enter` | Tap tempo |
| `+` / `-` | Transpose a semitone up or down |
| `1` `2` `3` `4` | Bar length: 1x, 2x, ½x, ¼x |
| `E` | Edit the chart on the grid |
| `B` | Write the chart in C, B♭, E♭ or A |
| `S` | Save settings |

## Tuner and metronome

Both open from the top bar (on phones, the bar at the bottom) and close with ✕ or `Esc`.

**Tuner** uses the microphone; nothing is recorded or sent anywhere. Pick your instrument: voice, soprano, alto, tenor or baritone sax, guitar, ukulele (high G), bass, or chromatic. For saxophones the big note is the **written** one, with the concert pitch underneath. For strings it follows the nearest string; tap a string to stay on it. The needle turns green within 5 cents, and you can change the reference A4. Opening the tuner stops the loop and the metronome, so it only hears you.

**Metronome** has its own tempo, beats per bar, subdivisions, accent and tap tempo. It starts from the song's tempo, **Use song tempo** copies it again, and it keeps clicking with the panel closed (the button stays lit). The metronome and the loop stop each other.

<img src="docs/tuner.png" alt="Tuner reading a note" width="360" />

The microphone needs HTTPS or `localhost`.

## Scales and harmony

**Scales** shows, under each chord, the notes of its scale (chord tones coloured, avoid notes struck through) and a panel below the chart lets you pick another scale for that chord (Dorian, Altered, Harmonic minor…); `,` and `.` cycle through them. The choice is saved with the session, and the piano diagram tints the scale notes.

**Harmony** analyses the chart: the key of each section, a roman numeral under every chord coloured by function (tonic, subdominant, dominant), secondary dominants (V7/ii), tritone substitutions, borrowed chords and ii–V–I brackets, plus a summary. Each key area tints its bars in its own pastel colour, with a label where the key changes. Arrows (switch them off with **Arrows**) point from each secondary dominant or tritone substitution to the chord it resolves to. Modal passages (a long vamp, or keys that wander without dominants) are read as modes ("D dorian"), and you can force the key from the menu or with `key=` on a section. **Print recap** prints the chart with the analysis in colour (arrows become a → mark). With **Diagram** on, the guitar neck shows the chord and scale notes over 12 frets. The analysis uses [tonal](https://github.com/tonaljs/tonal) (MIT, in `vendor/`) and loads only the first time you switch it on.

![Harmony analysis: key areas in pastel colours, roman numerals, ii–V–I brackets and resolution arrows](docs/harmony.png)

## Transposing instruments

The **Key** button above the chart cycles through `C`, `Bb`, `Eb` and `A`. It rewrites what you read (chords, notes and scales) for your instrument: trumpet and tenor sax in `Bb`, alto and baritone sax in `Eb`, clarinet in `A`. The sound, the progression you typed and the exports stay in concert pitch. To transpose the music itself use `+` and `-`.

## Importing a chord sheet

1. On a chord page (Ultimate Guitar or similar) select the text with the chords and copy it.
2. Open **Library**, find **Chord sheet**, paste, add a title if you like and press **Import**.
3. Press **Load** on the new song in **My sessions**.

`[Intro]`, `[Verse]`, `[Chorus]` and the other headers become sections; a header written again without chords repeats the earlier one. The words are thrown away. A sheet does not say how long each chord lasts, so **every chord becomes one bar** (bar lines already in the text win): check the lengths on the grid. With a capo the chords stay as written, and the app tells you they sound lower than the record.

A link on its own does not work: the browser is not allowed to read another site, and the sites' terms usually forbid automated copying. Only import what you are allowed to use; the app keeps it in your browser and sends it nowhere.

## Importing from iReal Pro

1. In iReal Pro share a song or a playlist as **HTML**, or copy its `irealb://` link.
2. Open **Library**, then **Open exported file**, or paste the link and press **Import**.
3. The songs appear in **My sessions** with their sections, repeats, tempo and ending chord. Use the search box to find one.

Your sessions stay in this browser (IndexedDB), so large playlists fit. Clearing the site data removes them: use **Export** in the Library to keep a backup.

Repeats, first and second endings, Segno, Coda, D.S./D.C., N.C. and meter changes arrive as a chart you can edit, not flattened. Chords that share a bar are split in equal parts, and the app tells you about anything it could not follow. To go back to iReal Pro use **iReal Pro link** (under Export, or on a session in the Library) and paste the link in iReal Pro. Only import charts you are allowed to use; the app keeps them in your browser and sends them nowhere.

## Writing a chart

A chart is plain text. Bars are separated by `|`, and the layout (lines, spaces) is free: the grid above shows the result. Each bar lasts **Bar length** (1x is one bar of the meter); two chords in a bar share it.

```text
[A] |: E9 | G-6 | E9 | G-6 |
    | D | D7 Db7 C7 B7 |1. E9 | A7 Bb7 A7 :|
                       |2. E9 | A7 D6 ||
[B] | D7 | % | G6 | % | E7 | % | A7 | % ||
[A] | E9 | G-6 | E9 | G-6 | D | D7 Db7 C7 B7 | E9 | A7 D6 |]
```

| You write | It means |
|---|---|
| `[A]` `[Verse x2 int=4 style=bossa fill=off]` | Section. Options: `xN` plays it N times, `int=` intensity 1–5, `style=` another style, `fill=off` no drum fill, `key=Bb` key for roman numerals |
| `\| C \| F G \|` | Bars. Two chords share the bar; `C_G` works too |
| `C . . F` | Chords on beats: C gets three beats, F one. The grid draws each chord as wide as its beats, with slashes on the beats it holds; in the editor, `[` and `]` shorten or lengthen the picked chord by a beat |
| `%` `%%` | Repeat the previous bar, or the previous two |
| `\|: … :\|` `:\| x3` | Repeat (twice, or 3 times). `{ }` works too |
| `\|1. … :\| \|2. …` | First and second ending |
| `Segno` `Coda` `To Coda` `Fine` | Markers (also 𝄋 𝄌) |
| `D.S. al Coda` `D.S. al Fine` `D.C. al Fine` `D.C. al Coda` `D.S.` `D.C.` | Jumps, written at the end of a bar |
| `N.C.` | No chord: the drums keep playing |
| `C!` `>C` | A hit (the band stops after it) · a chord pushed an eighth early |
| `T3/4` | Meter change from this bar |
| `(Bb7)` `"Solos"` | Alternate chord and annotation, shown only |
| `ii V7 Imaj7 @Bb` | Roman numerals with a key: converted when you leave the box |

After a **D.S.** or **D.C.** the repeats are not played again, and only the last ending is played. A chart with a single section and no repeats plays as a simple loop; anything else plays as a song, once per chorus in the exports (**Choruses** in Groove). Chord shorthand accepted: `m`, `-`, `maj7`, `Δ7`, `^7`, `M7`, `m7b5`, `ø`, `h7`, `dim`, `°`, `o7`, `dim(maj7)`, `aug`, `+`, `6`, `9`, `11`, `13`, `b5`, `#5`, `b9`, `#9`, `#11`, `add9`, `sus`.

### On the grid

Press **Edit** (or `E`). Click a bar to select it (Shift for a range), drag it to move it (Alt, or **Copy: on**, copies), double-click or just type to write its chords, press `Delete` to remove it. Drag a symbol from the palette onto a bar, or click it with a bar selected: repeats, endings, Segno, Coda, jumps, `%`, N.C., meter. The chips under the palette are the chords of the key set in **Write**. Drag a section's name to reorder sections. `Ctrl/Cmd+Z` undoes; the text box always shows what you have written, and editing it by hand works as before. **Loop selection** practises only the selected bars.

## Setlists and printing

In the **Library**, create a setlist, press **Add to setlist** on any song, and reorder with the arrows or by dragging. **Play all** plays the songs in order, each for the number of choruses set in Groove, and moves on by itself. **Print** (and **Print / PDF** under Export) opens the print dialog with one lead-sheet page per song: choose “Save as PDF” to get a file. Sessions can be put in **folders** from the Library.

## Ending

Songs (charts with sections, repeats or jumps), and any chart with an **Ending chord** (under the progression), close the MP3, WAV and MIDI exports with one held bar and a crash. Leave the field empty to let a plain loop export as a loop.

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
src/chart      chart text → model → play order → engine (parse, serialize, unroll, compile, edit)
src/storage    settings, sessions, setlists, built-in songs, chord sheet and iReal Pro import
src/ui         DOM (grid, editor, library, print)
```

Plain ES modules, no bundler, no npm dependencies.

## Tests

```bash
npm test   # Node 22+
```

## Roadmap

Ideas for later: sampled electric piano, brush kit, mixer solo/pan, stem export, Web MIDI, a melody line, beat positions from iReal charts. Requests and bug reports go in the [issues](https://github.com/mtplr/chordaloopa/issues).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and licenses

Chordaloopa is made by [Matteo Paolieri](https://matteopaolieri.com). Code: [MIT](LICENSE).

Third-party files in `vendor/` keep their own licenses ([details](vendor/LICENSES.md)):

- [Tone.js](https://tonejs.github.io/) (MIT) and [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0)
- Piano: *Salamander Grand Piano V2* by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Drums, bass and guitar samples (CC0): Versilian Studios, FreePats, Karoryfer Samples
- iReal Pro link decoding follows [pianosnake/ireal-reader](https://github.com/pianosnake/ireal-reader) (MIT), based on notes by [ironss/accompaniser](https://github.com/ironss/accompaniser). iReal Pro is a trademark of its owner; this project is not affiliated with it.
