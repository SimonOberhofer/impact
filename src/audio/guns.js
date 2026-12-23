// One shot per weapon, keyed by weapon id, plus the three blasts.
import { SR, among, burst, grit, shot, sound, tone } from './synth.js';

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
  // magnum: huge crack, round thump and a ringing frame
  python: () => shot({ bands: [[160, 800, 0.07, 1.25], [750, 2800, 0.055, 1.4], [2600, 8500, 0.036, 0.79], [7000, 17000, 0.011, 0.79]], thump: [215, 56, 28, 0.09, 1.5], drive: 2.2, tail: 0.24, tailV: 0.144, metal: [[2350, 0.035, 0.26], [3720, 0.024, 0.2], [1180, 0.05, 0.14, 0.03]], len: 1.2, loud: -9.4 }),
  // buckshot: a wide slap in the mids, over quickly. No sub bass, or it turns into an explosion
  r870: () => shot({ bands: [[200, 900, 0.07, 1.5], [800, 3000, 0.06, 1.6], [2800, 8500, 0.038, 0.79], [7000, 16000, 0.012, 0.72]], thump: [235, 84, 32, 0.065, 1.15], drive: 2.3, tail: 0.18, tailV: 0.136, cut: 60, metal: [[540, 0.03, 0.3], [1100, 0.02, 0.18]], len: 0.95, loud: -6.7 }),
  // whip crack, then the valley answers
  awm: () => shot({ bands: [[130, 700, 0.1, 1.25], [650, 2600, 0.08, 1.3], [2500, 9000, 0.05, 0.86], [8000, 18000, 0.015, 1.01]], thump: [240, 46, 22, 0.15, 1.6], drive: 2.6, tail: 0.42, tailV: 0.192, metal: [[1650, 0.08, 0.2], [2480, 0.05, 0.15]], len: 1.8, loud: -7.7 }),
  // the hollow thump of a short tube
  m79: () => shot({ bands: [[250, 1100, 0.04, 1], [1000, 4500, 0.012, 0.8]], thump: [330, 118, 22, 0.09, 1.7], drive: 1.5, tail: 0.12, tailV: 0.112, cut: 50, metal: [[236, 0.07, 0.5], [472, 0.04, 0.3], [940, 0.02, 0.15]], len: 0.6, loud: -14.4 }),
  fusion: () => shot({ bands: [[250, 1100, 0.07, 0.8], [1000, 4000, 0.05, 0.9], [3500, 11000, 0.026, 0.65]], thump: [320, 58, 18, 0.13, 1.2], drive: 1.9, tail: 0.26, tailV: 0.144, zap: [3400, 130, 14, 0.15, 1.1], len: 1.3, loud: -7.6 }),
  // one tick of the beam. Ticks overlap into a steady tearing hum with sparks in it, so attack and release are soft
  beam: () =>
    sound(0.24, -20.5, b => {
      const sparks = new Float32Array(b.length),
        w = 6.2832 / SR;
      grit(sparks, 0.02, 0.17, 9, 2200, 7500, 0.0025, 1.3);
      for (let i = 0; i < b.length; i++) {
        const t = i / SR,
          x = i * w,
          a = Math.min(1, t / 0.02) * Math.min(1, (0.24 - t) / 0.13),
          growl = Math.sin(x * 46);
        const saw = Math.sin(x * 92) + 0.55 * Math.sin(x * 184 + 0.6) + 0.5 * Math.sin(x * 368 + growl) + 0.4 * Math.sin(x * 736 + 2.4 * growl) + 0.34 * Math.sin(x * 1472 + 3 * growl) + 0.2 * Math.sin(x * 2944 + 5 * growl);
        b[i] = Math.tanh((saw * 0.9 + sparks[i]) * 1.5) * a;
      }
    }),
  rpg: () => shot({ bands: [[140, 700, 0.2, 1.1], [600, 2600, 0.14, 1], [2400, 8000, 0.07, 0.58], [6000, 15000, 0.012, 0.65]], rough: 0.9, thump: [150, 55, 12, 0.13, 1.5], drive: 2.1, tail: 0.32, tailV: 0.144, len: 1.4, loud: -10.8 }),

  // blasts
  boom: () => shot({ bands: [[70, 450, 0.28, 1.7], [400, 1800, 0.17, 1.3], [1700, 6500, 0.075, 1.05], [6000, 16000, 0.018, 0.86]], rough: 0.9, thump: [125, 34, 9, 0.3, 1.9], drive: 2.6, tail: 0.5, tailV: 0.192, rubble: [46, 0.08], len: 2.1, loud: -10.2 }),
  frag: () => shot({ bands: [[110, 650, 0.16, 1.5], [600, 2400, 0.1, 1.4], [2300, 8000, 0.055, 0.83], [7000, 17000, 0.015, 0.94]], rough: 0.7, thump: [150, 42, 13, 0.17, 1.7], drive: 2.5, tail: 0.36, tailV: 0.176, metal: [[1900, 0.05, 0.12], [3100, 0.04, 0.1]], rubble: [34, 0.08], len: 1.6, loud: -9.2 }),
  slam: () => shot({ bands: [[60, 380, 0.24, 1.9], [350, 1500, 0.13, 1.4], [1400, 5500, 0.05, 1], [5000, 14000, 0.012, 0.65]], rough: 0.8, thump: [105, 28, 6, 0.42, 2.1], drive: 2.5, tail: 0.5, tailV: 0.192, rubble: [60, 0.1], len: 2.2, loud: -11.4 }),

  // a bullet passing close by: a snap and a tone that drops as it goes away
  flyby: () =>
    sound(0.2, -18.5, b => {
      const f = among(2100, 2700);
      burst(b, 0, 1800, 14000, 0.0025, 2.4);
      burst(b, 0.002, 1500, 7000, 0.022, 0.5, 0.6);
      tone(b, 0.003, f, f * 0.45, 24, 0.03, 0.34);
      tone(b, 0.003, f * 1.51, f * 0.68, 24, 0.02, 0.18);
    })
};
