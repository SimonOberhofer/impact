// One shot per weapon, keyed by weapon id, plus the three blasts.
import { SR, among, grit, shot, sound, tone } from './synth.js';

export const GUNS = {
  // crisp and dry with a short metallic ring from the buffer
  m4: () => shot({ hi: 8200, lo: 620, sweep: 70, body: 0.042, mid: [980, 1.1, 2.1], f0: 230, f1: 64, drop: 36, thump: 0.075, thumpV: 1.45, drive: 2, tail: 0.17, tailV: 0.24, crack: 2.3, act: [0.03, 0.35], metal: [[2050, 0.02, 0.2], [3300, 0.014, 0.14], [2620, 0.03, 0.1, 0.03]], len: 0.75, loud: 0.49 }),
  // light and tight, more bolt than bang
  mp5: () => shot({ hi: 6200, lo: 800, sweep: 95, body: 0.027, mid: [1350, 1.4, 1.4], f0: 270, f1: 95, drop: 48, thump: 0.045, thumpV: 1.15, drive: 1.8, tail: 0.09, tailV: 0.16, crack: 1.3, act: [0.022, 0.5], metal: [[2900, 0.01, 0.2, 0.02], [1650, 0.014, 0.18, 0.02]], len: 0.45, loud: 0.4 }),
  // darker and heavier, with the loose rattle of the carrier
  ak: () => shot({ hi: 5800, lo: 430, sweep: 52, body: 0.06, mid: [640, 1.2, 2.2], f0: 190, f1: 52, drop: 28, thump: 0.11, thumpV: 1.65, drive: 2.4, tail: 0.21, tailV: 0.28, crack: 1.7, act: [0.036, 0.6], metal: [[1240, 0.03, 0.24, 0.034], [1880, 0.02, 0.2, 0.036], [860, 0.02, 0.2]], len: 0.85, loud: 0.53 }),
  // a sharp snap that still reads as three separate shots in a burst
  m16: () => shot({ hi: 9500, lo: 760, sweep: 95, body: 0.031, mid: [1180, 1.3, 1.4], f0: 250, f1: 72, drop: 44, thump: 0.055, thumpV: 1.3, drive: 2, tail: 0.2, tailV: 0.24, crack: 2.4, metal: [[2450, 0.016, 0.2], [3900, 0.012, 0.13]], len: 0.75, loud: 0.46 }),
  // magnum: huge crack, round thump and a ringing frame
  python: () => shot({ hi: 7800, lo: 480, sweep: 46, body: 0.07, mid: [720, 1, 1.8], f0: 215, f1: 50, drop: 27, thump: 0.15, thumpV: 1.65, drive: 2.3, tail: 0.27, tailV: 0.3, crack: 2.5, metal: [[2350, 0.035, 0.26], [3720, 0.024, 0.18], [1180, 0.05, 0.14, 0.03]], len: 1.2, loud: 0.56 }),
  // buckshot: a wide slap in the mids, over quickly. No sub bass, or it turns into an explosion
  r870: () => shot({ hi: 7200, lo: 620, sweep: 44, body: 0.072, bodyV: 1.9, mid: [620, 0.9, 2.6], f0: 235, f1: 78, drop: 30, thump: 0.09, thumpV: 1.2, drive: 2.3, tail: 0.2, tailV: 0.27, crack: 2.9, crackT: 0.007, cut: 60, metal: [[540, 0.03, 0.3], [1100, 0.02, 0.18]], len: 0.95, loud: 0.57 }),
  // whip crack, then the valley answers
  awm: () => shot({ hi: 10500, lo: 340, sweep: 30, body: 0.1, mid: [860, 1.1, 1.5], f0: 240, f1: 40, drop: 21, thump: 0.24, thumpV: 1.75, drive: 2.7, tail: 0.6, tailV: 0.4, crack: 3.2, crackT: 0.006, metal: [[1650, 0.08, 0.2], [2480, 0.05, 0.13]], len: 2.1, loud: 0.6 }),
  // the hollow thump of a short tube
  m79: () => shot({ hi: 1700, lo: 300, sweep: 30, body: 0.05, bodyV: 1.1, mid: [330, 2, 1.2], f0: 330, f1: 118, drop: 22, thump: 0.12, thumpV: 1.8, drive: 1.5, tail: 0.12, tailV: 0.2, crack: 0.5, cut: 50, metal: [[236, 0.07, 0.5], [472, 0.04, 0.22]], len: 0.6, loud: 0.42 }),
  fusion: () => shot({ hi: 5600, lo: 420, sweep: 34, body: 0.075, mid: [900, 1.2, 1], f0: 320, f1: 52, drop: 18, thump: 0.18, thumpV: 1.3, drive: 2, tail: 0.3, tailV: 0.3, crack: 1.3, zap: [3000, 130, 14, 0.15, 1.05], len: 1.3, loud: 0.48 }),
  // one tick of the beam. Ticks overlap into a steady tearing hum with sparks in it, so attack and release are soft
  beam: () =>
    sound(0.24, -20.5, b => {
      const sparks = new Float32Array(b.length),
        w = 6.2832 / SR;
      grit(sparks, 0.02, 0.17, 5, 1300, 3400, 0.004, 1.1);
      for (let i = 0; i < b.length; i++) {
        const t = i / SR,
          x = i * w,
          a = Math.min(1, t / 0.02) * Math.min(1, (0.24 - t) / 0.13),
          growl = Math.sin(x * 46);
        const saw = Math.sin(x * 92) + 0.55 * Math.sin(x * 184 + 0.6) + 0.45 * Math.sin(x * 368 + growl) + 0.3 * Math.sin(x * 736 + 2.4 * growl) + 0.22 * Math.sin(x * 1104 + 3 * growl);
        b[i] = Math.tanh((saw * 0.9 + sparks[i]) * 1.4) * a;
      }
    }),
  rpg: () => shot({ hi: 3600, lo: 260, sweep: 9, body: 0.24, mid: [420, 0.9, 1.3], roar: 0.5, f0: 150, f1: 52, drop: 12, thump: 0.18, thumpV: 1.7, drive: 2.1, tail: 0.42, tailV: 0.3, crack: 1.7, len: 1.5, loud: 0.56 }),

  // blasts
  boom: () => shot({ hi: 4800, lo: 110, sweep: 11, body: 0.3, mid: [240, 0.8, 1.6], roar: 0.7, f0: 125, f1: 28, drop: 9, thump: 0.42, thumpV: 2.1, drive: 2.7, tail: 0.7, tailV: 0.42, crack: 2.4, rubble: [34, 0.09], len: 2.2, loud: 0.62 }),
  frag: () => shot({ hi: 6600, lo: 180, sweep: 17, body: 0.17, mid: [420, 0.9, 1.6], roar: 0.5, f0: 150, f1: 38, drop: 13, thump: 0.24, thumpV: 1.9, drive: 2.6, tail: 0.45, tailV: 0.36, crack: 2.7, metal: [[1900, 0.05, 0.12], [3100, 0.04, 0.09]], rubble: [22, 0.08], len: 1.6, loud: 0.58 }),
  slam: () => shot({ hi: 2400, lo: 90, sweep: 11, body: 0.24, bodyV: 1.3, mid: [170, 0.9, 1.4], roar: 0.6, f0: 105, f1: 24, drop: 6, thump: 0.6, thumpV: 2.3, drive: 2.5, tail: 0.8, tailV: 0.4, crack: 2, crackT: 0.01, rubble: [44, 0.11], len: 2.3, loud: 0.64 }),

  // a bullet passing close by: a snap and a tone that drops as it goes away
  flyby: () =>
    sound(0.2, -19, b => {
      const f = among(1500, 1900);
      tone(b, 0, 3400, 1500, 300, 0.004, 0.9);
      tone(b, 0.004, f, f * 0.42, 26, 0.032, 0.55);
      tone(b, 0.004, f * 1.51, f * 0.6, 26, 0.022, 0.25);
    })
};
