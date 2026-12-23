// One shot per weapon, keyed by weapon id, plus the three blasts.
import { Soft, make, noise, shot } from './synth.js';

// thump: from, to, how fast it falls, decay, volume. Every weapon has its weight in another band: that is its voice
export const GUNS = {
  // crisp and dry with a short metallic ring from the buffer
  m4: () => shot({ bands: [[190, 900, 0.045, 1], [850, 3200, 0.034, 1.35], [3000, 9000, 0.024, 0.79], [7000, 17000, 0.009, 0.72]], thump: [230, 72, 40, 0.05, 1.25], drive: 1.9, tail: 0.15, tailV: 0.09, act: [0.03, 0.35], metal: [[2050, 0.02, 0.2], [3300, 0.014, 0.16], [2620, 0.03, 0.1, 0.03]], len: 0.75, loud: -10.9 }),
  // light and tight, more bolt than bang
  mp5: () => shot({ bands: [[260, 1100, 0.026, 0.9], [1100, 4000, 0.021, 1.35], [3500, 11000, 0.013, 0.65]], thump: [270, 105, 50, 0.032, 1.1], drive: 1.7, tail: 0.09, tailV: 0.066, act: [0.022, 0.55], metal: [[2900, 0.01, 0.2, 0.02], [1650, 0.014, 0.18, 0.02]], len: 0.45, loud: -13 }),
  // darker and heavier, with the loose rattle of the carrier
  ak: () => shot({ bands: [[150, 700, 0.06, 1.35], [600, 2300, 0.046, 1.45], [2200, 7000, 0.027, 0.72], [6000, 15000, 0.008, 0.58]], thump: [190, 58, 30, 0.07, 1.5], drive: 2.3, tail: 0.18, tailV: 0.102, act: [0.036, 0.6], metal: [[1240, 0.03, 0.24, 0.034], [1880, 0.02, 0.2, 0.036], [860, 0.02, 0.2]], len: 0.85, loud: -11.6 }),
  // a sharp snap that still reads as three separate shots in a burst
  m16: () => shot({ bands: [[220, 1000, 0.03, 0.9], [1000, 4200, 0.026, 1.35], [3800, 11000, 0.019, 0.9], [8000, 18000, 0.008, 0.79]], thump: [250, 80, 46, 0.042, 1.15], drive: 1.9, tail: 0.17, tailV: 0.084, metal: [[2450, 0.016, 0.2], [3900, 0.012, 0.15]], len: 0.75, loud: -11.3 }),
  // a ripping row of dry snaps, almost no weight: at this rate any tail turns into mush
  vector: () => shot({ bands: [[320, 1300, 0.018, 0.85], [1300, 4600, 0.017, 1.3], [4200, 13000, 0.011, 0.8]], thump: [310, 135, 60, 0.022, 0.95], drive: 1.7, tail: 0.06, tailV: 0.05, act: [0.018, 0.4], metal: [[3300, 0.008, 0.18, 0.012], [2150, 0.01, 0.14]], len: 0.34, loud: -14 }),
  // a steady hammer: round and heavy, with the links of the belt ticking behind it
  m249: () => shot({ bands: [[170, 800, 0.05, 1.25], [750, 2800, 0.037, 1.4], [2600, 8000, 0.023, 0.8], [7000, 16000, 0.008, 0.6]], thump: [205, 66, 36, 0.055, 1.4], drive: 2.1, tail: 0.11, tailV: 0.08, act: [0.034, 0.5], metal: [[1520, 0.018, 0.2, 0.03], [2700, 0.012, 0.16, 0.042], [760, 0.02, 0.16]], len: 0.6, loud: -12 }),
  // full-size rifle round: one hard crack with a body under it, and room to ring out
  fal: () => shot({ bands: [[150, 750, 0.075, 1.3], [700, 2700, 0.058, 1.5], [2500, 9000, 0.036, 0.9], [7500, 17000, 0.012, 0.85]], thump: [220, 58, 32, 0.08, 1.5], drive: 2.3, tail: 0.26, tailV: 0.13, act: [0.045, 0.5], metal: [[1740, 0.03, 0.22], [2580, 0.022, 0.16, 0.02]], len: 1.1, loud: -9.9 }),
  // magnum: huge crack, round thump and a ringing frame
  python: () => shot({ bands: [[160, 800, 0.07, 1.25], [750, 2800, 0.055, 1.4], [2600, 8500, 0.036, 0.79], [7000, 17000, 0.011, 0.79]], thump: [215, 56, 28, 0.09, 1.5], drive: 2.2, tail: 0.24, tailV: 0.144, metal: [[2350, 0.035, 0.26], [3720, 0.024, 0.2], [1180, 0.05, 0.14, 0.03]], len: 1.2, loud: -9.4 }),
  // buckshot: a wide slap in the mids, over quickly. No sub bass, or it turns into an explosion
  r870: () => shot({ bands: [[200, 900, 0.07, 1.5], [800, 3000, 0.06, 1.6], [2800, 8500, 0.038, 0.79], [7000, 16000, 0.012, 0.72]], thump: [235, 84, 32, 0.065, 1.15], drive: 2.3, tail: 0.18, tailV: 0.136, cut: 60, metal: [[540, 0.03, 0.3], [1100, 0.02, 0.18]], len: 0.95, loud: -6.7 }),
  // an old rifle: a bright whack over a round boom, no action noise. The lever has its own sound
  lever: () => shot({ bands: [[170, 850, 0.085, 1.25], [800, 3100, 0.062, 1.5], [2900, 9500, 0.034, 0.85], [8000, 17000, 0.011, 0.8]], thump: [250, 62, 26, 0.1, 1.45], drive: 2.1, tail: 0.3, tailV: 0.15, metal: [[1380, 0.05, 0.2], [2070, 0.03, 0.15]], len: 1.3, loud: -9.2 }),
  // the slap of the pump gun cut short, so that five in a second stay five
  aa12: () => shot({ bands: [[230, 1000, 0.05, 1.4], [900, 3300, 0.043, 1.6], [3000, 9000, 0.027, 0.8], [7000, 16000, 0.009, 0.7]], thump: [250, 92, 40, 0.045, 1.15], drive: 2.2, tail: 0.1, tailV: 0.09, cut: 65, act: [0.05, 0.45], metal: [[620, 0.022, 0.26], [1250, 0.015, 0.18, 0.045]], len: 0.6, loud: -8.8 }),
  // whip crack, then the valley answers
  awm: () => shot({ bands: [[130, 700, 0.1, 1.25], [650, 2600, 0.08, 1.3], [2500, 9000, 0.05, 0.86], [8000, 18000, 0.015, 1.01]], thump: [240, 46, 22, 0.15, 1.6], drive: 2.6, tail: 0.42, tailV: 0.192, metal: [[1650, 0.08, 0.2], [2480, 0.05, 0.15]], len: 1.8, loud: -7.7 }),
  // the hollow thump of a short tube
  m79: () => shot({ bands: [[250, 1100, 0.04, 1], [1000, 4500, 0.012, 0.8]], thump: [330, 118, 22, 0.09, 1.7], drive: 1.5, tail: 0.12, tailV: 0.112, cut: 50, metal: [[236, 0.07, 0.5], [472, 0.04, 0.3], [940, 0.02, 0.15]], len: 0.6, loud: -14.4 }),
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
  rpg: () => shot({ bands: [[140, 700, 0.2, 1.1], [600, 2600, 0.14, 1], [2400, 8000, 0.07, 0.58], [6000, 15000, 0.012, 0.65]], rough: 0.9, thump: [150, 55, 12, 0.13, 1.5], drive: 2.1, tail: 0.32, tailV: 0.144, len: 1.4, loud: -10.8 }),

  // blasts
  boom: () => shot({ bands: [[70, 450, 0.28, 1.7], [400, 1800, 0.17, 1.3], [1700, 6500, 0.075, 1.05], [6000, 16000, 0.018, 0.86]], rough: 0.9, thump: [125, 34, 9, 0.3, 1.9], drive: 2.6, tail: 0.5, tailV: 0.192, rubble: [46, 0.08], len: 2.1, loud: -10.2 }),
  frag: () => shot({ bands: [[110, 650, 0.16, 1.5], [600, 2400, 0.1, 1.4], [2300, 8000, 0.055, 0.83], [7000, 17000, 0.015, 0.94]], rough: 0.7, thump: [150, 42, 13, 0.17, 1.7], drive: 2.5, tail: 0.36, tailV: 0.176, metal: [[1900, 0.05, 0.12], [3100, 0.04, 0.1]], rubble: [34, 0.08], len: 1.6, loud: -9.2 }),
  slam: () => shot({ bands: [[60, 380, 0.24, 1.9], [350, 1500, 0.13, 1.4], [1400, 5500, 0.05, 1], [5000, 14000, 0.012, 0.65]], rough: 0.8, thump: [105, 28, 6, 0.42, 2.1], drive: 2.5, tail: 0.5, tailV: 0.192, rubble: [60, 0.1], len: 2.2, loud: -11.4 })
};
