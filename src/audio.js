// Every sound is synthesised at start-up. No samples are shipped.
import { rnd, clamp } from './util.js';
const SR = 44100, N = s => new Float32Array(Math.ceil(s * SR));
const noise = () => Math.random() * 2 - 1;
class LP { constructor() { this.a = 0; this.b = 0; } go(x, f) { const k = 1 - Math.exp(-6.2832 * f / SR); this.a += (x - this.a) * k; this.b += (this.a - this.b) * k; return this.b; } }
function shot(o) {
  const L = o.len || 1.1, b = N(L), l1 = new LP(), l2 = new LP(), l3 = new LP(), hp = new LP(); let ph = 0, ph2 = 0, fm = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, n = noise(); let s = 0;
    if (t < .004) s += n * (1 - t / .004) * (o.click ?? 1.2);
    s += l1.go(n, o.lo + (o.hi - o.lo) * Math.exp(-t * o.sweep)) * Math.exp(-t / o.body) * 2.6 * (o.bodyV ?? 1);
    const f = o.f1 + (o.f0 - o.f1) * Math.exp(-t * o.drop); ph += f / SR; s += Math.sin(ph * 6.2832) * Math.exp(-t / o.thump) * o.thumpV;
    if (o.zap) { const z = o.zap[1] + (o.zap[0] - o.zap[1]) * Math.exp(-t * o.zap[2]); fm += z * 1.51 / SR; ph2 += z * (1 + .8 * Math.sin(fm * 6.2832)) / SR; s += Math.sin(ph2 * 6.2832) * Math.exp(-t / o.zap[3]) * o.zap[4]; }
    for (const [mf, md, mv, mt = 0] of o.metal || []) if (t > mt) s += Math.sin((t - mt) * mf * 6.2832) * Math.exp(-(t - mt) / md) * mv;
    s = Math.tanh(s * o.drive) * (o.gain ?? .9);
    let tail = l2.go(n, 900 + 1800 * Math.exp(-t * 6)) * Math.exp(-t / o.tail) * o.tailV * Math.min(1, t * 40);
    for (const [dt, v] of [[.075, .5], [.15, .34], [.24, .2]]) if (t > dt) tail += l3.go(n, 1500) * Math.exp(-(t - dt) / .05) * v * o.tailV * .7;
    s += tail; b[i] = s - hp.go(s, 28); if (t > L - .05) b[i] *= (L - t) / .05;
  }
  return b;
}
function make(len, fn, gain = 1) { const b = N(len); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = fn(t, i) * gain * Math.min(1, (len - t) / .02); } return b; }
const ping = (t, f, d, v = 1) => t < 0 ? 0 : Math.sin(t * f * 6.2832) * Math.exp(-t / d) * v;
function clack(o) { // mechanical click: noise transient, plate resonances, low knock
  const l = new LP(), h = new LP(); return make(o.len || .16, t => { let s = 0; for (const [at, v] of o.at || [[0, 1]]) { const u = t - at; if (u < 0) continue; const n = noise(); let q = (n - h.go(n, o.hp || 1200)) * Math.exp(-u / (o.nd || .006)) * .8; for (const f of o.f) q += ping(u, f, o.d || .018, .22); q += ping(u, o.k || 160, .02, o.kv ?? .5); s += q * v; } return Math.tanh(s * 1.6); }, o.g || .6);
}
const scrape = (len, f0, f1, g) => { const a = new LP(), b = new LP(); return make(len, t => { const n = noise(), f = f0 + (f1 - f0) * t / len, x = a.go(n, f); return (x - b.go(x, f * .35)) * Math.sin(Math.PI * Math.min(1, t / len)) * 3; }, g); };

const BANK = {
  sonntag: () => shot({ hi: 9000, lo: 700, sweep: 26, body: .075, f0: 210, f1: 46, drop: 26, thump: .17, thumpV: 1.5, drive: 2.3, tail: .3, tailV: .55, click: 1.8, metal: [[2350, .03, .25], [3720, .02, .2], [1180, .05, .12, .03]], len: 1.3 }),
  dauer: () => shot({ hi: 7800, lo: 900, sweep: 48, body: .034, f0: 260, f1: 70, drop: 45, thump: .06, thumpV: 1.1, drive: 1.9, tail: .12, tailV: .3, click: 1.2, zap: [1900, 240, 55, .035, .5], metal: [[2900, .012, .2, .018]], len: .5, gain: .75 }),
  amts: () => shot({ hi: 8600, lo: 850, sweep: 40, body: .042, f0: 240, f1: 62, drop: 38, thump: .08, thumpV: 1.25, drive: 2, tail: .17, tailV: .38, click: 1.5, metal: [[2050, .018, .25], [3300, .012, .16]], len: .65, gain: .8 }),
  tuer: () => shot({ hi: 6500, lo: 420, sweep: 15, body: .13, f0: 170, f1: 36, drop: 18, thump: .26, thumpV: 1.8, drive: 2.8, tail: .42, tailV: .7, click: 2, len: 1.6 }),
  gluh: () => shot({ hi: 7000, lo: 600, sweep: 18, body: .1, f0: 320, f1: 48, drop: 17, thump: .22, thumpV: 1.2, drive: 2, tail: .4, tailV: .5, click: 1, zap: [3400, 130, 14, .16, 1.0], len: 1.5 }),
  fern: () => shot({ hi: 11000, lo: 520, sweep: 14, body: .12, f0: 240, f1: 38, drop: 20, thump: .28, thumpV: 1.7, drive: 3, tail: .7, tailV: .85, click: 2.6, metal: [[1650, .09, .22], [2480, .06, .16]], len: 2.1 }),
  polter: () => shot({ hi: 3600, lo: 300, sweep: 7, body: .32, f0: 130, f1: 40, drop: 9, thump: .32, thumpV: 1.6, drive: 2.2, tail: .6, tailV: .6, click: 1.2, zap: [900, 90, 7, .25, .4], len: 1.7 }),
  boom: () => shot({ hi: 4200, lo: 130, sweep: 6, body: .36, f0: 120, f1: 26, drop: 8, thump: .55, thumpV: 2.1, drive: 3, tail: .9, tailV: .9, click: 2.2, len: 2.4 }),
  magout: () => clack({ f: [1700, 2600, 940], at: [[0, 1], [.045, .5]], len: .18 }), magin: () => clack({ f: [1250, 2100, 3200], k: 120, kv: 1.1, at: [[0, .5], [.035, 1.2]], len: .22, g: .75 }),
  boltback: () => clack({ f: [2300, 3100, 1500], at: [[0, .8], [.03, .5], [.06, .9]], len: .2 }), boltfwd: () => clack({ f: [1900, 2800, 1100], k: 140, kv: .9, at: [[0, 1.2]], len: .16, g: .75 }),
  pump1: () => clack({ f: [1300, 1900, 2700], k: 130, kv: .8, at: [[0, 1], [.02, .4]], nd: .012, len: .2, g: .7 }), pump2: () => clack({ f: [1500, 2250, 900], k: 115, kv: 1.1, at: [[0, .4], [.03, 1.2]], nd: .01, len: .2, g: .8 }),
  shell: () => clack({ f: [2100, 1400], k: 180, at: [[0, .6], [.05, 1]], len: .16, g: .55 }), cylopen: () => clack({ f: [2600, 3900, 1700], at: [[0, 1], [.07, .3]], d: .03, len: .22 }), cylclose: () => clack({ f: [1800, 3000, 1200], k: 150, kv: 1, at: [[0, 1.3]], d: .03, len: .2, g: .8 }),
  spin: () => clack({ f: [3200, 4100], k: 300, kv: .1, at: [0, .03, .062, .1, .145, .2, .27].map((t, i) => [t, .7 - i * .08]), nd: .003, len: .34, g: .4 }), dry: () => clack({ f: [2800, 1900], k: 220, len: .09, g: .45 }), grab: () => scrape(.13, 900, 2400, .3), cloth: () => scrape(.2, 500, 1500, .28), whoosh: () => scrape(.26, 500, 2600, .8), whoosh2: () => scrape(.42, 300, 1800, 1),
  casing: () => make(.5, t => { let s = 0; for (const [a, v] of [[0, 1], [.11, .5], [.18, .3], [.225, .18]]) { const u = t - a; s += ping(u, 5200, .03, v) + ping(u, 7350, .022, v * .7) + ping(u, 3900, .02, v * .4); } return s; }, .13),
  thunk: () => clack({ f: [420, 760], k: 80, kv: 1.2, nd: .012, hp: 500, len: .2 }),
  hit: () => { const l = new LP(); return make(.12, t => Math.tanh((noise() * Math.exp(-t / .002) * .9 + ping(t, 1480, .013, .85) + ping(t, 2260, .008, .45) + l.go(noise(), 1900) * Math.exp(-t / .014) * 1.7 + ping(t, 230 - 500 * t, .018, .7)) * 1.2), .5); },
  shieldhit: () => make(.14, t => (noise() * Math.exp(-t / .0018) * .6 + ping(t, 1950, .016, .6) + ping(t, 3120, .022, .45) + ping(t - .006, 4350, .028, .3)), .5),
  crit: () => make(.22, t => (noise() * Math.exp(-t / .002) * .8 + ping(t, 2650, .035, .75) + ping(t, 3975, .028, .5) + ping(t, 5300, .02, .25) + ping(t, 900, .01, .6) + ping(t, 6900, .05, .12) + ping(t, 330 - 900 * t, .02, .8)), .5),
  kill: () => { const l = new LP(); return make(.5, t => Math.tanh((noise() * Math.exp(-t / .003) + ping(t, 190 - 220 * Math.min(t, .3), .09, 1.2) + l.go(noise(), 2400) * Math.exp(-t / .05) * 1.6 + ping(t, 880, .06, .4) + ping(t - .05, 1320, .11, .5)) * 1.4), .55); },
  critkill: () => { const l = new LP(); return make(.8, t => Math.tanh((noise() * Math.exp(-t / .003) * 1.2 + ping(t, 160 - 180 * Math.min(t, .3), .1, 1.2) + l.go(noise(), 5200 * Math.exp(-t * 7) + 400) * Math.exp(-t / .13) * 2.2 + ping(t, 2650, .06, .5) + ping(t - .04, 1760, .16, .45) + ping(t - .08, 2640, .22, .4)) * 1.3), .55); },
  crunch: () => { const l = new LP(), h = new LP(); return make(.34, t => { let s = 0; for (const [a, v] of [[0, 1], [.013, .7], [.031, .85], [.052, .5], [.08, .32]]) if (t > a) s += noise() * Math.exp(-(t - a) / .006) * v; const x = l.go(s, 3600); return Math.tanh(((x - h.go(x, 260)) * 3.2 + ping(t, 118 - 130 * Math.min(t, .3), .075, 1.5)) * 1.5); }, .6); },
  confirm: () => make(.7, t => ping(t, 1046, .1, .4) + ping(t, 2092, .05, .16) + ping(t - .065, 1568, .2, .5) + ping(t - .065, 3136, .09, .2) + ping(t - .065, 4710, .04, .08), .42),
  confirmc: () => make(1.1, t => ping(t, 1318, .09, .4) + ping(t - .05, 1976, .14, .45) + ping(t - .1, 2637, .34, .5) + ping(t - .1, 5290, .16, .18) + ping(t - .1, 6640, .1, .08), .4),
  magdrop: () => clack({ f: [900, 1500, 2300], k: 170, kv: .8, at: [[0, 1], [.09, .5], [.15, .25]], nd: .008, len: .3, g: .5 }), slapm: () => clack({ f: [700, 1300], k: 105, kv: 1.4, nd: .014, hp: 700, len: .18, g: .8 }), scopein: () => make(.16, t => ping(t, 1900, .008, .4) + ping(t - .05, 2500, .01, .5) + noise() * Math.exp(-t / .004) * .2, .35),
  shieldbreak: () => { const l = new LP(); return make(.6, t => { let s = 0; for (const [f, a] of [[3100, 0], [4300, .012], [2450, .03], [5200, .05], [3700, .08]]) s += ping(t - a, f, .06, .3); return s + (n => n - l.go(n, 2600))(noise()) * Math.exp(-t / .05) * .9 + ping(t, 320 - 500 * Math.min(t, .4), .1, .6); }, .5); },
  shieldup: () => make(.9, t => Math.sin(6.2832 * (260 * t + 330 * t * t)) * Math.sin(Math.PI * t / .9) * .5 + Math.sin(6.2832 * (520 * t + 660 * t * t)) * Math.sin(Math.PI * t / .9) * .22, .3),
  hurt: () => { const l = new LP(); return make(.22, t => Math.tanh((l.go(noise(), 1400) * Math.exp(-t / .03) * 3 + ping(t, 110, .06, 1.2)) * 1.5), .6); },
  step0: () => { const l = new LP(), h = new LP(); return make(.13, t => { const x = l.go(noise(), 1500); return (x - h.go(x, 160)) * Math.exp(-t / .02) * 3 + ping(t, 95, .018, .7); }, .4); }, step1: () => { const l = new LP(); return make(.13, t => l.go(noise(), 1900) * Math.exp(-t / .017) * 2.6 + ping(t, 82, .02, .7), .4); },
  jump: () => scrape(.16, 700, 300, .5), jump2: () => { const l = new LP(); return make(.32, t => l.go(noise(), 700 + 2600 * Math.exp(-t * 12)) * Math.exp(-t / .07) * 2 + ping(t, 210 + 260 * t, .09, .35), .55); }, land: () => { const l = new LP(); return make(.24, t => l.go(noise(), 700) * Math.exp(-t / .035) * 4 + ping(t, 70, .05, 1), .6); }, slide: () => { const l = new LP(), h = new LP(); return make(.75, t => { const x = l.go(noise(), 2600 - 1800 * t); return (x - h.go(x, 400)) * Math.exp(-t / .3) * Math.min(1, t * 30) * 2.4; }, .5); },
  pad: () => make(.7, t => Math.tanh(Math.sin(6.2832 * (90 * t + 420 * t * t)) * Math.exp(-t / .28) * 1.2 + noise() * Math.exp(-t / .06) * .4), .55),
  throw: () => scrape(.24, 400, 2200, .75), bounce: () => make(.12, t => ping(t, 720, .02, .8) + ping(t, 1300, .015, .5) + noise() * Math.exp(-t / .004) * .4, .5), fuse: () => make(.12, t => ping(t, 1760, .03, .7), .35),
  slap: () => { const l = new LP(); return make(.4, t => Math.tanh((noise() * Math.exp(-t / .006) * 2.4 + l.go(noise(), 3200) * Math.exp(-t / .03) * 3 + ping(t, 130 - 120 * Math.min(t, .3), .09, 1.6)) * 1.7), .8); },
  superup: () => make(1.0, t => { const k = Math.min(1, t / .8); return Math.tanh((Math.sin(6.2832 * (110 * t + 160 * t * t)) + .6 * Math.sin(6.2832 * (165 * t + 240 * t * t)) + noise() * .25 * k) * k) * (t > .9 ? (1 - t) / .1 : 1); }, .55),
  charge: () => make(.72, t => { const k = t / .7; return (Math.sin(6.2832 * (120 * t + 330 * t * t)) * .7 + Math.sin(6.2832 * (243 * t + 660 * t * t)) * .35 + noise() * .1 * k) * k * k * (1 + .3 * Math.sin(t * 120)); }, .5),
  pickup: () => make(.35, t => ping(t, 660, .06, .6) + ping(t - .06, 990, .12, .6), .4), heavy: () => make(1.3, t => [196, 294, 392, 588].reduce((s, f, i) => s + ping(t - i * .11, f, .35, .4) + ping(t - i * .11, f * 2.01, .15, .16), 0), .5),
  medal: () => make(.9, t => [784, 1175, 1568].reduce((s, f, i) => s + ping(t - i * .055, f, .24, .38) + ping(t - i * .055, f * 3, .05, .1), 0), .32), start: () => make(1.6, t => [[98, 0], [147, 0], [196, .0], [294, .22], [392, .22]].reduce((s, [f, a]) => s + ping(t - a, f, .6, .32) + ping(t - a, f * 2, .3, .14), 0) + noise() * Math.exp(-t / .02) * .3, .7), beep: () => make(.14, t => ping(t, 587, .06, .7), .4),
  win: () => make(3, t => [[196, 0], [247, .14], [294, .28], [392, .42], [494, .42], [588, .42]].reduce((s, [f, a]) => s + ping(t - a, f, .9, .26) + ping(t - a, f * 2, .5, .1), 0), .6), lose: () => make(3, t => [[196, 0], [233, .0], [174, .4], [220, .4], [147, .8], [175, .8]].reduce((s, [f, a]) => s + ping(t - a, f, .9, .26) + ping(t - a, f * 2, .4, .08), 0), .6),
  ui: () => make(.05, t => ping(t, 1100, .012, .6), .22), uiok: () => make(.2, t => ping(t, 740, .03, .5) + ping(t - .045, 1110, .06, .5), .3), heart: () => make(.4, t => ping(t, 58, .06, 1.2) + ping(t - .16, 52, .07, .9), .8), wind: () => { const l = new LP(), l2 = new LP(); return make(8, t => { const f = 300 + 180 * Math.sin(t * .785) + 90 * Math.sin(t * 2.356); const x = l.go(noise(), f); return (x - l2.go(x, 90)) * (1 + .4 * Math.sin(t * 1.571)); }, .7); }
};
export class Sound {
  constructor() { this.buf = {}; this.vol = .7; this.music = .5; this.voices = 0; this.pos = [0, 0, 0]; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const x = this.ctx = new C({ latencyHint: 'interactive' });
    this.master = x.createGain(); this.master.gain.value = this.vol; const c = x.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.attack.value = .002; c.release.value = .14; c.knee.value = 8; this.master.connect(c).connect(x.destination);
    this.dry = x.createGain(); this.muffle = x.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.dry.connect(this.muffle).connect(this.master);
    const ir = x.createBuffer(2, x.sampleRate * 1.9, x.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), l = new LP(); for (let i = 0; i < d.length; i++) { const t = i / x.sampleRate; d[i] = l.go(noise(), 5200 * Math.exp(-t * 2.4) + 300) * Math.exp(-t / .42) * Math.min(1, t * 60) * 1.4; } }
    const cv = x.createConvolver(); cv.buffer = ir; this.wet = x.createGain(); this.wet.gain.value = .5; this.wet.connect(cv).connect(this.master);
    this.queue = Object.keys(BANK); const step = () => { const t = performance.now(); while (this.queue.length && performance.now() - t < 12) this.get(this.queue[0]); if (this.queue.length) setTimeout(step, 0); else this.ambience(); }; step();
  }
  get(n) { if (this.buf[n]) return this.buf[n]; if (!BANK[n]) return null; const d = BANK[n](), b = this.ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); this.queue = this.queue.filter(q => q !== n); return this.buf[n] = b; }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .02); }
  setMusic(v) { this.music = v; if (this.pad) this.pad.gain.setTargetAtTime(v * .16 * (this.padOn ? 1 : .0), this.ctx.currentTime, .8); }
  setLow(l) { if (this.muffle) this.muffle.frequency.setTargetAtTime(20000 * Math.pow(.045, l), this.ctx.currentTime, .08); }
  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.voices > 54) return null; const b = this.get(name); if (!b) return null; const x = this.ctx, s = x.createBufferSource(), g = x.createGain();
    s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.vary === 0 ? 1 : 1 + rnd(-1, 1) * (o.vary ?? .035)); let v = o.vol ?? 1, out = g; s.connect(g);
    if (o.pos) {
      const p = x.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = o.ref || 5; p.rolloffFactor = o.roll || 1.1; p.positionX.value = o.pos.x; p.positionY.value = o.pos.y; p.positionZ.value = o.pos.z;
      const d = Math.hypot(o.pos.x - this.pos[0], o.pos.y - this.pos[1], o.pos.z - this.pos[2]); if (d > 90 || (o.quiet && d > o.quiet)) return null; const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(18000 * Math.exp(-d / 26), 700, 18000); g.connect(f).connect(p); out = p;
    }
    g.gain.value = v; out.connect(this.dry); if (o.wet !== 0) { const w = x.createGain(); w.gain.value = o.wet ?? .35; out.connect(w).connect(this.wet); }
    this.voices++; s.onended = () => { this.voices--; out.disconnect(); g.disconnect(); }; s.start(x.currentTime + (o.delay || 0)); return { stop: () => { try { g.gain.setTargetAtTime(0, x.currentTime, .015); s.stop(x.currentTime + .08); } catch { } } };
  }
  listener(p, f) { this.pos = [p.x, p.y, p.z]; if (!this.ctx) return; const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upY.value = 1; l.upX.value = 0; l.upZ.value = 0; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  ambience() {
    const x = this.ctx, w = x.createBufferSource(); w.buffer = this.get('wind'); w.loop = true; const g = x.createGain(); g.gain.value = .22; w.connect(g).connect(this.master); w.start();
    this.pad = x.createGain(); this.pad.gain.value = 0; const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = .6; this.pad.connect(f); f.connect(this.master); f.connect(this.wet); this.padFilter = f; this.setMusic(this.music);
    const chords = [[98, 146.8, 220, 246.9], [82.4, 123.5, 196, 246.9], [65.4, 130.8, 196, 293.7], [73.4, 146.8, 220, 277.2]]; let i = 0;
    const next = () => { if (this.padOn && x.state === 'running') { const c = chords[i++ % 4], t = x.currentTime; c.forEach((q, k) => { for (const d of [-4, 5]) { const o = x.createOscillator(), a = x.createGain(); o.type = k ? 'triangle' : 'sawtooth'; o.frequency.value = q; o.detune.value = d; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(k ? .5 : .28, t + 2.4); a.gain.linearRampToValueAtTime(0, t + 8.4); o.connect(a).connect(this.pad); o.start(t); o.stop(t + 8.5); } }); [2, 3, 1, 3].forEach((k, j) => { const o = x.createOscillator(), a = x.createGain(); o.type = 'sine'; o.frequency.value = c[k] * 2; const s = t + 1 + j * 1.5; a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(.5, s + .02); a.gain.exponentialRampToValueAtTime(.001, s + 1.8); o.connect(a).connect(this.pad); o.start(s); o.stop(s + 1.9); }); } setTimeout(next, 6000); }; next();
  }
  setPad(on) { this.padOn = on; this.setMusic(this.music); }
}
