// The shots of every weapon, keyed by weapon id, and what follows them; plus two blasts. Real weapons are recordings, the rest is synthesised.
// A shot is put together while it is fired (`Sound.layers()` in ../audio.js), or one hears the same recording again and again:
// one of several takes of the shot itself, an echo of its class and the bolt, each a little different every time.
// The recordings are in the public domain (CC0): The Free Firearm Sound Library (Ben Jaszczak and others) and the firecrackers
// by rubberduck, both from opengameart.org, .357 and Winchester Magnum from BigSoundBank and a 12 gauge by duesto (freesound.org 156904).
import DATA from './shots.bake.js';
import { bank } from './recorded.js';
import { shot } from './synth.js';

/** weapon: [takes, seconds of one take, peak, how many times fewer samples], and what was recorded. After a change: node recordings.mjs <folder with the recordings> shots */
export const SHOTS = {
  m4: [6, 0.2, 0.86], // AR-15 from two places
  m16: [6, 0.18, 0.83], // AR-15, a little faster
  ak: [6, 0.22, 0.85], // AK-47 and SKS
  fal: [7, 0.3, 0.82], // Mosin-Nagant, Arisaka and Model 1894
  m249: [7, 0.2, 0.82], // SKS, slower
  mp5: [6, 0.16, 0.93], // Carl Gustaf m/45 and Walther PPQ
  vector: [6, 0.14, 0.94], // Colt 1911 and Walther PPQ
  python: [4, 0.38, 0.88], // .357 Magnum and Smith & Wesson 642
  lever: [4, 0.34, 0.84], // Model 1894 and Arisaka
  r870: [4, 0.36, 0.9], // Mossberg and Model 12 with a 12 gauge by duesto
  aa12: [5, 0.26, 0.86], // Benelli Nova with the same 12 gauge
  awm: [4, 0.48, 0.95], // Tikka hunting rifle, slower, and other hunting rifles
  m79: [3, 0.5, 0.57], // firecracker, slower
  rpg: [2, 1.1, 0.76], // firecracker, slower
  'echo.small': [5, 0.7, 0.29, 2], // pistols
  'echo.rifle': [6, 1, 0.32, 2], // AR-15, AK-47 and SKS
  'echo.heavy': [5, 1.5, 0.29, 2], // Mosin-Nagant, Model 1894 and the shotguns
  action: [4, 0.12, 0.43] // the bolt runs back and forth (SpringySpringo)
};
/**
 * What belongs to the shot of a weapon besides its takes.
 * echo   the pool of echoes and how loud: fast weapons softly, or their fire becomes one noise
 * bolt   how loud the bolt is, for the hands that fire. Weapons cocked by hand have a movement of their own for it
 */
export const LAYERS = {
  m4: { echo: ['rifle', 0.5], bolt: 1 },
  m16: { echo: ['rifle', 0.38], bolt: 0.9 },
  ak: { echo: ['rifle', 0.8], bolt: 1.1 },
  fal: { echo: ['heavy', 1.25], bolt: 1.3 },
  m249: { echo: ['rifle', 0.55], bolt: 1.2 },
  mp5: { echo: ['small', 0.34], bolt: 0.8 },
  vector: { echo: ['small', 0.3], bolt: 0.6 },
  python: { echo: ['heavy', 1.4] },
  lever: { echo: ['heavy', 1.5] },
  r870: { echo: ['heavy', 1.8] },
  aa12: { echo: ['heavy', 0.9], bolt: 1.3 },
  awm: { echo: ['heavy', 2.2] },
  m79: { echo: ['small', 0.4] },
  rpg: { echo: ['heavy', 0.9] }
};

export const GUNS = {
  ...bank(DATA, SHOTS),
  // thump: from, to, how fast it falls, decay, volume
  fusion: () => shot({ bands: [[250, 1100, 0.07, 0.8], [1000, 4000, 0.05, 0.9], [3500, 11000, 0.026, 0.65]], thump: [320, 58, 18, 0.13, 1.2], drive: 1.9, tail: 0.26, tailV: 0.144, zap: [3400, 130, 14, 0.15, 1.1], len: 1.3, loud: -8.8 }),
  boom: () => shot({ bands: [[70, 450, 0.28, 1.7], [400, 1800, 0.17, 1.3], [1700, 6500, 0.075, 1.05], [6000, 16000, 0.018, 0.86]], rough: 0.9, thump: [125, 34, 9, 0.3, 1.9], drive: 2.6, tail: 0.5, tailV: 0.192, rubble: [46, 0.08], len: 2.1, loud: -10.2 })
};
