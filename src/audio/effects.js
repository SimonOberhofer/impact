// Everything that is not a gunshot: handling noises, hit feedback, movement, interface.
import { SR, Filter, Soft, burst, fadeOut, knock, loop, make, noise, ping, sound, swish, tone } from './synth.js';

/** notes as [frequency, start], each with the same overtones as [multiple, decay, volume] */
const chord = (len, gain, notes, overtones) => {
  const b = make(len, () => 0);
  for (const [f, at] of notes) for (const [k, d, v] of overtones) tone(b, at, f * k, f * k, 0, d, v * gain);
  return fadeOut(b);
};
/** through the helmet: steel rings, then the bullet is out on the other side. How long it rings, how hard it goes through, how heavy the blow is */
const head = (len, loud, { ring, through, blow }) =>
  sound(
    len,
    loud,
    b => {
      burst(b, 0, 2600, 16000, 0.0018, 2.2, 0, 0.0001);
      // tones and not a knock, which never has the same pitch twice: hit and kill have to be the same steel
      for (const [f, d, v] of [
        [2310, 0.03, 0.8],
        [3480, 0.024, 0.6],
        [5120, 0.014, 0.35]
      ])
        tone(b, 0, f, f, 0, d * ring, v);
      tone(b, 0.004, 2800, 360, 50, 0.022 * ring, 0.6);
      tone(b, 0, 220, 60, 15, 0.08 * ring * ring, blow);
      burst(b, 0.03, 400, 6000, 0.018 * ring, through, 0.4);
      knock(b, 0.03, [[860, 0.02 * ring, 0.3 * through]]);
    },
    1.6
  );

export const EFFECTS = {
  // something swings past
  whoosh: () => sound(0.2, -20, b => swish(b, 0, 0.19, [420, 1400, 650], 1, { peak: 0.55 })),
  whoosh2: () => sound(0.3, -17, b => swish(b, 0, 0.29, [280, 1150, 420], 1, { peak: 0.5, edge: 0.1 })),
  thunk: () =>
    sound(0.16, -24, b => {
      burst(b, 0, 200, 1900, 0.01, 1);
      tone(b, 0, 130, 85, 25, 0.03, 0.7);
    }),
  // hits and kills belong together: a hit is the small version of its kill, and its pitch climbs until it meets it (see predict)
  hit: () =>
    sound(0.1, -18.5, b => {
      burst(b, 0, 1500, 11000, 0.002, 1.3);
      burst(b, 0, 400, 3200, 0.009, 0.8);
      knock(b, 0, [
        [1430, 0.01, 0.5],
        [285, 0.013, 0.7]
      ]);
    }),
  shieldhit: () =>
    make(
      0.14,
      t => noise() * Math.exp(-t / 0.0014) * 0.6 + ping(t, 2535, 0.0125, 0.6) + ping(t, 4056, 0.017, 0.45) + ping(t - 0.0045, 5655, 0.0215, 0.3),
      0.5
    ),
  crit: () => head(0.24, -15.5, { ring: 0.7, through: 0.8, blow: 0.6 }),
  kill: () =>
    sound(
      0.5,
      -14.5,
      b => {
        burst(b, 0, 1500, 14000, 0.003, 1.6);
        burst(b, 0, 280, 4600, 0.024, 1.3, 0.5);
        tone(b, 0, 200, 68, 13, 0.1, 1.4);
        knock(b, 0, [
          [660, 0.05, 0.55],
          [1430, 0.02, 0.6]
        ]);
      },
      1.5
    ),
  critkill: () => head(0.5, -9.5, { ring: 1, through: 2.1, blow: 1.4 }),
  /** the note behind a kill, higher with every kill of a run */
  confirm: () =>
    sound(0.45, -18, b => {
      tone(b, 0, 1320, 1320, 0, 0.12, 0.5);
      tone(b, 0, 2640, 2640, 0, 0.05, 0.1);
    }),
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
  slide: () =>
    sound(0.7, -20.5, b => {
      swish(b, 0, 0.69, [720, 540, 300], 1, { peak: 0.1, edge: 0.03 });
      tone(b, 0, 100, 60, 18, 0.05, 0.4);
    }),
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
  /** one step of the healing after a kill */
  heal: () => make(0.22, t => ping(t, 523, 0.05, 0.5) + ping(t, 784, 0.07, 0.4) + ping(t - 0.03, 1046, 0.06, 0.25), 0.34),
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
  /** a weapon charging: the pitch stays put, strength and pulse grow */
  charge: () =>
    make(
      0.72,
      t => {
        const w = 6.2832 * t,
          k = t / 0.7,
          pulse = 0.775 - 0.225 * Math.cos(w * (14 + 26 * t));
        return (Math.sin(w * 110) * 0.6 + Math.sin(w * 220 + 1.6 * k * Math.sin(w * 110)) * 0.5 + Math.sin(w * 1100) * 0.14 * k) * k * pulse;
      },
      0.8
    ),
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
    })
};
