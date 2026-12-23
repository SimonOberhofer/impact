// Playback: 3D voices, reverb, the muffled low-health mix and the menu music. All sounds are synthesised at start-up.
import { rnd, clamp } from './util.js';
import { LP, SR, noise } from './audio/synth.js';
import { GUNS } from './audio/guns.js';
import { EFFECTS } from './audio/effects.js';
const BANK = { ...GUNS, ...EFFECTS };

export class Sound {
  constructor() {
    this.buf = {};
    this.vol = 0.7;
    this.music = 0.5;
    this.voices = 0;
    this.pos = [0, 0, 0];
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const x = (this.ctx = new C({ latencyHint: 'interactive' }));
    this.master = x.createGain();
    this.master.gain.value = this.vol;
    const c = x.createDynamicsCompressor();
    c.threshold.value = -14;
    c.ratio.value = 5;
    c.attack.value = 0.002;
    c.release.value = 0.14;
    c.knee.value = 8;
    this.master.connect(c).connect(x.destination);
    this.dry = x.createGain();
    this.muffle = x.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.dry.connect(this.muffle).connect(this.master);
    const ir = x.createBuffer(2, x.sampleRate * 1.9, x.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch),
        l = new LP();
      for (let i = 0; i < d.length; i++) {
        const t = i / x.sampleRate;
        d[i] = l.go(noise(), 5200 * Math.exp(-t * 2.4) + 300) * Math.exp(-t / 0.42) * Math.min(1, t * 60) * 1.4;
      }
    }
    const cv = x.createConvolver();
    cv.buffer = ir;
    this.wet = x.createGain();
    this.wet.gain.value = 0.5;
    this.wet.connect(cv).connect(this.master);
    this.queue = Object.keys(BANK);
    const step = () => {
      const t = performance.now();
      while (this.queue.length && performance.now() - t < 12) this.get(this.queue[0]);
      if (this.queue.length) setTimeout(step, 0);
      else this.ambience();
    };
    step();
  }
  get(n) {
    if (this.buf[n]) return this.buf[n];
    if (!BANK[n]) return null;
    const d = BANK[n](),
      b = this.ctx.createBuffer(1, d.length, SR);
    b.copyToChannel(d, 0);
    this.queue = this.queue.filter(q => q !== n);
    return (this.buf[n] = b);
  }
  setVol(v) {
    this.vol = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }
  setMusic(v) {
    this.music = v;
    if (this.pad) this.pad.gain.setTargetAtTime(v * 0.16 * (this.padOn ? 1 : 0.0), this.ctx.currentTime, 0.8);
  }
  setLow(l) {
    if (this.muffle) this.muffle.frequency.setTargetAtTime(20000 * Math.pow(0.045, l), this.ctx.currentTime, 0.08);
  }
  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.voices > 54) return null;
    const b = this.get(name);
    if (!b) return null;
    const x = this.ctx,
      s = x.createBufferSource(),
      g = x.createGain();
    s.buffer = b;
    s.playbackRate.value = (o.rate || 1) * (o.vary === 0 ? 1 : 1 + rnd(-1, 1) * (o.vary ?? 0.035));
    let v = o.vol ?? 1,
      out = g;
    s.connect(g);
    if (o.pos) {
      const p = x.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = o.ref || 5;
      p.rolloffFactor = o.roll || 1.1;
      p.positionX.value = o.pos.x;
      p.positionY.value = o.pos.y;
      p.positionZ.value = o.pos.z;
      const d = Math.hypot(o.pos.x - this.pos[0], o.pos.y - this.pos[1], o.pos.z - this.pos[2]);
      if (d > 90 || (o.quiet && d > o.quiet)) return null;
      const f = x.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = clamp(18000 * Math.exp(-d / 26), 700, 18000);
      g.connect(f).connect(p);
      out = p;
    }
    g.gain.value = v;
    out.connect(this.dry);
    if (o.wet !== 0) {
      const w = x.createGain();
      w.gain.value = o.wet ?? 0.35;
      out.connect(w).connect(this.wet);
    }
    this.voices++;
    s.onended = () => {
      this.voices--;
      out.disconnect();
      g.disconnect();
    };
    s.start(x.currentTime + (o.delay || 0));
    return {
      stop: () => {
        try {
          g.gain.setTargetAtTime(0, x.currentTime, 0.015);
          s.stop(x.currentTime + 0.08);
        } catch {}
      }
    };
  }
  listener(p, f) {
    this.pos = [p.x, p.y, p.z];
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x;
      l.positionY.value = p.y;
      l.positionZ.value = p.z;
      l.forwardX.value = f.x;
      l.forwardY.value = f.y;
      l.forwardZ.value = f.z;
      l.upY.value = 1;
      l.upX.value = 0;
      l.upZ.value = 0;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }
  ambience() {
    const x = this.ctx,
      w = x.createBufferSource();
    w.buffer = this.get('wind');
    w.loop = true;
    const g = x.createGain();
    g.gain.value = 0.22;
    w.connect(g).connect(this.master);
    w.start();
    this.pad = x.createGain();
    this.pad.gain.value = 0;
    const f = x.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    f.Q.value = 0.6;
    this.pad.connect(f);
    f.connect(this.master);
    f.connect(this.wet);
    this.padFilter = f;
    this.setMusic(this.music);
    const chords = [
      [98, 146.8, 220, 246.9],
      [82.4, 123.5, 196, 246.9],
      [65.4, 130.8, 196, 293.7],
      [73.4, 146.8, 220, 277.2]
    ];
    let i = 0;
    const next = () => {
      if (this.padOn && x.state === 'running') {
        const c = chords[i++ % 4],
          t = x.currentTime;
        c.forEach((q, k) => {
          for (const d of [-4, 5]) {
            const o = x.createOscillator(),
              a = x.createGain();
            o.type = k ? 'triangle' : 'sawtooth';
            o.frequency.value = q;
            o.detune.value = d;
            a.gain.setValueAtTime(0, t);
            a.gain.linearRampToValueAtTime(k ? 0.5 : 0.28, t + 2.4);
            a.gain.linearRampToValueAtTime(0, t + 8.4);
            o.connect(a).connect(this.pad);
            o.start(t);
            o.stop(t + 8.5);
          }
        });
        [2, 3, 1, 3].forEach((k, j) => {
          const o = x.createOscillator(),
            a = x.createGain();
          o.type = 'sine';
          o.frequency.value = c[k] * 2;
          const s = t + 1 + j * 1.5;
          a.gain.setValueAtTime(0, s);
          a.gain.linearRampToValueAtTime(0.5, s + 0.02);
          a.gain.exponentialRampToValueAtTime(0.001, s + 1.8);
          o.connect(a).connect(this.pad);
          o.start(s);
          o.stop(s + 1.9);
        });
      }
      setTimeout(next, 6000);
    };
    next();
  }
  setPad(on) {
    this.padOn = on;
    this.setMusic(this.music);
  }
}
