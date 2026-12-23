// One shot per weapon, keyed by weapon id, plus the three blasts.
import { shot, make, noise, LP } from './synth.js';

export const GUNS = {
  // crisp and dry with a short metallic ring from the buffer
  m4: () => shot({ hi: 9500, lo: 900, sweep: 42, body: 0.04, f0: 230, f1: 64, drop: 36, thump: 0.075, thumpV: 1.35, drive: 2.1, tail: 0.2, tailV: 0.4, crack: 2.1, act: [0.03, 0.35], metal: [[2050, 0.02, 0.22], [3300, 0.014, 0.16], [2620, 0.03, 0.1, 0.03]], len: 0.75, loud: 0.42 }),
  // light and tight, more bolt than bang
  mp5: () => shot({ hi: 7200, lo: 1100, sweep: 60, body: 0.026, f0: 270, f1: 95, drop: 48, thump: 0.045, thumpV: 1.05, drive: 1.8, tail: 0.1, tailV: 0.26, crack: 1.3, act: [0.022, 0.5], metal: [[2900, 0.01, 0.2, 0.02], [1650, 0.014, 0.18, 0.02]], len: 0.45, loud: 0.34 }),
  // darker and heavier, with the loose rattle of the carrier
  ak: () => shot({ hi: 6800, lo: 620, sweep: 30, body: 0.058, f0: 190, f1: 52, drop: 28, thump: 0.11, thumpV: 1.6, drive: 2.5, tail: 0.24, tailV: 0.48, crack: 1.8, act: [0.036, 0.6], metal: [[1240, 0.03, 0.24, 0.034], [1880, 0.02, 0.2, 0.036], [860, 0.02, 0.2]], len: 0.85, loud: 0.47 }),
  // a sharp snap that still reads as three separate shots in a burst
  m16: () => shot({ hi: 11000, lo: 1100, sweep: 54, body: 0.03, f0: 250, f1: 72, drop: 44, thump: 0.055, thumpV: 1.2, drive: 2, tail: 0.24, tailV: 0.42, crack: 2.5, metal: [[2450, 0.016, 0.2], [3900, 0.012, 0.14]], len: 0.75, loud: 0.4 }),
  // magnum: huge crack, round thump and a ringing frame
  python: () => shot({ hi: 9000, lo: 700, sweep: 27, body: 0.068, f0: 215, f1: 50, drop: 27, thump: 0.15, thumpV: 1.55, drive: 2.3, tail: 0.3, tailV: 0.52, crack: 2.6, metal: [[2350, 0.035, 0.26], [3720, 0.024, 0.2], [1180, 0.05, 0.14, 0.03]], len: 1.2, loud: 0.52 }),
  // buckshot: a wide slap in the mids, over quickly. No sub bass, or it turns into an explosion
  r870: () => shot({ hi: 7600, lo: 780, sweep: 24, body: 0.07, bodyV: 1.8, f0: 235, f1: 78, drop: 30, thump: 0.09, thumpV: 1.1, drive: 2.4, tail: 0.23, tailV: 0.45, crack: 2.4, crackT: 0.007, cut: 60, metal: [[540, 0.03, 0.3], [1100, 0.02, 0.18]], len: 0.95, loud: 0.52 }),
  // whip crack, then the valley answers
  awm: () => shot({ hi: 12000, lo: 520, sweep: 17, body: 0.1, f0: 240, f1: 40, drop: 21, thump: 0.24, thumpV: 1.65, drive: 2.8, tail: 0.7, tailV: 0.8, crack: 3.2, crackT: 0.006, metal: [[1650, 0.08, 0.2], [2480, 0.05, 0.15]], len: 2.1, loud: 0.56 }),
  // the hollow thump of a short tube
  m79: () => shot({ hi: 1900, lo: 420, sweep: 20, body: 0.05, bodyV: 1.1, f0: 330, f1: 118, drop: 22, thump: 0.12, thumpV: 1.8, drive: 1.5, tail: 0.12, tailV: 0.25, crack: 0.5, cut: 50, metal: [[236, 0.07, 0.5], [472, 0.04, 0.22]], len: 0.6, loud: 0.42 }),
  fusion: () => shot({ hi: 7000, lo: 600, sweep: 18, body: 0.085, f0: 320, f1: 52, drop: 18, thump: 0.18, thumpV: 1.2, drive: 2, tail: 0.34, tailV: 0.45, crack: 1.4, zap: [3400, 130, 14, 0.15, 1.0], len: 1.3, loud: 0.48 }),
  // one tick of the beam. Ticks overlap into a steady tearing hum, so attack and release are soft
  beam: () => {
    const l = new LP();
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
  rpg: () => shot({ hi: 4200, lo: 420, sweep: 7, body: 0.26, f0: 150, f1: 52, drop: 12, thump: 0.16, thumpV: 1.5, drive: 2.2, tail: 0.5, tailV: 0.55, crack: 1.8, len: 1.5, loud: 0.5 }),

  // blasts
  boom: () => shot({ hi: 5200, lo: 150, sweep: 7, body: 0.3, f0: 125, f1: 28, drop: 9, thump: 0.42, thumpV: 2, drive: 2.9, tail: 0.8, tailV: 0.8, crack: 2.6, len: 2.2, loud: 0.62 }),
  frag: () => shot({ hi: 7200, lo: 260, sweep: 11, body: 0.17, f0: 150, f1: 38, drop: 13, thump: 0.24, thumpV: 1.8, drive: 2.7, tail: 0.5, tailV: 0.65, crack: 2.8, metal: [[1900, 0.05, 0.12], [3100, 0.04, 0.1]], len: 1.6, loud: 0.56 }),
  slam: () => shot({ hi: 2600, lo: 110, sweep: 8, body: 0.24, bodyV: 1.3, f0: 105, f1: 24, drop: 6, thump: 0.6, thumpV: 2.3, drive: 2.6, tail: 0.9, tailV: 0.75, crack: 2.2, crackT: 0.012, len: 2.3, loud: 0.64 })
};
