# pipa · 简谱

An interactive, printable **Jianpu (简谱 / numbered musical notation)** editor and live **microphone melody transcriber** tailored for pipa and any melodic instrument.

## Live Site

https://the-potential-dropout.github.io/pipa/

## Features

- **Authentic Jianpu Engraving**: Stacked high/low octave dots, eighth/sixteenth underlines (减时线), sustain dashes (增时线), augmentation dots (`·`), accidentals (`♯`/`♭`), tie arcs, repeat barlines (`|:`, `:|`), and double ending bars (`||`).
- **Live Microphone Transcription**: Turn on the mic, sing or play any melody, and watch YIN pitch detection map frequencies straight onto Jianpu notes in your chosen key (`1=C` through `1=B`) with a live waveform scope, cents tuning gauge, snap grid (`1/4`, `1/8`, `1/16`), sensitivity slider, and automatic rest detection.
- **Pipa-Ready Notation**: Optional row for traditional pipa techniques (`弹 ˊ`, `挑 ˋ`, `轮 ↻`, `滚 ※`, `扫 彡`, `拂 彳`, `摇 ～`, `泛 ○`, `揉 ⌇`, `推 ↑`, `拉 ↓`) plus inline editable lyrics.
- **Built-in Plucked Audio Playback**: Play your score from the start or cursor with a Web Audio pipa-inspired plucked synth (plus soft piano and pure tone), tempo control, metronome click, and looping.
- **Rice Paper & Inkstone Themes**: Warm light/dark themes and clean `@media print` sheet music output for saving PDFs.
- **Local Library & Import/Export**: Auto-saves to `localStorage`, ships with starter scores (*茉莉花*, *友谊地久天长*, *小星星*, blank), and supports JSON export/import plus plain-text Jianpu parsing.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1`–`7` / `0` | Set or insert note degree / rest |
| `'` / `,` (or `]` / `[`) | Raise / lower octave |
| `#` / `b` | Toggle sharp / flat |
| `W` `H` `Q` `E` `S` | Whole / Half / Quarter / Eighth / Sixteenth |
| `.` | Toggle augmentation dot |
| `T` | Toggle tie to next note |
| `I` | Toggle Edit / Insert mode |
| `←` / `→` | Select previous / next note |
| `Enter` / `Backspace` | Insert note after / delete note |
| `Space` | Play / Stop from selection |
| `M` | Start / Stop microphone listening |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |

## Running Locally

No build step required — serve the directory with any static HTTP server (HTTPS or `localhost` is required by browsers for microphone access):

```bash
npx serve .
```
