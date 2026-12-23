// Everything that is not a gunshot: handling noises, hit feedback, movement, interface.
import { SR, Filter, Soft, burst, clack, click, fadeOut, knock, loop, make, noise, ping, sound, swish, tone } from './synth.js';

/** notes as [frequency, start], each with the same overtones as [multiple, decay, volume] */
const chord = (len, gain, notes, overtones) => {
  const b = make(len, () => 0);
  for (const [f, at] of notes) for (const [k, d, v] of overtones) tone(b, at, f * k, f * k, 0, d, v * gain);
  return fadeOut(b);
};
const step = size =>
  sound(0.12, -25, b => {
    burst(b, 0, 180, 2800, 0.012, 1.1);
    tone(b, 0, 112 * size, 72 * size, 30, 0.02, 0.5);
  });
/** a bullet hits: dull noise and a knock, `more` adds what the material does by itself */
const impact = (f, d, knocks, more = () => 0) => {
  const l = new Soft();
  return make(0.2, t => l.go(noise(), f) * Math.exp(-t / d) * 2.6 + ping(t, 82, 0.02, knocks) + more(t), 0.4);
};

export const EFFECTS = {
  magout: () => click(-19, 950, 170),
  magin: () => click(-17, 720, 120, 1.1),
  boltback: () => click(-18, 1150),
  boltfwd: () => click(-17, 860, 140, 0.9),
  pump1: () =>
    clack({
      loud: -15.5,
      f: [1300, 1900, 2700],
      k: 130,
      kv: 0.8,
      at: [
        [0, 1],
        [0.02, 0.4]
      ],
      nd: 0.0048,
      len: 0.2
    }),
  pump2: () =>
    clack({
      loud: -15.5,
      f: [1500, 2250, 900],
      k: 115,
      kv: 1.1,
      at: [
        [0, 0.4],
        [0.03, 1.2]
      ],
      nd: 0.004,
      len: 0.2
    }),
  // the lever of the old rifle: a loose double click on the way down, a solid clack on the way up
  lever1: () =>
    clack({
      loud: -16.5,
      f: [1650, 2500, 3400],
      k: 190,
      kv: 0.5,
      at: [
        [0, 0.6],
        [0.045, 1]
      ],
      nd: 0.003,
      len: 0.2
    }),
  lever2: () =>
    clack({
      loud: -15,
      f: [1150, 1820, 2900],
      k: 125,
      kv: 1.1,
      at: [
        [0, 0.3],
        [0.028, 1.2]
      ],
      nd: 0.004,
      len: 0.2
    }),
  shell: () => click(-20, 1000, 180),
  cylopen: () => click(-18, 1400),
  cylclose: () => click(-16.5, 980, 150, 0.9),
  spin: () =>
    make(0.3, t => [0, 0.05, 0.11, 0.18].reduce((s, at, i) => s + ping(t - at, 1900, 0.006, 0.5 - i * 0.1) + ping(t - at, 3100, 0.004, 0.2), 0), 0.3),
  dry: () => click(-22, 1700, 220),
  // sleeves and straps: one soft brush
  cloth: () => sound(0.17, -29, b => swish(b, 0, 0.16, [420, 1100, 600], 1, { peak: 0.4, edge: 0 })),
  // something swings past
  whoosh: () => sound(0.2, -20, b => swish(b, 0, 0.19, [420, 1400, 650], 1, { peak: 0.55 })),
  whoosh2: () => sound(0.3, -17, b => swish(b, 0, 0.29, [280, 1150, 420], 1, { peak: 0.5, edge: 0.1 })),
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
  thunk: () =>
    sound(0.16, -24, b => {
      burst(b, 0, 200, 1900, 0.01, 1);
      tone(b, 0, 130, 85, 25, 0.03, 0.7);
    }),
  hit: () => {
    const l = new Soft();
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
  kill: () =>
    sound(
      0.5,
      -14,
      b => {
        burst(b, 0, 1500, 14000, 0.003, 1.6);
        burst(b, 0, 350, 5000, 0.022, 1.1, 0.7);
        tone(b, 0, 210, 95, 14, 0.08, 1.2);
        knock(b, 0, [
          [880, 0.06, 0.4],
          [1430, 0.014, 0.3]
        ]);
        tone(b, 0.05, 1320, 1320, 0, 0.11, 0.5);
      },
      1.4
    ),
  critkill: () => {
    const l = new Soft();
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
    const l = new Soft(),
      h = new Soft();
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
    sound(0.2, -22, b => {
      burst(b, 0, 300, 3000, 0.008, 0.8);
      knock(b, 0, [
        [620, 0.02, 0.4],
        [170, 0.03, 0.7]
      ]);
    }),
  // a flat hand on the weapon, and the weapon back in the shoulder
  slapm: () =>
    sound(0.16, -20, b => {
      burst(b, 0, 200, 1900, 0.01, 1);
      tone(b, 0, 130, 85, 25, 0.03, 0.7);
    }),
  scopein: () => make(0.16, t => ping(t, 1900, 0.008, 0.4) + ping(t - 0.05, 2500, 0.01, 0.5) + noise() * Math.exp(-t / 0.004) * 0.2, 0.35),
  shieldbreak: () => {
    const l = new Soft();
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
    const l = new Soft();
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
  hurtshield: () => {
    const l = new Soft();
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
  // left foot, right foot
  step0: () => step(1),
  step1: () => step(1.1),
  // what a bullet sounds like on each surface (see surfaceOf in theme.js)
  onstone: () => impact(1900, 0.017, 0.7),
  onmetal: () => impact(2600, 0.012, 0.5, t => ping(t, 1240, 0.045, 0.2) + ping(t, 2090, 0.03, 0.14) + ping(t, 3350, 0.02, 0.08)),
  onwood: () => impact(1500, 0.01, 0.5, t => ping(t, 310, 0.024, 0.8) + ping(t, 540, 0.014, 0.4)),
  onsoft: () => impact(900, 0.022, 0.9),
  onglass: () => impact(3000, 0.008, 0.3, t => ping(t, 2650, 0.035, 0.18) + ping(t, 4100, 0.025, 0.12)),
  onwater: () => impact(1300, 0.03, 0.3, t => ping(t, 380 + 900 * t, 0.035, 0.45)),
  jump: () => {
    const l = new Soft(),
      l2 = new Soft();
    return make(
      0.16,
      t => {
        const f = 700 - 2500 * t,
          x = l.go(noise(), f);
        return (x - l2.go(x, f * 0.35)) * Math.sin((Math.PI * t) / 0.16) * 3;
      },
      0.5
    );
  },
  jump2: () => {
    const l = new Soft();
    return make(0.32, t => l.go(noise(), 700 + 2600 * Math.exp(-t * 12)) * Math.exp(-t / 0.07) * 2 + ping(t, 210 + 260 * t, 0.09, 0.35), 0.55);
  },
  land: () =>
    sound(0.26, -21, b => {
      burst(b, 0, 160, 2600, 0.02, 1.3);
      tone(b, 0, 110, 50, 20, 0.055, 1);
    }),
  slide: () =>
    sound(0.7, -20.5, b => {
      swish(b, 0, 0.69, [720, 540, 300], 1, { peak: 0.1, edge: 0.03 });
      tone(b, 0, 100, 60, 18, 0.05, 0.4);
    }),
  zip: () => sound(2.4, -23, b => swish(b, 0, 2.38, [350, 900, 1000, 950, 450], 1, { peak: 0.3, edge: 0.05 })),
  pad: () =>
    sound(
      0.7,
      -18.5,
      b => {
        burst(b, 0, 400, 12000, 0.006, 1.2);
        burst(b, 0, 600, 6500, 0.05, 0.6, 0.6);
        tone(b, 0, 90, 560, 3.2, 0.2, 1.2);
        tone(b, 0, 270, 1680, 3.2, 0.12, 0.35);
      },
      1.3
    ),
  throw: () => sound(0.24, -18.5, b => swish(b, 0.02, 0.2, [380, 1350, 700], 1, { peak: 0.6 })),
  bounce: () => make(0.12, t => ping(t, 720, 0.02, 0.8) + ping(t, 1300, 0.015, 0.5) + noise() * Math.exp(-t / 0.004) * 0.4, 0.5),
  fuse: () => make(0.12, t => ping(t, 1760, 0.03, 0.7), 0.35),
  punch: () =>
    sound(
      0.4,
      -13,
      b => {
        burst(b, 0, 1200, 12000, 0.005, 1.5);
        burst(b, 0, 250, 3800, 0.024, 1.8, 0.6);
        tone(b, 0, 150, 55, 14, 0.085, 1.5);
        knock(b, 0, [
          [390, 0.028, 0.5],
          [820, 0.012, 0.5]
        ]);
      },
      1.7
    ),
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
  slab: () =>
    sound(
      0.26,
      -20,
      b => {
        burst(b, 0, 180, 3800, 0.012, 1.1, 0.3);
        tone(b, 0, 88, 66, 20, 0.05, 0.9);
        knock(b, 0, [
          [210, 0.03, 0.5],
          [370, 0.018, 0.45],
          [890, 0.009, 0.3]
        ]);
      },
      1.3
    ),
  superup: () =>
    make(
      1.0,
      t => {
        const k = Math.min(1, t / 0.8),
          w = 6.2832 * (110 * t + 160 * t * t),
          growl = Math.sin(6.2832 * 29 * t);
        return (
          Math.tanh((Math.sin(w) + 0.6 * Math.sin(w * 1.5) + 0.35 * k * Math.sin(w * 3 + 1.6 * growl) + 0.2 * k * growl * Math.sin(w * 4.5)) * k) *
          (t > 0.9 ? (1 - t) / 0.1 : 1)
        );
      },
      0.5
    ),
  charge: () =>
    make(
      0.72,
      t => {
        const k = t / 0.7;
        return (
          (Math.sin(6.2832 * (120 * t + 330 * t * t)) * 0.7 + Math.sin(6.2832 * (243 * t + 660 * t * t)) * 0.35) *
          k *
          k *
          (1 + 0.3 * Math.sin(t * 120))
        );
      },
      0.5
    ),
  pickup: () => make(0.35, t => ping(t, 660, 0.06, 0.6) + ping(t - 0.06, 990, 0.12, 0.6), 0.4),
  heavy: () =>
    chord(
      1.3,
      0.5,
      [
        [196, 0],
        [294, 0.11],
        [392, 0.22],
        [588, 0.33]
      ],
      [
        [1, 0.35, 0.4],
        [2.01, 0.15, 0.16]
      ]
    ),
  medal: () =>
    chord(
      0.9,
      0.32,
      [
        [784, 0],
        [1175, 0.055],
        [1568, 0.11]
      ],
      [
        [1, 0.24, 0.38],
        [3, 0.05, 0.1]
      ]
    ),
  start: () =>
    chord(
      1.6,
      0.7,
      [
        [98, 0],
        [147, 0],
        [196, 0],
        [294, 0.22],
        [392, 0.22]
      ],
      [
        [1, 0.6, 0.32],
        [2, 0.3, 0.14]
      ]
    ),
  beep: () => make(0.14, t => ping(t, 587, 0.06, 0.7), 0.4),
  win: () =>
    chord(
      3,
      0.6,
      [
        [196, 0],
        [247, 0.14],
        [294, 0.28],
        [392, 0.42],
        [494, 0.42],
        [588, 0.42]
      ],
      [
        [1, 0.9, 0.26],
        [2, 0.5, 0.1]
      ]
    ),
  lose: () =>
    chord(
      3,
      0.6,
      [
        [196, 0],
        [233, 0],
        [174, 0.4],
        [220, 0.4],
        [147, 0.8],
        [175, 0.8]
      ],
      [
        [1, 0.9, 0.26],
        [2, 0.4, 0.08]
      ]
    ),
  ui: () => make(0.05, t => ping(t, 1100, 0.012, 0.6), 0.22),
  uiok: () => make(0.2, t => ping(t, 740, 0.03, 0.5) + ping(t - 0.045, 1110, 0.06, 0.5), 0.3),
  heart: () => make(0.4, t => ping(t, 58, 0.06, 1.2) + ping(t - 0.16, 52, 0.07, 0.9), 0.8),
  // far wind that comes and goes. It runs all the time, so it sings low and leaves pauses instead of hissing along
  // open wind that comes and goes. It runs all the time, so it stays far behind everything else and leaves pauses
  wind: () =>
    loop(10, b => {
      const w = 6.2832 / 10, // everything that moves repeats with the loop
        cut = new Filter(160, 0.6),
        low = new Filter(700, 0.5),
        leaves = new Filter(2600, 0.6);
      for (let i = 0; i < b.length; i++) {
        const t = i / SR,
          gust = Math.pow(0.5 + 0.3 * Math.sin(w * 2 * t) + 0.2 * Math.sin(w * 5 * t + 1), 1.7);
        if (i % 64 === 0) low.tune(420 + 900 * gust);
        const n = noise();
        cut.go(low.go(n));
        leaves.go(n);
        b[i] = (cut.high * (0.1 + gust) + leaves.band * 0.09 * gust * gust) * 0.16;
      }
    }),
  // a bullet passing close by: a breath of air
  flyby: () => sound(0.2, -27, b => swish(b, 0, 0.19, [1500, 900, 420], 1, { peak: 0.25, edge: 0.03 })),
  // the knife: air along a thin edge, steel out of its sheath, a dull hit through cloth, steel on something hard
  slash: () => sound(0.17, -19.5, b => swish(b, 0, 0.16, [800, 2600, 1300], 1, { peak: 0.45, edge: 0.14 })),
  unsheath: () =>
    sound(0.3, -24, b => {
      swish(b, 0, 0.13, [1800, 4200], 0.7, { peak: 0.8, edge: 0.2 });
      knock(b, 0.11, [
        [3150, 0.03, 0.3],
        [4720, 0.022, 0.16]
      ]);
    }),
  stab: () =>
    sound(0.2, -15, b => {
      burst(b, 0, 250, 6500, 0.009, 1.2);
      burst(b, 0.004, 200, 1800, 0.028, 1);
      tone(b, 0, 170, 75, 30, 0.035, 0.8);
    }),
  clang: () =>
    sound(0.26, -19, b => {
      burst(b, 0, 900, 9000, 0.004, 1.2);
      knock(b, 0, [
        [2350, 0.035, 0.4],
        [3870, 0.028, 0.25],
        [420, 0.014, 0.4]
      ]);
    })
};
