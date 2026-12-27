// Web Audio playback engine with a realistic plucked Pipa-inspired synth
import { jianpuToMidi, midiToFreq } from './theory.js';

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
  }

  ensureContext() {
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
    if (this.ctx.state === 'suspended') {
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
  playScore(score, options = {}) {
    this.stop();
    const ctx = this.ensureContext();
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

    const secPerBeat = 60 / Math.max(30, Math.min(240, score.bpm || 88));
    const startOffset = ctx.currentTime + 0.08;
    let cursorBeats = 0;
    let skipTieSound = false;
    let totalBeats = 0;

    this.isPlaying = true;

    for (let i = startIndex; i < flat.length; i++) {
      const note = flat[i];
      const when = startOffset + cursorBeats * secPerBeat;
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
          this.playTone(freq, when, soundBeats * secPerBeat * 0.96, {
            velocity: 0.78,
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

      cursorBeats += durBeats;
    }

    totalBeats = cursorBeats;

    // Schedule metronome clicks if enabled
    if (this.metronomeEnabled) {
      const tsBeats = Number((score.timeSignature || '4/4').split('/')[0]) || 4;
      const totalClicks = Math.ceil(totalBeats);
      for (let b = 0; b < totalClicks; b++) {
        this.playClick(startOffset + b * secPerBeat, b % tsBeats === 0);
      }
    }

    const endMs = Math.max(50, ((startOffset + totalBeats * secPerBeat) - ctx.currentTime) * 1000 + 80);
    const endTimer = window.setTimeout(() => {
      if (!this.isPlaying) return;
      if (this.loop) {
        this.playScore(score, { startNoteId: null, onNoteActive, onComplete });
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
