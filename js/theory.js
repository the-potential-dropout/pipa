// Musical theory helpers for Jianpu (简谱) and Pipa notation

export const KEY_SIGNATURES = [
  { label: 'C',  pc: 0,  preferFlat: false, tonicMidi: 60 },
  { label: 'D♭', pc: 1,  preferFlat: true,  tonicMidi: 61 },
  { label: 'D',  pc: 2,  preferFlat: false, tonicMidi: 62 },
  { label: 'E♭', pc: 3,  preferFlat: true,  tonicMidi: 63 },
  { label: 'E',  pc: 4,  preferFlat: false, tonicMidi: 64 },
  { label: 'F',  pc: 5,  preferFlat: true,  tonicMidi: 65 },
  { label: 'F♯', pc: 6,  preferFlat: false, tonicMidi: 66 },
  { label: 'G',  pc: 7,  preferFlat: false, tonicMidi: 67 },
  { label: 'A♭', pc: 8,  preferFlat: true,  tonicMidi: 68 },
  { label: 'A',  pc: 9,  preferFlat: false, tonicMidi: 69 },
  { label: 'B♭', pc: 10, preferFlat: true,  tonicMidi: 70 },
  { label: 'B',  pc: 11, preferFlat: false, tonicMidi: 71 },
];

export const TIME_SIGNATURES = [
  { label: '4/4', beats: 4, beatUnit: 4, beatsPerMeasure: 4 },
  { label: '3/4', beats: 3, beatUnit: 4, beatsPerMeasure: 3 },
  { label: '2/4', beats: 2, beatUnit: 4, beatsPerMeasure: 2 },
  { label: '6/8', beats: 6, beatUnit: 8, beatsPerMeasure: 3 },
  { label: '3/8', beats: 3, beatUnit: 8, beatsPerMeasure: 1.5 },
  { label: '1/4', beats: 1, beatUnit: 4, beatsPerMeasure: 1 },
];

export const MAJOR_SCALE_OFFSETS = [0, 2, 4, 5, 7, 9, 11]; // degrees 1..7

export const NOTE_NAMES_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const NOTE_NAMES_FLAT  = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

export const DURATION_PRESETS = [
  { value: 4,    label: 'Whole',      short: '1',    dashes: 3, underlines: 0, dotted: false, shortcut: 'W' },
  { value: 3,    label: 'Dotted ½',   short: '½·',   dashes: 2, underlines: 0, dotted: false, shortcut: ''  },
  { value: 2,    label: 'Half',       short: '½',    dashes: 1, underlines: 0, dotted: false, shortcut: 'H' },
  { value: 1.5,  label: 'Dotted ¼',   short: '¼·',   dashes: 0, underlines: 0, dotted: true,  shortcut: ''  },
  { value: 1,    label: 'Quarter',    short: '¼',    dashes: 0, underlines: 0, dotted: false, shortcut: 'Q' },
  { value: 0.75, label: 'Dotted ⅛',   short: '⅛·',   dashes: 0, underlines: 1, dotted: true,  shortcut: ''  },
  { value: 0.5,  label: 'Eighth',     short: '⅛',    dashes: 0, underlines: 1, dotted: false, shortcut: 'E' },
  { value: 0.25, label: 'Sixteenth',  short: '1/16', underlines: 2, dashes: 0, dotted: false, shortcut: 'S' },
];

// Authentic common Pipa right-hand / articulation symbols
export const PIPA_TECHNIQUES = [
  { id: '',      symbol: '',   label: 'None',          desc: 'Clear technique' },
  { id: 'tan',   symbol: 'ˊ',  label: '弹 tán',        desc: 'Pluck outward (index)' },
  { id: 'tiao',  symbol: 'ˋ',  label: '挑 tiāo',       desc: 'Pluck inward (thumb)' },
  { id: 'lun',   symbol: '↻',  label: '轮 lún',        desc: '5-finger tremolo roll' },
  { id: 'gun',   symbol: '※',  label: '滚 gǔn',        desc: 'Fast alternating roll' },
  { id: 'sao',   symbol: '彡', label: '扫 sǎo',        desc: 'Outward strum' },
  { id: 'fu',    symbol: '彳', label: '拂 fú',         desc: 'Inward strum' },
  { id: 'yao',   symbol: '～', label: '摇 yáo',        desc: 'Finger shake / tremolo' },
  { id: 'fan',   symbol: '○',  label: '泛 fàn',        desc: 'Harmonic overtone' },
  { id: 'rou',   symbol: '⌇',  label: '揉 róu',        desc: 'Left-hand vibrato' },
  { id: 'tui',   symbol: '↑',  label: '推 tuī',        desc: 'Push string bend' },
  { id: 'la',    symbol: '↓',  label: '拉 lā',         desc: 'Pull string bend' },
];

export function getKeySignature(keyLabel) {
  return KEY_SIGNATURES.find(k => k.label === keyLabel) || KEY_SIGNATURES[2]; // default D
}

export function getTimeSignature(tsLabel) {
  return TIME_SIGNATURES.find(t => t.label === tsLabel) || TIME_SIGNATURES[0]; // default 4/4
}

export function freqToMidiFloat(freq, a4 = 440) {
  return 69 + 12 * Math.log2(freq / a4);
}

export function midiToFreq(midi, a4 = 440) {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi, preferFlat = false) {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const name = preferFlat ? NOTE_NAMES_FLAT[pc] : NOTE_NAMES_SHARP[pc];
  return `${name}${octave}`;
}

/**
 * Convert a MIDI note number to Jianpu degree, accidental, and octave offset
 * relative to the selected key's tonic MIDI (where tonicMidi is degree 1, octave 0).
 */
export function midiToJianpu(midi, keyLabel = 'D', octaveShift = 0) {
  const key = getKeySignature(keyLabel);
  const baseTonic = key.tonicMidi + octaveShift * 12;
  const rel = Math.round(midi) - baseTonic;
  const octave = Math.floor(rel / 12);
  const semi = ((rel % 12) + 12) % 12;

  const sharpMap = {
    0:  { degree: 1, accidental: ''  },
    1:  { degree: 1, accidental: '#' },
    2:  { degree: 2, accidental: ''  },
    3:  { degree: 2, accidental: '#' },
    4:  { degree: 3, accidental: ''  },
    5:  { degree: 4, accidental: ''  },
    6:  { degree: 4, accidental: '#' },
    7:  { degree: 5, accidental: ''  },
    8:  { degree: 5, accidental: '#' },
    9:  { degree: 6, accidental: ''  },
    10: { degree: 6, accidental: '#' },
    11: { degree: 7, accidental: ''  },
  };

  const flatMap = {
    0:  { degree: 1, accidental: ''  },
    1:  { degree: 2, accidental: 'b' },
    2:  { degree: 2, accidental: ''  },
    3:  { degree: 3, accidental: 'b' },
    4:  { degree: 3, accidental: ''  },
    5:  { degree: 4, accidental: ''  },
    6:  { degree: 5, accidental: 'b' },
    7:  { degree: 5, accidental: ''  },
    8:  { degree: 6, accidental: 'b' },
    9:  { degree: 6, accidental: ''  },
    10: { degree: 7, accidental: 'b' },
    11: { degree: 7, accidental: ''  },
  };

  const mapped = (key.preferFlat ? flatMap : sharpMap)[semi];
  return {
    degree: mapped.degree,
    accidental: mapped.accidental,
    octave: Math.max(-2, Math.min(2, octave)),
  };
}

/**
 * Convert a Jianpu note object into a MIDI note number.
 */
export function jianpuToMidi(note, keyLabel = 'D', octaveShift = 0) {
  if (!note || note.degree === 0) return null;
  const key = getKeySignature(keyLabel);
  const degIdx = Math.max(1, Math.min(7, note.degree)) - 1;
  let midi = key.tonicMidi + octaveShift * 12 + MAJOR_SCALE_OFFSETS[degIdx] + (note.octave || 0) * 12;
  if (note.accidental === '#') midi += 1;
  else if (note.accidental === 'b') midi -= 1;
  return midi;
}

/**
 * Inspect duration into Jianpu visual representation:
 * - dashes: trailing '—' bars (for durations >= 2)
 * - underlines: number of lines below digit (0, 1, 2, 3)
 * - dotted: trailing augmentation dot '·'
 */
export function decomposeDuration(duration) {
  const d = roundBeat(duration);
  if (d >= 4)    return { underlines: 0, dotted: false, dashes: 3 };
  if (d >= 3.5)  return { underlines: 0, dotted: true,  dashes: 2 };
  if (d >= 3)    return { underlines: 0, dotted: false, dashes: 2 };
  if (d >= 2.5)  return { underlines: 0, dotted: true,  dashes: 1 };
  if (d >= 2)    return { underlines: 0, dotted: false, dashes: 1 };
  if (d >= 1.5)  return { underlines: 0, dotted: true,  dashes: 0 };
  if (d >= 1)    return { underlines: 0, dotted: false, dashes: 0 };
  if (d >= 0.75) return { underlines: 1, dotted: true,  dashes: 0 };
  if (d >= 0.5)  return { underlines: 1, dotted: false, dashes: 0 };
  if (d >= 0.375)return { underlines: 2, dotted: true,  dashes: 0 };
  if (d >= 0.25) return { underlines: 2, dotted: false, dashes: 0 };
  return { underlines: 3, dotted: false, dashes: 0 };
}

export function roundBeat(val) {
  return Math.round(val * 1000) / 1000;
}

export function makeId() {
  return 'n_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
}

export function createNote(overrides = {}) {
  return {
    id: makeId(),
    degree: 1,       // 0 = rest, 1..7 = scale degrees
    octave: 0,       // -2..2
    accidental: '',  // '', '#', 'b'
    duration: 1,     // in beats (quarter = 1)
    lyric: '',
    tech: '',        // Pipa technique id
    tie: false,      // tie/slur to next note
    ...overrides,
  };
}

/**
 * Format a single note as compact Jianpu ASCII text.
 * Example: #5'_, (sharp 5, high octave, eighth), 3-, 0
 */
export function formatNoteText(note) {
  let s = '';
  if (note.degree === 0) {
    s = '0';
  } else {
    if (note.accidental === '#') s += '#';
    else if (note.accidental === 'b') s += 'b';
    s += String(note.degree);
    if (note.octave > 0) s += "'".repeat(note.octave);
    if (note.octave < 0) s += ','.repeat(Math.abs(note.octave));
  }
  const { underlines, dotted, dashes } = decomposeDuration(note.duration);
  if (underlines > 0) s += '_'.repeat(underlines);
  if (dotted) s += '.';
  if (dashes > 0) s += ' ' + '- '.repeat(dashes).trim();
  if (note.tie) s += '~';
  return s;
}

/**
 * Export full score as clean readable plain-text Jianpu.
 */
export function exportScoreToText(score) {
  const header = [
    score.title || 'Untitled',
    score.subtitle ? score.subtitle : null,
    `1=${score.key}  ${score.timeSignature}  ♩=${score.bpm}`,
    '',
  ].filter(v => v !== null);

  const lines = [];
  score.measures.forEach((m, idx) => {
    const tokens = m.notes.map(formatNoteText).join(' ');
    const prefix = m.repeatStart ? '|: ' : '';
    const suffix = m.repeatEnd ? ' :|' : '';
    lines.push(`${prefix}${tokens}${suffix}`);
    if (m.breakAfter || (idx + 1) % 4 === 0) {
      lines.push('__BREAK__');
    }
  });

  const rows = [];
  let current = [];
  for (const item of lines) {
    if (item === '__BREAK__') {
      if (current.length) rows.push('| ' + current.join(' | ') + ' |');
      current = [];
    } else {
      current.push(item);
    }
  }
  if (current.length) rows.push('| ' + current.join(' | ') + ' ||');

  return [...header, ...rows].join('\n');
}

/**
 * Parse plain-text Jianpu back into structured measures.
 * Supports:
 * - Header metadata: `1=D`, `4/4`, `♩=96` or `bpm=96`
 * - Notes: `#5'`, `b3,`, `1_`, `2__`, `3.`, `0`, `~` tie
 * - Dashes `-` or `—` extending the preceding note by +1 beat
 * - Bar lines `|`, `||`, `|:`, `:|`
 */
export function parseTextJianpu(rawText) {
  const lines = rawText.replace(/\r/g, '').split('\n');
  let title = '';
  let key = null;
  let timeSignature = null;
  let bpm = null;

  const musicLines = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const keyMatch = trimmed.match(/1\s*=\s*([A-G][#b♯♭]?)/);
    const tsMatch  = trimmed.match(/\b(4\/4|3\/4|2\/4|6\/8|3\/8|1\/4)\b/);
    const bpmMatch = trimmed.match(/(?:♩|bpm)\s*=\s*(\d{2,3})/i);

    const looksLikeHeader =
      keyMatch || tsMatch || bpmMatch ||
      (!/[|0-7]/.test(trimmed) && !title);

    if (looksLikeHeader && !/[|]/.test(trimmed)) {
      if (keyMatch) {
        const raw = keyMatch[1].replace('#', '♯').replace('b', '♭');
        if (KEY_SIGNATURES.some(k => k.label === raw)) key = raw;
      }
      if (tsMatch) timeSignature = tsMatch[1];
      if (bpmMatch) bpm = Math.max(30, Math.min(240, Number(bpmMatch[1])));
      if (!keyMatch && !tsMatch && !bpmMatch && !title) {
        title = trimmed;
      }
      continue;
    }

    if (keyMatch && !key) {
      const raw = keyMatch[1].replace('#', '♯').replace('b', '♭');
      if (KEY_SIGNATURES.some(k => k.label === raw)) key = raw;
    }
    if (tsMatch && !timeSignature) timeSignature = tsMatch[1];
    if (bpmMatch && !bpm) bpm = Math.max(30, Math.min(240, Number(bpmMatch[1])));

    musicLines.push(trimmed);
  }

  const ts = getTimeSignature(timeSignature || '4/4');
  const measures = [];

  for (let li = 0; li < musicLines.length; li++) {
    const line = musicLines[li];
    // Split on barlines while preserving repeat markers
    const chunks = line.split(/(\|\||\|:|:\||\|)/).map(s => s.trim()).filter(Boolean);

    let pendingRepeatStart = false;
    let lineMeasures = [];

    for (const chunk of chunks) {
      if (chunk === '|:') {
        pendingRepeatStart = true;
        continue;
      }
      if (chunk === ':|') {
        if (lineMeasures.length) lineMeasures[lineMeasures.length - 1].repeatEnd = true;
        continue;
      }
      if (chunk === '|' || chunk === '||') {
        continue;
      }

      const tokens = chunk.split(/\s+/).filter(Boolean);
      const notes = [];

      for (const tok of tokens) {
        if (/^[-—–]+$/.test(tok)) {
          if (notes.length) {
            notes[notes.length - 1].duration = roundBeat(notes[notes.length - 1].duration + tok.length);
          }
          continue;
        }
        const m = tok.match(/^([#b♯♭]?)([0-7])([',’]*)([_]*)(\.?)(~?)$/);
        if (!m) continue;
        const [, acc, deg, octStr, undStr, dotStr, tieStr] = m;
        let octave = 0;
        for (const ch of octStr) {
          if (ch === "'" || ch === '’') octave++;
          else if (ch === ',') octave--;
        }
        let duration = 1;
        if (undStr.length === 1) duration = 0.5;
        else if (undStr.length === 2) duration = 0.25;
        else if (undStr.length >= 3) duration = 0.125;
        if (dotStr) duration = roundBeat(duration * 1.5);

        notes.push(createNote({
          degree: Number(deg),
          accidental: acc === '♯' ? '#' : acc === '♭' ? 'b' : acc,
          octave: Math.max(-2, Math.min(2, octave)),
          duration,
          tie: tieStr === '~',
        }));
      }

      if (notes.length) {
        lineMeasures.push({
          id: makeId(),
          notes,
          repeatStart: pendingRepeatStart,
          repeatEnd: false,
          breakAfter: false,
        });
        pendingRepeatStart = false;
      }
    }

    if (lineMeasures.length) {
      lineMeasures[lineMeasures.length - 1].breakAfter = true;
      measures.push(...lineMeasures);
    }
  }

  // If no barlines were supplied, auto-bar by time signature
  if (!measures.length) return null;

  const totalBeats = measures.reduce((sum, m) => sum + m.notes.reduce((a, n) => a + n.duration, 0), 0);
  if (measures.length === 1 && totalBeats > ts.beatsPerMeasure + 0.01) {
    const flat = measures[0].notes;
    return {
      title,
      key,
      timeSignature,
      bpm,
      measures: reflowNotesIntoMeasures(flat, ts.beatsPerMeasure),
    };
  }

  return { title, key, timeSignature, bpm, measures };
}

/**
 * Reflow a flat array of notes cleanly into measures matching beatsPerMeasure.
 */
export function reflowNotesIntoMeasures(notes, beatsPerMeasure = 4, perLine = 4) {
  const measures = [];
  let bucket = [];
  let acc = 0;

  for (const n of notes) {
    if (acc > 0 && acc + n.duration > beatsPerMeasure + 0.001) {
      measures.push({
        id: makeId(),
        notes: bucket,
        repeatStart: false,
        repeatEnd: false,
        breakAfter: false,
      });
      bucket = [];
      acc = 0;
    }
    bucket.push(n);
    acc = roundBeat(acc + n.duration);

    if (Math.abs(acc - beatsPerMeasure) < 0.001 || acc > beatsPerMeasure) {
      measures.push({
        id: makeId(),
        notes: bucket,
        repeatStart: false,
        repeatEnd: false,
        breakAfter: false,
      });
      bucket = [];
      acc = 0;
    }
  }

  if (bucket.length) {
    measures.push({
      id: makeId(),
      notes: bucket,
      repeatStart: false,
      repeatEnd: false,
      breakAfter: false,
    });
  }

  measures.forEach((m, i) => {
    m.breakAfter = (i + 1) % perLine === 0 && i < measures.length - 1;
  });

  if (!measures.length) {
    measures.push({
      id: makeId(),
      notes: [createNote({ degree: 1, duration: 1 })],
      repeatStart: false,
      repeatEnd: false,
      breakAfter: false,
    });
  }
  return measures;
}

export function measureBeatSum(measure) {
  return roundBeat(measure.notes.reduce((sum, n) => sum + n.duration, 0));
}
