// Turns a written score into a performance: when each note sounds, how long, and how loud,
// following its dynamics, hairpins, tempo words and mood words. No sound is made here.
import { jianpuToMidi, TEMPO_MARKS } from './theory.js';

// Loudness of each dynamic. Wide steps on purpose, so p and f are easy to tell apart on a phone.
export const LOUDNESS = { ppp: 0.12, pp: 0.19, p: 0.29, mp: 0.42, mf: 0.58, f: 0.78, ff: 1, fff: 1.2 };
const LADDER = Object.values(LOUDNESS);

// vel: loudness, tempo: speed, gate: how much of its length a note rings, bright: tone,
// sway: how far loudness and speed breathe within a phrase, accent: extra weight on the first beat.
const MOODS = {
  dolce:        { vel: 0.86, tempo: 0.96, gate: 1.05, bright: 0.75, sway: 0.5 },
  espressivo:   { vel: 1.04, tempo: 0.98, gate: 1.05, sway: 1.2 },
  cantabile:    { tempo: 0.97, gate: 1.1, bright: 0.9, sway: 0.9 },
  legato:       { gate: 1.12, bright: 0.9 },
  staccato:     { gate: 0.42, bright: 1.1, sway: 0 },
  tranquillo:   { vel: 0.78, tempo: 0.9, gate: 1.08, bright: 0.7, sway: 0.5 },
  grazioso:     { vel: 0.92, gate: 0.85, sway: 0.6 },
  appassionato: { vel: 1.2, tempo: 1.05, bright: 1.2, sway: 1.5, accent: 0.12 },
  agitato:      { vel: 1.12, tempo: 1.12, gate: 0.85, bright: 1.25, sway: 0.4, accent: 0.14 },
  maestoso:     { vel: 1.18, tempo: 0.9, bright: 1.1, sway: 0.2, accent: 0.16 },
  'con fuoco':  { vel: 1.25, tempo: 1.12, bright: 1.35, sway: 0.4, accent: 0.18 },
};
const PLAIN = { vel: 1, tempo: 1, gate: 1, bright: 1, sway: 0.35, accent: 0.05 };
const SPAN = 8;   // beats a hairpin lasts when nothing after it says where it ends

const near = level => LADDER.reduce((best, v, i) => (Math.abs(v - level) < Math.abs(LADDER[best] - level) ? i : best), 0);
const step = (level, by) => LADDER[Math.max(0, Math.min(LADDER.length - 1, near(level) + by))];
const samePitch = (a, b) => b && a.degree === b.degree && a.octave === b.octave && a.accidental === b.accidental;

function readWords(note) {
  const text = (note.expr || '').toLowerCase();
  if (!text) return {};
  return {
    tempo: TEMPO_MARKS.find(t => text.includes(t.text.toLowerCase())),
    mood: Object.keys(MOODS).filter(k => text.includes(k)).reduce((m, k) => ({ ...m, ...MOODS[k] }), null),
    morendo: text.includes('morendo'),
  };
}

/** @returns {{ notes: {id, at, dur, midi, vel, tech, bright}[], clicks: {at, accent}[], length: number }} in seconds */
export function performScore(score) {
  const flat = score.measures.flatMap(m => m.notes);
  const beatAt = [];
  let total = 0;
  for (const n of flat) { beatAt.push(total); total += n.duration; }
  const words = flat.map(readWords);
  const base = Math.max(30, Math.min(240, score.bpm || 88));
  const first = words.find(w => w.tempo)?.tempo;
  const perBar = Number((score.timeSignature || '4/4').split('/')[0]) * 4 / Number((score.timeSignature || '4/4').split('/')[1] || 4) || 4;

  // Where a gradual change ends: at the next marking of its kind, else after two bars or at the end.
  const endOf = (i, stops) => {
    for (let j = i + 1; j < flat.length; j++) if (stops(flat[j], words[j])) return { beat: beatAt[j], next: j };
    const beat = Math.min(total, beatAt[i] + SPAN);
    return { beat: total - beat < 4 ? total : beat, next: -1 };
  };
  const loudStop = (n, w) => n.dyn || ['cresc', 'dim', 'morendo'].includes(n.hairpin) || w.morendo;
  const speedStop = (n, w) => ['rit', 'accel', 'a tempo', 'morendo'].includes(n.hairpin) || w.tempo || w.morendo;

  let loud = LOUDNESS.mf, loudRamp = null;
  let speed = base, speedRamp = null, homeSpeed = base;
  let mood = PLAIN;
  const at = (ramp, beat) => ramp.from + (ramp.to - ramp.from) * Math.min(1, Math.max(0, (beat - ramp.start) / Math.max(0.25, ramp.end - ramp.start)));

  const notes = [], starts = [];
  let clock = 0, measureStart = 0, inMeasure = 0, m = 0;
  for (let i = 0; i < flat.length; i++) {
    const n = flat[i], w = words[i], beat = beatAt[i];
    while (inMeasure >= score.measures[m].notes.length) { m++; inMeasure = 0; measureStart = beat; }
    inMeasure++;

    if (w.mood) mood = { ...PLAIN, ...w.mood };
    const fading = w.morendo || n.hairpin === 'morendo';

    // Loudness
    if (loudRamp) {
      loud = at(loudRamp, beat);
      if (beat >= loudRamp.end - 1e-6) loudRamp = null;
    }
    let hit = null;
    if (n.dyn === 'sfz') hit = 1.15;
    else if (n.dyn === 'fp') { hit = LOUDNESS.f; loud = LOUDNESS.p; loudRamp = null; }
    else if (n.dyn) { loud = LOUDNESS[n.dyn] ?? loud; loudRamp = null; }
    if (n.hairpin === 'cresc' || n.hairpin === 'dim' || fading) {
      const up = n.hairpin === 'cresc' && !fading;
      const end = fading ? { beat: total, next: -1 } : endOf(i, loudStop);
      const goal = LOUDNESS[flat[end.next]?.dyn];
      const right = goal !== undefined && (up ? goal > loud : goal < loud);
      loudRamp = { from: loud, to: fading ? LOUDNESS.ppp * 0.7 : right ? goal : step(loud, up ? 2 : -2), start: beat, end: end.beat };
    }

    // Speed
    if (speedRamp) {
      speed = at(speedRamp, beat);
      if (beat >= speedRamp.end - 1e-6) { speed = speedRamp.then; speedRamp = null; }
    }
    if (w.tempo?.bpm) {
      // The player's own tempo setting wins, so later tempo words are read relative to the first one.
      homeSpeed = speed = Math.max(30, Math.min(260, i === 0 || w.tempo === first ? base : first?.bpm ? base * w.tempo.bpm / first.bpm : w.tempo.bpm));
      speedRamp = null;
    }
    if (n.hairpin === 'a tempo') { speed = homeSpeed; speedRamp = null; }
    if (n.hairpin === 'rit' || n.hairpin === 'accel' || fading) {
      const slow = n.hairpin !== 'accel' || fading;
      const end = fading ? { beat: total, next: -1 } : endOf(i, speedStop);
      const to = speed * (slow ? 0.62 : 1.38);
      speedRamp = { from: speed, to, start: beat, end: end.beat, then: slow ? homeSpeed : to };
    }

    // A phrase leans forward and grows to its middle, then relaxes.
    const swayBy = w.tempo?.text === 'Rubato' ? 1.8 : mood.sway;
    const arc = Math.sin(Math.PI * ((beat % (perBar * 2)) / (perBar * 2))) * 2 - 1;
    const bpm = speed * mood.tempo * (1 + 0.035 * swayBy * arc);
    const secPerBeat = 60 / bpm;
    const inBar = beat - measureStart;
    const weight = inBar < 0.01 ? 1 + mood.accent : Math.abs(inBar % 1) < 0.01 ? 1 : 0.93;

    starts.push(clock);
    const prev = flat[i - 1];
    const held = prev?.tie && n.degree !== 0 && samePitch(prev, n);
    let entry = { id: n.id, at: clock, dur: n.duration * secPerBeat, midi: null };
    if (held) {
      const from = notes.findLast(x => x.midi !== null);
      if (from) from.ring = clock + entry.dur - from.at;
    } else if (n.degree !== 0) {
      const vel = (hit ?? loud) * mood.vel * weight * (1 + 0.1 * swayBy * arc);
      entry = {
        ...entry,
        midi: jianpuToMidi(n, score.key, score.octaveShift || 0),
        vel: Math.max(0.07, Math.min(1.35, vel)),
        tech: n.tech || '', gate: mood.gate, bright: mood.bright, ring: entry.dur,
      };
    }
    notes.push(entry);
    clock += n.duration * secPerBeat;
  }

  // Metronome clicks follow the same bending tempo.
  const clicks = [];
  let bar = 0;
  for (const measure of score.measures) {
    const beats = measure.notes.reduce((s, n) => s + n.duration, 0);
    for (let b = 0; b < beats - 1e-6; b++) {
      let k = flat.length - 1;
      while (k > 0 && beatAt[k] > bar + b + 1e-6) k--;
      if (notes[k]) clicks.push({ at: notes[k].at + (bar + b - beatAt[k]) / flat[k].duration * notes[k].dur, accent: b === 0 });
    }
    bar += beats;
  }
  return { notes, clicks, length: clock };
}
