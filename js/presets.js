// Ready-made scores: a traditional tune, and well-known melodies arranged for pipa.
// Only tunes whose copyright has expired belong here, because the site is public.
import { createNote, makeId, midiToJianpu, getTimeSignature } from './theory.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "E5 1 B4 .5 | - 1" → notes. "-" is a rest, "|" is only for reading. ">tech" sets a fingering. */
function line(key, text, shift = 0) {
  const words = text.replace(/\|/g, ' ').trim().split(/\s+/);
  const out = [];
  for (let i = 0; i < words.length; i += 2) {
    const [name, tech] = words[i].split('>');
    const duration = Number(words[i + 1]);
    const m = name.match(/^([A-G])(#?)(\d)$/);
    if ((!m && name !== '-') || !(duration > 0)) throw new Error(`Bad preset note: ${words[i]} ${words[i + 1]}`);
    out.push(m
      ? { ...midiToJianpu(12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] ? 1 : 0), key, shift), duration, tech }
      : { degree: 0, duration, tech: '' });
  }
  return out;
}

/** Marks the first note of a section with a dynamic, a character word or a hairpin. */
const mark = (notes, extra) => notes.map((n, i) => (i ? n : { ...n, ...extra }));

/** Melody notes alternate with an open string below, the classic way to make one pipa sound like two. */
function withDrone(notes, key, open) {
  const drone = line(key, `${open} .25`)[0];
  return notes.flatMap(n => {
    if (!n.degree || n.duration < 0.5 || n.duration * 2 % 1) return [n];
    return Array.from({ length: n.duration * 4 }, (_, i) =>
      ({ ...(i % 2 ? drone : { ...n, dyn: i ? '' : n.dyn, expr: i ? '' : n.expr }), duration: 0.25, tech: i % 2 ? 'tiao' : 'tan' }));
  });
}

const roll = notes => notes.map(n => (n.degree && n.duration >= 1 ? { ...n, tech: 'lun' } : n));

function build({ title, subtitle, composer, key, time, bpm, pickup = 0, octaveShift = 0, perLine = 4, notes }) {
  const full = getTimeSignature(time).beatsPerMeasure;
  const measures = [];
  let room = pickup || full, current = [], stroke = 0;
  const close = () => {
    measures.push({ id: makeId(), notes: current, repeatStart: false, repeatEnd: false, breakAfter: false });
    current = [];
    room = full;
  };
  notes.forEach(({ tech, ...n }) => {
    let left = n.duration, first = true;
    while (left > 0.001) {
      const take = Math.min(left, room);
      const last = left - take < 0.001;
      stroke = n.degree && take <= 1 ? stroke + 1 : 0;
      const auto = !n.degree ? '' : take >= 1.5 ? 'lun' : stroke % 2 ? 'tan' : 'tiao';
      current.push(createNote({
        ...n, ...(first ? {} : { dyn: '', expr: '', hairpin: '' }), duration: take, tie: !last && n.degree > 0, tech: tech ?? auto,
      }));
      left -= take;
      room -= take;
      first = false;
      if (room < 0.001) close();
    }
  });
  if (current.length) close();
  measures.forEach((m, i) => { m.breakAfter = (i + 1) % perLine === 0 && i < measures.length - 1; });
  return {
    id: 'score_' + makeId(), title, subtitle, composer, key, timeSignature: time, bpm, octaveShift, updatedAt: Date.now(), measures,
  };
}

// Suzhou transcription, Essen Folksong Collection (HAN1, "Zizhu diao", III 484).
export function createZizhudiao() {
  const k = 'G';
  // Written a fourth below the source so it sits on the pipa's middle strings.
  const tune = [
    'D4 .75 E4 .25 G4 .5 A4 .5 | E4 .5 D4 .5 B3 1 | D4 .5 A3 .5 B3 .5 D4 .5 | D4 .5 G3 1.5',
    'B3 .5 D4 .5 B3 .5 D4 .5 | A3 .25 B3 .25 A3 .25 G3 .25 G3 1 | G3 .5 D3 1.5',
    'A4 .5 A4 .25 G4 .25 E4 .25 D4 .25 B3 .5 | D4 2 | B3 .375 D4 .125 B3 .25 D4 .25 E4 .25 D4 .25 E4 .25 G4 .25 | D4 2',
    'D4 .75 E4 .25 G4 .5 A4 .5 | E4 .5 D4 .5 D4 .25 B3 .25 A3 .5 | D4 .5 A3 .5 B3 .5 D4 .5 | D4 .5 G3 1.5',
    'G3 .75 E3 .25 D4 .5 D4 .25 B3 .25 | A3 .25 B3 .25 A3 .25 G3 .25 A3 1 | B3 .5 B3 .25 D4 .25 D4 .5 E3 .5 | G3 .75 A3 .25 F#3 .25 E3 .25 D3 .5 | E3 2',
    'G3 .75 E3 .25 D4 .5 D4 .25 B3 .25 | A3 .25 B3 .25 A3 .25 G3 .25 A3 1 | E4 .5 G4 .5 E4 .25 G4 .75 | A4 1 G4 .5 G4 .25 D4 .25 | E4 .5 A4 .5 A4 .25 G4 .25 E4 .5 | D4 2',
  ].map(t => line(k, t, -1));
  tune[0] = mark(tune[0], { dyn: 'mp', expr: 'grazioso' });
  tune[2] = mark(tune[2], { dyn: 'mf' });
  tune[4] = mark(tune[4], { dyn: 'p', expr: 'dolce' });
  tune[5] = mark(tune[5], { dyn: 'mf' });
  return build({
    title: '紫竹调', subtitle: '苏州小调 · 据民歌记谱加注琵琶指法', composer: '江苏民歌', key: k, time: '2/4', bpm: 66, octaveShift: -1, notes: tune.flat(),
  });
}

export function createKorobeiniki() {
  const k = 'C';
  const a = line(k, `E5 1 B4 .5 C5 .5 D5 1 C5 .5 B4 .5 | A4 1 A4 .5 C5 .5 E5 1 D5 .5 C5 .5 | B4 1.5 C5 .5 D5 1 E5 1 | C5 1 A4 1 A4 2 |
    - .5 D5 1 F5 .5 A5 1 G5 .5 F5 .5 | E5 1.5 C5 .5 E5 1 D5 .5 C5 .5 | B4 1 B4 .5 C5 .5 D5 1 E5 1 | C5 1 A4 1 A4 2`);
  const b = line(k, 'E5 2 C5 2 | D5 2 B4 2 | C5 2 A4 2 | G#4 2 B4 2 | E5 2 C5 2 | D5 2 B4 2 | C5 1 E5 1 A5 2 | G#5 4');
  const end = line(k, 'E5>sao .5 E5>sao .5 C5>sao .5 B4>sao .5 A4>sao 2');
  return build({
    title: '货郎 · 俄罗斯方块', subtitle: '俄罗斯民歌 Korobeiniki · 琵琶改编', composer: '俄罗斯民歌', key: k, time: '4/4', bpm: 126,
    notes: [
      ...mark(a, { dyn: 'mf', expr: 'staccato' }),
      ...mark(withDrone(a, k, 'E4'), { dyn: 'f' }),
      ...mark(roll(b), { dyn: 'p', expr: 'legato' }),
      ...mark(withDrone(a, k, 'E4'), { dyn: 'ff', expr: 'con fuoco' }),
      ...mark(end, { dyn: 'sfz' }),
    ],
  });
}

export function createCanon() {
  const k = 'D';
  const theme = line(k, 'F#5 2 E5 2 | D5 2 C#5 2 | B4 2 A4 2 | B4 2 C#5 2');
  const second = line(k, 'D5 1 F#5 1 A5 1 G5 1 | F#5 1 D5 1 F#5 1 E5 1 | D5 1 B4 1 D5 1 A4 1 | G4 1 B4 1 A4 1 G4 1');
  const broken = line(k, `D4 .5 F#4 .5 A4 .5 D5 .5 A3 .5 C#4 .5 E4 .5 A4 .5 | B3 .5 D4 .5 F#4 .5 B4 .5 F#3 .5 A3 .5 C#4 .5 F#4 .5 |
    G3 .5 B3 .5 D4 .5 G4 .5 D3 .5 F#3 .5 A3 .5 D4 .5 | G3 .5 B3 .5 D4 .5 G4 .5 A3 .5 C#4 .5 E4 .5 A4 .5`);
  const run = line(k, `A5 .5 F#5 .25 G5 .25 A5 .5 F#5 .25 G5 .25 A5 .25 A4 .25 B4 .25 C#5 .25 D5 .25 E5 .25 F#5 .25 G5 .25 |
    F#5 .5 D5 .25 E5 .25 F#5 .5 F#4 .25 G4 .25 A4 .25 B4 .25 A4 .25 G4 .25 A4 .25 F#4 .25 G4 .25 A4 .25 |
    G4 .5 B4 .25 A4 .25 G4 .5 F#4 .25 E4 .25 F#4 .25 E4 .25 D4 .25 E4 .25 F#4 .25 G4 .25 A4 .25 B4 .25 |
    G4 .5 B4 .25 A4 .25 B4 .5 C#5 .25 D5 .25 A4 .25 B4 .25 C#5 .25 D5 .25 E5 .25 F#5 .25 G5 .25 A5 .25`);
  return build({
    title: '卡农', subtitle: 'Canon in D · 琵琶改编', composer: '帕赫贝尔 Pachelbel', key: k, time: '4/4', bpm: 66, perLine: 2,
    notes: [
      ...mark(broken, { dyn: 'p', expr: 'tranquillo' }), ...mark(theme, { dyn: 'mp', expr: 'cantabile' }), ...mark(second, { dyn: 'mf' }),
      ...mark(run, { dyn: 'f' }), ...mark(theme, { dyn: 'mp', hairpin: 'dim' }), ...line(k, 'D5>lun 4'),
    ],
  });
}

export function createFurElise() {
  const k = 'C';
  const open = 'E5 .25 D#5 .25 | E5 .25 D#5 .25 E5 .25 B4 .25 D5 .25 C5 .25 |';
  const p1 = `A4 .5 A3 .25 C4 .25 E4 .25 A4 .25 | B4 .5 E3 .25 E4 .25 G#4 .25 B4 .25 | C5 .5 A3 .25 E4 .25 ${open}`;
  const p2 = 'A4 .5 A3 .25 C4 .25 E4 .25 A4 .25 | B4 .5 E3 .25 E4 .25 C5 .25 B4 .25 |';
  const theme = `${open} ${p1} ${p2}`;
  const middle = `A4 .5 A3 .25 B4 .25 C5 .25 D5 .25 | E5 .75 G4 .25 F5 .25 E5 .25 | D5 .75 F4 .25 E5 .25 D5 .25 | C5 .75 E4 .25 D5 .25 C5 .25 |
    B4 .5 E4 .25 E5 .25 E4 .25 E5 .25 | E5 .25 D#5 .25 E5 .25 D#5 .25 E5 .25 D#5 .25 | E5 .25 D#5 .25 E5 .25 B4 .25 D5 .25 C5 .25 |`;
  return build({
    title: '致爱丽丝', subtitle: 'Für Elise（主题）· 琵琶改编', composer: '贝多芬 Beethoven', key: k, time: '3/8', bpm: 66, pickup: 0.5,
    notes: [
      ...mark(line(k, theme), { dyn: 'p', expr: 'grazioso' }), ...line(k, 'A4 1'), ...mark(line(k, theme), { dyn: 'pp' }),
      ...mark(line(k, middle), { dyn: 'mf' }), ...mark(line(k, `${p1} ${p2}`), { dyn: 'p' }), ...line(k, 'A4>fan 1.5'),
    ],
  });
}

export function createEntertainer() {
  const k = 'C';
  const go = 'D4 .25 D#4 .25 | E4 .25 C5 .5 E4 .25 C5 .5 E4 .25';
  const tail = 'E5 .25 C5 .25 D5 .25 E5 .5 B4 .25 D5 .5 | C5 1.5';
  const a = `${go} C5 1.5 C5 .25 D5 .25 D#5 .25 | ${tail} ${go} C5 1.75 A4 .25 G4 .25 | F#4 .25 A4 .25 C5 .25 E5 .5 D5 .25 C5 .25 A4 .25 | D5 1.5`;
  const b = `${go} C5 1.5 C5 .25 D5 .25 D#5 .25 | ${tail} C5 .25 D5 .25 | E5 .25 C5 .25 D5 .25 E5 .5 C5 .25 D5 .25 C5 .25 |
    E5 .25 C5 .25 D5 .25 E5 .5 C5 .25 D5 .25 C5 .25 | E5 .25 C5 .25 D5 .25 E5 .5 B4 .25 D5 .5 | C5>sao 1.5`;
  return build({
    title: '演艺人', subtitle: 'The Entertainer (1902) · 琵琶改编', composer: '乔普林 Scott Joplin', key: k, time: '2/4', bpm: 76, pickup: 0.5,
    notes: [...mark(line(k, a), { dyn: 'mf', expr: 'staccato' }), ...mark(line(k, b), { dyn: 'f' })],
  });
}

export function createGreensleeves() {
  const k = 'C';
  const verse = `A4 .5 | C5 1 D5 .5 E5 .75 F5 .25 E5 .5 | D5 1 B4 .5 G4 .75 A4 .25 B4 .5 | C5 1 A4 .5 A4 .75 G#4 .25 A4 .5 | B4 1 G#4 .5 E4 1`;
  const close = 'C5 .75 B4 .25 A4 .5 G#4 .75 F#4 .25 G#4 .5 | A4 1.5 A4 1';
  const v2 = `A4 .5 | C5 1 D5 .5 E5 .75 F5 .25 E5 .5 | D5 1 B4 .5 G4 .75 A4 .25 B4 .5 | ${close}`;
  const chorus = 'G5>lun 1.5 G5 .75 F#5 .25 E5 .5 | D5 1 B4 .5 G4 .75 A4 .25 B4 .5 | C5 1 A4 .5 A4 .75 G#4 .25 A4 .5 | B4 1 G#4 .5 E4>lun 1.5';
  const c2 = `G5>lun 1.5 G5 .75 F#5 .25 E5 .5 | D5 1 B4 .5 G4 .75 A4 .25 B4 .5 | C5 .75 B4 .25 A4 .5 G#4 .75 F#4 .25 G#4 .5`;
  return build({
    title: '绿袖子', subtitle: 'Greensleeves · 琵琶改编', composer: '英国民歌', key: k, time: '6/8', bpm: 63, pickup: 0.5,
    notes: [
      ...mark(line(k, verse), { dyn: 'p', expr: 'cantabile' }), ...line(k, v2), ...line(k, '- .5'),
      ...mark(line(k, chorus), { dyn: 'f', expr: 'espressivo' }), ...mark(line(k, c2), { dyn: 'mf' }), ...line(k, 'A4>lun 3'),
    ],
  });
}

export function createHappyBirthday() {
  const k = 'G';
  const words = '祝你生日快乐 祝你生日快乐 祝你生日快乐 祝你生日快乐'.replace(/ /g, '');
  const tune = line(k, `D4 .75 D4 .25 | E4 1 D4 1 G4 1 | F#4 2 D4 .75 D4 .25 | E4 1 D4 1 A4 1 | G4 2 D4 .75 D4 .25 |
    D5 1 B4 1 G4 1 | F#4 1 E4 1 C5 .75 C5 .25 | B4 1 G4 1 A4 1 | G4 2`);
  // The third line has one note more than the words, so its 快 is held over two notes.
  let w = 0;
  const sung = tune.map((n, i) => ({ ...n, lyric: i === 17 ? '' : words[w++] || '' }));
  const dressed = tune.map(n => (n.duration >= 1 ? { ...n, tech: 'lun' } : n));
  return build({
    title: '生日快乐', subtitle: '先弹旋律，再用轮指 · 琵琶改编', composer: 'Hill 姐妹', key: k, time: '3/4', bpm: 104, pickup: 1,
    notes: [...mark(sung, { dyn: 'mf' }), ...mark(dressed, { dyn: 'f', expr: 'espressivo' })],
  });
}

export const PRESETS = [
  { id: 'zizhu', group: 'pipa', factory: createZizhudiao },
  { id: 'tetris', group: 'arranged', factory: createKorobeiniki },
  { id: 'canon', group: 'arranged', factory: createCanon },
  { id: 'elise', group: 'arranged', factory: createFurElise },
  { id: 'entertainer', group: 'arranged', factory: createEntertainer },
  { id: 'greensleeves', group: 'arranged', factory: createGreensleeves },
  { id: 'birthday', group: 'arranged', factory: createHappyBirthday },
];
