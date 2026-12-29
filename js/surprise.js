// "Surprise me": playful things to do with a pipa and a score.
import { createNote, makeId, jianpuToMidi } from './theory.js';
import { MicTranscriber } from './pitch.js';

const PENTA = [1, 2, 3, 5, 6];
const wait = ms => new Promise(done => setTimeout(done, ms));
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Small repeatable random generator, so the same words always give the same tune. */
export function seeded(text) {
  let h = 1779033703 ^ text.length;
  for (const ch of text) {
    h = Math.imul(h ^ ch.codePointAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Pentatonic ladder: step 0 is 1, step 5 is high 1, step -1 is low 6.
const fromStep = s => ({ degree: PENTA[((s % 5) + 5) % 5], octave: Math.floor(s / 5) });
const toStep = n => {
  let at = 0;
  PENTA.forEach((d, i) => { if (d <= n.degree) at = i; });
  return at + (n.octave || 0) * 5;
};

const bar = notes => ({ id: makeId(), notes, repeatStart: false, repeatEnd: false, breakAfter: false });

// ---------------------------------------------------------------------------
// Words into a tune
// ---------------------------------------------------------------------------
const FILL = {
  1: [4], 2: [2, 2], 3: [1, 1, 2], 4: [1, 1, 1, 1], 5: [1, 0.5, 0.5, 1, 1],
  6: [1, 0.5, 0.5, 0.5, 0.5, 1], 7: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], 8: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
};

function splitWords(text) {
  const lines = text.split(/[\s]*[，。！？、；：,.!?;:\n…]+[\s]*/).map(line =>
    line.match(/[\u3400-\u9fff\uf900-\ufaff]|[^\s\u3400-\u9fff\uf900-\ufaff]+/g) || []).filter(l => l.length);
  const out = [];
  lines.forEach(l => { for (let i = 0; i < l.length; i += 9) out.push(l.slice(i, i + 9)); });
  return out.slice(0, 8);
}

export function composeFromWords(text, take = 0) {
  const lines = splitWords(text);
  if (!lines.length) return null;
  const rnd = seeded(`${text.trim()}#${take}`);
  const sung = lines.length;
  // One short line becomes a small song: say it, answer it, turn, and say it again.
  const plan = sung === 1
    ? [{ w: lines[0] }, { w: lines[0], silent: true }, { w: lines[0], silent: true, high: true }, { w: lines[0] }]
    : lines.map((w, i) => ({ w, high: sung > 2 && i === sung - 2 }));

  let step = Math.floor(rnd() * 3) + 1;
  const measures = [];
  const motif = lines[0].map(() => [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)]);
  plan.forEach(({ w, silent, high }, p) => {
    const last = p === plan.length - 1;
    if (high) step = Math.max(step, 4);
    const pitches = w.map((_, i) => {
      if (i) step += (p % 2 === 0 && motif[i] !== undefined) ? motif[i] : [-2, -1, 1, 1, 2][Math.floor(rnd() * 5)];
      const top = high ? 8 : 6, low = high ? 2 : -2;
      if (step > top) step = top - 1;
      if (step < low) step = low + 1;
      return step;
    });
    // Lines rest on 5 or 2 and the song comes home to 1.
    step = pitches[pitches.length - 1] = last ? 0 : (rnd() < 0.6 ? 3 : 1);
    const lyric = i => (silent ? '' : w[i]);
    if (w.length > 1) {
      measures.push(bar(FILL[w.length - 1].map((duration, i) => createNote({
        ...fromStep(pitches[i]), duration, lyric: lyric(i), tech: duration >= 2 ? 'lun' : (i % 2 ? 'tiao' : 'tan'),
      }))));
    }
    const end = createNote({ ...fromStep(step), duration: last ? 4 : 2, lyric: lyric(w.length - 1), tech: 'lun' });
    const tail = last ? [] : [[step + 1, 0.5], [step + 2, 0.5], [step + 1, 1]].map(([s, duration]) =>
      createNote({ ...fromStep(s), duration, tech: duration === 1 ? 'rou' : 'tan' }));
    if (last) end.hairpin = 'dim';
    measures.push(bar([end, ...tail]));
  });
  const first = measures[0].notes[0];
  first.dyn = 'mp';
  first.expr = 'cantabile';
  measures.forEach((m, i) => { m.breakAfter = i % 4 === 3 && i < measures.length - 1; });
  const title = text.trim().replace(/\s+/g, ' ');
  return {
    id: 'score_' + makeId(), title: title.length > 14 ? title.slice(0, 13) + '…' : title, subtitle: '', composer: '',
    key: 'D', timeSignature: '4/4', bpm: 80, octaveShift: 0, updatedAt: Date.now(), measures,
  };
}

// ---------------------------------------------------------------------------
// 加花: dress up a tune the traditional way
// ---------------------------------------------------------------------------
export function addFlowers(score, take = 0) {
  const rnd = seeded(`${score.title}#${score.id}#${take}`);
  const next = JSON.parse(JSON.stringify(score));
  const flat = next.measures.flatMap(m => m.notes);
  let added = 0;
  const dress = (note, following, before) => {
    if (!note.degree || note.tie || before?.tie) return [note];
    const plain = !note.tech || note.tech === 'tan' || note.tech === 'tiao';
    if (note.duration >= 2) {
      if (plain) { note.tech = 'lun'; added++; }
      return [note];
    }
    if (!plain || note.duration !== 1 || !following?.degree || rnd() > 0.78) return [note];
    const here = toStep(note), there = toStep(following);
    const gap = there - here;
    // Walk toward the next note, or brush the neighbour above when it repeats.
    const passing = gap === 0 ? here + 1 : Math.abs(gap) === 1 ? there + Math.sign(gap) : here + Math.sign(gap);
    const run = Math.abs(gap) >= 3 && rnd() < 0.5;
    const make = (s, duration, tech) => {
      const p = fromStep(s);
      return p.octave > 2 || p.octave < -2 ? null : createNote({ ...p, duration, tech });
    };
    const extra = run
      ? [make(here + Math.sign(gap), 0.25, 'tiao'), make(here + 2 * Math.sign(gap), 0.25, 'tan')]
      : [make(passing, 0.5, 'tiao')];
    if (extra.some(n => !n)) return [note];
    note.duration = 0.5;
    note.tech = 'tan';
    added += extra.length;
    return [note, ...extra];
  };
  let at = 0;
  next.measures.forEach(m => {
    m.id = makeId();
    m.notes = m.notes.flatMap(n => {
      const i = at++;
      return dress(n, flat[i + 1], flat[i - 1]);
    });
    m.notes.forEach(n => { n.id = makeId(); });
  });
  return added ? next : null;
}

// ---------------------------------------------------------------------------
// Plum blossom painting
// ---------------------------------------------------------------------------
const PW = 900, PH = 1200;
const PETALS = { 1: '#c8372d', 2: '#e0647a', 3: '#ee93a6', 4: '#d9777f', 5: '#f3b6c0', 6: '#b92f4d', 7: '#e58a74' };

class Painting {
  constructor(canvas, title, seedText) {
    this.canvas = canvas;
    canvas.width = PW;
    canvas.height = PH;
    this.ctx = canvas.getContext('2d');
    this.title = title;
    this.rnd = seeded(seedText);
    this.base = document.createElement('canvas');
    this.base.width = PW;
    this.base.height = PH;
    this.flowers = [];
    this.slots = [];
    this.branches = [];
    this.grow(20, 1180, -1, 230, 36, 0);
    this.slots.sort(() => this.rnd() - 0.5);
    this.paintBase();
    this.draw();
    const face = '700 46px "Noto Serif SC"';
    document.fonts?.load(face, title + '琵琶').then(() => { this.paintBase(); this.draw(); }).catch(() => {});
  }

  grow(x, y, angle, length, width, depth) {
    const pts = [[x, y]];
    let a = angle;
    const n = 6;
    for (let i = 1; i <= n; i++) {
      a += (this.rnd() - 0.5) * 0.42;
      x += Math.cos(a) * length / n;
      y += Math.sin(a) * length / n;
      pts.push([x, y]);
      const inside = x > 60 && x < PW - 60 && y > 90 && y < PH - 130;
      const onTitle = x < 190 && y < 760;
      if (depth > 0 && inside && !onTitle && i % 2 === 0) this.slots.push([x + (this.rnd() - 0.5) * 22, y + (this.rnd() - 0.5) * 22]);
    }
    const tip = width * 0.68;
    this.branches.push({ pts, from: width, to: tip });
    if (depth >= 6 || width < 1.6) return;
    this.grow(x, y, a + (this.rnd() - 0.5) * 0.3 - (a > -0.5 ? 0.2 : -0.05), length * 0.9, tip, depth + 1);
    const side = this.rnd() < 0.5 ? -1 : 1;
    this.grow(x, y, a + side * (0.55 + this.rnd() * 0.5), length * (0.62 + this.rnd() * 0.25), tip * 0.55, depth + 1);
    if (depth < 4) {
      const [mx, my] = pts[3];
      this.grow(mx, my, a - side * (0.6 + this.rnd() * 0.5), length * 0.62, tip * 0.45, depth + 2);
    }
  }

  paintBase() {
    const c = this.base.getContext('2d');
    const rnd = seeded(this.title + 'paper');
    const paper = c.createLinearGradient(0, 0, 0, PH);
    paper.addColorStop(0, '#f8f2e4');
    paper.addColorStop(1, '#efe5d0');
    c.fillStyle = paper;
    c.fillRect(0, 0, PW, PH);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(120, 96, 60, ${rnd() * 0.06})`;
      c.fillRect(rnd() * PW, rnd() * PH, 1 + rnd() * 9, 1);
    }
    const moon = c.createRadialGradient(610, 300, 60, 610, 300, 210);
    moon.addColorStop(0, 'rgba(255, 252, 240, 0.95)');
    moon.addColorStop(0.8, 'rgba(255, 246, 220, 0.75)');
    moon.addColorStop(0.82, 'rgba(214, 196, 158, 0.28)');
    moon.addColorStop(1, 'rgba(214, 196, 158, 0)');
    c.fillStyle = moon;
    c.fillRect(380, 70, 460, 460);
    // Far hills in thin ink
    [[930, 0.10, 80], [1000, 0.14, 60], [1070, 0.18, 44]].forEach(([y, alpha, h], k) => {
      const wash = c.createLinearGradient(0, y - h, 0, y + 150);
      wash.addColorStop(0, `rgba(58, 72, 74, ${alpha})`);
      wash.addColorStop(1, 'rgba(58, 72, 74, 0)');
      c.fillStyle = wash;
      c.beginPath();
      c.moveTo(0, PH);
      for (let x = 0; x <= PW; x += 10) {
        c.lineTo(x, y - h * (0.5 + 0.5 * Math.sin(x / (95 + k * 40) + k * 2.1)) - h * 0.3 * Math.sin(x / 41 + k));
      }
      c.lineTo(PW, PH);
      c.fill();
    });
    c.lineCap = 'round';
    this.branches.forEach(({ pts, from, to }) => {
      for (let i = 1; i < pts.length; i++) {
        const w = from + (to - from) * (i / (pts.length - 1));
        c.strokeStyle = 'rgba(38, 30, 26, 0.88)';
        c.lineWidth = Math.max(1.2, w);
        c.beginPath();
        c.moveTo(...pts[i - 1]);
        c.lineTo(...pts[i]);
        c.stroke();
        if (w > 7) {   // dry-brush light on the old wood
          c.strokeStyle = 'rgba(240, 228, 206, 0.20)';
          c.lineWidth = w * 0.22;
          c.beginPath();
          c.moveTo(pts[i - 1][0] - w * 0.18, pts[i - 1][1] - w * 0.15);
          c.lineTo(pts[i][0] - w * 0.18, pts[i][1] - w * 0.15);
          c.stroke();
        }
      }
    });
    // Inscription and seal, top left
    c.fillStyle = '#2a211c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let y = 120;
    c.font = '700 46px "Noto Serif SC", serif';
    if (/^[\u3400-\u9fff\uf900-\ufaff·，。！？\s]+$/.test(this.title)) {
      [...this.title.replace(/\s/g, '')].slice(0, 10).forEach(ch => { c.fillText(ch, 110, y); y += 56; });
    } else {
      c.save();
      c.translate(110, 96);
      c.rotate(Math.PI / 2);
      c.textAlign = 'left';
      let size = 46;
      do { c.font = `700 ${size}px "Noto Serif SC", serif`; size -= 2; } while (c.measureText(this.title).width > 520 && size > 16);
      c.fillText(this.title, 0, 0);
      y = 96 + c.measureText(this.title).width + 40;
      c.restore();
    }
    c.fillStyle = '#b83b2a';
    c.beginPath();
    c.roundRect ? c.roundRect(86, y - 6, 48, 82, 6) : c.rect(86, y - 6, 48, 82);
    c.fill();
    c.fillStyle = '#f8f2e4';
    c.font = '700 30px "Noto Serif SC", serif';
    c.textAlign = 'center';
    c.fillText('琵', 110, y + 17);
    c.fillText('琶', 110, y + 53);
  }

  add(midi, degree, beats = 1) {
    const wanted = PH - 150 - ((Math.max(50, Math.min(86, midi)) - 50) / 36) * (PH - 300) + (this.rnd() - 0.5) * 240;
    let x, y, fallen = false;
    if (this.slots.length) {
      let best = 0;
      this.slots.forEach(([, sy], i) => { if (Math.abs(sy - wanted) < Math.abs(this.slots[best][1] - wanted)) best = i; });
      [[x, y]] = this.slots.splice(best, 1);
    } else {
      if (this.flowers.length > 400) return;
      x = 60 + this.rnd() * (PW - 120);
      y = PH - 30 - this.rnd() * 110;
      fallen = true;
    }
    this.flowers.push({
      x, y, fallen, color: PETALS[degree] || PETALS[3], turn: this.rnd() * 6.28,
      size: fallen ? 11 : 17 + Math.min(4, beats) * 5 + this.rnd() * 5, born: performance.now(),
    });
    this.animate();
  }

  animate() {
    if (this.raf) return;
    const tick = () => {
      this.raf = 0;
      this.draw();
      if (this.flowers.some(f => performance.now() - f.born < 950)) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  draw(now = performance.now()) {
    const c = this.ctx;
    c.drawImage(this.base, 0, 0);
    const still = calm();
    this.flowers.forEach(f => {
      const t = still ? 1 : Math.min(1, (now - f.born) / 900);
      const open = 1 - Math.pow(1 - t, 3);
      c.save();
      c.translate(f.x, f.y);
      c.rotate(f.turn + (1 - open) * 0.9);
      const r = f.size * open;
      if (!f.fallen && t < 1) {
        c.fillStyle = f.color;
        c.globalAlpha = (1 - t) * 0.22;
        c.beginPath();
        c.arc(0, 0, f.size * (1 + t * 3), 0, 7);
        c.fill();
      }
      const petals = f.fallen ? 1 : 5;
      for (let i = 0; i < petals; i++) {
        c.save();
        c.rotate(i * Math.PI * 2 / 5);
        const g = c.createRadialGradient(0, -r * 0.2, 0, 0, -r * 0.7, r * 0.95);
        g.addColorStop(0, '#fff1ee');
        g.addColorStop(0.35, f.color);
        g.addColorStop(1, f.color);
        c.globalAlpha = 0.86;
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(0, -r * 0.68, r * 0.5, r * 0.6, 0, 0, 7);
        c.fill();
        c.restore();
      }
      if (!f.fallen) {
        c.strokeStyle = '#f7dc8c';
        c.fillStyle = '#e8b93c';
        c.lineWidth = 1.3;
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7, l = r * (0.42 + (i % 3) * 0.09);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
          c.stroke();
          c.beginPath();
          c.arc(Math.cos(a) * l, Math.sin(a) * l, 2, 0, 7);
          c.fill();
        }
      }
      c.restore();
    });
  }

  toFile(name) {
    this.draw(performance.now() + 5000);
    return new Promise((done, fail) => this.canvas.toBlob(b =>
      (b ? done(new File([b], `${name}.png`, { type: 'image/png' })) : fail(new Error('Canvas export failed'))), 'image/png'));
  }
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------
const CARDS = ['echo', 'paint', 'words', 'flowers'];
const ICONS = {
  echo: '<path d="M4 6h11v8H9l-3 3v-3H4z"/><path d="M18 10h2v7h-1.5v2.5L16 17h-4"/>',
  paint: '<circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="6.7" r="3"/><circle cx="17" cy="10.4" r="3"/><circle cx="15.1" cy="16.3" r="3"/><circle cx="8.9" cy="16.3" r="3"/><circle cx="7" cy="10.4" r="3"/>',
  words: '<path d="M5 19c6-1 11-6 14-14-8 2-13 7-14 14z"/><path d="M5 19c3-5 6-7 9-9"/>',
  flowers: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
};
const PHRASES = [2, 3, 3, 4, 4, 5];

export class SurprisePanel {
  /** host: { root, audio, tr, getScore, micSettings, onOpen, saveScore, saveVersion, deliver, toast, esc } */
  constructor(host) {
    this.host = host;
    this.run = 0;       // bumped to cancel anything still in progress
    this.mic = null;
    this.isOpen = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.isOpen && this.mic) this.home();
    });
  }

  get s() { return this.host.tr('surprise'); }

  open() {
    if (this.isOpen) return;
    this.host.onOpen();
    const { audio } = this.host;
    this.before = { loop: audio.loop, metro: audio.metronomeEnabled, focus: document.activeElement };
    audio.loop = audio.metronomeEnabled = false;
    this.isOpen = true;
    document.body.classList.add('surprise-open');
    this.host.root.classList.remove('hidden');
    this.home();
  }

  close() {
    if (!this.isOpen) return;
    this.quiet();
    const { audio } = this.host;
    audio.loop = this.before.loop;
    audio.metronomeEnabled = this.before.metro;
    this.isOpen = false;
    document.body.classList.remove('surprise-open');
    this.host.root.classList.add('hidden');
    this.host.root.replaceChildren();
    this.before.focus?.focus?.({ preventScroll: true });
  }

  quiet() {
    this.run++;
    this.host.audio.stop();
    const mic = this.mic;
    this.mic = null;
    if (mic) {
      mic.callbacks = {};
      mic.stop();
      this.host.audio.setMicActive(false);
    }
  }

  /** Draws a screen. `back` false means the menu itself. */
  screen(title, html, back = true) {
    const { root, esc } = this.host;
    root.innerHTML = `
      <div class="sp-top">
        ${back ? `<button type="button" class="sp-back" data-do="home">‹ ${esc(this.s.back)}</button>` : '<span></span>'}
        <button type="button" class="icon-btn" data-do="close" aria-label="${esc(this.host.tr('close'))}">×</button>
      </div>
      <div class="sp-body"><h2 id="spTitle" tabindex="-1">${esc(title)}</h2>${html}</div>`;
    this.on('home', () => this.home());
    this.on('close', () => this.close());
    root.scrollTop = 0;
    this.$('h2').focus({ preventScroll: true });
  }

  $(sel) { return this.host.root.querySelector(sel); }
  on(name, fn) { this.$(`[data-do="${name}"]`)?.addEventListener('click', fn); }

  home() {
    this.quiet();
    const { esc } = this.host;
    this.screen(this.s.title, `
      <p class="sp-lead">${esc(this.s.lead)}</p>
      <div class="sp-cards">${CARDS.map(id => `
        <button type="button" class="sp-card" data-do="${id}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICONS[id]}</svg>
          <span><b>${esc(this.s[id].name)}</b><small>${esc(this.s[id].desc)}</small></span>
        </button>`).join('')}</div>
      <button type="button" class="primary-btn sp-wide" data-do="random">${esc(this.s.random)}</button>`, false);
    CARDS.forEach(id => this.on(id, () => this[id]()));
    this.on('random', () => {
      const choices = CARDS.filter(id => id !== this.lastPick);
      this.lastPick = choices[Math.floor(Math.random() * choices.length)];
      this[this.lastPick]();
    });
  }

  play(score, { onNote, onEnd } = {}) {
    const run = this.run;
    this.host.audio.playScore(score, {
      onNoteActive: id => { if (run === this.run) onNote?.(id); },
      onComplete: () => { if (run === this.run) onEnd?.(true); },
      onBlocked: () => {
        if (run !== this.run) return;
        this.host.toast(this.host.tr('toastNoSound'), true);
        onEnd?.(false);
      },
    });
  }

  /** Opens the microphone for this panel. Calls onPluck once per new note. */
  async listen(onPluck) {
    const run = this.run;
    const { audio } = this.host;
    let lastElapsed = Infinity, used = false, latest = null;
    const mic = new MicTranscriber({
      onPendingNote: p => {
        // A new pluck restarts the clock. A soft one can end before the pitch has settled, so count it at its end.
        if (!p || p.elapsedMs < lastElapsed) {
          if (latest && !used) onPluck(latest, latest.midi);
          used = false;
          latest = null;
        }
        lastElapsed = p ? p.elapsedMs : Infinity;
        if (!p) return;
        latest = { ...p, midi: mic.activeNote?.midi };
        if (!used && p.elapsedMs >= 80) { used = true; onPluck(latest, latest.midi); }
      },
    });
    mic.updateSettings({ ...this.host.micSettings(), key: 'D', octaveShift: 0, mode: 'transcribe', includeRests: false });
    audio.setMicActive(true);
    try {
      await mic.start();
    } catch {
      if (run === this.run) audio.setMicActive(false);
      return false;
    }
    if (run !== this.run) {      // left the screen while the browser was asking
      mic.callbacks = {};
      mic.stop();
      if (!this.mic) audio.setMicActive(false);
      return false;
    }
    this.mic = mic;
    return true;
  }

  // --- 知音: call and answer ---------------------------------------------
  echo() {
    this.quiet();
    const { esc } = this.host, s = this.s.echo;
    this.screen(s.name, `
      <p class="sp-lead">${esc(s.how)}</p>
      <div class="sp-actions">
        <button type="button" class="primary-btn" data-do="pipa">${esc(s.withPipa)}</button>
        <button type="button" class="secondary-btn" data-do="tap">${esc(s.withTaps)}</button>
      </div>`);
    this.on('pipa', () => this.echoGame(true));
    this.on('tap', () => this.echoGame(false));
  }

  async echoGame(useMic) {
    this.quiet();
    const run = this.run;
    const { esc, audio } = this.host, s = this.s.echo;
    this.screen(s.name, `
      <p class="sp-round" id="spRound"></p>
      <div class="sp-buds" id="spBuds"></div>
      <p class="sp-status" id="spStatus" aria-live="polite"></p>
      <div class="sp-pads" role="group" aria-label="1=D">${PENTA.map(d => `<button type="button" data-deg="${d}">${d}</button>`).join('')}</div>
      <div class="sp-actions">
        <button type="button" class="secondary-btn" data-do="again">${esc(s.again)}</button>
        <button type="button" class="secondary-btn" data-do="hint">${esc(s.hint)}</button>
      </div>`);
    let round = 0, phrase = [], at = 0, deafUntil = Infinity, turn = 0;
    const status = txt => { this.$('#spStatus').textContent = txt; };
    const buds = () => [...this.$('#spBuds').children];

    const answer = degree => {
      if (performance.now() < deafUntil || run !== this.run) return;
      const bud = buds()[at];
      if (!bud) return;
      if (degree !== phrase[at].degree) {
        status(s.miss.replace('{n}', degree));
        bud.classList.remove('shake');
        void bud.offsetWidth;
        bud.classList.add('shake');
        return;
      }
      bud.textContent = degree;
      bud.classList.add('open');
      at++;
      if (at < phrase.length) { status(s.good); return; }
      deafUntil = Infinity;
      status(s.praise[round % s.praise.length]);
      const mine = ++turn;
      wait(1300).then(() => {
        if (run !== this.run || mine !== turn) return;
        round++;
        if (round >= PHRASES.length) this.echoWon();
        else nextPhrase();
      });
    };

    const sing = () => {
      deafUntil = Infinity;
      at = 0;
      turn++;
      buds().forEach(b => { b.classList.remove('open', 'shake'); b.textContent = ''; });
      status(s.listen);
      const score = { key: 'D', bpm: 84, timeSignature: '4/4', octaveShift: 0, measures: [{ notes: phrase }] };
      this.play(score, {
        onNote: id => buds().forEach((b, i) => b.classList.toggle('sounding', phrase[i].id === id)),
        onEnd: ok => {
          buds().forEach(b => b.classList.remove('sounding'));
          deafUntil = performance.now() + (useMic ? 450 : 0);
          status(ok ? (useMic ? s.yourTurn : s.yourTap) : s.tapAgain);
        },
      });
    };

    const nextPhrase = () => {
      let step = Math.floor(Math.random() * 4);
      phrase = Array.from({ length: PHRASES[round] }, (_, i) => {
        if (i) {
          const from = step;
          while (step === from || step < 0 || step > 5) step = from + [-2, -1, 1, 2][Math.floor(Math.random() * 4)];
        }
        return createNote({ ...fromStep(step), duration: 1 });
      });
      this.$('#spRound').textContent = s.round.replace('{i}', round + 1).replace('{n}', PHRASES.length);
      this.$('#spBuds').replaceChildren(...phrase.map(() => Object.assign(document.createElement('span'), { className: 'sp-bud' })));
      sing();
    };

    this.host.root.querySelectorAll('[data-deg]').forEach(btn => btn.addEventListener('click', () => {
      const degree = Number(btn.dataset.deg);
      if (deafUntil === Infinity) return;      // the phrase is still being played
      audio.previewNote(createNote({ degree }), 'D');
      const early = performance.now() < deafUntil;
      if (early) deafUntil = 0;
      answer(degree);
      // Do not let the microphone hear this tap as a second answer.
      if (useMic && deafUntil !== Infinity) {
        deafUntil = performance.now() + 700;
      }
    }));
    this.on('again', () => { if (phrase.length) sing(); });
    this.on('hint', () => {
      buds().forEach((b, i) => { b.textContent = phrase[i].degree; });
    });

    if (useMic) {
      status(s.opening);
      const heard = await this.listen(p => answer(p.accidental ? `${p.degree}${p.accidental === '#' ? '♯' : '♭'}` : p.degree));
      if (run !== this.run) return;
      if (!heard) {
        useMic = false;
        this.host.toast(s.noMic, true);
      }
    }
    nextPhrase();
  }

  echoWon() {
    this.quiet();
    const { esc } = this.host, s = this.s.echo;
    this.screen(s.wonTitle, `
      <div class="sp-petals" aria-hidden="true">${Array.from({ length: 22 }, (_, i) =>
        `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 0.23) % 3}s;animation-duration:${4 + (i % 5) * 0.7}s"></i>`).join('')}</div>
      <p class="sp-lead">${esc(s.won)}</p>
      <div class="sp-actions"><button type="button" class="primary-btn" data-do="more">${esc(s.more)}</button></div>`);
    this.on('more', () => this.echo());
  }

  // --- Painting with notes -------------------------------------------------
  paint() {
    this.quiet();
    const { esc, tr } = this.host, s = this.s.paint;
    const score = this.host.getScore();
    const hasNotes = score.measures.some(m => m.notes.some(n => n.degree));
    this.screen(s.name, `
      <p class="sp-lead" id="spStatus" aria-live="polite">${esc(s.how)}</p>
      <canvas class="sp-canvas" role="img" aria-label="${esc(s.name)}"></canvas>
      <div class="sp-actions">
        <button type="button" class="primary-btn" data-do="live">${esc(s.live)}</button>
        <button type="button" class="secondary-btn" data-do="score" ${hasNotes ? '' : 'disabled'}>${esc(s.score)}</button>
      </div>
      <button type="button" class="secondary-btn sp-wide" data-do="save" disabled>${esc(s.save)}</button>`);
    const title = score.title || tr('phTitle');
    let picture = new Painting(this.$('canvas'), title, title);
    const status = txt => { this.$('#spStatus').textContent = txt; };
    const live = this.$('[data-do="live"]'), saved = this.$('[data-do="save"]');
    const fresh = name => {
      this.quiet();
      live.textContent = s.live;
      picture = new Painting(this.$('canvas'), name, name + Date.now());
      saved.disabled = true;
    };
    this.on('score', () => {
      fresh(title);
      status(s.painting);
      const notes = new Map(score.measures.flatMap(m => m.notes).map(n => [n.id, n]));
      this.play(score, {
        onNote: id => {
          const n = notes.get(id);
          if (!n?.degree) return;
          picture.add(jianpuToMidi(n, score.key, score.octaveShift || 0), n.degree, n.duration);
          saved.disabled = false;
        },
        onEnd: ok => status(ok ? s.done : s.how),
      });
    });
    this.on('live', async () => {
      if (this.mic) {
        this.quiet();
        live.textContent = s.live;
        status(s.done);
        return;
      }
      fresh(s.liveTitle);
      const run = this.run;
      status(this.s.echo.opening);
      const ok = await this.listen((p, midi) => {
        picture.add(midi ?? 62, p.degree, 1.5);
        saved.disabled = false;
      });
      if (run !== this.run) return;
      status(ok ? s.playNow : s.noMic);
      if (ok) live.textContent = s.stop;
    });
    this.on('save', async () => {
      try {
        const file = await picture.toFile(`${picture.title}_${s.file}`.replace(/[\\/:*?"<>|\s]+/g, '_'));
        if (await this.host.deliver([file])) this.host.toast(s.saved);
      } catch {
        this.host.toast(s.saveFailed, true);
      }
    });
  }

  /** Digits with lyrics under them, for previews. */
  sheet(score) {
    const { esc } = this.host;
    return score.measures.map(m => `<span class="sp-bar">${m.notes.map(n => {
      const oct = n.octave || 0;
      const acc = n.accidental === '#' ? '♯' : n.accidental === 'b' ? '♭' : '';
      return `<span class="sp-note" data-id="${n.id}"><i>${oct > 0 ? '·'.repeat(oct) : ''}</i>` +
        `<b class="${n.duration <= 0.25 ? 'u2' : n.duration < 1 ? 'u1' : ''}">${acc}${n.degree}</b>` +
        `<i>${oct < 0 ? '·'.repeat(-oct) : ''}</i><small>${esc(n.lyric || '')}</small></span>`;
    }).join('')}</span>`).join('');
  }

  /** Shared preview: listen, try another, keep. */
  preview(make, keep, s) {
    let take = 0, score = make(0), playing = false;
    const box = this.$('.sp-sheet'), listen = this.$('[data-do="listen"]');
    const buttons = ['listen', 'another', 'keep'].map(n => this.$(`[data-do="${n}"]`));
    const stop = () => {
      this.quiet();
      playing = false;
      listen.textContent = this.s.listen;
      box.querySelectorAll('.on').forEach(e => e.classList.remove('on'));
    };
    const show = () => {
      buttons.forEach(b => { b.disabled = !score; });
      box.innerHTML = score ? this.sheet(score) : `<p class="muted-sm">${this.host.esc(s.empty)}</p>`;
      box.scrollTop = 0;
    };
    const start = () => {
      stop();
      playing = true;
      listen.textContent = this.s.stopListen;
      this.play(score, {
        onNote: id => {
          box.querySelectorAll('.on').forEach(e => e.classList.remove('on'));
          const el = id && box.querySelector(`[data-id="${id}"]`);
          el?.classList.add('on');
          if (el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 2, behavior: calm() ? 'auto' : 'smooth' });
        },
        onEnd: stop,
      });
    };
    this.on('listen', () => (playing ? stop() : start()));
    this.on('another', () => { score = make(++take); show(); start(); });
    this.on('keep', () => { const done = score; this.close(); keep(done); });
    show();
    return { refresh: () => { stop(); take = 0; score = make(0); show(); } };
  }

  previewHtml(keepLabel) {
    const { esc } = this.host;
    return `<div class="sp-sheet"></div>
      <div class="sp-actions">
        <button type="button" class="primary-btn" data-do="listen">${esc(this.s.listen)}</button>
        <button type="button" class="secondary-btn" data-do="another">${esc(this.s.another)}</button>
      </div>
      <button type="button" class="secondary-btn sp-wide" data-do="keep">${esc(keepLabel)}</button>`;
  }

  // --- Words into a tune ---------------------------------------------------
  words() {
    this.quiet();
    const { esc } = this.host, s = this.s.words;
    this.screen(s.name, `
      <p class="sp-lead">${esc(s.how)}</p>
      <input class="sp-input" id="spWords" type="text" maxlength="60" value="${esc(s.example)}" aria-label="${esc(s.name)}" />
      ${this.previewHtml(s.keep)}`);
    const input = this.$('#spWords');
    const view = this.preview(take => composeFromWords(input.value, take), score => this.host.saveScore(score), s);
    input.addEventListener('input', view.refresh);
  }

  // --- 加花 ------------------------------------------------------------------
  flowers() {
    this.quiet();
    const { esc, tr } = this.host, s = this.s.flowers;
    const score = JSON.parse(JSON.stringify(this.host.getScore()));
    this.screen(s.name, `
      <p class="sp-lead">${esc(s.how.replace('{title}', score.title || tr('phTitle')))}</p>
      ${this.previewHtml(s.keep)}`);
    this.preview(take => addFlowers(score, take), next => this.host.saveVersion(next, 'flowers'), s);
  }
}
