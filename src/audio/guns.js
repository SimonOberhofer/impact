// One shot per weapon, keyed by weapon id, plus the three blasts. Real weapons are recordings, the rest is synthesised.
// The recordings are in the public domain (CC0): The Free Firearm Sound Library (Ben Jaszczak and others) and the firecrackers
// by rubberduck, both from opengameart.org, and the .357 Magnum from BigSoundBank.
import DATA from './shots.bake.js';
import { reader } from './recorded.js';
import { SR, Soft, make, noise, shot } from './synth.js';

/** weapon: [seconds, peak], and what was recorded: most have more of their own bass and the low end of a firecracker under them. After a change: node recordings.mjs <folder with the recordings> */
export const SHOTS = {
  m4: [0.5, 0.77], // AR-15
  m16: [0.45, 0.76], // AR-15, a little faster
  ak: [0.6, 0.79], // AK-47
  fal: [0.8, 0.80], // Mosin-Nagant
  m249: [0.5, 0.75], // SKS, slower
  mp5: [0.35, 0.72], // Carl Gustaf m/45
  vector: [0.3, 0.66], // Colt 1911
  python: [0.9, 0.80], // .357 Magnum
  r870: [0.75, 0.79], // Mossberg pump gun
  lever: [0.85, 0.81], // Model 1894
  aa12: [0.55, 0.79], // Benelli Nova
  awm: [1.2, 0.81], // Tikka hunting rifle, slower
  m79: [0.5, 0.57], // firecracker, slower
  rpg: [1.1, 0.76] // firecracker, slower
};
export const samplesOf = id => Math.round(SHOTS[id][0] * SR);
const read = reader(DATA, Object.keys(SHOTS), samplesOf);

export const GUNS = {
  // thump: from, to, how fast it falls, decay, volume
  fusion: () => shot({ bands: [[250, 1100, 0.07, 0.8], [1000, 4000, 0.05, 0.9], [3500, 11000, 0.026, 0.65]], thump: [320, 58, 18, 0.13, 1.2], drive: 1.9, tail: 0.26, tailV: 0.144, zap: [3400, 130, 14, 0.15, 1.1], len: 1.3, loud: -7.6 }),
  // one tick of the beam. Ticks overlap into a steady tearing hum, so attack and release are soft
  beam: () => {
    const l = new Soft();
    return make(
      0.24,
      t => {
        const a = Math.min(1, t / 0.02) * Math.min(1, (0.24 - t) / 0.13),
          w = 6.2832 * t;
        const saw = Math.sin(w * 92) + 0.55 * Math.sin(w * 184 + 0.6) + 0.4 * Math.sin(w * 368) + 0.22 * Math.sin(w * 1104 + 2 * Math.sin(w * 46));
        return Math.tanh((saw * 0.8 + l.go(noise(), 3800) * 1.7 * (0.6 + 0.4 * Math.sin(w * 46))) * 1.3) * a;
      },
      0.36
    );
  },

  // blasts
  boom: () => shot({ bands: [[70, 450, 0.28, 1.7], [400, 1800, 0.17, 1.3], [1700, 6500, 0.075, 1.05], [6000, 16000, 0.018, 0.86]], rough: 0.9, thump: [125, 34, 9, 0.3, 1.9], drive: 2.6, tail: 0.5, tailV: 0.192, rubble: [46, 0.08], len: 2.1, loud: -10.2 }),
  frag: () => shot({ bands: [[110, 650, 0.16, 1.5], [600, 2400, 0.1, 1.4], [2300, 8000, 0.055, 0.83], [7000, 17000, 0.015, 0.94]], rough: 0.7, thump: [150, 42, 13, 0.17, 1.7], drive: 2.5, tail: 0.36, tailV: 0.176, metal: [[1900, 0.05, 0.12], [3100, 0.04, 0.1]], rubble: [34, 0.08], len: 1.6, loud: -9.2 }),
  slam: () => shot({ bands: [[60, 380, 0.24, 1.9], [350, 1500, 0.13, 1.4], [1400, 5500, 0.05, 1], [5000, 14000, 0.012, 0.65]], rough: 0.8, thump: [105, 28, 6, 0.42, 2.1], drive: 2.5, tail: 0.5, tailV: 0.192, rubble: [60, 0.1], len: 2.2, loud: -11.4 })
};
for (const id in SHOTS) GUNS[id] = () => read(id).map(v => v * SHOTS[id][1]);
