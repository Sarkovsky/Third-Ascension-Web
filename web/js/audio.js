// Synthesized space-ambient drone and crisp tactile audio cues (Web Audio API).
// No external audio files required; persists user preference locally.

const KEY = 'ta.audio.v1';

class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.oscs = [];
    this.enabled = this._readPref();
    this.running = false;
  }

  _readPref() {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
  }
  _writePref(v) {
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ }
  }

  isEnabled() { return this.enabled; }

  _ensureCtx() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  _withCtx(fn) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'running') {
      fn(ctx);
      return;
    }
    ctx.resume().then(() => {
      if (this.enabled && ctx.state === 'running') fn(ctx);
    }).catch(() => {});
  }

  _startDrone() {
    this._withCtx(ctx => {
      if (!this.enabled || this.running) return;
      const now = ctx.currentTime;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, now);
      filter.Q.value = 0.65;

      this.droneGain = ctx.createGain();
      this.droneGain.gain.setValueAtTime(0.001, now);
      this.droneGain.gain.exponentialRampToValueAtTime(0.18, now + 1.4);

      filter.connect(this.droneGain);
      this.droneGain.connect(this.master);

      // Warm audible A-add9 cosmic pad (works cleanly on mobile/laptop speakers + headphones)
      const voices = [
        [110.0, 'sine', 0.42],
        [164.81, 'triangle', 0.24],
        [220.0, 'sine', 0.28],
        [277.18, 'sine', 0.14],
        [329.63, 'triangle', 0.16],
        [440.0, 'sine', 0.08],
      ];
      this.oscs = voices.map(([freq, type, level]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        g.gain.value = level;
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        return osc;
      });

      // Slow breathing LFO on filter cutoff
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, now);
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);
      this.oscs.push(lfo);

      this.running = true;
    });
  }

  _stopDrone() {
    if (!this.ctx || !this.running) return;
    const now = this.ctx.currentTime;
    try {
      this.droneGain?.gain?.cancelScheduledValues(now);
      this.droneGain?.gain?.setValueAtTime(Math.max(0.0001, this.droneGain.gain.value), now);
      this.droneGain?.gain?.exponentialRampToValueAtTime(0.0001, now + 0.4);
    } catch { /* ignore */ }
    const oldOscs = this.oscs;
    this.oscs = [];
    this.running = false;
    setTimeout(() => {
      for (const o of oldOscs) { try { o.stop(); o.disconnect(); } catch { /* ignore */ } }
    }, 450);
  }

  toggle() {
    this.enabled = !this.enabled;
    this._writePref(this.enabled);
    if (this.enabled) {
      this._startDrone();
      this.cue('enable');
    } else {
      this._stopDrone();
    }
    return this.enabled;
  }

  unlockIfEnabled() {
    if (!this.enabled) return;
    if (!this.running) this._startDrone();
    else if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  cue(kind = 'click') {
    if (!this.enabled) return;
    this._withCtx(ctx => {
      const now = ctx.currentTime;
      const note = (freq, startOffset, dur, vol = 0.2, type = 'sine') => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        g.gain.setValueAtTime(0.001, now + startOffset);
        g.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.04);
      };

      if (kind === 'enable') {
        note(329.63, 0, 0.16, 0.22, 'sine');
        note(440.0, 0.07, 0.22, 0.24, 'triangle');
        note(659.25, 0.14, 0.34, 0.2, 'sine');
      } else if (kind === 'click') {
        note(523.25, 0, 0.09, 0.18, 'sine');
      } else if (kind === 'trade') {
        note(523.25, 0, 0.11, 0.22, 'triangle');
        note(659.25, 0.06, 0.16, 0.2, 'sine');
      } else if (kind === 'build') {
        note(329.63, 0, 0.12, 0.22, 'triangle');
        note(440.0, 0.08, 0.18, 0.2, 'sine');
      } else if (kind === 'crisis') {
        note(293.66, 0, 0.16, 0.22, 'sine');
        note(440.0, 0.11, 0.24, 0.2, 'sine');
      } else if (kind === 'ascend') {
        [261.63, 329.63, 392.0, 523.25].forEach((f, i) => note(f, i * 0.09, 0.45, 0.22, 'sine'));
      } else if (kind === 'alert') {
        note(261.63, 0, 0.15, 0.22, 'triangle');
      }
    });
  }
}

export const audio = new SpaceAudio();
