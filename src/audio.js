// Playback: 3D voices, reverb, the muffled low-health mix, background and music. Most sounds lie there finished, the others are synthesised at start-up.
import { rnd, clamp } from './util.js';
import { SR, loudest, room, seed } from './audio/synth.js';
import { GUNS } from './audio/guns.js';
import { EFFECTS } from './audio/effects.js';
import { HANDLING } from './audio/handling.js';
import { MOVEMENT, MOVES } from './audio/movement.js';
import { DESIGNED } from './audio/designed.js';
import { FOUNDS } from './audio/found.js';
import { Tracks } from './audio/tracks.js';
const BANK = { ...GUNS, ...EFFECTS, ...HANDLING, ...MOVEMENT, ...DESIGNED, ...FOUNDS };
/** sounds that come in quick succession exist in several takes and never repeat the one before */
const TAKES = { whoosh: 2 };
/** the interface: [sound, volume]. All of it is about as loud as a click; `equip` is the only one that sounds like a weapon */
const UI = { move: ['ui', 0.8], press: ['uiok', 0.8], equip: ['all.magin', 0.45], page: ['page', 1.4] };
const WIND = 0.22,
  /** the music of a match; that of the menu comes back at its end */
  MATCH = ['menu', 'start', 'point', 'final', 'victory', 'defeat'];

export class Sound {
  constructor() {
    this.buf = {};
    this.leads = {};
    this.take = {};
    this.vol = 0.7;
    this.music = 0.5;
    this.away = false;
    this.voices = 0;
    this.said = -1e3;
    this.held = new Map();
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
    this.master.gain.value = this.away ? 0 : this.vol;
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
    if (this.master) this.master.gain.setTargetAtTime(this.away ? 0 : v, this.ctx.currentTime, 0.02);
  }
  /** silence while nobody looks at the game. Everything goes on underneath, so that it is all in place when they come back */
  setAway(away) {
    if (this.away === away) return;
    this.away = away;
    this.setVol(this.vol);
  }
  setMusic(v) {
    this.music = v;
    if (!this.tunes) return;
    this.tunes.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
    if (!this.padOn) return;
    this.tunes.loop(v ? 'menu' : null);
    this.tunes.swell(1);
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
  /** the name of a movement of a weapon: its own sound, or the one that fits every weapon */
  nameOf(weapon, name) {
    return [`${weapon}.${name}`, `all.${name}`].find(n => this.buf[n]) || name;
  }
  handle(weapon, name, o) {
    return this.play(this.nameOf(weapon, name), o);
  }
  /** seconds from the start of a movement to the moment one hears, see weapons/cues.js */
  lead(weapon, name) {
    const n = this.nameOf(weapon, name),
      b = this.buf[n]?.[0];
    return b ? (this.leads[n] ??= loudest(b.getChannelData(0)) / b.sampleRate) : 0;
  }
  /**
   * A sound of the interface, see UI. A click says one thing: what it did comes first, and the plain click of the button,
   * which is told by the page around it, no longer counts then
   */
  ui(kind) {
    const now = performance.now();
    if (now - this.said < 60) return;
    this.said = now;
    const [name, vol] = UI[kind];
    this.play(name, { vol, wet: 0.1 });
  }
  /** a foot on the ground; every ground without its own sound is as hard as stone */
  step(ground, o) {
    return this.play(this.buf['step' + ground] ? 'step' + ground : 'stepstone', o);
  }
  /** how far away it is, or -1 if nobody hears it. The live match is silent while a replay runs, the sounds of the interface are not */
  reach({ pos, quiet = 90 }) {
    if (!pos) return 0;
    const d = Math.hypot(pos.x - this.pos[0], pos.y - this.pos[1], pos.z - this.pos[2]);
    return this.mute || d > quiet ? -1 : d;
  }
  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.voices > 54) return null;
    const takes = this.buf[name],
      d = this.reach(o);
    if (!takes?.length || d < 0) return null;
    const x = this.ctx,
      s = x.createBufferSource(),
      g = x.createGain();
    s.buffer = takes[(this.take[name] = ((this.take[name] ?? -1) + 1) % takes.length)];
    s.playbackRate.value = (o.rate || 1) * (o.vary === 0 ? 1 : 1 + rnd(-1, 1) * (o.vary ?? 0.035));
    s.loop = !!o.loop;
    const v = o.vol ?? 1;
    let out = g,
      place;
    s.connect(g);
    if (o.pos) {
      const p = x.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = o.ref || 5;
      p.rolloffFactor = o.roll || 1.1;
      const f = x.createBiquadFilter();
      f.type = 'lowpass';
      place = (pos, d) => {
        p.positionX.value = pos.x;
        p.positionY.value = pos.y;
        p.positionZ.value = pos.z;
        f.frequency.value = clamp(18000 * Math.exp(-d / 26) * (1 - (o.dull || 0)) ** 2, 420, 18000); // dull: something is in between
      };
      place(o.pos, d);
      g.connect(f).connect(p);
      out = p;
    }
    g.gain.value = o.loop ? 0 : v;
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
      place,
      /** sounds on until then */
      last(until) {
        g.gain.cancelScheduledValues(x.currentTime);
        g.gain.setTargetAtTime(v, x.currentTime, 0.015);
        g.gain.setTargetAtTime(0, until, 0.03);
        s.stop(until + 0.2);
      },
      stop: () => {
        try {
          g.gain.setTargetAtTime(0, x.currentTime, 0.015);
          s.stop(x.currentTime + 0.08);
        } catch {}
      }
    };
  }
  /** a sound that goes on: ask for it again and again under the same `who`, `keep` seconds after the last time it ends. True when it begins */
  hold(who, name, { keep = 0.15, ...o }) {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime,
      old = this.held.get(who),
      goes = old?.until > now;
    if (!goes) {
      const v = this.play(name, { vary: 0, ...o, loop: true });
      if (!v) return false;
      this.held.set(who, Object.assign(v, { until: 0 }));
    }
    const v = this.held.get(who),
      d = this.reach(o);
    if (d < 0) return false;
    if (goes) v.place?.(o.pos, d);
    // a few times a second is enough
    if (now + keep > v.until + keep / 3) v.last((v.until = now + keep));
    for (const [k, h] of this.held) if (h.until < now) this.held.delete(k);
    return !goes;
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
    if (!this.ctx || !this.loaded || this.tunes) return;
    const bus = (v, to = this.master) => {
      const g = this.ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    this.bed = bus(1);
    const w = this.ctx.createBufferSource();
    w.buffer = this.buf.wind[0];
    w.loop = true;
    w.connect((this.wind = bus(WIND, this.bed)));
    w.start();
    this.back = new Tracks(this.ctx, this.bed);
    this.tunes = new Tracks(this.ctx, bus(this.music));
  }
  /** what is heard behind everything, called with every picture: the menu with its music, or the map that is played */
  setScene(map) {
    if (!this.tunes || this.map === map) return;
    this.map = map;
    this.padOn = !map;
    const blow = v => this.wind.gain.setTargetAtTime(v, this.ctx.currentTime, 0.6);
    delete this.back.ready[this.back.name]; // a minute of sound takes much memory
    blow(WIND);
    this.back.loop(map, () => blow(0));
    if (this.padOn) this.setMusic(this.music);
    else {
      this.tunes.loop(null);
      if (this.music) for (const n of MATCH) this.tunes.load(n);
    }
  }
  /** the music of the menu under the end of a match, called with every picture: from the best kill to the next match without a gap.
   *  vol: 0 to 1; now: it does not wait until the victory or defeat is over */
  setEnding(vol, now) {
    const { tunes } = this;
    if (!tunes) return;
    this.hush(tunes.name === 'menu' && tunes.now ? (this.padOn ? 1 : vol) : 0);
    if (this.padOn) return;
    if (!vol) return void (tunes.name === 'menu' && tunes.loop(null));
    if (this.music && (now || !tunes.name)) tunes.loop('menu');
    if (tunes.name === 'menu') tunes.swell(vol);
  }
  /** the music of the menu plays alone: as it comes, the wind and the background of the map go. 0 to 1 */
  hush(v) {
    if (Math.abs(v - (this.hushed || 0)) < 0.03) return;
    this.hushed = v;
    this.bed.gain.setTargetAtTime(1 - v, this.ctx.currentTime, 0.4);
  }
  /** a piece of music in the match. False if there is none, then the caller has a sound of its own */
  tune(name, delay) {
    return !!this.music && !!this.tunes?.once(name, delay);
  }
}
