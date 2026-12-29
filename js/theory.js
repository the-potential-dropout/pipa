// Musical theory helpers for Modified Jianpu (改良简谱) and Pipa notation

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
  { id: '',      symbol: '',   zh: '无指法',   en: 'None',      descZh: '清除指法',           descEn: 'Clear technique' },
  { id: 'tan',   symbol: 'ˊ',  zh: '弹 tán',   en: 'tan',       descZh: '食指向外弹出',       descEn: 'Pluck outward (index)' },
  { id: 'tiao',  symbol: 'ˋ',  zh: '挑 tiāo',  en: 'tiao',      descZh: '大指向内挑入',       descEn: 'Pluck inward (thumb)' },
  { id: 'lun',   symbol: '↻',  zh: '轮 lún',   en: 'lun',       descZh: '五指轮指连音',       descEn: '5-finger tremolo roll' },
  { id: 'gun',   symbol: '※',  zh: '滚 gǔn',   en: 'gun',       descZh: '快速弹挑滚奏',       descEn: 'Fast alternating roll' },
  { id: 'sao',   symbol: '彡', zh: '扫 sǎo',   en: 'sao',       descZh: '向右扫弦',           descEn: 'Outward strum' },
  { id: 'fu',    symbol: '彳', zh: '拂 fú',    en: 'fu',        descZh: '向左拂弦',           descEn: 'Inward strum' },
  { id: 'yao',   symbol: '～', zh: '摇 yáo',   en: 'yao',       descZh: '摇指长音',           descEn: 'Finger shake / tremolo' },
  { id: 'fan',   symbol: '○',  zh: '泛 fàn',   en: 'fan',       descZh: '泛音',               descEn: 'Harmonic overtone' },
  { id: 'rou',   symbol: '⌇',  zh: '揉 róu',   en: 'rou',       descZh: '左手揉弦',           descEn: 'Left-hand vibrato' },
  { id: 'tui',   symbol: '↑',  zh: '推 tuī',   en: 'tui',       descZh: '左手推弦升音',       descEn: 'Push string bend' },
  { id: 'la',    symbol: '↓',  zh: '拉 lā',    en: 'la',        descZh: '左手拉弦',           descEn: 'Pull string bend' },
];

// Modified Jianpu: Piano-style Dynamics (力度记号)
export const DYNAMICS = [
  { id: 'ppp', symbol: 'ppp', zh: '极弱',     en: 'pianississimo', gain: 0.22 },
  { id: 'pp',  symbol: 'pp',  zh: '很弱',     en: 'pianissimo',    gain: 0.34 },
  { id: 'p',   symbol: 'p',   zh: '弱',       en: 'piano',         gain: 0.48 },
  { id: 'mp',  symbol: 'mp',  zh: '中弱',     en: 'mezzo-piano',   gain: 0.62 },
  { id: 'mf',  symbol: 'mf',  zh: '中强',     en: 'mezzo-forte',   gain: 0.78 },
  { id: 'f',   symbol: 'f',   zh: '强',       en: 'forte',         gain: 0.94 },
  { id: 'ff',  symbol: 'ff',  zh: '很强',     en: 'fortissimo',    gain: 1.08 },
  { id: 'fff', symbol: 'fff', zh: '极强',     en: 'fortississimo', gain: 1.22 },
  { id: 'sfz', symbol: 'sfz', zh: '特强',     en: 'sforzando',     gain: 1.18, accent: true },
  { id: 'fp',  symbol: 'fp',  zh: '强后即弱', en: 'forte-piano',   gain: 0.98, fpDrop: true },
];

// Modified Jianpu: Volume Hairpins & Gradual Tempo Changes (渐强/渐弱/渐慢/渐快)
export const HAIRPINS = [
  { id: 'cresc',   label: 'cresc.',  zh: '渐强',   en: 'Crescendo',    symbol: '<' },
  { id: 'dim',     label: 'dim.',    zh: '渐弱',   en: 'Diminuendo',   symbol: '>' },
  { id: 'rit',     label: 'rit.',    zh: '渐慢',   en: 'Ritardando',   symbol: 'rit.' },
  { id: 'accel',   label: 'accel.',  zh: '渐快',   en: 'Accelerando',  symbol: 'accel.' },
  { id: 'a tempo', label: 'a tempo', zh: '回原速', en: 'Return tempo', symbol: 'a tempo' },
  { id: 'morendo', label: 'morendo', zh: '渐消失', en: 'Dying away',   symbol: 'morendo' },
];

// Modified Jianpu: Tempo Markings (速度记号)
export const TEMPO_MARKS = [
  { text: 'Largo',      zh: '广板',   en: 'Very slow',       bpm: 50  },
  { text: 'Adagio',     zh: '柔板',   en: 'Slow & stately',  bpm: 66  },
  { text: 'Andante',    zh: '行板',   en: 'Walking pace',    bpm: 84  },
  { text: 'Moderato',   zh: '中板',   en: 'Moderate',        bpm: 102 },
  { text: 'Allegretto', zh: '小快板', en: 'Fairly lively',   bpm: 116 },
  { text: 'Allegro',    zh: '快板',   en: 'Fast & bright',   bpm: 132 },
  { text: 'Presto',     zh: '急板',   en: 'Very fast',       bpm: 164 },
  { text: 'Rubato',     zh: '自由',   en: 'Expressive time', bpm: null },
];

// Modified Jianpu: Emotion & Character Prompts (情绪 / 表情记号)
export const EXPRESSION_MARKS = [
  { text: 'dolce',        zh: '柔和甜美', en: 'Sweetly' },
  { text: 'espressivo',   zh: '富有表情', en: 'Expressively' },
  { text: 'cantabile',    zh: '如歌地',   en: 'Songlike' },
  { text: 'legato',       zh: '连贯流畅', en: 'Smoothly' },
  { text: 'staccato',     zh: '断奏轻快', en: 'Detached' },
  { text: 'tranquillo',   zh: '宁静安详', en: 'Calmly' },
  { text: 'grazioso',     zh: '优雅轻盈', en: 'Gracefully' },
  { text: 'appassionato', zh: '充满激情', en: 'Passionately' },
  { text: 'agitato',      zh: '激动不安', en: 'Agitated' },
  { text: 'maestoso',     zh: '庄严雄伟', en: 'Majestic' },
  { text: 'con fuoco',    zh: '热情如火', en: 'With fire' },
  { text: 'morendo',      zh: '渐渐消失', en: 'Fading away' },
];

export function getDynamicGain(dynId) {
  const found = DYNAMICS.find(d => d.id === dynId);
  return found ? found.gain : null;
}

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

export function jianpuToMidi(note, keyLabel = 'D', octaveShift = 0) {
  if (!note || note.degree === 0) return null;
  const key = getKeySignature(keyLabel);
  const degIdx = Math.max(1, Math.min(7, note.degree)) - 1;
  let midi = key.tonicMidi + octaveShift * 12 + MAJOR_SCALE_OFFSETS[degIdx] + (note.octave || 0) * 12;
  if (note.accidental === '#') midi += 1;
  else if (note.accidental === 'b') midi -= 1;
  return midi;
}

// Rewrite one note for another key so it keeps its pitch.
// Spelled by letter name (4 in F is B♭, so in C it becomes ♭7, not ♯6).
function respell(note, fromKey, fromShift, toKey, toShift) {
  const midi = jianpuToMidi(note, fromKey, fromShift);
  if (midi === null) return null;
  const letters = 'CDEFGAB';
  const degree = Math.max(1, Math.min(7, note.degree)) - 1;
  let step = (letters.indexOf(fromKey[0]) + degree - letters.indexOf(toKey[0]) + 7) % 7;
  const rel = midi - (getKeySignature(toKey).tonicMidi + toShift * 12);
  let acc = (((rel - MAJOR_SCALE_OFFSETS[step]) % 12) + 18) % 12 - 6;
  const natural = MAJOR_SCALE_OFFSETS.indexOf(((rel % 12) + 12) % 12);
  if (natural >= 0) { step = natural; acc = 0; }   // a plain digit beats ♯3, ♭4, ♯7, ♭1
  else if (Math.abs(acc) > 1) { step = MAJOR_SCALE_OFFSETS.indexOf((((rel - 1) % 12) + 12) % 12); acc = 1; }
  return {
    degree: step + 1,
    accidental: acc === 1 ? '#' : acc === -1 ? 'b' : '',
    octave: Math.round((rel - acc - MAJOR_SCALE_OFFSETS[step]) / 12),
  };
}

function respellScore(score, toKey, toShift) {
  const next = score.measures.flatMap(m => m.notes)
    .map(n => respell(n, score.key, score.octaveShift || 0, toKey, toShift));
  return next.some(n => n && Math.abs(n.octave) > 2) ? null : next;
}

function applySpelling(score, next) {
  score.measures.flatMap(m => m.notes).forEach((n, i) => { if (next[i]) Object.assign(n, next[i]); });
}

// Same sound, new numbers. Returns false (score untouched) if no range fits within two octave dots.
export function rewriteScoreInC(score) {
  for (const shift of [score.octaveShift || 0, 0, 1, -1]) {
    const next = respellScore(score, 'C', shift);
    if (!next) continue;
    applySpelling(score, next);
    score.key = 'C';
    score.octaveShift = shift;
    return true;
  }
  return false;
}

// Move the tune so its tonic lands on C. `realKey` is the key it actually sounds in,
// which can differ from the written 1=. Returns false (score untouched) if it can't be written.
export function moveScoreToC(score, realKey = score.key) {
  if (realKey !== score.key) {
    const dots = list => list.reduce((sum, n) => sum + (n ? Math.abs(n.octave) : 0), 0);
    const best = [0, -1, 1, -2, 2].map(shift => respellScore(score, realKey, shift))
      .filter(Boolean).sort((a, b) => dots(a) - dots(b))[0];
    if (!best) return false;
    applySpelling(score, best);
  }
  score.key = 'C';
  return true;
}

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
    degree: 1,
    octave: 0,
    accidental: '',
    duration: 1,
    lyric: '',
    tech: '',
    tie: false,
    dyn: '',      // ppp, pp, p, mp, mf, f, ff, fff, sfz, fp
    hairpin: '',  // cresc, dim, rit, accel, a tempo, morendo
    expr: '',     // Tempo / emotion / custom prompt above note
    ...overrides,
  };
}

export function formatNoteText(note) {
  const parts = [];
  if (note.expr) parts.push(`{${note.expr}}`);
  if (note.dyn) parts.push(`[${note.dyn}]`);
  if (note.hairpin) {
    const hMap = { cresc: '<', dim: '>' };
    parts.push(`[${hMap[note.hairpin] || note.hairpin}]`);
  }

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
  parts.push(s);
  return parts.join(' ');
}

export function exportScoreToText(score) {
  const header = [
    score.title || '未命名乐谱',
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
  const validDyn = new Set(DYNAMICS.map(d => d.id));
  const hairpinMap = {
    '<': 'cresc', cresc: 'cresc', 'cresc.': 'cresc',
    '>': 'dim', dim: 'dim', 'dim.': 'dim', decresc: 'dim', 'decresc.': 'dim',
    rit: 'rit', 'rit.': 'rit',
    accel: 'accel', 'accel.': 'accel',
    'a tempo': 'a tempo', atempo: 'a tempo',
    morendo: 'morendo',
  };

  for (let li = 0; li < musicLines.length; li++) {
    const line = musicLines[li];
    const chunks = line.split(/(\|\||\|:|:\||\|)/).map(s => s.trim()).filter(Boolean);

    let pendingRepeatStart = false;
    let pendingDyn = '';
    let pendingHairpin = '';
    let pendingExpr = '';
    const lineMeasures = [];

    for (const chunk of chunks) {
      if (chunk === '|:') { pendingRepeatStart = true; continue; }
      if (chunk === ':|') {
        if (lineMeasures.length) lineMeasures[lineMeasures.length - 1].repeatEnd = true;
        continue;
      }
      if (chunk === '|' || chunk === '||') continue;

      const tokens = chunk.match(/\{[^}]+\}|\[[^\]]+\]|[^\s]+/g) || [];
      const notes = [];

      for (const tok of tokens) {
        if (tok.startsWith('{') && tok.endsWith('}')) {
          pendingExpr = tok.slice(1, -1).trim();
          continue;
        }
        if (tok.startsWith('[') && tok.endsWith(']')) {
          const inner = tok.slice(1, -1).trim();
          const low = inner.toLowerCase();
          if (validDyn.has(low)) pendingDyn = low;
          else if (hairpinMap[low]) pendingHairpin = hairpinMap[low];
          else pendingExpr = inner;
          continue;
        }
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
          dyn: pendingDyn,
          hairpin: pendingHairpin,
          expr: pendingExpr,
        }));
        pendingDyn = '';
        pendingHairpin = '';
        pendingExpr = '';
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
