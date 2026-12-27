// Real-time Microphone Pitch Detection (YIN algorithm) & Jianpu Note Segmentation
import { freqToMidiFloat, midiToJianpu, midiToNoteName, getKeySignature } from './theory.js';

/**
 * YIN fundamental frequency estimator.
 * More resistant to octave errors on voice & plucked instruments (like pipa/guitar)
 * than plain autocorrelation.
 */
function detectPitchYIN(buffer, sampleRate, minFreq = 75, maxFreq = 1600, threshold = 0.14) {
  const halfSize = Math.floor(buffer.length / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(halfSize - 1, Math.floor(sampleRate / minFreq));

  if (maxTau <= minTau) return { freq: -1, clarity: 0 };

  // Compute RMS energy for noise gate
  let energy = 0;
  for (let i = 0; i < buffer.length; i++) {
    energy += buffer[i] * buffer[i];
  }
  const rms = Math.sqrt(energy / buffer.length);

  // Difference function d(tau)
  const diff = new Float32Array(maxTau + 1);
  for (let tau = minTau; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < halfSize; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // Cumulative mean normalized difference d'(tau)
  const cmndf = new Float32Array(maxTau + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Absolute threshold search for first deep dip
  let tauEstimate = -1;
  let minVal = 1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 <= maxTau && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      tauEstimate = tau;
      minVal = cmndf[tau];
      break;
    }
    if (cmndf[tau] < minVal) {
      minVal = cmndf[tau];
      tauEstimate = tau;
    }
  }

  // Reject weak/noisy pitches
  const clarity = Math.max(0, Math.min(1, 1 - minVal));
  if (tauEstimate <= 0 || minVal > 0.34) {
    return { freq: -1, clarity, rms };
  }

  // Parabolic interpolation for sub-sample frequency precision
  let betterTau = tauEstimate;
  if (tauEstimate > minTau && tauEstimate < maxTau) {
    const s0 = cmndf[tauEstimate - 1];
    const s1 = cmndf[tauEstimate];
    const s2 = cmndf[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-6) {
      betterTau = tauEstimate + (s2 - s0) / denom;
    }
  }

  return {
    freq: sampleRate / betterTau,
    clarity,
    rms,
  };
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Quantize a duration in beats to the nearest clean musical Jianpu value.
 */
export function quantizeBeats(rawBeats, grid = 0.5) {
  if (grid <= 0) grid = 0.5;
  const snapped = Math.round(rawBeats / grid) * grid;
  const allowed = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  const filtered = allowed.filter(v => v >= grid - 0.001);
  const pool = filtered.length ? filtered : allowed;

  let best = pool[0];
  let bestDiff = Math.abs(snapped - best);
  for (const v of pool) {
    const d = Math.abs(rawBeats - v);
    if (d < bestDiff) {
      bestDiff = d;
      best = v;
    }
  }
  return best;
}

export class MicTranscriber {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.ctx = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.buffer = null;
    this.rafId = null;
    this.running = false;

    // Settings
    this.mode = 'transcribe'; // 'transcribe' | 'tuner'
    this.key = 'D';
    this.octaveShift = 0;
    this.bpm = 88;
    this.a4 = 440;
    this.rmsThreshold = 0.014; // sensitivity gate (lower = more sensitive)
    this.quantizeGrid = 0.5;   // 0.25 | 0.5 | 1
    this.includeRests = true;
    this.minNoteMs = 110;
    this.minRestMs = 260;

    // Live note tracking state
    this.midiHistory = [];
    this.activeNote = null;   // { midi, startMs, lastSeenMs, rmsPeak }
    this.pendingMidi = null;  // { midi, count, startMs }
    this.silenceStartMs = null;
    this.lastRms = 0;
    this._hasEmittedNote = false;
  }

  updateSettings(opts = {}) {
    Object.assign(this, opts);
  }

  async start() {
    if (this.running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser. Try Chrome, Edge, or Safari over HTTPS.');
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      // Fallback with default constraints on devices that reject raw flags
      if (err && (err.name === 'OverconstrainedError' || err.name === 'TypeError')) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        throw err;
      }
    }

    this.stream = stream;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.source = this.ctx.createMediaStreamSource(stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    this.buffer = new Float32Array(this.analyser.fftSize);

    // Gentle high-pass to reduce low-end room rumble / breath pops
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 65;

    this.source.connect(hp);
    hp.connect(this.analyser);

    this.running = true;
    this.midiHistory = [];
    this.activeNote = null;
    this.pendingMidi = null;
    this.silenceStartMs = null;
    this.lastRms = 0;
    this._hasEmittedNote = false;

    this.callbacks.onStateChange?.(true);
    this._tick();
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    // Commit any active note on stop
    if (this.mode === 'transcribe' && this.activeNote) {
      this._commitNote(this.activeNote, performance.now());
      this.activeNote = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.source) {
      try { this.source.disconnect(); } catch {}
      this.source = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }

    this.callbacks.onLivePitch?.(null);
    this.callbacks.onPendingNote?.(null);
    this.callbacks.onStateChange?.(false);
  }

  _tick = () => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this._tick);

    this.analyser.getFloatTimeDomainData(this.buffer);
    const now = performance.now();
    const { freq, clarity, rms = 0 } = detectPitchYIN(this.buffer, this.ctx.sampleRate);
    const level = Math.min(1, rms * 10);

    // Build waveform snapshot (64 samples) for live UI visualizer
    const wave = new Float32Array(64);
    const step = Math.floor(this.buffer.length / 64);
    for (let i = 0; i < 64; i++) {
      wave[i] = this.buffer[i * step];
    }

    const isVoiced = rms >= this.rmsThreshold && freq >= 75 && freq <= 1500 && clarity >= 0.66;

    if (isVoiced) {
      const midiFloat = freqToMidiFloat(freq, this.a4);
      const roundedMidi = Math.round(midiFloat);
      const cents = Math.round((midiFloat - roundedMidi) * 100);

      // Smooth noisy pitch jitter with a tiny median window
      this.midiHistory.push(midiFloat);
      if (this.midiHistory.length > 5) this.midiHistory.shift();
      const smoothMidiFloat = median(this.midiHistory);
      const smoothMidi = Math.round(smoothMidiFloat);

      const key = getKeySignature(this.key);
      const jianpu = midiToJianpu(smoothMidi, this.key, this.octaveShift);
      const noteName = midiToNoteName(smoothMidi, key.preferFlat);

      this.callbacks.onLivePitch?.({
        freq,
        midi: smoothMidi,
        cents,
        clarity,
        rms,
        level,
        jianpu,
        noteName,
        wave,
        active: true,
      });

      if (this.mode === 'transcribe') {
        this._processVoicedFrame(smoothMidi, rms, now, jianpu);
      }
    } else {
      this.midiHistory = [];
      this.callbacks.onLivePitch?.({
        freq: -1,
        midi: null,
        cents: 0,
        clarity: 0,
        rms,
        level,
        jianpu: null,
        noteName: '—',
        wave,
        active: false,
      });

      if (this.mode === 'transcribe') {
        this._processSilentFrame(now);
      }
    }

    this.lastRms = rms;
  };

  _processVoicedFrame(midi, rms, now, jianpu) {
    // Detect re-articulation (strong sudden loudness jump on same pitch, e.g., plucking same pipa string twice!)
    const isReattack = this.activeNote &&
      Math.abs(midi - this.activeNote.midi) === 0 &&
      rms > Math.max(this.rmsThreshold * 2.2, this.lastRms * 2.1) &&
      (now - this.activeNote.startMs) > this.minNoteMs + 60;

    // If a silence gap lasted long enough, emit rest before starting new note
    if (!this.activeNote && this.silenceStartMs !== null) {
      const gapMs = now - this.silenceStartMs;
      if (this.includeRests && gapMs >= this.minRestMs && this._hasEmittedNote) {
        const restBeats = quantizeBeats((gapMs / 1000) * (this.bpm / 60), Math.max(0.5, this.quantizeGrid));
        if (restBeats >= 0.5 && restBeats <= 4) {
          this.callbacks.onNoteDetected?.({
            degree: 0,
            octave: 0,
            accidental: '',
            duration: restBeats,
          });
        }
      }
      this.silenceStartMs = null;
    }

    if (isReattack) {
      this._commitNote(this.activeNote, now);
      this.activeNote = { midi, startMs: now, lastSeenMs: now, rmsPeak: rms, jianpu };
      this.pendingMidi = null;
      this.callbacks.onPendingNote?.({ ...jianpu, elapsedMs: 0 });
      return;
    }

    if (!this.activeNote) {
      if (this.pendingMidi && this.pendingMidi.midi === midi) {
        this.pendingMidi.count++;
        if (this.pendingMidi.count >= 3) {
          this.activeNote = {
            midi,
            startMs: this.pendingMidi.startMs,
            lastSeenMs: now,
            rmsPeak: rms,
            jianpu,
          };
          this.pendingMidi = null;
        }
      } else {
        this.pendingMidi = { midi, count: 1, startMs: now };
      }
    } else if (Math.abs(midi - this.activeNote.midi) <= 0) {
      this.activeNote.lastSeenMs = now;
      this.activeNote.rmsPeak = Math.max(this.activeNote.rmsPeak, rms);
      this.callbacks.onPendingNote?.({
        ...this.activeNote.jianpu,
        elapsedMs: now - this.activeNote.startMs,
      });
    } else {
      // Pitch changed — require 3 consecutive frames before committing switch (prevents vibrato / slide artifacts)
      if (this.pendingMidi && this.pendingMidi.midi === midi) {
        this.pendingMidi.count++;
        if (this.pendingMidi.count >= 3) {
          this._commitNote(this.activeNote, this.pendingMidi.startMs);
          this.activeNote = {
            midi,
            startMs: this.pendingMidi.startMs,
            lastSeenMs: now,
            rmsPeak: rms,
            jianpu,
          };
          this.pendingMidi = null;
          this.callbacks.onPendingNote?.({ ...jianpu, elapsedMs: 0 });
        }
      } else {
        this.pendingMidi = { midi, count: 1, startMs: now };
      }
    }
  }

  _processSilentFrame(now) {
    this.pendingMidi = null;
    if (this.activeNote) {
      const gap = now - this.activeNote.lastSeenMs;
      // Hold through tiny dip between pluck & ring-out
      if (gap >= 115) {
        this._commitNote(this.activeNote, this.activeNote.lastSeenMs + 60);
        this.activeNote = null;
        this.silenceStartMs = now;
        this.callbacks.onPendingNote?.(null);
      }
    } else if (this.silenceStartMs === null) {
      this.silenceStartMs = now;
    }
  }

  _commitNote(active, endMs) {
    const durMs = Math.max(0, endMs - active.startMs);
    if (durMs < this.minNoteMs) return;

    const rawBeats = (durMs / 1000) * (this.bpm / 60);
    const duration = quantizeBeats(rawBeats, this.quantizeGrid);
    const jianpu = active.jianpu || midiToJianpu(active.midi, this.key, this.octaveShift);

    this._hasEmittedNote = true;
    this.callbacks.onNoteDetected?.({
      degree: jianpu.degree,
      octave: jianpu.octave,
      accidental: jianpu.accidental,
      duration,
      midi: active.midi,
    });
  }
}
