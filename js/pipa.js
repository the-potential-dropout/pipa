// A playable pipa on the screen: four strings, frets you can tap, slide and sweep, and a recorder
// that writes what was played as a score. On a phone held upright it is drawn sideways.
import { createNote, makeId, midiToJianpu, getKeySignature, KEY_SIGNATURES } from './theory.js';

const STRINGS = [57, 52, 50, 45];          // A3 E3 D3 A2, thinnest on top as the player sees it
const COLUMNS = 13;                        // open string and twelve frets at a time
const FORCE = { p: 0.3, mf: 0.58, f: 0.85 };
const BEATS = [0, 60, 80, 100, 120];
const SIDEWAYS = '(orientation: portrait) and (max-width: 700px)';

// ---------------------------------------------------------------------------
// From taps to a score
// ---------------------------------------------------------------------------
const LENGTHS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
const snap = beats => Math.max(0.25, Math.round(beats * 4) / 4);

/** Finds the beat of free playing: the speed at which most gaps are whole or half beats. */
export function guessBpm(gaps) {
  const usable = gaps.filter(g => g > 0.09 && g < 3);
  if (usable.length < 2) return 80;
  let best = 80, bestCost = Infinity;
  for (let bpm = 54; bpm <= 144; bpm++) {
    let cost = 0;
    for (const g of usable) {
      const beats = g * bpm / 60;
      const off = Math.abs(beats - Math.max(0.5, Math.round(beats * 2) / 2)) / Math.max(1, beats);
      // Quarter-beat notes are allowed, but only as a second choice.
      const quarter = Math.abs(beats - snap(beats)) / Math.max(1, beats) + 0.09;
      const whole = Math.abs(beats - Math.round(beats)) < 0.12 && beats > 0.5 ? 0 : 0.03;
      cost += Math.min(off, quarter) + whole;
    }
    cost = cost / usable.length + 0.03 * Math.abs(Math.log2(bpm / 84));
    if (cost < bestCost) { bestCost = cost; best = bpm; }
  }
  return best;
}

/**
 * events: [{ t, end, midi, force, tech }] in seconds, in the order played.
 * bpm: the click she played along to, or 0 for free playing.
 */
export function scoreFromTaps(events, { key = 'D', octaveShift = 0, bpm = 0, origin = 0, title = '' } = {}) {
  // Strings swept together are one note here: the highest, marked as a sweep.
  const plucks = [];
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    const last = plucks.at(-1);
    if (last && e.t - last.lastT < 0.06 && e.t - last.t < 0.22) {
      last.count += e.slide ? 0 : 1;
      last.lastT = e.t;
      if (e.slide || e.midi > last.midi) { last.midi = e.midi; last.tech = e.tech; }
      last.end = Math.max(last.end, e.end);
    } else plucks.push({ ...e, lastT: e.t, count: 1 });
  }
  if (!plucks.length) return null;
  const tempo = bpm || guessBpm(plucks.slice(1).map((p, i) => p.t - plucks[i].t));
  const beat = 60 / tempo;

  // With a click, notes snap to it. Without one, each gap is rounded by itself so drifting does not add up.
  let at = 0;
  const spots = plucks.map((p, i) => {
    if (bpm) at = Math.max(i ? at + 0.25 : 0, Math.round((p.t - origin) / beat * 4) / 4);
    else if (i) at += snap((p.t - plucks[i - 1].t) / beat);
    return at;
  });
  if (bpm) {
    const wholeBars = Math.floor(spots[0] / 4) * 4;
    spots.forEach((s, i) => { spots[i] = s - wholeBars; });
  }

  const line = [];       // { note fields, beats }
  if (spots[0] > 0) line.push({ beats: spots[0], degree: 0 });
  let force = '';
  plucks.forEach((p, i) => {
    const room = i + 1 < spots.length ? spots[i + 1] - spots[i] : Infinity;
    const heldFor = snap((p.end - p.t) / beat);
    // A string goes on ringing after the finger leaves, so short gaps belong to the note.
    const beats = room <= 4 ? room : Math.min(room, Math.max(room === Infinity ? 1 : 2, Math.min(heldFor, 16)));
    const spelled = midiToJianpu(p.midi, key, octaveShift);
    line.push({ beats, ...spelled, tech: p.count >= 3 ? 'sao' : p.tech || '', dyn: p.force === force ? '' : p.force });
    force = p.force;
    if (room !== Infinity && room > beats) line.push({ beats: Math.min(room - beats, 8), degree: 0 });
  });

  // Fill bars of four, splitting and tying notes that cross a bar line or have no single symbol.
  const measures = [];
  let bar = [], left = 4;
  const close = () => {
    measures.push({ id: makeId(), notes: bar, repeatStart: false, repeatEnd: false, breakAfter: false });
    bar = [];
    left = 4;
  };
  const put = ({ beats, ...fields }) => {
    let rest = beats, start = true;
    while (rest > 0.001) {
      const take = LENGTHS.find(l => l <= Math.min(rest, left) + 0.001);
      rest -= take;
      left -= take;
      bar.push(createNote({ ...fields, ...(start ? {} : { dyn: '' }), duration: take, tie: rest > 0.001 && fields.degree > 0 }));
      start = false;
      if (left < 0.001) close();
    }
  };
  line.forEach(put);
  if (bar.length) put({ beats: left, degree: 0 });
  measures.forEach((m, i) => { m.breakAfter = (i + 1) % 4 === 0 && i < measures.length - 1; });
  return {
    id: 'score_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    title, subtitle: '', composer: '', key, octaveShift, timeSignature: '4/4', bpm: tempo, measures,
  };
}

// ---------------------------------------------------------------------------
// The instrument
// ---------------------------------------------------------------------------
export class PipaPanel {
  /** host: { root, audio, tr, esc, onOpen, saveScore } */
  constructor(host) {
    this.host = host;
    this.isOpen = false;
    this.fingers = new Map();
    this.sounding = [null, null, null, null];
    this.key = 'D';
    this.high = false;
    this.tech = '';
    this.force = 'mf';
    this.bpm = 0;
    this.take = null;       // the recording in progress
    this.score = null;      // the finished one, waiting for a decision
    this.sideways = window.matchMedia(SIDEWAYS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !this.isOpen) return;
      this.letGo();
      this.setBeat(0);
      if (this.take) this.finishTake();
    });
    window.addEventListener('keydown', e => this.onKey(e));
  }

  get s() { return this.host.tr('pipa'); }
  get first() { return this.high ? 12 : 0; }
  // Very high keys need a lower "1" so the bottom string still fits within two octave dots.
  get octaveShift() { return getKeySignature(this.key).tonicMidi > 69 ? -1 : 0; }
  $(sel) { return this.host.root.querySelector(sel); }

  open(key) {
    if (this.isOpen) return;
    this.host.onOpen();
    this.isOpen = true;
    if (KEY_SIGNATURES.some(k => k.label === key)) this.key = key;
    this.focusBefore = document.activeElement;
    document.body.classList.add('surprise-open');
    this.host.root.classList.remove('hidden');
    this.host.audio.ensureContext();
    this.draw();
    this.host.audio.prepareStrings(45, 69);
  }

  close() {
    if (!this.isOpen) return;
    this.letGo();
    this.setBeat(0);
    this.host.audio.stop();
    this.take = this.score = null;
    this.isOpen = false;
    document.body.classList.remove('surprise-open');
    this.host.root.classList.add('hidden');
    this.host.root.replaceChildren();
    this.focusBefore?.focus?.({ preventScroll: true });
  }

  draw() {
    const { root, esc, tr } = this.host;
    const s = this.s;
    const choice = (group, value, label, name) =>
      `<button type="button" data-${group}="${value}" aria-label="${esc(name)}" title="${esc(name)}">${esc(label)}</button>`;
    root.innerHTML = `
      <div class="vp">
        <div class="vp-bar">
          <button type="button" class="vp-round" data-do="close" aria-label="${esc(tr('close'))}">×</button>
          <div class="vp-seg" role="group" aria-label="${esc(s.touch)}">
            ${choice('tech', '', s.pluck, s.pluckHint)}${choice('tech', 'lun', s.roll, s.rollHint)}${choice('tech', 'fan', s.bell, s.bellHint)}
          </div>
          <div class="vp-seg vp-force" role="group" aria-label="${esc(s.loudness)}">
            ${choice('force', 'p', 'p', s.soft)}${choice('force', 'mf', 'mf', s.medium)}${choice('force', 'f', 'f', s.strong)}
          </div>
          <div class="vp-seg" role="group" aria-label="${esc(s.position)}">
            ${choice('high', '', s.low, s.lowHint)}${choice('high', '1', s.highPos, s.highHint)}
          </div>
          <div class="vp-seg" role="group" aria-label="${esc(s.key)}">
            <button type="button" data-do="keyDown" aria-label="${esc(s.keyDown)}">‹</button><output class="vp-key"></output><button type="button" data-do="keyUp" aria-label="${esc(s.keyUp)}">›</button>
          </div>
          <button type="button" class="vp-pill" data-do="beat" aria-label="${esc(s.beat)}" title="${esc(s.beat)}"></button>
          <button type="button" class="vp-rec" data-do="record"><i aria-hidden="true"></i><span></span></button>
        </div>
        <p class="vp-status" role="status"></p>
        <div class="vp-neck">
          <div class="vp-frets" aria-hidden="true"></div>
          <div class="vp-strings" aria-hidden="true">${STRINGS.map(() => '<i></i>').join('')}</div>
          <div class="vp-cells" aria-hidden="true"></div>
          <div class="vp-touch" role="application" aria-label="${esc(s.board)}" tabindex="0"></div>
        </div>
        <div class="vp-review hidden" role="dialog" aria-label="${esc(s.reviewTitle)}"></div>
      </div>`;
    const on = (name, fn) => this.$(`[data-do="${name}"]`).addEventListener('click', fn);
    on('close', () => this.close());
    on('keyDown', () => this.shiftKey(-1));
    on('keyUp', () => this.shiftKey(1));
    on('beat', () => this.setBeat(BEATS[(BEATS.indexOf(this.bpm) + 1) % BEATS.length]));
    on('record', () => (this.take ? this.finishTake() : this.startTake()));
    for (const group of ['tech', 'force', 'high']) {
      root.querySelectorAll(`[data-${group}]`).forEach(b => b.addEventListener('click', () => {
        this[group] = group === 'high' ? b.dataset.high === '1' : b.dataset[group];
        if (group === 'tech') this.say([s.hint, s.rollHint, s.bellHint][['', 'lun', 'fan'].indexOf(this.tech)]);
        if (group === 'high') this.letGo();
        this.refresh();
      }));
    }
    const touch = this.$('.vp-touch');
    touch.addEventListener('pointerdown', e => this.down(e));
    touch.addEventListener('pointermove', e => this.move(e));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) touch.addEventListener(type, e => this.up(e));
    touch.addEventListener('contextmenu', e => e.preventDefault());
    this.say(s.hint);
    this.refresh();
  }

  say(text) { const p = this.$('.vp-status'); if (p) p.textContent = text; }

  refresh() {
    const { root, esc } = this.host;
    const mark = (group, value) => root.querySelectorAll(`[data-${group}]`).forEach(b => {
      const on = b.dataset[group] === value;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    mark('tech', this.tech);
    mark('force', this.force);
    mark('high', this.high ? '1' : '');
    this.$('.vp-key').textContent = `1=${this.key}`;
    this.$('[data-do="beat"]').textContent = this.bpm ? `♩ ${this.bpm}` : `♩ ${this.s.off}`;
    this.$('[data-do="beat"]').classList.toggle('on', this.bpm > 0);
    this.$('.vp-rec').classList.toggle('on', Boolean(this.take));
    this.$('.vp-rec span').textContent = this.take ? this.s.stop : this.s.record;

    // Notes of the key show their number. The others are only a small dot, still playable.
    this.$('.vp-cells').innerHTML = STRINGS.map(open => Array.from({ length: COLUMNS }, (_, c) => {
      const n = midiToJianpu(open + this.first + c, this.key, this.octaveShift);
      if (n.accidental) return '<span class="vp-off"></span>';
      const dots = '<u></u>'.repeat(Math.abs(n.octave));
      return `<span class="${n.degree === 1 ? 'vp-home' : ''}"><em>${n.octave > 0 ? dots : ''}</em><b>${esc(String(n.degree))}</b><em>${n.octave < 0 ? dots : ''}</em></span>`;
    }).join('')).join('');
    const inlays = [3, 5, 7, 9, 12];
    this.$('.vp-frets').innerHTML = Array.from({ length: COLUMNS }, (_, c) => {
      const fret = this.first + c;
      return `<span class="${fret === 0 ? 'vp-open' : fret <= 6 ? 'vp-xiang' : ''}">${c && inlays.includes(fret % 12 || 12) ? '<i></i>' : ''}</span>`;
    }).join('');
  }

  shiftKey(by) {
    const i = KEY_SIGNATURES.findIndex(k => k.label === this.key);
    this.key = KEY_SIGNATURES[(i + by + KEY_SIGNATURES.length) % KEY_SIGNATURES.length].label;
    this.refresh();
  }

  // Touch ------------------------------------------------------------------------------

  /** Where a finger is on the neck, in columns and strings, whichever way the screen is turned. */
  spot(e) {
    const r = this.$('.vp-touch').getBoundingClientRect();
    const [x, y] = this.sideways.matches
      ? [(e.clientY - r.top) / r.height, (r.right - e.clientX) / r.width]
      : [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    return { x: x * COLUMNS, y: y * STRINGS.length };
  }

  down(e) {
    if (e.button > 0 || this.score) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { x, y } = this.spot(e);
    const col = Math.max(0, Math.min(COLUMNS - 1, Math.floor(x)));
    const string = Math.max(0, Math.min(3, Math.floor(y)));
    this.fingers.set(e.pointerId, { col, string });
    this.strike(string, col, e.pointerId);
  }

  move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const { x, y } = this.spot(e);
    // A finger must go clearly into the next fret or string, so resting on an edge does not chatter.
    const settle = (value, now, max) => {
      const next = Math.max(0, Math.min(max, Math.floor(value)));
      return next !== now && Math.abs(value - (now + 0.5)) > 0.72 ? next : now;
    };
    const string = settle(y, f.string, 3), col = settle(x, f.col, COLUMNS - 1);
    if (string !== f.string) {
      // Sweep: every string on the way is plucked, even if the finger jumped over it.
      const dir = Math.sign(string - f.string);
      const from = f.string;
      f.col = col;
      for (let i = from + dir; i !== string + dir; i += dir) this.strike(i, col, e.pointerId);
      f.string = string;
    } else if (col !== f.col) {
      f.col = col;
      this.slide(string, col, e.pointerId);
    }
  }

  up(e) {
    if (!this.fingers.delete(e.pointerId)) return;
    this.host.audio.ensureContext();      // iPhones only let a finished tap wake the sound
    this.sounding.forEach((v, i) => { if (v?.finger === e.pointerId) this.endHold(i); });
  }

  midiAt(string, col) { return STRINGS[string] + this.first + col; }

  strike(string, col, finger) {
    const { audio } = this.host;
    const midi = this.midiAt(string, col);
    this.endHold(string);
    const was = this.sounding[string];
    if (was) audio.releaseLive(was.voice);          // one string, one note
    // A small natural difference between plucks.
    const vel = FORCE[this.force] * (0.94 + Math.random() * 0.12);
    const now = { finger, midi, string, col, started: performance.now(), event: this.note(midi, this.tech) };
    if (this.tech === 'lun') now.roll = audio.rollLive(midi, vel);
    else now.voice = audio.pluckLive(midi, vel, this.tech === 'fan');
    this.sounding[string] = now;
    this.show(string, col, Boolean(now.roll));
  }

  slide(string, col, finger) {
    const v = this.sounding[string];
    if (!v || v.finger !== finger) return;
    // By now the string is nearly silent, so a slide would not be heard: pluck again.
    if (!v.roll && performance.now() - v.started > 1500) { this.strike(string, col, finger); return; }
    v.midi = this.midiAt(string, col);
    v.col = col;
    if (v.event) v.event.end = performance.now() / 1000;
    v.event = this.note(v.midi, this.tech, true);
    if (v.roll) v.roll.move(v.midi); else this.host.audio.slideLive(v.voice, v.midi);
    this.show(string, col, Boolean(v.roll));
  }

  /** The finger is gone. A roll stops; a plucked string is left ringing. */
  endHold(string) {
    const v = this.sounding[string];
    if (!v || v.finger === null) return;
    if (v.event) v.event.end = performance.now() / 1000;
    if (v.roll) { v.voice = v.roll.stop(); v.roll = null; this.host.audio.releaseLive(v.voice, 0.25); }
    v.finger = null;
    this.$('.vp-strings')?.children[string].classList.remove('hold');
    this.host.root.querySelectorAll('.vp-cells .hit').forEach(c => { if (c.dataset.string === String(string)) c.classList.remove('hit'); });
  }

  letGo() {
    this.fingers.clear();
    this.sounding.forEach((v, i) => { if (v) { this.endHold(i); this.host.audio.releaseLive(v.voice, 0.05); } });
    this.sounding.fill(null);
  }

  show(string, col, hold) {
    const line = this.$('.vp-strings').children[string];
    line.classList.remove('ring');
    void line.offsetWidth;                          // restart the shiver
    line.classList.add('ring');
    line.classList.toggle('hold', hold);
    const cells = this.$('.vp-cells').children;
    for (let c = 0; c < COLUMNS; c++) cells[string * COLUMNS + c].classList.remove('hit');
    const cell = cells[string * COLUMNS + col];
    cell.dataset.string = String(string);
    cell.classList.add('hit');
  }

  onKey(e) {
    if (!this.isOpen || this.score || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const digit = /^Digit([1-7])$/.exec(e.code)?.[1];
    if (!digit) return;
    const midi = getKeySignature(this.key).tonicMidi + this.octaveShift * 12
      + [0, 2, 4, 5, 7, 9, 11][digit - 1] + (e.shiftKey ? 12 : 0);
    const string = STRINGS.findIndex(open => midi - open >= this.first && midi - open < this.first + COLUMNS);
    if (string < 0) return;
    e.preventDefault();
    this.strike(string, midi - STRINGS[string] - this.first, 'key' + digit);
    const release = up => {
      if (up.code !== e.code) return;
      window.removeEventListener('keyup', release);
      this.sounding.forEach((v, i) => { if (v?.finger === 'key' + digit) this.endHold(i); });
    };
    window.addEventListener('keyup', release);
  }

  // Beat and recording -------------------------------------------------------------------

  setBeat(bpm) {
    clearInterval(this.beatTimer);
    this.bpm = bpm;
    if (bpm) {
      const { audio } = this.host;
      let ctx = audio.ensureContext(), next = ctx.currentTime + 0.1, count = 0;
      // The first click, on the same clock the taps are timed with.
      this.beatOrigin = performance.now() / 1000 + 0.1 + (ctx.outputLatency || 0);
      const fill = () => {
        if (audio.ctx !== ctx) { this.setBeat(0); return; }
        while (next < ctx.currentTime + 0.3) {
          audio.playClick(next, count % 4 === 0);
          count++;
          next += 60 / bpm;
        }
      };
      this.beatTimer = setInterval(fill, 60);
      fill();
    }
    if (this.isOpen && this.$('.vp')) this.refresh();
  }

  startTake() {
    this.take = { events: [], bpm: this.bpm, origin: this.beatOrigin };
    this.say(this.s.recording);
    this.refresh();
  }

  note(midi, tech, slide = false) {
    if (!this.take) return null;
    const t = performance.now() / 1000;
    // Changing the click half way through would leave no single beat to write by.
    if (this.take.bpm !== this.bpm) this.take.bpm = this.take.events.length ? 0 : this.bpm;
    if (this.take.bpm) this.take.origin = this.beatOrigin;
    const event = { t, end: t, midi, force: this.force, tech, slide };
    this.take.events.push(event);
    const n = midiToJianpu(midi, this.key, this.octaveShift);
    this.take.trail = [...(this.take.trail || []), `${n.accidental === '#' ? '♯' : n.accidental === 'b' ? '♭' : ''}${n.degree}`].slice(-18);
    this.say(this.take.trail.join(' '));
    return event;
  }

  finishTake() {
    const take = this.take;
    this.letGo();
    this.take = null;
    this.setBeat(0);
    const now = new Date();
    this.score = scoreFromTaps(take.events, {
      key: this.key, octaveShift: this.octaveShift, bpm: take.bpm, origin: take.origin,
      title: `${this.s.takeTitle} ${now.getMonth() + 1}-${now.getDate()} ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`,
    });
    this.refresh();
    if (!this.score) { this.say(this.s.nothing); return; }
    this.review();
  }

  review() {
    const { esc, audio } = this.host;
    const s = this.s, score = this.score;
    const box = this.$('.vp-review');
    const count = score.measures.flatMap(m => m.notes).filter((n, i, all) => n.degree && !all[i - 1]?.tie).length;
    const digits = score.measures.map(m => m.notes.map(n => {
      const acc = n.accidental === '#' ? '♯' : n.accidental === 'b' ? '♭' : '';
      return `<span data-id="${n.id}">${n.degree ? acc + n.degree : '0'}</span>`;
    }).join(' ')).join(' <i>|</i> ');
    box.innerHTML = `
      <div>
        <h2>${esc(s.reviewTitle)}</h2>
        <p>${esc(s.reviewInfo.replace('{n}', count).replace('{bpm}', score.bpm))}</p>
        <p class="vp-digits">${digits}</p>
        <div class="vp-actions">
          <button type="button" class="secondary-btn" data-do="hear">${esc(s.hear)}</button>
          <button type="button" class="primary-btn" data-do="save">${esc(s.save)}</button>
          <button type="button" class="secondary-btn" data-do="again">${esc(s.again)}</button>
          <button type="button" class="secondary-btn" data-do="drop">${esc(s.drop)}</button>
        </div>
      </div>`;
    box.classList.remove('hidden');
    const on = (name, fn) => box.querySelector(`[data-do="${name}"]`).addEventListener('click', fn);
    const hear = box.querySelector('[data-do="hear"]');
    const light = id => box.querySelectorAll('.vp-digits span').forEach(x => {
      const lit = x.dataset.id === id;
      x.classList.toggle('on', lit);
      if (lit) x.parentNode.scrollTop = x.offsetTop - x.parentNode.offsetTop - 30;
    });
    const quiet = () => { audio.stop(); light(null); hear.textContent = s.hear; };
    const leave = () => { quiet(); this.score = null; box.classList.add('hidden'); this.say(s.hint); };
    on('hear', () => {
      if (audio.isPlaying) { quiet(); return; }
      hear.textContent = s.stop;
      const loop = audio.loop, metro = audio.metronomeEnabled;
      audio.loop = audio.metronomeEnabled = false;
      audio.playScore(score, { onNoteActive: light, onComplete: quiet, onBlocked: quiet });
      audio.loop = loop;
      audio.metronomeEnabled = metro;
    });
    on('save', () => { this.close(); this.host.saveScore(score); });
    on('again', () => { leave(); this.startTake(); });
    on('drop', leave);
    box.querySelector('[data-do="save"]').focus({ preventScroll: true });
  }
}
