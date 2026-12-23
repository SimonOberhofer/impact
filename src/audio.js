// Playback: 3D voices, reverb, the muffled low-health mix and the menu music. Shots, footsteps and the handling of the weapons are recorded, everything else is synthesised at start-up.
import { rnd, clamp } from './util.js';
import { SR, room, seed } from './audio/synth.js';
import { GUNS } from './audio/guns.js';
import { EFFECTS } from './audio/effects.js';
import { HANDLING } from './audio/handling.js';
import { MOVEMENT, MOVES } from './audio/movement.js';
const BANK = { ...GUNS, ...EFFECTS, ...HANDLING, ...MOVEMENT };
/** sounds that come in quick succession exist in several takes and never repeat the one before */
const TAKES = { cloth: 2, whoosh: 2, slash: 2, onstone: 3, onmetal: 2, onwood: 2, onsoft: 2, flyby: 2 };

export class Sound {
  constructor() {
    this.buf = {};
    this.take = {};
    this.vol = 0.7;
    this.music = 0.5;
    this.voices = 0;
    this.pos = [0, 0, 0];
  }
  /** makes everything while the game loads, so no sound can stall a fight. Pauses every 50 ms to let the page draw */
  async load(pause) {
    let t = performance.now();
    for (const n in BANK) {
      const takes = (this.buf[n] = []);
      seed(n);
      while (takes.length < (MOVES[n]?.[0] || TAKES[n] || 1)) {
        const d = BANK[n](),
          b = new AudioBuffer({ length: d.length, sampleRate: SR * (d.speed || 1) });
        b.copyToChannel(d, 0);
        takes.push(b);
        if (performance.now() - t < 50) continue;
        await pause();
        t = performance.now();
      }
    }
    this.loaded = true;
    this.ambience();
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
    this.front = x.createGain(); // past the muffling and the ducking
    this.front.connect(this.master);
    const ir = x.createBuffer(2, x.sampleRate * 1.5, x.sampleRate);
    for (let ch = 0; ch < 2; ch++) ir.copyToChannel(room(x.sampleRate, 1.5), ch);
    const cv = x.createConvolver();
    cv.buffer = ir;
    this.wet = x.createGain();
    this.wet.gain.value = 0.5;
    this.wet.connect(cv).connect(this.master);
    this.ambience();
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
  /** turns everything but the `front` sounds down for a fifth of a second */
  duck() {
    if (!this.ctx) return;
    const g = this.dry.gain,
      t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.5, t + 0.035, 0.012);
    g.setTargetAtTime(1, t + 0.17, 0.09);
  }
  /** a movement of a weapon: its own sound, or the one that fits every weapon */
  handle(weapon, name, o) {
    const own = `${weapon}.${name}`;
    return this.play(this.buf[own] ? own : this.buf['all.' + name] ? 'all.' + name : name, o);
  }
  /** a foot on the ground; every ground without its own sound is as hard as stone */
  step(ground, o) {
    return this.play(this.buf['step' + ground] ? 'step' + ground : 'stepstone', o);
  }
  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.voices > 54) return null;
    const takes = this.buf[name],
      d = o.pos ? Math.hypot(o.pos.x - this.pos[0], o.pos.y - this.pos[1], o.pos.z - this.pos[2]) : 0;
    // the live match is silent while a replay runs, the sounds of the interface are not
    if (!takes?.length || (this.mute && o.pos) || d > 90 || (o.quiet && d > o.quiet)) return null;
    const x = this.ctx,
      s = x.createBufferSource(),
      g = x.createGain();
    s.buffer = takes[(this.take[name] = ((this.take[name] ?? -1) + 1) % takes.length)];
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
      const f = x.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = clamp(18000 * Math.exp(-d / 26), 700, 18000);
      g.connect(f).connect(p);
      out = p;
    }
    g.gain.value = v;
    out.connect(o.front ? this.front : this.dry);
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
    // somebody clicked before the sounds were ready: load() comes back here
    if (!this.ctx || !this.loaded) return;
    const x = this.ctx,
      w = x.createBufferSource();
    w.buffer = this.buf.wind[0];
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
