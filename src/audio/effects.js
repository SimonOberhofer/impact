// Everything that is not a gunshot: handling noises, hit feedback, movement, interface.
import { LP, clack, make, noise, ping, scrape } from './synth.js';

export const EFFECTS = {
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
  /** a round into the vest: slap, thud, a short groan of the plates */
  hurt: () => {
    const l = new LP();
    return make(
      0.26,
      t =>
        Math.tanh(
          (noise() * Math.exp(-t / 0.003) * 1.2 +
            l.go(noise(), 2600 * Math.exp(-t * 16) + 300) * Math.exp(-t / 0.035) * 3.4 +
            ping(t, 150 - 190 * Math.min(t, 0.3), 0.06, 1.5) +
            ping(t, 410, 0.02, 0.5)) *
            1.6
        ),
      0.75
    );
  },
  /** the same on the shield: glassy and higher */
  hurtshield: () => {
    const l = new LP();
    return make(
      0.24,
      t =>
        Math.tanh(
          (noise() * Math.exp(-t / 0.003) * 1.1 +
            l.go(noise(), 5200) * Math.exp(-t / 0.018) * 1.6 +
            ping(t, 1240, 0.03, 0.5) +
            ping(t, 1870, 0.022, 0.4) +
            ping(t, 175 - 200 * Math.min(t, 0.3), 0.05, 1.2)) *
            1.5
        ),
      0.65
    );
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
  // wheels on a steel rope: a rising whirr with a rattle
  zip: () => {
    const l = new LP();
    return make(
      2.4,
      t => {
        const f = Math.min(1, t * 2.5),
          rattle = 0.7 + 0.3 * Math.sin(6.2832 * 38 * t * (0.6 + 0.4 * f));
        return (
          (l.go(noise(), 900 + 2300 * f) * 1.5 * rattle + Math.sin(6.2832 * (190 + 60 * f) * t) * 0.16) *
          Math.min(1, t * 25) *
          Math.min(1, (2.4 - t) * 4) *
          (0.5 + 0.5 * f)
        );
      },
      0.4
    );
  },
  pad: () =>
    make(0.7, t => Math.tanh(Math.sin(6.2832 * (90 * t + 420 * t * t)) * Math.exp(-t / 0.28) * 1.2 + noise() * Math.exp(-t / 0.06) * 0.4), 0.55),
  throw: () => scrape(0.24, 400, 2200, 0.75),
  bounce: () => make(0.12, t => ping(t, 720, 0.02, 0.8) + ping(t, 1300, 0.015, 0.5) + noise() * Math.exp(-t / 0.004) * 0.4, 0.5),
  fuse: () => make(0.12, t => ping(t, 1760, 0.03, 0.7), 0.35),
  punch: () => {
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
  /** whistle of falling shells */
  incoming: () =>
    make(
      1.2,
      t =>
        Math.sin(6.2832 * (1500 * t - 420 * t * t)) * Math.min(1, t * 3) * 0.5 +
        Math.sin(6.2832 * (1512 * t - 422 * t * t)) * Math.min(1, t * 3) * 0.3,
      0.32
    ),
  /** one step of the healing after a kill */
  heal: () => make(0.22, t => ping(t, 523, 0.05, 0.5) + ping(t, 784, 0.07, 0.4) + ping(t - 0.03, 1046, 0.06, 0.25), 0.34),
  /** menu slabs */
  slab: () => {
    const l = new LP();
    return make(
      0.26,
      t => Math.tanh((l.go(noise(), 1500 * Math.exp(-t * 14) + 200) * Math.exp(-t / 0.05) * 3.4 + ping(t, 74, 0.05, 1.3)) * 1.4),
      0.6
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
