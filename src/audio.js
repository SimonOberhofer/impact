// Every sound is synthesised at start-up. No samples are shipped.
import { rnd, clamp } from './util.js';
const SR = 44100,
  N = s => new Float32Array(Math.ceil(s * SR));
const noise = () => Math.random() * 2 - 1;
class LP {
  constructor() {
    this.a = 0;
    this.b = 0;
  }
  go(x, f) {
    const k = 1 - Math.exp((-6.2832 * f) / SR);
    this.a += (x - this.a) * k;
    this.b += (this.a - this.b) * k;
    return this.b;
  }
}
function shot(o) {
  const L = o.len || 1.1,
    b = N(L),
    l1 = new LP(),
    l2 = new LP(),
    l3 = new LP(),
    hp = new LP();
  let ph = 0,
    ph2 = 0,
    fm = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR,
      n = noise();
    let s = 0;
    if (t < 0.004) s += n * (1 - t / 0.004) * (o.click ?? 1.2);
    s += l1.go(n, o.lo + (o.hi - o.lo) * Math.exp(-t * o.sweep)) * Math.exp(-t / o.body) * 2.6 * (o.bodyV ?? 1);
    const f = o.f1 + (o.f0 - o.f1) * Math.exp(-t * o.drop);
    ph += f / SR;
    s += Math.sin(ph * 6.2832) * Math.exp(-t / o.thump) * o.thumpV;
    if (o.zap) {
      const z = o.zap[1] + (o.zap[0] - o.zap[1]) * Math.exp(-t * o.zap[2]);
      fm += (z * 1.51) / SR;
      ph2 += (z * (1 + 0.8 * Math.sin(fm * 6.2832))) / SR;
      s += Math.sin(ph2 * 6.2832) * Math.exp(-t / o.zap[3]) * o.zap[4];
    }
    for (const [mf, md, mv, mt = 0] of o.metal || []) if (t > mt) s += Math.sin((t - mt) * mf * 6.2832) * Math.exp(-(t - mt) / md) * mv;
    s = Math.tanh(s * o.drive) * (o.gain ?? 0.9);
    let tail = l2.go(n, 900 + 1800 * Math.exp(-t * 6)) * Math.exp(-t / o.tail) * o.tailV * Math.min(1, t * 40);
    for (const [dt, v] of [
      [0.075, 0.5],
      [0.15, 0.34],
      [0.24, 0.2]
    ])
      if (t > dt) tail += l3.go(n, 1500) * Math.exp(-(t - dt) / 0.05) * v * o.tailV * 0.7;
    s += tail;
    b[i] = s - hp.go(s, 28);
    if (t > L - 0.05) b[i] *= (L - t) / 0.05;
  }
  return b;
}
function make(len, fn, gain = 1) {
  const b = N(len);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = fn(t, i) * gain * Math.min(1, (len - t) / 0.02);
  }
  return b;
}
const ping = (t, f, d, v = 1) => (t < 0 ? 0 : Math.sin(t * f * 6.2832) * Math.exp(-t / d) * v);
function clack(o) {
  // mechanical click: noise transient, plate resonances, low knock
  const l = new LP(),
    h = new LP();
  return make(
    o.len || 0.16,
    t => {
      let s = 0;
      for (const [at, v] of o.at || [[0, 1]]) {
        const u = t - at;
        if (u < 0) continue;
        const n = noise();
        let q = (n - h.go(n, o.hp || 1200)) * Math.exp(-u / (o.nd || 0.006)) * 0.8;
        for (const f of o.f) q += ping(u, f, o.d || 0.018, 0.22);
        q += ping(u, o.k || 160, 0.02, o.kv ?? 0.5);
        s += q * v;
      }
      return Math.tanh(s * 1.6);
    },
    o.g || 0.6
  );
}
const scrape = (len, f0, f1, g) => {
  const a = new LP(),
    b = new LP();
  return make(
    len,
    t => {
      const n = noise(),
        f = f0 + ((f1 - f0) * t) / len,
        x = a.go(n, f);
      return (x - b.go(x, f * 0.35)) * Math.sin(Math.PI * Math.min(1, t / len)) * 3;
    },
    g
  );
};

const BANK = {
  sonntag: () =>
    shot({
      hi: 9000,
      lo: 700,
      sweep: 26,
      body: 0.075,
      f0: 210,
      f1: 46,
      drop: 26,
      thump: 0.17,
      thumpV: 1.5,
      drive: 2.3,
      tail: 0.3,
      tailV: 0.55,
      click: 1.8,
      metal: [
        [2350, 0.03, 0.25],
        [3720, 0.02, 0.2],
        [1180, 0.05, 0.12, 0.03]
      ],
      len: 1.3
    }),
  dauer: () =>
    shot({
      hi: 7800,
      lo: 900,
      sweep: 48,
      body: 0.034,
      f0: 260,
      f1: 70,
      drop: 45,
      thump: 0.06,
      thumpV: 1.1,
      drive: 1.9,
      tail: 0.12,
      tailV: 0.3,
      click: 1.2,
      zap: [1900, 240, 55, 0.035, 0.5],
      metal: [[2900, 0.012, 0.2, 0.018]],
      len: 0.5,
      gain: 0.75
    }),
  amts: () =>
    shot({
      hi: 8600,
      lo: 850,
      sweep: 40,
      body: 0.042,
      f0: 240,
      f1: 62,
      drop: 38,
      thump: 0.08,
      thumpV: 1.25,
      drive: 2,
      tail: 0.17,
      tailV: 0.38,
      click: 1.5,
      metal: [
        [2050, 0.018, 0.25],
        [3300, 0.012, 0.16]
      ],
      len: 0.65,
      gain: 0.8
    }),
  tuer: () =>
    shot({
      hi: 6500,
      lo: 420,
      sweep: 15,
      body: 0.13,
      f0: 170,
      f1: 36,
      drop: 18,
      thump: 0.26,
      thumpV: 1.8,
      drive: 2.8,
      tail: 0.42,
      tailV: 0.7,
      click: 2,
      len: 1.6
    }),
  gluh: () =>
    shot({
      hi: 7000,
      lo: 600,
      sweep: 18,
      body: 0.1,
      f0: 320,
      f1: 48,
      drop: 17,
      thump: 0.22,
      thumpV: 1.2,
      drive: 2,
      tail: 0.4,
      tailV: 0.5,
      click: 1,
      zap: [3400, 130, 14, 0.16, 1.0],
      len: 1.5
    }),
  fern: () =>
    shot({
      hi: 11000,
      lo: 520,
      sweep: 14,
      body: 0.12,
      f0: 240,
      f1: 38,
      drop: 20,
      thump: 0.28,
      thumpV: 1.7,
      drive: 3,
      tail: 0.7,
      tailV: 0.85,
      click: 2.6,
      metal: [
        [1650, 0.09, 0.22],
        [2480, 0.06, 0.16]
      ],
      len: 2.1
    }),
  polter: () =>
    shot({
      hi: 3600,
      lo: 300,
      sweep: 7,
      body: 0.32,
      f0: 130,
      f1: 40,
      drop: 9,
      thump: 0.32,
      thumpV: 1.6,
      drive: 2.2,
      tail: 0.6,
      tailV: 0.6,
      click: 1.2,
      zap: [900, 90, 7, 0.25, 0.4],
      len: 1.7
    }),
  boom: () =>
    shot({
      hi: 4200,
      lo: 130,
      sweep: 6,
      body: 0.36,
      f0: 120,
      f1: 26,
      drop: 8,
      thump: 0.55,
      thumpV: 2.1,
      drive: 3,
      tail: 0.9,
      tailV: 0.9,
      click: 2.2,
      len: 2.4
    }),
  magout: () =>
    clack({
      f: [1700, 2600, 940],
      at: [
        [0, 1],
        [0.045, 0.5]
      ],
      len: 0.18
    }),
  magin: () =>
    clack({
      f: [1250, 2100, 3200],
      k: 120,
      kv: 1.1,
      at: [
        [0, 0.5],
        [0.035, 1.2]
      ],
      len: 0.22,
      g: 0.75
    }),
  boltback: () =>
    clack({
      f: [2300, 3100, 1500],
      at: [
        [0, 0.8],
        [0.03, 0.5],
        [0.06, 0.9]
      ],
      len: 0.2
    }),
  boltfwd: () => clack({ f: [1900, 2800, 1100], k: 140, kv: 0.9, at: [[0, 1.2]], len: 0.16, g: 0.75 }),
  pump1: () =>
    clack({
      f: [1300, 1900, 2700],
      k: 130,
      kv: 0.8,
      at: [
        [0, 1],
        [0.02, 0.4]
      ],
      nd: 0.012,
      len: 0.2,
      g: 0.7
    }),
  pump2: () =>
    clack({
      f: [1500, 2250, 900],
      k: 115,
      kv: 1.1,
      at: [
        [0, 0.4],
        [0.03, 1.2]
      ],
      nd: 0.01,
      len: 0.2,
      g: 0.8
    }),
  shell: () =>
    clack({
      f: [2100, 1400],
      k: 180,
      at: [
        [0, 0.6],
        [0.05, 1]
      ],
      len: 0.16,
      g: 0.55
    }),
  cylopen: () =>
    clack({
      f: [2600, 3900, 1700],
      at: [
        [0, 1],
        [0.07, 0.3]
      ],
      d: 0.03,
      len: 0.22
    }),
  cylclose: () => clack({ f: [1800, 3000, 1200], k: 150, kv: 1, at: [[0, 1.3]], d: 0.03, len: 0.2, g: 0.8 }),
  spin: () =>
    clack({
      f: [3200, 4100],
      k: 300,
      kv: 0.1,
      at: [0, 0.03, 0.062, 0.1, 0.145, 0.2, 0.27].map((t, i) => [t, 0.7 - i * 0.08]),
      nd: 0.003,
      len: 0.34,
      g: 0.4
    }),
  dry: () => clack({ f: [2800, 1900], k: 220, len: 0.09, g: 0.45 }),
  grab: () => scrape(0.13, 900, 2400, 0.3),
  cloth: () => scrape(0.2, 500, 1500, 0.28),
  whoosh: () => scrape(0.26, 500, 2600, 0.8),
  whoosh2: () => scrape(0.42, 300, 1800, 1),
  casing: () =>
    make(
      0.5,
      t => {
        let s = 0;
        for (const [a, v] of [
          [0, 1],
          [0.11, 0.5],
          [0.18, 0.3],
          [0.225, 0.18]
        ]) {
          const u = t - a;
          s += ping(u, 5200, 0.03, v) + ping(u, 7350, 0.022, v * 0.7) + ping(u, 3900, 0.02, v * 0.4);
        }
        return s;
      },
      0.13
    ),
  thunk: () => clack({ f: [420, 760], k: 80, kv: 1.2, nd: 0.012, hp: 500, len: 0.2 }),
  hit: () => {
    const l = new LP();
    return make(
      0.12,
      t =>
        Math.tanh(
          (noise() * Math.exp(-t / 0.002) * 0.9 +
            ping(t, 1480, 0.013, 0.85) +
            ping(t, 2260, 0.008, 0.45) +
            l.go(noise(), 1900) * Math.exp(-t / 0.014) * 1.7 +
            ping(t, 230 - 500 * t, 0.018, 0.7)) *
            1.2
        ),
      0.5
    );
  },
  shieldhit: () =>
    make(
      0.14,
      t => noise() * Math.exp(-t / 0.0018) * 0.6 + ping(t, 1950, 0.016, 0.6) + ping(t, 3120, 0.022, 0.45) + ping(t - 0.006, 4350, 0.028, 0.3),
      0.5
    ),
  crit: () =>
    make(
      0.22,
      t =>
        noise() * Math.exp(-t / 0.002) * 0.8 +
        ping(t, 2650, 0.035, 0.75) +
        ping(t, 3975, 0.028, 0.5) +
        ping(t, 5300, 0.02, 0.25) +
        ping(t, 900, 0.01, 0.6) +
        ping(t, 6900, 0.05, 0.12) +
        ping(t, 330 - 900 * t, 0.02, 0.8),
      0.5
    ),
  kill: () => {
    const l = new LP();
    return make(
      0.5,
      t =>
        Math.tanh(
          (noise() * Math.exp(-t / 0.003) +
            ping(t, 190 - 220 * Math.min(t, 0.3), 0.09, 1.2) +
            l.go(noise(), 2400) * Math.exp(-t / 0.05) * 1.6 +
            ping(t, 880, 0.06, 0.4) +
            ping(t - 0.05, 1320, 0.11, 0.5)) *
            1.4
        ),
      0.55
    );
  },
  critkill: () => {
    const l = new LP();
    return make(
      0.8,
      t =>
        Math.tanh(
          (noise() * Math.exp(-t / 0.003) * 1.2 +
            ping(t, 160 - 180 * Math.min(t, 0.3), 0.1, 1.2) +
            l.go(noise(), 5200 * Math.exp(-t * 7) + 400) * Math.exp(-t / 0.13) * 2.2 +
            ping(t, 2650, 0.06, 0.5) +
            ping(t - 0.04, 1760, 0.16, 0.45) +
            ping(t - 0.08, 2640, 0.22, 0.4)) *
            1.3
        ),
      0.55
    );
  },
  crunch: () => {
    const l = new LP(),
      h = new LP();
    return make(
      0.34,
      t => {
        let s = 0;
        for (const [a, v] of [
          [0, 1],
          [0.013, 0.7],
          [0.031, 0.85],
          [0.052, 0.5],
          [0.08, 0.32]
        ])
          if (t > a) s += noise() * Math.exp(-(t - a) / 0.006) * v;
        const x = l.go(s, 3600);
        return Math.tanh(((x - h.go(x, 260)) * 3.2 + ping(t, 118 - 130 * Math.min(t, 0.3), 0.075, 1.5)) * 1.5);
      },
      0.6
    );
  },
  confirm: () =>
    make(
      0.7,
      t =>
        ping(t, 1046, 0.1, 0.4) +
        ping(t, 2092, 0.05, 0.16) +
        ping(t - 0.065, 1568, 0.2, 0.5) +
        ping(t - 0.065, 3136, 0.09, 0.2) +
        ping(t - 0.065, 4710, 0.04, 0.08),
      0.42
    ),
  confirmc: () =>
    make(
      1.1,
      t =>
        ping(t, 1318, 0.09, 0.4) +
        ping(t - 0.05, 1976, 0.14, 0.45) +
        ping(t - 0.1, 2637, 0.34, 0.5) +
        ping(t - 0.1, 5290, 0.16, 0.18) +
        ping(t - 0.1, 6640, 0.1, 0.08),
      0.4
    ),
  magdrop: () =>
    clack({
      f: [900, 1500, 2300],
      k: 170,
      kv: 0.8,
      at: [
        [0, 1],
        [0.09, 0.5],
        [0.15, 0.25]
      ],
      nd: 0.008,
      len: 0.3,
      g: 0.5
    }),
  slapm: () => clack({ f: [700, 1300], k: 105, kv: 1.4, nd: 0.014, hp: 700, len: 0.18, g: 0.8 }),
  scopein: () => make(0.16, t => ping(t, 1900, 0.008, 0.4) + ping(t - 0.05, 2500, 0.01, 0.5) + noise() * Math.exp(-t / 0.004) * 0.2, 0.35),
  shieldbreak: () => {
    const l = new LP();
    return make(
      0.6,
      t => {
        let s = 0;
        for (const [f, a] of [
          [3100, 0],
          [4300, 0.012],
          [2450, 0.03],
          [5200, 0.05],
          [3700, 0.08]
        ])
          s += ping(t - a, f, 0.06, 0.3);
        return s + (n => n - l.go(n, 2600))(noise()) * Math.exp(-t / 0.05) * 0.9 + ping(t, 320 - 500 * Math.min(t, 0.4), 0.1, 0.6);
      },
      0.5
    );
  },
  shieldup: () =>
    make(
      0.9,
      t =>
        Math.sin(6.2832 * (260 * t + 330 * t * t)) * Math.sin((Math.PI * t) / 0.9) * 0.5 +
        Math.sin(6.2832 * (520 * t + 660 * t * t)) * Math.sin((Math.PI * t) / 0.9) * 0.22,
      0.3
    ),
  hurt: () => {
    const l = new LP();
    return make(0.22, t => Math.tanh((l.go(noise(), 1400) * Math.exp(-t / 0.03) * 3 + ping(t, 110, 0.06, 1.2)) * 1.5), 0.6);
  },
  step0: () => {
    const l = new LP(),
      h = new LP();
    return make(
      0.13,
      t => {
        const x = l.go(noise(), 1500);
        return (x - h.go(x, 160)) * Math.exp(-t / 0.02) * 3 + ping(t, 95, 0.018, 0.7);
      },
      0.4
    );
  },
  step1: () => {
    const l = new LP();
    return make(0.13, t => l.go(noise(), 1900) * Math.exp(-t / 0.017) * 2.6 + ping(t, 82, 0.02, 0.7), 0.4);
  },
  jump: () => scrape(0.16, 700, 300, 0.5),
  jump2: () => {
    const l = new LP();
    return make(0.32, t => l.go(noise(), 700 + 2600 * Math.exp(-t * 12)) * Math.exp(-t / 0.07) * 2 + ping(t, 210 + 260 * t, 0.09, 0.35), 0.55);
  },
  land: () => {
    const l = new LP();
    return make(0.24, t => l.go(noise(), 700) * Math.exp(-t / 0.035) * 4 + ping(t, 70, 0.05, 1), 0.6);
  },
  slide: () => {
    const l = new LP(),
      h = new LP();
    return make(
      0.75,
      t => {
        const x = l.go(noise(), 2600 - 1800 * t);
        return (x - h.go(x, 400)) * Math.exp(-t / 0.3) * Math.min(1, t * 30) * 2.4;
      },
      0.5
    );
  },
  pad: () =>
    make(0.7, t => Math.tanh(Math.sin(6.2832 * (90 * t + 420 * t * t)) * Math.exp(-t / 0.28) * 1.2 + noise() * Math.exp(-t / 0.06) * 0.4), 0.55),
  throw: () => scrape(0.24, 400, 2200, 0.75),
  bounce: () => make(0.12, t => ping(t, 720, 0.02, 0.8) + ping(t, 1300, 0.015, 0.5) + noise() * Math.exp(-t / 0.004) * 0.4, 0.5),
  fuse: () => make(0.12, t => ping(t, 1760, 0.03, 0.7), 0.35),
  slap: () => {
    const l = new LP();
    return make(
      0.4,
      t =>
        Math.tanh(
          (noise() * Math.exp(-t / 0.006) * 2.4 + l.go(noise(), 3200) * Math.exp(-t / 0.03) * 3 + ping(t, 130 - 120 * Math.min(t, 0.3), 0.09, 1.6)) *
            1.7
        ),
      0.8
    );
  },
  superup: () =>
    make(
      1.0,
      t => {
        const k = Math.min(1, t / 0.8);
        return (
          Math.tanh((Math.sin(6.2832 * (110 * t + 160 * t * t)) + 0.6 * Math.sin(6.2832 * (165 * t + 240 * t * t)) + noise() * 0.25 * k) * k) *
          (t > 0.9 ? (1 - t) / 0.1 : 1)
        );
      },
      0.55
    ),
  charge: () =>
    make(
      0.72,
      t => {
        const k = t / 0.7;
        return (
          (Math.sin(6.2832 * (120 * t + 330 * t * t)) * 0.7 + Math.sin(6.2832 * (243 * t + 660 * t * t)) * 0.35 + noise() * 0.1 * k) *
          k *
          k *
          (1 + 0.3 * Math.sin(t * 120))
        );
      },
      0.5
    ),
  pickup: () => make(0.35, t => ping(t, 660, 0.06, 0.6) + ping(t - 0.06, 990, 0.12, 0.6), 0.4),
  heavy: () =>
    make(1.3, t => [196, 294, 392, 588].reduce((s, f, i) => s + ping(t - i * 0.11, f, 0.35, 0.4) + ping(t - i * 0.11, f * 2.01, 0.15, 0.16), 0), 0.5),
  medal: () =>
    make(0.9, t => [784, 1175, 1568].reduce((s, f, i) => s + ping(t - i * 0.055, f, 0.24, 0.38) + ping(t - i * 0.055, f * 3, 0.05, 0.1), 0), 0.32),
  start: () =>
    make(
      1.6,
      t =>
        [
          [98, 0],
          [147, 0],
          [196, 0.0],
          [294, 0.22],
          [392, 0.22]
        ].reduce((s, [f, a]) => s + ping(t - a, f, 0.6, 0.32) + ping(t - a, f * 2, 0.3, 0.14), 0) +
        noise() * Math.exp(-t / 0.02) * 0.3,
      0.7
    ),
  beep: () => make(0.14, t => ping(t, 587, 0.06, 0.7), 0.4),
  win: () =>
    make(
      3,
      t =>
        [
          [196, 0],
          [247, 0.14],
          [294, 0.28],
          [392, 0.42],
          [494, 0.42],
          [588, 0.42]
        ].reduce((s, [f, a]) => s + ping(t - a, f, 0.9, 0.26) + ping(t - a, f * 2, 0.5, 0.1), 0),
      0.6
    ),
  lose: () =>
    make(
      3,
      t =>
        [
          [196, 0],
          [233, 0.0],
          [174, 0.4],
          [220, 0.4],
          [147, 0.8],
          [175, 0.8]
        ].reduce((s, [f, a]) => s + ping(t - a, f, 0.9, 0.26) + ping(t - a, f * 2, 0.4, 0.08), 0),
      0.6
    ),
  ui: () => make(0.05, t => ping(t, 1100, 0.012, 0.6), 0.22),
  uiok: () => make(0.2, t => ping(t, 740, 0.03, 0.5) + ping(t - 0.045, 1110, 0.06, 0.5), 0.3),
  heart: () => make(0.4, t => ping(t, 58, 0.06, 1.2) + ping(t - 0.16, 52, 0.07, 0.9), 0.8),
  wind: () => {
    const l = new LP(),
      l2 = new LP();
    return make(
      8,
      t => {
        const f = 300 + 180 * Math.sin(t * 0.785) + 90 * Math.sin(t * 2.356);
        const x = l.go(noise(), f);
        return (x - l2.go(x, 90)) * (1 + 0.4 * Math.sin(t * 1.571));
      },
      0.7
    );
  }
};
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
