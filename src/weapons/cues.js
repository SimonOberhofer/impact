// When the sounds of a clip begin. In `ev` stands about when something shuts, snaps back or comes out; the exact moment is the one at
// which that part arrives in the animation, and the recording begins as much earlier as its loudest point lies behind its start.
// So a clip may become longer or shorter without a sound that comes too soon or too late.
import { THROWS } from './data.js';

/** what has to happen in the picture for a sound: a part is `home` again, `out` as far as it goes, `off` its place, or the thumb is `down` */
const MOMENT = {
  magin: ['home'],
  boltfwd: ['slid'],
  pump2: ['slid'],
  cylclose: ['home'],
  levershut: ['home'],
  boltback: ['out'],
  pump1: ['out'],
  magout: ['off'],
  cylopen: ['off', 'out'],
  ui: ['down'],
  uiok: ['down'],
  link: ['down'],
  jammer: ['down']
};
/** further away from the written time than this share of the clip it is another movement */
const NEAR = 0.055;
const len = (k, i) => Math.hypot(k[i] || 0, k[i + 1] || 0, k[i + 2] || 0);
/** all moments of one kind in a clip, from 0 to 1 */
const FIND = {
  // a part slides or turns back to where it rests
  home: c => keysOf(c, (a, b) => (len(a, 1) && !len(b, 1)) || (len(a, 4) && !len(b, 4))),
  slid: c => keysOf(c, (a, b) => len(a, 1) && !len(b, 1)),
  out: c => keysOf(c, (a, b, n) => [1, 4].some(i => len(b, i) > len(a, i) * 1.02 && len(b, i) >= len(n, i))),
  off: c => keysOf(c, (a, b, n) => !len(b, 1) && !len(b, 4) && (len(n, 1) || len(n, 4))),
  down: c => (c.tap || []).filter((k, i) => k[1] >= 1 && !(c.tap[i - 1]?.[1] >= 1)).map(k => k[0])
};
const keysOf = (c, fits) =>
  Object.values(c.parts || {}).flatMap(keys => keys.filter((b, i) => i && fits(keys[i - 1], b, keys[i + 1] || b)).map(b => b[0]));

/** the moment of the sound `name` that is written down at `t`; undefined if nothing of the kind happens there */
export function momentOf(c, name, t) {
  const at = (MOMENT[name] || []).flatMap(m => FIND[m](c)).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
  return Math.abs(at - t) <= NEAR ? at : undefined;
}
/** has this sound to have such a moment? */
export const hasMoment = name => name in MOMENT;

/**
 * The events of a clip as [seconds, kind, value, volume] in the order in which they are due.
 * lead(name): seconds from the start of that sound to its loudest point, thrown: the key in THROWS of what the hand holds
 */
export const cues = (c, dur, lead, thrown) =>
  (c.ev || [])
    .map(([t, kind, val, vol]) => {
      if (kind === 'ready') [kind, val] = ['s', THROWS[thrown]?.ready || 'pin'];
      if (kind !== 's') return [t * dur, kind, val, vol];
      return [Math.max(0, (momentOf(c, val, t) ?? t) * dur - lead(val)), kind, val, vol];
    })
    .sort((a, b) => a[0] - b[0]);
