// Web Audio playback engine with a modelled plucked pipa string
import { jianpuToMidi, midiToFreq } from './theory.js';
import { performScore } from './perform.js';

// Notes are handed to the browser only this far ahead. Scheduling a whole song at once
// overloads phones, which then go silent part way through.
const LOOKAHEAD = 1.4;   // long enough to survive one-second timers in a background tab
const TICK_MS = 40;

// Older iPhones have no navigator.audioSession. Looping a silent clip in an <audio> element
// moves the page to the media channel there, which the silent switch does not mute.
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function silentClipUrl() {
  const rate = 8000, samples = rate / 2;
  const view = new DataView(new ArrayBuffer(44 + samples));
  const text = (at, str) => [...str].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate, true);
  view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, 'data'); view.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) view.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([view], { type: 'audio/wav' }));
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.reverbNode = null;
    this.isPlaying = false;
    this.ticker = null;
    this.voices = new Set();
    this.strings = new Map();   // rendered plucks, by pitch
    this.instrument = 'pipa'; // 'pipa' | 'piano' | 'sine'
    this.metronomeEnabled = false;
    this.loop = false;
    this.a4 = 440;
    this.micActive = false;
    this.silentClip = null;
    this.playToken = 0;
  }

  // Phones mute Web Audio in silent mode unless the page says it is playing media.
  _useMediaChannel() {
    if (this.micActive) return;
    if (navigator.audioSession) {
      try {
        if (navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
      } catch {}
    } else if (isIOS) {
      if (!this.silentClip) {
        this.silentClip = new Audio(silentClipUrl());
        this.silentClip.loop = true;
      }
      if (this.silentClip.paused) this.silentClip.play().catch(() => {});
    }
  }

  // Call before the microphone opens and after it closes: recording needs a different
  // audio session, and iOS often leaves the old context silent afterwards.
  setMicActive(active) {
    if (this.micActive === active) return;
    this.micActive = active;
    if (active) this.silentClip?.pause();
    if (navigator.audioSession) {
      try { navigator.audioSession.type = active ? 'play-and-record' : 'playback'; } catch {}
    }
    this.reset();
  }

  // Drop the context so the next sound starts on a fresh one.
  reset() {
    this.stop();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  // Resolves true once the clock really advances; "running" alone is not proof on iOS.
  async _clockRuns(ctx, timeoutMs) {
    const from = ctx.currentTime;
    const deadline = performance.now() + timeoutMs;
    while (performance.now() < deadline) {
      if (ctx.state === 'running' && ctx.currentTime > from) return true;
      await new Promise(done => setTimeout(done, 15));
    }
    return false;
  }

  ensureContext() {
    this._useMediaChannel();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;

      // Keeps loud rolls from clipping on small speakers.
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 6;
      limiter.ratio.value = 10;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      limiter.connect(this.ctx.destination);

      // The wooden body: a warm bump, a nasal bump, and no rumble.
      this.pipaBus = this.ctx.createBiquadFilter();
      this.pipaBus.type = 'highpass';
      this.pipaBus.frequency.value = 85;
      let last = this.pipaBus;
      for (const [freq, q, gain] of [[430, 1.1, 3.5], [1750, 1, 4.5]]) {
        const peak = this.ctx.createBiquadFilter();
        peak.type = 'peaking';
        peak.frequency.value = freq;
        peak.Q.value = q;
        peak.gain.value = gain;
        last.connect(peak);
        last = peak;
      }
      last.connect(this.masterGain);

      // Subtle wooden-hall ambience impulse response
      this.reverbNode = this.createImpulseReverb(this.ctx, 1.05, 2.8);
      const dryGain = this.ctx.createGain();
      const wetGain = this.ctx.createGain();
      dryGain.gain.value = 0.88;
      wetGain.gain.value = 0.18;

      this.masterGain.connect(dryGain);
      dryGain.connect(limiter);

      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);
      wetGain.connect(limiter);
    }
    // iOS also reports "interrupted" after a call, Siri or a screen lock.
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createImpulseReverb(ctx, duration = 1.0, decay = 2.6) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  // -------------------------------------------------------------------------
  // Voices
  // -------------------------------------------------------------------------

  /**
   * One pluck of a string, computed as a real string behaves: a nail-shaped kick travels
   * round a loop that loses its high overtones first. Two slightly different loops give the
   * quick bloom and slow tail of a real note. Cached, so a repeated note costs almost nothing.
   */
  _string(midi, variant) {
    const rate = this.ctx.sampleRate;
    const key = `${midi}/${variant}/${rate}`;
    if (this.strings.has(key)) return this.strings.get(key);
    const freq = midiToFreq(midi);
    const high = Math.max(0, Math.min(1, (midi - 45) / 45));
    const t60 = 4.6 - 3 * high;
    const length = Math.floor(rate * Math.min(3.4, t60 * 0.85));
    const out = new Float32Array(length);
    const nailAt = variant ? 0.155 : 0.115;      // where along the string it is plucked

    for (const [cents, decay, level] of [[0, 1, 0.62], [1.6, 0.3, 0.5]]) {
      const period = rate / (freq * 2 ** (cents / 1200));
      const damp = 0.34 - 0.24 * high;
      const size = Math.floor(period - damp - 0.1);
      const frac = period - damp - size;
      const c = (1 - frac) / (1 + frac);
      const loss = 10 ** (-3 * period / (rate * t60 * decay));
      const loop = new Float32Array(size);
      let smooth = 0, mean = 0;
      for (let i = 0; i < size; i++) {
        const kick = i < size * nailAt ? 1 / nailAt : -1 / (1 - nailAt);
        smooth += 0.55 * (kick * 0.12 + (Math.random() * 2 - 1) * 0.2 - smooth);
        loop[i] = smooth;
        mean += smooth / size;
      }
      for (let i = 0; i < size; i++) loop[i] -= mean;
      let at = 0, before = 0, inWas = 0, outWas = 0;
      for (let i = 0; i < length; i++) {
        const now = loop[at];
        out[i] += now * level;
        const soft = (1 - damp) * now + damp * before;
        before = now;
        outWas = c * soft + inWas - c * outWas;
        inWas = soft;
        loop[at] = outWas * loss;
        if (++at === size) at = 0;
      }
    }
    // The nail leaving the string: a very short, dry tick under the start of the note.
    const tick = Math.floor(rate * 0.009);
    let hp = 0;
    for (let i = 0; i < tick; i++) {
      const noise = Math.random() * 2 - 1;
      out[i] += (noise - hp) * 0.16 * (1 - i / tick) ** 3;
      hp += 0.35 * (noise - hp);
    }
    let peak = 0;
    const rise = Math.floor(rate * 0.0012), fall = Math.floor(rate * 0.15);
    for (let i = 0; i < length; i++) {
      if (i < rise) out[i] *= i / rise;
      if (i > length - fall) out[i] *= (length - i) / fall;
      peak = Math.max(peak, Math.abs(out[i]));
    }
    for (let i = 0; i < length; i++) out[i] *= 0.8 / peak;
    const buffer = this.ctx.createBuffer(1, length, rate);
    buffer.getChannelData(0).set(out);
    this.strings.set(key, buffer);
    return buffer;
  }

  /** Works out string sounds ahead of time in small pieces, so the first touch is instant. */
  async prepareStrings(from, to) {
    for (let midi = from; midi <= to; midi++) {
      for (const variant of [0, 1]) {
        if (!this.ctx) return;
        this._string(midi, variant);
      }
      await new Promise(done => setTimeout(done, 0));
    }
  }

  _addVoice(voice) {
    this.voices.add(voice);
    voice.sources[0].onended = () => {
      this.voices.delete(voice);
      try { voice.out.disconnect(); } catch {}
    };
    return voice;
  }

  /** Let a voice go at a given time. `time` is how gently: small for a finger landing on the string. */
  _release(voice, at, time) {
    const gain = voice.out.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(at); else gain.cancelScheduledValues(at);
    gain.setTargetAtTime(0, at, time);
    for (const s of voice.sources) try { s.stop(at + time * 7); } catch {}
  }

  _pluck(midi, at, dur, vel, { bright = 1, release = 0.09, harmonic = false, slideFrom = 0, vibrato = false } = {}) {
    const ctx = this.ctx;
    // Tuning (A = 442 and so on) is a small change of playback speed.
    const rate = midiToFreq(midi, this.a4) / midiToFreq(midi);
    const src = ctx.createBufferSource();
    src.buffer = this._string(harmonic ? midi + 12 : midi, Math.random() < 0.5 ? 0 : 1);
    src.playbackRate.setValueAtTime(rate * 2 ** (slideFrom / 12), at);
    if (slideFrom) src.playbackRate.exponentialRampToValueAtTime(rate, at + Math.min(0.16, dur * 0.4));
    if (vibrato && dur > 0.25) {
      const points = Math.max(8, Math.ceil(dur * 40)), curve = new Float32Array(points);
      for (let i = 0; i < points; i++) {
        const t = i / (points - 1) * dur;
        curve[i] = rate * 2 ** (0.28 * Math.min(1, t / 0.35) * Math.sin(t * 2 * Math.PI * 5.4) / 12);
      }
      src.playbackRate.setValueCurveAtTime(curve, at + 0.001, dur);
    }

    // A harder pluck is brighter, not just louder.
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.4;
    const open = (harmonic ? 1500 : 1300 + 6800 * Math.min(1.25, vel) ** 1.2) * bright + midiToFreq(midi) * 1.5;
    tone.frequency.setValueAtTime(Math.min(15000, open * 1.5), at);
    tone.frequency.setTargetAtTime(Math.min(13000, open * 0.6), at + 0.01, 0.16);

    const out = ctx.createGain();
    out.gain.setValueAtTime(vel * (harmonic ? 0.7 : 0.95), at);
    src.connect(tone).connect(out).connect(this.pipaBus);
    src.start(at);
    const voice = this._addVoice({ out, sources: [src], at, src, rate, midi });
    if (Number.isFinite(dur)) this._release(voice, at + dur, release);
    return voice;
  }

  /**
   * Tremolo as fingers play it: separate plucks that each cut off the one before, uneven in
   * weight and timing, swelling a little, with the last one left to ring.
   */
  _strokes(tech, dur) {
    const five = [1, 0.8, 0.86, 0.78, 0.92];             // 轮: five fingers, thumb strongest
    const [perSec, weights] = tech === 'gun' ? [15, [1, 0.84]] : tech === 'yao' ? [16.5, [1, 0.95]] : [13.5, five];
    const count = Math.max(2, Math.round(dur * perSec));
    const gap = dur / count;
    return Array.from({ length: count }, (_, i) => {
      const along = i / count;
      const swell = 0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, along * 1.15 + 0.12));
      return {
        at: i ? (i + (Math.random() - 0.5) * 0.16) * gap : 0,
        vel: (i ? 0.8 : 1) * weights[i % weights.length] * swell * (0.95 + Math.random() * 0.1),
        gap,
      };
    });
  }

  playTone(midi, at, dur, { velocity = 0.6, technique = '', gate = 1, bright = 1 } = {}) {
    this.ensureContext();
    const vel = velocity * (0.97 + Math.random() * 0.06);
    if (this.instrument !== 'pipa') {
      const play = this.instrument === 'piano' ? this._playSoftPiano : this._playPureTone;
      play.call(this, this.ctx, midiToFreq(midi, this.a4), at, dur * Math.min(1, gate) * 0.96, vel * 1.25);
      return;
    }
    if (['lun', 'gun', 'yao'].includes(technique)) {
      const strokes = this._strokes(technique, dur);
      strokes.forEach((s, i) => {
        const last = i === strokes.length - 1;
        // Overlap by a few milliseconds: the string never falls silent, the next nail just takes over.
        this._pluck(midi, at + s.at, last ? s.gap : strokes[i + 1].at - s.at, vel * s.vel * 0.9,
          { bright: bright * (i ? 0.8 : 1), release: last ? 0.12 : 0.012 });
      });
      return;
    }
    if (technique === 'sao' || technique === 'fu') {
      // A sweep over the strings: the tune on top of its own fifth and octave.
      const sweep = technique === 'sao' ? [-12, -5, 0] : [0, -5, -12];
      sweep.forEach((down, i) => this._pluck(Math.max(40, midi + down), at + i * 0.014, dur * gate,
        vel * (down ? 0.55 : 1), { bright: bright * 1.15, release: 0.14 }));
      return;
    }
    // A plucked string is left to ring a little past its written length, unless it is played short.
    this._pluck(midi, at, dur * gate, vel, {
      bright: bright * (technique === 'tiao' ? 0.9 : 1),
      release: gate < 0.6 ? 0.03 : 0.11,
      harmonic: technique === 'fan',
      vibrato: technique === 'rou',
      slideFrom: technique === 'tui' ? -1.6 : technique === 'la' ? 1.6 : 0,
    });
  }

  // Live playing on the on-screen pipa ------------------------------------------------

  /** Plucks now and rings until let go. */
  pluckLive(midi, velocity, harmonic = false) {
    const ctx = this.ensureContext();
    return this._pluck(midi, ctx.currentTime + 0.002, Infinity, velocity, { harmonic });
  }

  /** The finger slides to another fret: same pluck, new pitch. */
  slideLive(voice, midi) {
    const now = this.ctx.currentTime, p = voice.src.playbackRate;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(voice.rate * 2 ** ((midi - voice.midi) / 12), now, 0.014);
  }

  releaseLive(voice, time = 0.012) {
    if (this.ctx && this.voices.has(voice)) this._release(voice, this.ctx.currentTime, time);
  }

  /** Tremolo for as long as the finger stays down. Returns { move(midi), stop() }. */
  rollLive(midi, velocity) {
    const ctx = this.ensureContext();
    let pitch = midi, next = ctx.currentTime + 0.002, count = 0, last = null;
    const weights = [1, 0.8, 0.86, 0.78, 0.92];
    const fill = () => {
      if (this.ctx !== ctx) { clearInterval(timer); return; }
      if (next < ctx.currentTime) next = ctx.currentTime + 0.002;
      while (next < ctx.currentTime + 0.09) {
        if (last) this._release(last, next, 0.012);
        last = this._pluck(pitch, next, Infinity, velocity * weights[count % 5] * (count ? 0.78 : 1) * (0.95 + Math.random() * 0.1),
          { bright: count ? 0.8 : 1 });
        count++;
        next += 0.074 * (0.94 + Math.random() * 0.12);
      }
    };
    const timer = setInterval(fill, 25);
    fill();
    return { move: m => { pitch = m; }, stop: () => { clearInterval(timer); return last; } };
  }

  _playSoftPiano(ctx, freq, startTime, durationSec, velocity) {
    const out = ctx.createGain();
    const tail = Math.max(durationSec * 1.15, 0.25);
    out.gain.setValueAtTime(0.0001, startTime);
    out.gain.linearRampToValueAtTime(velocity * 0.42, startTime + 0.012);
    out.gain.exponentialRampToValueAtTime(velocity * 0.18, startTime + Math.min(0.25, tail * 0.6));
    out.gain.exponentialRampToValueAtTime(0.0008, startTime + tail);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(freq * 5, 4200), startTime);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.5), startTime + tail);

    osc1.connect(lp);
    osc2.connect(g2).connect(lp);
    lp.connect(out).connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + tail + 0.04);
    osc2.stop(startTime + tail + 0.04);
    this._addVoice({ out, sources: [osc1, osc2] });
  }

  _playPureTone(ctx, freq, startTime, durationSec, velocity) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, startTime);
    out.gain.linearRampToValueAtTime(velocity * 0.36, startTime + 0.018);
    out.gain.setValueAtTime(velocity * 0.32, startTime + Math.max(0.03, durationSec - 0.06));
    out.gain.exponentialRampToValueAtTime(0.0008, startTime + durationSec + 0.05);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.connect(out).connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.08);
    this._addVoice({ out, sources: [osc] });
  }

  playClick(startTime, accent = false) {
    const ctx = this.ensureContext();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, startTime);
    osc.frequency.exponentialRampToValueAtTime(accent ? 620 : 420, startTime + 0.035);
    g.gain.setValueAtTime(accent ? 0.24 : 0.12, startTime);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.045);
    osc.connect(g).connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.055);
    this._addVoice({ out: g, sources: [osc] });
  }

  previewNote(note, keyLabel, octaveShift = 0) {
    const midi = jianpuToMidi(note, keyLabel, octaveShift);
    if (midi === null) return;
    const ctx = this.ensureContext();
    this.playTone(midi, ctx.currentTime + 0.005, 0.52, { velocity: 0.62, technique: note.tech });
  }

  /**
   * Play a score starting from a specific note ID (or from beginning).
   * Respects ties by merging sustained note durations.
   */
  async playScore(score, options = {}) {
    this.stop();
    const token = this.playToken;
    this.isPlaying = true;
    let ctx = this.ensureContext();
    let ready = await this._clockRuns(ctx, 1000);
    if (token !== this.playToken) return;
    if (!ready) {
      this.ctx = null;
      ctx.close().catch(() => {});
      ctx = this.ensureContext();
      ready = await this._clockRuns(ctx, 1500);
      if (token !== this.playToken) return;
    }
    if (!ready) {
      this.reset();
      options.onBlocked?.();
      return;
    }
    const { startNoteId = null, onNoteActive, onComplete, onBlocked } = options;
    const show = performScore(score);
    if (!show.notes.length) {
      this.isPlaying = false;
      onComplete?.();
      return;
    }

    let next = Math.max(0, show.notes.findIndex(n => n.id === startNoteId));
    const from = show.notes[next].at;
    let shown = next - 1;
    let click = show.clicks.findIndex(c => c.at >= from - 1e-6);
    if (click < 0) click = show.clicks.length;
    let origin = ctx.currentTime + 0.08 - from;     // audio-clock time of the score's first beat
    let clockWas = ctx.currentTime, movedAt = performance.now(), rescued = false;

    const tick = () => {
      if (token !== this.playToken) return;
      const now = ctx.currentTime;

      // If the phone stops the sound (a call, an alarm, an overload), pick up where it left off.
      if (now !== clockWas) {
        clockWas = now;
        movedAt = performance.now();
        rescued = false;
      } else if (!document.hidden && performance.now() - movedAt > 1200) {
        if (rescued) {
          this.reset();
          onBlocked?.();
          return;
        }
        rescued = true;
        movedAt = performance.now();
        const resumeAt = Math.max(from, now - origin);
        for (const v of this.voices) try { v.out.disconnect(); } catch {}
        this.voices.clear();
        ctx.close().catch(() => {});
        this.ctx = null;
        ctx = this.ensureContext();
        next = show.notes.findIndex(n => n.at >= resumeAt - 0.02);
        if (next < 0) next = show.notes.length;
        click = show.clicks.findIndex(c => c.at >= resumeAt - 0.02);
        if (click < 0) click = show.clicks.length;
        origin = ctx.currentTime + 0.12 - resumeAt;
        clockWas = ctx.currentTime;
        return;
      }

      for (; next < show.notes.length && origin + show.notes[next].at < now + LOOKAHEAD; next++) {
        const n = show.notes[next];
        if (n.midi === null) continue;
        this.playTone(n.midi, Math.max(now, origin + n.at), n.ring, {
          velocity: n.vel, technique: n.tech, gate: n.gate, bright: n.bright,
        });
      }
      for (; click < show.clicks.length && origin + show.clicks[click].at < now + LOOKAHEAD; click++) {
        const c = show.clicks[click];
        if (this.metronomeEnabled) this.playClick(Math.max(now, origin + c.at), c.accent);
      }

      let current = shown;
      while (current + 1 < show.notes.length && origin + show.notes[current + 1].at <= now) current++;
      if (current !== shown) {
        shown = current;
        onNoteActive?.(show.notes[shown].id);
        if (token !== this.playToken) return;
      }

      if (now > origin + show.length + 0.08) {
        window.clearInterval(this.ticker);
        if (this.loop) {
          this.playScore(score, { ...options, startNoteId: null });
        } else {
          this.isPlaying = false;
          onNoteActive?.(null);
          onComplete?.();
        }
      }
    };
    this.ticker = window.setInterval(tick, TICK_MS);
    tick();
  }

  stop() {
    this.isPlaying = false;
    this.playToken++;
    window.clearInterval(this.ticker);
    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const v of this.voices) {
        if (v.at > now) for (const s of v.sources) try { s.stop(); } catch {}
        else this._release(v, now, 0.02);
      }
    }
    this.voices.clear();
  }
}
