// Built-in starter scores for Pipa Modified Jianpu Studio (改良简谱)
import { createNote, makeId } from './theory.js';
import { PRESETS } from './presets.js';

function n(degree, duration = 1, opts = {}) {
  return createNote({ degree, duration, ...opts });
}

function m(notes, extra = {}) {
  return {
    id: makeId(),
    notes,
    repeatStart: false,
    repeatEnd: false,
    breakAfter: false,
    ...extra,
  };
}

export function createJasmineFlower() {
  return {
    id: 'sample_jasmine',
    title: '茉莉花',
    subtitle: '江苏民歌 · 改良简谱示范',
    composer: '传统曲目',
    key: 'D',
    timeSignature: '4/4',
    bpm: 88,
    octaveShift: 0,
    updatedAt: Date.now(),
    measures: [
      m([
        n(3, 1,   { lyric: '好', tech: 'tan',  expr: 'Andante dolce', dyn: 'p' }),
        n(3, 0.5, { lyric: '一', tech: 'tiao' }),
        n(5, 0.5, { lyric: '朵', tech: 'tan' }),
        n(6, 0.5, { lyric: '美', tech: 'tiao', hairpin: 'cresc' }),
        n(1, 0.5, { octave: 1, lyric: '丽', tech: 'tan' }),
        n(1, 0.5, { octave: 1, lyric: '的', tech: 'tiao' }),
        n(6, 0.5, { lyric: '茉', tech: 'tan' }),
      ]),
      m([
        n(5, 1,   { lyric: '莉', tech: 'tan', dyn: 'mp' }),
        n(5, 0.5, { lyric: '',   tech: 'tiao' }),
        n(6, 0.5, { lyric: '',   tech: 'tan' }),
        n(5, 2,   { lyric: '花', tech: 'lun', hairpin: 'dim' }),
      ]),
      m([
        n(3, 1,   { lyric: '好', tech: 'tan',  dyn: 'mp' }),
        n(3, 0.5, { lyric: '一', tech: 'tiao' }),
        n(5, 0.5, { lyric: '朵', tech: 'tan' }),
        n(6, 0.5, { lyric: '美', tech: 'tiao', hairpin: 'cresc' }),
        n(1, 0.5, { octave: 1, lyric: '丽', tech: 'tan' }),
        n(1, 0.5, { octave: 1, lyric: '的', tech: 'tiao' }),
        n(6, 0.5, { lyric: '茉', tech: 'tan' }),
      ]),
      m([
        n(5, 1,   { lyric: '莉', tech: 'tan', dyn: 'mf' }),
        n(5, 0.5, { lyric: '',   tech: 'tiao' }),
        n(6, 0.5, { lyric: '',   tech: 'tan' }),
        n(5, 2,   { lyric: '花', tech: 'lun' }),
      ], { breakAfter: true }),
      m([
        n(5, 1,   { lyric: '芬', tech: 'tan', expr: 'espressivo', dyn: 'mf' }),
        n(5, 1,   { lyric: '芳', tech: 'tan' }),
        n(5, 1,   { lyric: '美', tech: 'tan', hairpin: 'cresc' }),
        n(3, 0.5, { lyric: '丽', tech: 'tiao' }),
        n(5, 0.5, { lyric: '',   tech: 'tan' }),
      ]),
      m([
        n(6, 1,   { lyric: '满', tech: 'tan', dyn: 'f' }),
        n(6, 1,   { lyric: '枝', tech: 'tan' }),
        n(5, 2,   { lyric: '桠', tech: 'lun', hairpin: 'dim' }),
      ]),
      m([
        n(3, 1,   { lyric: '又', tech: 'tan',  dyn: 'mp' }),
        n(2, 0.5, { lyric: '香', tech: 'tiao' }),
        n(3, 0.5, { lyric: '',   tech: 'tan' }),
        n(5, 1,   { lyric: '又', tech: 'tan' }),
        n(3, 0.5, { lyric: '白', tech: 'tiao' }),
        n(2, 0.5, { lyric: '',   tech: 'tan' }),
      ]),
      m([
        n(1, 1,   { lyric: '人', tech: 'tan' }),
        n(1, 0.5, { lyric: '人', tech: 'tiao' }),
        n(2, 0.5, { lyric: '',   tech: 'tan' }),
        n(1, 2,   { lyric: '夸', tech: 'lun', dyn: 'p' }),
      ], { breakAfter: true }),
      m([
        n(3, 0.5, { lyric: '让', tech: 'tan',  expr: 'cantabile', dyn: 'mp' }),
        n(2, 0.5, { lyric: '我', tech: 'tiao' }),
        n(1, 0.5, { lyric: '来', tech: 'tan' }),
        n(2, 0.5, { lyric: '将', tech: 'tiao' }),
        n(3, 1,   { lyric: '你', tech: 'tan' }),
        n(5, 1,   { lyric: '摘', tech: 'tan', hairpin: 'cresc' }),
      ]),
      m([
        n(6, 0.5, { lyric: '',   tech: 'tiao', dyn: 'mf' }),
        n(1, 0.5, { octave: 1, lyric: '', tech: 'tan' }),
        n(6, 0.5, { lyric: '',   tech: 'tiao' }),
        n(5, 0.5, { lyric: '',   tech: 'tan' }),
        n(5, 2,   { lyric: '下', tech: 'lun', hairpin: 'dim' }),
      ]),
      m([
        n(3, 1,   { lyric: '送', tech: 'tan',  dyn: 'p', hairpin: 'rit' }),
        n(2, 0.5, { lyric: '给', tech: 'tiao' }),
        n(1, 0.5, { lyric: '别', tech: 'tan' }),
        n(2, 1,   { lyric: '人', tech: 'tan' }),
        n(3, 0.5, { lyric: '家', tech: 'tiao' }),
        n(2, 0.5, { lyric: '',   tech: 'tan' }),
      ]),
      m([
        n(1, 1,   { lyric: '茉', tech: 'tan', hairpin: 'dim' }),
        n(6, 0.5, { octave: -1, lyric: '莉', tech: 'tiao' }),
        n(5, 0.5, { octave: -1, lyric: '',   tech: 'tan' }),
        n(1, 2,   { lyric: '花', tech: 'lun', dyn: 'pp', expr: 'morendo' }),
      ]),
    ],
  };
}

export function createAuldLangSyne() {
  return {
    id: 'sample_auld',
    title: '友谊地久天长',
    subtitle: 'Auld Lang Syne',
    composer: '苏格兰民歌',
    key: 'F',
    timeSignature: '4/4',
    bpm: 96,
    octaveShift: 0,
    updatedAt: Date.now(),
    measures: [
      m([n(0, 3), n(5, 1, { octave: -1, lyric: '怎', expr: 'Moderato', dyn: 'mp' })]),
      m([n(1, 1.5, { lyric: '能' }), n(1, 0.5, { lyric: '忘' }), n(1, 1, { lyric: '记' }), n(3, 1, { lyric: '旧' })]),
      m([n(2, 1.5, { lyric: '日' }), n(1, 0.5, { lyric: '朋' }), n(2, 1, { lyric: '友' }), n(3, 0.5, { lyric: '心' }), n(2, 0.5, { lyric: '' })]),
      m([n(1, 1.5, { lyric: '中' }), n(1, 0.5, { lyric: '能' }), n(3, 1, { lyric: '不' }), n(5, 1, { lyric: '欢', hairpin: 'cresc' })], { breakAfter: true }),
      m([n(6, 3, { lyric: '笑', dyn: 'f' }), n(6, 1, { lyric: '旧' })]),
      m([n(5, 1.5, { lyric: '日', dyn: 'mf' }), n(3, 0.5, { lyric: '朋' }), n(3, 1, { lyric: '友' }), n(1, 1, { lyric: '岂' })]),
      m([n(2, 1.5, { lyric: '能' }), n(1, 0.5, { lyric: '相' }), n(2, 1, { lyric: '忘', hairpin: 'dim' }), n(3, 0.5, { lyric: '友' }), n(2, 0.5, { lyric: '' })]),
      m([n(1, 1.5, { lyric: '谊', dyn: 'mp', hairpin: 'rit' }), n(6, 0.5, { octave: -1, lyric: '地' }), n(6, 1, { octave: -1, lyric: '久' }), n(5, 1, { octave: -1, lyric: '天' })]),
      m([n(1, 4, { lyric: '长', tech: 'lun', dyn: 'p' })]),
    ],
  };
}

export function createTwinkleStar() {
  return {
    id: 'sample_twinkle',
    title: '小星星',
    subtitle: 'Twinkle, Twinkle, Little Star',
    composer: '传统儿歌',
    key: 'C',
    timeSignature: '4/4',
    bpm: 104,
    octaveShift: 0,
    updatedAt: Date.now(),
    measures: [
      m([n(1, 1, { lyric: '一', expr: 'Allegretto', dyn: 'mp' }), n(1, 1, { lyric: '闪' }), n(5, 1, { lyric: '一' }), n(5, 1, { lyric: '闪' })]),
      m([n(6, 1, { lyric: '亮' }), n(6, 1, { lyric: '晶' }), n(5, 2, { lyric: '晶' })]),
      m([n(4, 1, { lyric: '满' }), n(4, 1, { lyric: '天' }), n(3, 1, { lyric: '都' }), n(3, 1, { lyric: '是' })]),
      m([n(2, 1, { lyric: '小' }), n(2, 1, { lyric: '星' }), n(1, 2, { lyric: '星' })], { breakAfter: true }),
      m([n(5, 1, { lyric: '挂' }), n(5, 1, { lyric: '在' }), n(4, 1, { lyric: '天' }), n(4, 1, { lyric: '上' })]),
      m([n(3, 1, { lyric: '放' }), n(3, 1, { lyric: '光' }), n(2, 2, { lyric: '明' })]),
      m([n(5, 1, { lyric: '好' }), n(5, 1, { lyric: '像' }), n(4, 1, { lyric: '许' }), n(4, 1, { lyric: '多' })]),
      m([n(3, 1, { lyric: '小' }), n(3, 1, { lyric: '眼' }), n(2, 2, { lyric: '睛', dyn: 'p' })]),
    ],
  };
}

export function createBlankScore() {
  return {
    id: 'score_' + Date.now().toString(36),
    title: '新乐谱',
    subtitle: '',
    composer: '',
    key: 'D',
    timeSignature: '4/4',
    bpm: 92,
    octaveShift: 0,
    updatedAt: Date.now(),
    measures: [
      m([0, 1, 2, 3].map(() => n(0, 1, { auto: true }))),
    ],
  };
}

export const SAMPLE_TEMPLATES = [
  { id: 'jasmine', group: 'pipa', factory: createJasmineFlower },
  ...PRESETS,
  { id: 'auld',    group: 'simple', factory: createAuldLangSyne },
  { id: 'twinkle', group: 'simple', factory: createTwinkleStar },
  { id: 'blank',   group: 'simple', factory: createBlankScore },
];
