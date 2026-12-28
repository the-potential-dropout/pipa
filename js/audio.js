// Web Audio playback engine with a realistic plucked Pipa-inspired synth
import { jianpuToMidi, midiToFreq, getDynamicGain, TEMPO_MARKS } from './theory.js';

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
    this.timers = [];
    this.activeNodes = new Set();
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

      // Subtle wooden-hall ambience impulse response
      this.reverbNode = this.createImpulseReverb(this.ctx, 1.05, 2.8);
      const dryGain = this.ctx.createGain();
      const wetGain = this.ctx.createGain();
      dryGain.gain.value = 0.88;
      wetGain.gain.value = 0.18;

      this.masterGain.connect(dryGain);
      dryGain.connect(this.ctx.destination);

      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);
      wetGain.connect(this.ctx.destination);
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

  playTone(freq, startTime, durationSec, options = {}) {
    const ctx = this.ensureContext();
    const { velocity = 0.78, technique = '' } = options;

    if (technique === 'lun' || technique === 'gun' || technique === 'yao') {
      // Simulate rapid pipa tremolo / rolling pluck across the note duration
      const step = technique === 'yao' ? 0.085 : technique === 'gun' ? 0.068 : 0.075;
      const count = Math.max(2, Math.floor(durationSec / step));
      for (let i = 0; i < count; i++) {
        const t = startTime + i * step;
        const envVel = velocity * (i === 0 ? 0.92 : (0.64 + 0.12 * Math.sin(i * 1.3)));
        this._pluckOnce(ctx, freq, t, Math.min(step * 2.2, 0.35), envVel, technique === 'fan');
      }
      return;
    }

    this._pluckOnce(ctx, freq, startTime, durationSec, velocity, technique === 'fan');
  }

  _pluckOnce(ctx, freq, startTime, durationSec, velocity = 0.8, harmonic = false) {
    if (this.instrument === 'pipa') {
      this._playPipaPluck(ctx, freq, startTime, durationSec, velocity, harmonic);
    } else if (this.instrument === 'piano') {
      this._playSoftPiano(ctx, freq, startTime, durationSec, velocity);
    } else {
      this._playPureTone(ctx, freq, startTime, durationSec, velocity);
    }
  }

  _playPipaPluck(ctx, freq, startTime, durationSec, velocity, harmonic) {
    const out = ctx.createGain();
    const tail = Math.min(Math.max(durationSec * 1.25, 0.35), 2.6);
    out.gain.setValueAtTime(0.0001, startTime);
    out.gain.linearRampToValueAtTime(velocity * 0.55, startTime + 0.005);
    out.gain.exponentialRampToValueAtTime(velocity * 0.24, startTime + 0.09);
    out.gain.exponentialRampToValueAtTime(0.0008, startTime + tail);

    // Pipa body resonance bandpass + lowpass sweep (bright nail attack -> warm pearwood body)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const startCutoff = harmonic ? Math.min(freq * 6, 8000) : Math.min(freq * 9.5, 9200);
    const endCutoff = harmonic ? Math.min(freq * 2.2, 2600) : Math.min(freq * 2.5, 2200);
    lp.frequency.setValueAtTime(startCutoff, startTime);
    lp.frequency.exponentialRampToValueAtTime(Math.max(420, endCutoff), startTime + Math.min(0.45, tail));
    lp.Q.value = harmonic ? 3.2 : 1.6;

    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 540;
    body.Q.value = 1.4;
    body.gain.value = 3.2;

    lp.connect(body);
    body.connect(out);
    out.connect(this.masterGain);

    // Harmonics mix for nylon/steel pipa timbre
    const osc1 = ctx.createOscillator();
    osc1.type = harmonic ? 'sine' : 'triangle';
    osc1.frequency.setValueAtTime(harmonic ? freq * 2 : freq, startTime);
    const g1 = ctx.createGain();
    g1.gain.value = 0.72;
    osc1.connect(g1).connect(lp);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime((harmonic ? freq * 2 : freq) * 1.002, startTime);
    const g2 = ctx.createGain();
    g2.gain.value = harmonic ? 0.08 : 0.28;
    osc2.connect(g2).connect(lp);

    // Crisp plectrum/nail transient burst
    const noiseLen = Math.floor(ctx.sampleRate * 0.022);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nd[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const nhp = ctx.createBiquadFilter();
    nhp.type = 'bandpass';
    nhp.frequency.value = Math.min(freq * 4.5, 4800);
    nhp.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.value = velocity * (harmonic ? 0.14 : 0.34);
    noise.connect(nhp).connect(ng).connect(out);

    osc1.start(startTime);
    osc2.start(startTime);
    noise.start(startTime);
    const stopAt = startTime + tail + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    noise.stop(startTime + 0.03);

    this.activeNodes.add(out);
    osc1.onended = () => {
      this.activeNodes.delete(out);
      try { out.disconnect(); } catch {}
    };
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
    this.activeNodes.add(out);
    osc1.onended = () => {
      this.activeNodes.delete(out);
      try { out.disconnect(); } catch {}
    };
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
    this.activeNodes.add(out);
    osc.onended = () => {
      this.activeNodes.delete(out);
      try { out.disconnect(); } catch {}
    };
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
  }

  previewNote(note, keyLabel, octaveShift = 0) {
    const midi = jianpuToMidi(note, keyLabel, octaveShift);
    if (midi === null) return;
    const ctx = this.ensureContext();
    const freq = midiToFreq(midi, this.a4);
    this.playTone(freq, ctx.currentTime + 0.005, 0.52, { velocity: 0.72, technique: note.tech });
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
    const { startNoteId = null, onNoteActive, onComplete } = options;

    const flat = [];
    for (const measure of score.measures) {
      for (const note of measure.notes) {
        flat.push(note);
      }
    }
    if (!flat.length) {
      onComplete?.();
      return;
    }

    let startIndex = 0;
    if (startNoteId) {
      const idx = flat.findIndex(n => n.id === startNoteId);
      if (idx >= 0) startIndex = idx;
    }

    const baseBpm = Math.max(30, Math.min(240, score.bpm || 88));
    let currentBpm = baseBpm;
    let currentGain = 0.78;
    let swellSlope = 0;       // positive for cresc, negative for dim
    let tempoDrift = 0;       // positive for accel, negative for rit
    let isStaccato = false;

    const startOffset = ctx.currentTime + 0.08;
    let cursorSec = 0;
    let skipTieSound = false;
    const clickTimes = [];
    let totalBeats = 0;

    for (let i = startIndex; i < flat.length; i++) {
      const note = flat[i];

      // Check expression / tempo markings for character cues
      if (note.expr) {
        const lowExpr = note.expr.toLowerCase();
        if (lowExpr.includes('staccato')) isStaccato = true;
        else if (lowExpr.includes('legato') || lowExpr.includes('dolce') || lowExpr.includes('cantabile')) isStaccato = false;
        if (lowExpr.includes('morendo')) { swellSlope = -0.09; tempoDrift = -3; }
        for (const tm of TEMPO_MARKS) {
          if (tm.bpm && lowExpr.includes(tm.text.toLowerCase())) {
            // Only shift if user marked a mid-piece tempo change (not overriding score BPM on note 0)
            if (i > startIndex) currentBpm = tm.bpm;
            break;
          }
        }
      }

      // Check dynamics (ppp..fff, sfz, fp)
      let noteVelocity = currentGain;
      if (note.dyn) {
        const g = getDynamicGain(note.dyn);
        if (g !== null) {
          if (note.dyn === 'sfz') {
            noteVelocity = g;
          } else if (note.dyn === 'fp') {
            noteVelocity = g;
            currentGain = 0.44;
            swellSlope = 0;
          } else {
            currentGain = g;
            noteVelocity = g;
            swellSlope = 0;
          }
        }
      } else if (swellSlope !== 0) {
        currentGain = Math.max(0.2, Math.min(1.2, currentGain + swellSlope));
        noteVelocity = currentGain;
      }

      // Check hairpins & gradual tempo changes
      if (note.hairpin === 'cresc') {
        swellSlope = 0.065;
      } else if (note.hairpin === 'dim' || note.hairpin === 'morendo') {
        swellSlope = -0.065;
      } else if (note.hairpin === 'rit') {
        tempoDrift = -Math.max(3, baseBpm * 0.055);
      } else if (note.hairpin === 'accel') {
        tempoDrift = Math.max(3, baseBpm * 0.055);
      } else if (note.hairpin === 'a tempo') {
        currentBpm = baseBpm;
        tempoDrift = 0;
      }

      if (tempoDrift !== 0) {
        currentBpm = Math.max(38, Math.min(220, currentBpm + tempoDrift));
      }

      const secPerBeat = 60 / currentBpm;
      const when = startOffset + cursorSec;
      const durBeats = note.duration;

      // Compute full tied duration if this note initiates a tie
      let soundBeats = durBeats;
      if (!skipTieSound && note.tie && note.degree !== 0) {
        let j = i;
        while (j + 1 < flat.length && flat[j].tie) {
          const next = flat[j + 1];
          if (next.degree === note.degree && next.octave === note.octave && next.accidental === note.accidental) {
            soundBeats += next.duration;
            j++;
          } else {
            break;
          }
        }
      }

      if (!skipTieSound && note.degree !== 0) {
        const midi = jianpuToMidi(note, score.key, score.octaveShift || 0);
        if (midi !== null) {
          const freq = midiToFreq(midi, this.a4);
          const gate = isStaccato ? 0.45 : 0.96;
          this.playTone(freq, when, soundBeats * secPerBeat * gate, {
            velocity: Math.max(0.16, Math.min(1.22, noteVelocity)),
            technique: note.tech,
          });
        }
      }

      // Check if next note is tied to this exact pitch
      const next = flat[i + 1];
      skipTieSound = Boolean(
        note.tie && next && note.degree !== 0 &&
        next.degree === note.degree &&
        next.octave === note.octave &&
        next.accidental === note.accidental
      );

      // Schedule UI highlight
      const delayMs = Math.max(0, (when - ctx.currentTime) * 1000);
      const t = window.setTimeout(() => {
        if (this.isPlaying) onNoteActive?.(note.id);
      }, delayMs);
      this.timers.push(t);

      // Track approximate beat clicks
      const prevBeatFloor = Math.floor(totalBeats);
      totalBeats += durBeats;
      const nextBeatFloor = Math.floor(totalBeats + 1e-6);
      if (i === startIndex) clickTimes.push({ when, beatIdx: 0 });
      for (let bf = prevBeatFloor + 1; bf < nextBeatFloor; bf++) {
        const frac = (bf - (totalBeats - durBeats)) / durBeats;
        clickTimes.push({ when: when + frac * durBeats * secPerBeat, beatIdx: bf });
      }

      cursorSec += durBeats * secPerBeat;
    }

    // Schedule metronome clicks if enabled
    if (this.metronomeEnabled) {
      const tsBeats = Number((score.timeSignature || '4/4').split('/')[0]) || 4;
      for (const c of clickTimes) {
        this.playClick(c.when, c.beatIdx % tsBeats === 0);
      }
    }

    const endMs = Math.max(50, ((startOffset + cursorSec) - ctx.currentTime) * 1000 + 80);
    const endTimer = window.setTimeout(() => {
      if (!this.isPlaying) return;
      if (this.loop) {
        this.playScore(score, { ...options, startNoteId: null });
      } else {
        this.isPlaying = false;
        onNoteActive?.(null);
        onComplete?.();
      }
    }, endMs);
    this.timers.push(endTimer);
  }

  stop() {
    this.isPlaying = false;
    this.playToken++;
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
    for (const node of this.activeNodes) {
      try {
        node.gain.cancelScheduledValues(this.ctx.currentTime);
        node.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        node.disconnect();
      } catch {}
    }
    this.activeNodes.clear();
  }
}
