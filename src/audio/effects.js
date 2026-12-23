// Everything that is not a gunshot: handling noises, hit feedback, movement, interface.
import { SR, Filter, air, clack, fadeOut, grit, knock, loop, make, noise, ping, sound, tick, tone } from './synth.js';

/** notes as [frequency, start], each with the same overtones as [multiple, decay, volume] */
const chord = (len, gain, notes, overtones) => {
  const b = make(len, () => 0);
  for (const [f, at] of notes) for (const [k, d, v] of overtones) tone(b, at, f * k, f * k, 0, d, v * gain);
  return fadeOut(b);
};
const step = size =>
  sound(0.15, -25, b => {
    tick(b, 0, 300, 2600, 0.003, 0.8);
    tone(b, 0, 125 * size, 75 * size, 30, 0.022, 0.55);
    knock(b, 0, [
      [215 * size, 0.018, 0.55],
      [400 * size, 0.011, 0.35]
    ]);
    tick(b, 0.036, 400, 2200, 0.003, 0.35);
    knock(b, 0.036, [[290 * size, 0.012, 0.4]]);
    grit(b, 0.01, 0.08, 6, 1300, 3200, 0.004, 0.14);
  });

export const EFFECTS = {
  magout: () =>
    clack({
      loud: -18,
      f: [1700, 2600, 940],
      at: [
        [0, 1],
        [0.045, 0.5]
      ],
      len: 0.18
    }),
  magin: () =>
    clack({
      loud: -17,
      f: [1250, 2100, 3200],
      k: 120,
      kv: 1.1,
      at: [
        [0, 0.5],
        [0.035, 1.2]
      ],
      len: 0.22
    }),
  boltback: () =>
    clack({
      loud: -17,
      f: [2300, 3100, 1500],
      at: [
        [0, 0.8],
        [0.03, 0.5],
        [0.06, 0.9]
      ],
      len: 0.2
    }),
  boltfwd: () => clack({ loud: -17, f: [1900, 2800, 1100], k: 140, kv: 0.9, at: [[0, 1.2]], len: 0.16 }),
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
  shell: () =>
    clack({
      loud: -20,
      f: [2100, 1400],
      k: 180,
      at: [
        [0, 0.6],
        [0.05, 1]
      ],
      len: 0.16
    }),
  cylopen: () =>
    clack({
      loud: -17,
      f: [2600, 3900, 1700],
      at: [
        [0, 1],
        [0.07, 0.3]
      ],
      d: 0.03,
      len: 0.22
    }),
  cylclose: () => clack({ loud: -15, f: [1800, 3000, 1200], k: 150, kv: 1, at: [[0, 1.3]], d: 0.03, len: 0.2 }),
  spin: () =>
    clack({
      loud: -23,
      f: [3200, 4100],
      k: 300,
      kv: 0.1,
      at: [0, 0.03, 0.062, 0.1, 0.145, 0.2, 0.27].map((t, i) => [t, 0.7 - i * 0.08]),
      nd: 0.0012,
      len: 0.34
    }),
  dry: () => clack({ loud: -22, f: [2800, 1900], k: 220, len: 0.09 }),
  // a glove closes around the weapon
  grab: () =>
    sound(0.12, -25, b => {
      knock(b, 0, [
        [290, 0.014, 0.8],
        [610, 0.008, 0.4],
        [1150, 0.005, 0.2]
      ]);
      grit(b, 0.004, 0.06, 5, 700, 1900, 0.003, 0.25);
    }),
  // sleeves and straps: a soft low brush, felt more than noticed
  cloth: () =>
    sound(0.2, -29, b => {
      air(b, 0, 0.19, [260, 620, 340], 1, { q: 1, peak: 0.35 });
      grit(b, 0.01, 0.13, 9, 500, 1500, 0.004, 0.2);
    }),
  // something swings past: a low breath of air with a pitch, no hiss
  whoosh: () => sound(0.26, -22, b => air(b, 0, 0.25, [230, 640, 300], 1, { q: 2.4, peak: 0.55 })),
  whoosh2: () =>
    sound(0.4, -19, b => {
      air(b, 0, 0.38, [150, 520, 190], 1, { q: 2.2, peak: 0.5 });
      air(b, 0.05, 0.28, [420, 1050, 480], 0.3, { q: 3, peak: 0.45 });
    }),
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
  thunk: () => clack({ loud: -22, f: [420, 760], k: 80, kv: 1.2, nd: 0.0048, hp: 500, len: 0.2 }),
  // short and dry, it comes many times a second
  hit: () =>
    sound(
      0.12,
      -17.5,
      b => {
        tick(b, 0, 900, 7000, 0.002, 1.1);
        tick(b, 0, 200, 1700, 0.007, 0.8);
        tone(b, 0, 230, 215, 30, 0.018, 0.7);
        knock(b, 0, [
          [1480, 0.013, 0.85],
          [2260, 0.008, 0.45]
        ]);
      },
      1.2
    ),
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
        tick(b, 0, 900, 6500, 0.003, 1.3);
        tone(b, 0, 210, 95, 14, 0.09, 1.3);
        knock(b, 0, [
          [540, 0.03, 0.55],
          [880, 0.06, 0.42],
          [1430, 0.014, 0.3]
        ]);
        tone(b, 0.05, 1320, 1320, 0, 0.11, 0.5);
      },
      1.4
    ),
  critkill: () =>
    sound(
      0.8,
      -13,
      b => {
        tick(b, 0, 1200, 8000, 0.003, 1.6);
        tone(b, 0, 190, 70, 11, 0.11, 1.4);
        knock(b, 0, [
          [620, 0.035, 0.6],
          [1180, 0.02, 0.4],
          [2650, 0.06, 0.45]
        ]);
        grit(b, 0.01, 0.2, 14, 1500, 3600, 0.014, 0.28, 1.5);
        tone(b, 0.04, 1760, 1760, 0, 0.16, 0.45);
        tone(b, 0.08, 2640, 2640, 0, 0.2, 0.34);
      },
      1.3
    ),
  crunch: () =>
    sound(
      0.34,
      -17,
      b => {
        for (const [at, v] of [
          [0, 1],
          [0.013, 0.7],
          [0.031, 0.85],
          [0.052, 0.5],
          [0.08, 0.32]
        ]) {
          tick(b, at, 500, 2800, 0.003, v * 1.5);
          knock(
            b,
            at,
            [
              [430 + at * 3000, 0.012, 0.7],
              [910 + at * 5000, 0.007, 0.45]
            ],
            v
          );
        }
        tone(b, 0, 128, 62, 12, 0.08, 1.4);
      },
      1.5
    ),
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
      loud: -20.5,
      f: [900, 1500, 2300],
      k: 170,
      kv: 0.8,
      at: [
        [0, 1],
        [0.09, 0.5],
        [0.15, 0.25]
      ],
      nd: 0.0032,
      len: 0.3
    }),
  slapm: () => clack({ loud: -18.5, f: [700, 1300], k: 105, kv: 1, nd: 0.0056, hp: 700, len: 0.18 }),
  scopein: () => make(0.16, t => ping(t, 1900, 0.008, 0.4) + ping(t - 0.05, 2500, 0.01, 0.5) + noise() * Math.exp(-t / 0.004) * 0.2, 0.35),
  // a pane bursts: one hard crack, then splinters that each ring for themselves
  shieldbreak: () =>
    sound(
      0.6,
      -14.5,
      b => {
        tick(b, 0, 1200, 7000, 0.003, 1.6);
        tone(b, 0, 330, 110, 12, 0.1, 0.9);
        knock(b, 0, [
          [1240, 0.03, 0.5],
          [2450, 0.05, 0.35],
          [3100, 0.05, 0.25]
        ]);
        grit(b, 0.008, 0.34, 26, 1700, 4800, 0.03, 0.4, 1.7);
      },
      1.1
    ),
  shieldup: () =>
    make(
      0.9,
      t =>
        Math.sin(6.2832 * (260 * t + 330 * t * t)) * Math.sin((Math.PI * t) / 0.9) * 0.5 +
        Math.sin(6.2832 * (520 * t + 660 * t * t)) * Math.sin((Math.PI * t) / 0.9) * 0.22,
      0.3
    ),
  /** a round into the vest: slap, thud, a short groan of the plates */
  hurt: () =>
    sound(
      0.26,
      -14,
      b => {
        tick(b, 0, 400, 4200, 0.004, 1.6);
        tone(b, 0, 165, 62, 16, 0.07, 1.7);
        knock(b, 0, [
          [250, 0.04, 0.7],
          [410, 0.025, 0.65],
          [930, 0.01, 0.4]
        ]);
        air(b, 0, 0.12, [700, 260], 0.5, { q: 1.2, peak: 0.08 });
      },
      1.6
    ),
  /** the same on the shield: glassy and higher */
  hurtshield: () =>
    sound(
      0.24,
      -14.5,
      b => {
        tick(b, 0, 900, 6500, 0.003, 1.5);
        tone(b, 0, 185, 85, 16, 0.055, 1.3);
        knock(b, 0, [
          [1240, 0.034, 0.55],
          [1870, 0.026, 0.42],
          [2790, 0.016, 0.25]
        ]);
      },
      1.5
    ),
  // heel, then toe, and a little grit under the sole
  step0: () => step(1),
  step1: () => step(1.12),
  // a round into stone or plaster: a hard tap and crumbs
  chip: () =>
    sound(0.2, -21, b => {
      tick(b, 0, 700, 5000, 0.002, 1.3);
      knock(b, 0, [
        [480, 0.012, 0.7],
        [1050, 0.008, 0.6],
        [1900, 0.006, 0.35]
      ]);
      grit(b, 0.015, 0.14, 7, 900, 3000, 0.005, 0.35, 1.4);
    }),
  // the same into metal
  clang: () =>
    sound(0.4, -20, b => {
      tick(b, 0, 1000, 6000, 0.002, 1.2);
      knock(b, 0, [
        [620, 0.05, 0.5],
        [1490, 0.07, 0.45],
        [2380, 0.05, 0.3],
        [3570, 0.03, 0.16]
      ]);
    }),
  jump: () =>
    sound(0.16, -25, b => {
      tone(b, 0, 150, 90, 25, 0.03, 0.5);
      knock(b, 0, [[330, 0.012, 0.4]]);
      air(b, 0, 0.15, [240, 520], 0.5, { q: 1.4, peak: 0.25 });
    }),
  // a push of compressed air underfoot
  jump2: () =>
    sound(
      0.34,
      -18.5,
      b => {
        tick(b, 0, 300, 2400, 0.004, 0.8);
        tone(b, 0, 120, 310, 9, 0.075, 1.1);
        air(b, 0, 0.3, [760, 420, 210], 1.1, { q: 1.6, peak: 0.12 });
      },
      1.2
    ),
  land: () =>
    sound(
      0.26,
      -21,
      b => {
        for (const [at, v] of [
          [0, 1],
          [0.027, 0.6]
        ]) {
          tick(b, at, 250, 2000, 0.004, v * 0.8);
          tone(b, at, 105, 48, 20, 0.055, v);
          knock(
            b,
            at,
            [
              [175, 0.03, 0.6],
              [310, 0.02, 0.4],
              [560, 0.01, 0.25]
            ],
            v
          );
        }
        grit(b, 0.03, 0.11, 6, 900, 2300, 0.005, 0.16);
      },
      1.2
    ),
  // boots and gear dragged over the ground: gravel and a low rub
  slide: () =>
    sound(0.75, -19.5, b => {
      tone(b, 0, 120, 60, 18, 0.05, 0.8);
      air(b, 0, 0.74, [420, 330, 210], 0.9, { q: 0.9, peak: 0.1 });
      grit(b, 0, 0.66, 95, 320, 1700, 0.006, 0.34, 1.3);
    }),
  // wheels on a steel rope: a rising whirr with a rattle
  zip: () =>
    sound(2.4, -23, b => {
      let turn = 0;
      for (let i = 0; i < b.length; i++) {
        const t = i / SR,
          f = Math.min(1, t * 2.5),
          a = Math.min(1, t * 25) * Math.min(1, (2.4 - t) * 4) * (0.5 + 0.5 * f);
        turn += (6.2832 * (62 + 46 * f + 2 * Math.sin(t * 17))) / SR;
        const beat = 0.6 + 0.4 * Math.sin(turn / 4);
        b[i] =
          a *
          (Math.sin(turn) * 0.6 +
            Math.sin(turn * 3) * 0.4 * beat +
            Math.sin(turn * 5.02 + Math.sin(turn / 4)) * 0.3 * beat +
            Math.sin(turn * 9.05 + 2 * Math.sin(turn / 2)) * 0.14);
      }
      for (let t = 0.03; t < 2.1; t += 0.085 - 0.035 * Math.min(1, t * 2.5))
        knock(
          b,
          t,
          [
            [760, 0.012, 0.35],
            [1580, 0.008, 0.22],
            [2350, 0.005, 0.12]
          ],
          0.5 + 0.5 * Math.min(1, t * 2)
        );
      air(b, 0, 2.38, [260, 520, 560, 540, 300], 0.4, { q: 1.4, peak: 0.3 });
    }),
  pad: () =>
    sound(
      0.7,
      -19.5,
      b => {
        tick(b, 0, 300, 3000, 0.005, 1);
        tone(b, 0, 90, 560, 3.2, 0.2, 1.2);
        tone(b, 0, 180, 1120, 3.2, 0.12, 0.35);
        air(b, 0, 0.5, [240, 900, 700], 0.7, { q: 2, peak: 0.2 });
      },
      1.2
    ),
  throw: () =>
    sound(0.26, -20.5, b => {
      air(b, 0, 0.24, [210, 760, 420], 1, { q: 2, peak: 0.6 });
      grit(b, 0, 0.1, 5, 500, 1400, 0.004, 0.18);
    }),
  bounce: () =>
    sound(0.16, -18.5, b => {
      tick(b, 0, 800, 5000, 0.002, 0.7);
      knock(b, 0, [
        [720, 0.022, 0.8],
        [1300, 0.016, 0.5],
        [2240, 0.01, 0.25]
      ]);
    }),
  fuse: () => make(0.12, t => ping(t, 1760, 0.03, 0.7), 0.35),
  punch: () =>
    sound(
      0.4,
      -13,
      b => {
        tick(b, 0, 300, 4500, 0.005, 2);
        tone(b, 0, 150, 55, 14, 0.1, 1.8);
        knock(b, 0, [
          [230, 0.045, 0.9],
          [390, 0.028, 0.7],
          [820, 0.012, 0.5]
        ]);
        grit(b, 0.01, 0.09, 8, 500, 1800, 0.006, 0.4);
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
      -20.5,
      b => {
        tick(b, 0, 200, 1500, 0.006, 0.9);
        tone(b, 0, 88, 66, 20, 0.055, 1);
        knock(b, 0, [
          [210, 0.03, 0.6],
          [370, 0.018, 0.45],
          [690, 0.009, 0.25]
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
  wind: () =>
    loop(12, b => {
      const w = 6.2832 / 12, // everything that moves repeats with the loop
        low = new Filter(150, 0.7),
        sing = new Filter(240, 5),
        high = new Filter(430, 7),
        end = new Filter(700, 0.7);
      for (let i = 0; i < b.length; i++) {
        const t = i / SR,
          gust = Math.pow(0.5 + 0.3 * Math.sin(w * 2 * t) + 0.2 * Math.sin(w * 5 * t + 1), 1.6);
        if (i % 64 === 0) {
          sing.tune(235 + 60 * Math.sin(w * 3 * t + 0.7));
          high.tune(430 + 120 * Math.sin(w * 2 * t - 0.4));
        }
        const n = noise();
        sing.go(n);
        high.go(n);
        b[i] = end.go(low.go(n) * 0.5 + sing.band * gust + high.band * 0.4 * gust * gust);
      }
    })
};
