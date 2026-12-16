// Minimalist synthesized space-ambient drone and subtle tactile audio cues (Web Audio API).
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
    this.master.gain.value = 0.8;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  _startDrone() {
    const ctx = this._ensureCtx();
    if (!ctx || this.running) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 0.7;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.droneGain.gain.exponentialRampToValueAtTime(0.032, ctx.currentTime + 1.8);

    filter.connect(this.droneGain);
    this.droneGain.connect(this.master);

    // Warm A1 / E2 / B2 fifth+ninth ambient harmonic pad
    const freqs = [55, 82.41, 110.35, 164.81];
    this.oscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      g.gain.value = idx === 0 ? 0.55 : idx === 1 ? 0.3 : 0.14;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    // Slow breathing LFO on filter cutoff
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.oscs.push(lfo);

    this.running = true;
  }

  _stopDrone() {
    if (!this.ctx || !this.running) return;
    const now = this.ctx.currentTime;
    try {
      this.droneGain?.gain?.cancelScheduledValues(now);
      this.droneGain?.gain?.setValueAtTime(Math.max(0.0001, this.droneGain.gain.value), now);
      this.droneGain?.gain?.exponentialRampToValueAtTime(0.0001, now + 0.45);
    } catch { /* ignore */ }
    const oldOscs = this.oscs;
    this.oscs = [];
    this.running = false;
    setTimeout(() => {
      for (const o of oldOscs) { try { o.stop(); o.disconnect(); } catch { /* ignore */ } }
    }, 500);
  }

  toggle() {
    this.enabled = !this.enabled;
    this._writePref(this.enabled);
    if (this.enabled) {
      this._startDrone();
      this.cue('click');
    } else {
      this._stopDrone();
    }
    return this.enabled;
  }

  unlockIfEnabled() {
    if (this.enabled && !this.running) this._startDrone();
    else if (this.enabled && this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  cue(kind = 'click') {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const note = (freq, startOffset, dur, vol = 0.06, type = 'sine') => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      g.gain.setValueAtTime(0.0001, now + startOffset);
      g.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.03);
    };

    if (kind === 'click') {
      note(440, 0, 0.07, 0.035, 'sine');
    } else if (kind === 'trade') {
      note(523.25, 0, 0.09, 0.045, 'triangle');
      note(659.25, 0.06, 0.12, 0.04, 'sine');
    } else if (kind === 'build') {
      note(329.63, 0, 0.1, 0.05, 'triangle');
      note(440, 0.07, 0.14, 0.045, 'sine');
    } else if (kind === 'crisis') {
      note(293.66, 0, 0.14, 0.05, 'sine');
      note(440, 0.1, 0.18, 0.045, 'sine');
    } else if (kind === 'ascend') {
      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => note(f, i * 0.09, 0.45, 0.055, 'sine'));
    } else if (kind === 'alert') {
      note(220, 0, 0.12, 0.05, 'triangle');
    }
  }
}

export const audio = new SpaceAudio();
