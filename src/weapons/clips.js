// Weapon animations as keyframes.
//   gun    [t, x, y, z, rx, ry, rz, ease]   offset of the weapon, t from 0 to 1, degrees
//   parts  the same per moving part, vis switches parts on and off
//   lh/rh  [t, anchor, x, y, z, rx, ry, rz, ease]  hand positions relative to an anchor of the model. 'B@bolt' is anchor B on the part
//          `bolt`: the hand holds on to it and goes wherever it goes
//   dur    seconds. This is the only place that says how long a reload takes: the weapon is ready when its animation is over, and
//          bots, the loadout page, the sounds and what others see all go by it, see clipTime() and reloadTime()
// Without an ease a key is passed without stopping, see curve().
//   vest   [t, x, y, z, rx, ry, rz, ease]   the edge of one's own vest, below the picture without it
//   ev     [t, kind, value, volume]  s sound, k knock, ammo, dropmag, case ... The time of a sound is the one at which something touches,
//          not the one at which the recording begins: cues.js works that out, and finds the exact moment where a part of the weapon arrives
import { clamp, smooth } from '../util.js';
import { Z, drawClip, flick, magReload, taps } from './moves.js';
import { PLATES, WEAPONS } from './data.js';
import { KNIFE_CLIPS } from './knife.js';
import { VECTOR_CLIPS } from './vector.js';
import { M249_CLIPS } from './m249.js';
import { M79_RELOAD } from './m79.js';
import { FAL_CLIPS } from './fal.js';
import { LEVER_CLIPS } from './lever.js';
import { AA12_CLIPS } from './aa12.js';

export const ease = { s: smooth, i: t => t * t, i3: t => t * t * t, o: t => 1 - (1 - t) * (1 - t), l: t => t, b: t => { const c = 2.2; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; } };
/** where one's own vest is as long as nothing is put into it: below the picture */
export const WORN = [-.05, -.32, -.24, 40, 0, 0];
/** how fast those begin and end, compared with going straight */
const SPEED = { s: [0, 0], i: [0, 2], i3: [0, 3], o: [2, 0], l: [1, 1], b: [5.2, 0] };
const same = (a, b) => (a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), 3 * Math.abs(b)) : 0);
/**
 * A keyframe without an ease is a point on a curve: the movement runs through it without stopping and never past it,
 * and only rests where it turns around. `v(i)` is the value at key i, `e` the place of the ease in a key.
 */
export function curve(keys, i, t, e, v) {
  const a = keys[i], b = keys[i + 1]; if (!b) return v(i);
  const L = b[0] - a[0], u = L > 0 ? clamp((t - a[0]) / L, 0, 1) : 1, va = v(i), vb = v(i + 1), d = vb - va;
  if (b[e]) return va + d * ease[b[e]](u);
  if (!d) return va;
  // speed at key k, where this stretch meets the one next to it (`n` keys further, `at` which end of its ease)
  const meet = (o, k, at) => {
    if (o < 0 || k >= keys.length) return 0;
    const l = keys[k][0] - keys[o][0], q = l > 0 ? (v(k) - v(o)) / l : 0, own = d / L, how = keys[k][e];
    if (how) return same(q * SPEED[how][at], own);
    return q * own > 0 ? 3 / ((1 + L / (L + l)) / q + (1 + l / (L + l)) / own) : 0;
  };
  const m0 = meet(i - 1, i, 1) * L, m1 = meet(i + 1, i + 2, 0) * L, u2 = u * u, u3 = u2 * u;
  return va * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + vb * (3 * u2 - 2 * u3) + m1 * (u3 - u2);
}
export const keyAt = (keys, t) => { let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; return i; };
export function track(tr, t, out) { // [t,x,y,z,rx,ry,rz,ease]
  const i = keyAt(tr, t); for (let j = 0; j < 6; j++) out[j] = curve(tr, i, t, 7, k => tr[k][j + 1] || 0); return out;
}
export { Z };
// one inspection per weapon: its sides in the light and what can be moved on it. The weapon never leaves the hands
const INSP = {
  m4: { dur: 3.7, // pull the magazine, weigh it, slap it home, show the other side
    gun: [[0, ...Z], [.09, -.09, .055, .0, 8, 60, -14, 'o'], [.24, -.1, .06, .0, 11, 67, -22], [.32, -.06, .12, -.05, 20, 40, -30], [.38, -.06, .132, -.05, 23, 39, -32, 'o'], [.55, -.062, .127, -.045, 21, 42, -34], [.6, -.06, .112, -.05, 18, 40, -30], [.625, -.06, .15, -.06, 26, 40, -34, 'o'], [.71, -.01, .055, -.01, 14, -42, 26], [.86, .0, .062, -.015, 11, -54, 36], [1, ...Z]],
    parts: { mag: [[0, ...Z], [.34, ...Z], [.38, -.01, -.06, .015, -5, 0, 0, 'i'], [.45, -.05, -.10, .05, -12, 26, 8], [.53, -.05, -.095, .05, -16, 40, 12], [.585, -.006, -.05, .012, -4, 0, 0], [.615, ...Z, 'i3'], [1, ...Z]] },
    lh: [[0, 'L'], [.24, 'L'], [.32, 'M'], [.34, 'M@mag'], [.65, 'M@mag'], [.74, 'L']],
    ev: [[.02, 's', 'cloth'], [.34, 's', 'magout'], [.44, 's', 'cloth', .5], [.61, 's', 'magin'], [.615, 'k', .7], [.7, 's', 'cloth']] },
  m16: { dur: 3.3, // the handle back, a look into the chamber, let go
    gun: [[0, ...Z], [.1, -.09, .054, -.02, 11, 54, -14, 'o'], [.28, -.1, .058, -.02, 12, 62, -18], [.42, -.13, .05, -.13, 14, 34, -28], [.64, -.135, .052, -.13, 15, 37, -31], [.7, -.13, .056, -.13, 12, 33, -26, 'o'], [.82, 0, .055, -.02, 12, -40, 26], [.89, 0, .058, -.025, 12, -46, 30], [1, ...Z]],
    parts: { charge: [[0, ...Z], [.48, ...Z], [.54, 0, 0, .05, 0, 0, 0], [.65, 0, 0, .05, 0, 0, 0], [.675, ...Z, 'i'], [1, ...Z]] }, glow: [[0, 0], [.5, 0], [.58, .9], [.7, 0]],
    lh: [[0, 'L'], [.29, 'L'], [.44, 'B'], [.47, 'B@charge'], [.65, 'B@charge'], [.68, 'B', -.012, 0, .06], [.82, 'L']],
    ev: [[.02, 's', 'cloth'], [.5, 's', 'boltback', .7], [.67, 's', 'boltfwd'], [.675, 'k', .35], [.74, 's', 'cloth']] },
  r870: { dur: 3.1, // the shells on the side, the pump back and home again, then the port
    gun: [[0, ...Z], [.1, -.08, .055, .01, 10, 56, -12, 'o'], [.24, -.085, .058, .01, 12, 62, -18], [.33, -.06, .085, -.05, 15, 46, -22], [.39, -.06, .08, -.03, 18, 45, -25, 'o'], [.55, -.06, .084, -.03, 19, 47, -27], [.6, -.06, .092, -.055, 13, 44, -20, 'o'], [.74, -.01, .055, 0, 12, -40, 30], [.86, -.01, .06, .005, 13, -46, 36], [1, ...Z]],
    parts: { pump: [[0, ...Z], [.33, ...Z], [.39, 0, 0, .072, 0, 0, 0], [.55, 0, 0, .072, 0, 0, 0], [.595, ...Z, 'i'], [1, ...Z]] },
    lh: [[0, 'L@pump'], [1, 'L@pump']],
    ev: [[.02, 's', 'cloth'], [.36, 's', 'pump1', .7], [.58, 's', 'pump2'], [.595, 'k', .5], [.68, 's', 'cloth', .7]] },
  fusion: { dur: 3.4, // pop the vent, watch the coils
    gun: [[0, ...Z], [.09, -.08, .055, .0, 9, 58, -12, 'o'], [.24, -.09, .06, .0, 12, 64, -20], [.36, -.05, .09, .03, 38, 24, -8], [.58, -.05, .094, .03, 42, 30, -12], [.7, -.01, .05, -.01, 13, -44, 28], [.86, .0, .058, -.015, 11, -54, 37], [1, ...Z]],
    parts: { vent: [[0, ...Z], [.36, ...Z], [.4, .016, .02, 0, 0, 0, -44, 'b'], [.6, .016, .02, 0, 0, 0, -40], [.63, ...Z, 'i'], [1, ...Z]] }, glow: [[0, 0], [.28, 0], [.36, 1.4], [.42, .8], [.47, 1.8], [.52, 1.1], [.58, 2.4], [.68, .6], [.76, 2], [.88, .8], [1, 0]],
    ev: [[.02, 's', 'cloth'], [.38, 's', 'cylopen'], [.4, 'steam'], [.5, 'steam'], [.62, 's', 'cylclose'], [.63, 'k', .3], [.68, 's', 'cloth', .6]] },
  awm: { dur: 4, // side view, open the bolt, check the chamber, close it with a twist
    gun: [[0, ...Z], [.1, -.13, .06, .03, 8, 58, -10, 'o'], [.3, -.15, .065, .03, 10, 66, -18], [.42, -.1, .05, -.12, 14, -20, 34], [.52, -.1, .046, -.10, 17, -22, 38], [.7, -.1, .052, -.10, 19, -25, 42], [.76, -.1, .05, -.13, 12, -20, 32, 'o'], [.86, -.01, .03, .01, 5, -8, 8], [1, ...Z]],
    parts: { bolt: [[0, ...Z], [.44, ...Z], [.48, 0, 0, 0, 0, 0, 62], [.53, 0, 0, .085, 0, 0, 62], [.7, 0, 0, .085, 0, 0, 62], [.75, 0, 0, 0, 0, 0, 62, 'i'], [.79, ...Z], [1, ...Z]] }, glow: [[0, 0], [.08, 0], [.2, 1.6], [.34, 0], [.5, 0], [.6, 1], [.76, 0]],
    rh: [[0, 'R'], [.36, 'R'], [.44, 'Rb'], [.48, 'Rb', -.02, .04, 0], [.53, 'Rb', -.02, .04, .085], [.7, 'Rb', -.02, .04, .085], [.75, 'Rb', -.02, .04, 0, 0, 0, 0, 'i'], [.79, 'Rb'], [.88, 'R']],
    ev: [[.02, 's', 'cloth'], [.46, 's', 'cylopen', .7], [.52, 's', 'boltback'], [.74, 's', 'boltfwd'], [.75, 'k', .35], [.785, 's', 'cylclose', .6]] },
  rpg: { dur: 3, // two proud pats on the tube
    gun: [[0, ...Z], [.12, -.1, .06, .02, 6, 46, -8, 'o'], [.36, -.11, .065, .02, 8, 52, -12], [.4, -.105, .05, .02, 6, 51, -14, 'i'], [.46, -.11, .066, .02, 8, 52, -12, 'o'], [.52, -.105, .05, .02, 6, 51, -14, 'i'], [.6, -.11, .066, .02, 8, 52, -12, 'o'], [.78, -.03, .04, .0, 14, -10, 8], [1, ...Z]],
    lh: [[0, 'L'], [.24, 'L'], [.35, 'L', -.09, .13, .04, 0, 0, 40], [.4, 'L', -.055, .08, .04, 0, 0, 40, 'i'], [.46, 'L', -.09, .13, .04, 0, 0, 40], [.52, 'L', -.055, .08, .04, 0, 0, 40, 'i'], [.62, 'L', -.09, .08, .04, 0, 0, 20], [.78, 'L']],
    ev: [[.02, 's', 'cloth'], [.4, 's', 'slapm', .9], [.4, 'k', .4], [.52, 's', 'slapm', .9], [.52, 'k', .4]] },
  mp5: { dur: 3.1, // the handle back and up, then slapped down again
    gun: [[0, ...Z], [.1, -.07, .05, .0, 9, 52, -12, 'o'], [.24, -.075, .055, .0, 11, 58, -18], [.36, -.05, .075, -.03, 15, 38, -26], [.44, -.05, .078, -.02, 17, 37, -28], [.58, -.05, .075, -.03, 15, 39, -27], [.63, -.045, .05, -.035, 9, 36, -20, 'o'], [.76, -.0, .05, -.01, 12, -44, 26], [.87, .0, .055, -.012, 10, -52, 34], [1, ...Z]],
    parts: { bolt: [[0, ...Z], [.4, ...Z], [.455, 0, 0, .06, 0, 0, 0], [.605, 0, 0, .06, 0, 0, 0], [.625, ...Z, 'i'], [1, ...Z]] },
    lh: [[0, 'L'], [.25, 'L'], [.37, 'B'], [.395, 'B@bolt'], [.46, 'B@bolt'], [.51, 'B', -.03, .035, .066], [.57, 'B', -.03, .05, .06], [.607, 'B', 0, .012, .06, 0, 0, 0, 'i3'], [.63, 'B', .004, -.045, .024, 0, 0, 0, 'o'], [.76, 'L']],
    ev: [[.02, 's', 'cloth'], [.44, 's', 'boltback'], [.615, 's', 'boltfwd'], [.625, 'k', .8], [.7, 's', 'cloth']] },
  ak: { dur: 3.6, // turn it over, pull the handle, check the chamber, tap the magazine
    gun: [[0, ...Z], [.09, -.08, .05, .0, 8, 56, -10, 'o'], [.22, -.085, .055, .0, 11, 62, -18], [.32, -.02, .07, -.02, 12, -30, 40], [.38, -.02, .066, .0, 14, -32, 44], [.58, -.02, .07, .0, 16, -34, 47], [.62, -.02, .075, -.02, 10, -28, 38, 'o'], [.74, -.045, .09, -.03, 24, 24, -14], [.86, -.045, .085, -.03, 22, 20, -10], [1, ...Z]],
    parts: { bolt: [[0, ...Z], [.36, ...Z], [.42, 0, 0, .075, 0, 0, 0], [.57, 0, 0, .075, 0, 0, 0], [.595, ...Z, 'i'], [1, ...Z]] },
    lh: [[0, 'L'], [.22, 'L'], [.33, 'B'], [.355, 'B@bolt'], [.57, 'B@bolt'], [.6, 'B', -.01, -.02, .09], [.7, 'M', -.02, -.03, 0], [.76, 'M', -.01, -.02, 0], [.79, 'M', 0, 0, 0, 0, 0, 0, 'i'], [.86, 'M'], [.96, 'L']],
    ev: [[.02, 's', 'cloth'], [.4, 's', 'boltback'], [.59, 's', 'boltfwd'], [.595, 'k', .5], [.79, 'k', .6]] },
  m79: { dur: 3.2, // break it open, look through, snap it shut
    gun: [[0, ...Z], [.12, -.06, .05, .02, 18, 22, -16, 'o'], [.2, -.06, .055, .03, 24, 20, -18], [.4, -.09, .07, -.04, 34, 62, -22], [.56, -.09, .072, -.04, 36, 66, -24], [.64, -.04, .03, .04, 26, 12, -8], [.7, -.03, .09, -.01, 2, 6, -2, 'i3'], [.76, -.02, .04, .0, 12, 4, 0, 'o'], [1, ...Z]],
    parts: { barrel: [[0, ...Z], [.13, ...Z], [.19, 0, 0, 0, -44, 0, 0, 'b'], [.655, 0, 0, 0, -40, 0, 0], [.7, ...Z, 'i3'], [1, ...Z]] },
    lh: [[0, 'L@barrel'], [1, 'L@barrel']],
    ev: [[.02, 's', 'cloth'], [.14, 's', 'cylopen'], [.19, 'k', .25], [.62, 's', 'whoosh', .4], [.69, 's', 'cylclose'], [.7, 'k', .9]] },
  python: { dur: 3, // swing the cylinder out, set it spinning, flick it shut
    gun: [[0, ...Z], [.11, -.07, .07, .03, 14, 50, -18, 'o'], [.27, -.072, .073, .03, 17, 56, -23], [.32, -.055, .06, .04, 10, 26, -40], [.36, -.05, .07, .05, 20, 20, -26, 'o'], [.5, -.07, .1, .08, 40, 22, -10], [.69, -.068, .098, .08, 37, 26, -14], [.735, -.05, .07, .05, 18, 14, 14, 'i3'], [.81, -.03, .05, .03, 4, 4, 2, 'o'], [1, ...Z]],
    parts: { crane: [[0, ...Z], [.3, ...Z], [.335, 0, 0, 0, 0, 0, 104, 'b'], [.71, 0, 0, 0, 0, 0, 100], [.74, ...Z, 'i'], [1, ...Z]], drum: [[0, ...Z], [.39, ...Z], [.7, 0, 0, 0, 0, 0, 1080, 'o'], [1, 0, 0, 0, 0, 0, 1080]] },
    lh: [[0, 'L'], [.2, 'L'], [.29, 'L', -.1, -.08, .05], [.375, 'L', -.075, .02, .0], [.395, 'L', -.075, -.03, .0], [.5, 'L', -.12, -.18, .06], [.74, 'L', -.12, -.18, .06], [.88, 'L']],
    ev: [[.02, 's', 'cloth'], [.31, 's', 'cylopen'], [.325, 'k', .2], [.39, 's', 'spin'], [.48, 's', 'spin', .4], [.73, 's', 'cylclose'], [.74, 'k', .5]] },
  beam: { dur: 3.4, // spin the emitter rods up and let the fins breathe
    gun: [[0, ...Z], [.1, -.08, .055, .0, 9, 58, -12, 'o'], [.26, -.09, .06, .0, 12, 64, -20], [.36, -.02, .1, -.03, 40, 26, -6], [.62, -.02, .105, -.03, 44, 30, -10], [.72, .0, .05, -.01, 12, -44, 30], [.86, .0, .058, -.012, 11, -52, 36], [1, ...Z]],
    parts: { vent: [[0, ...Z], [.34, ...Z], [.38, 0, .014, 0, 0, 0, 0, 'b'], [.66, 0, .014, 0, 0, 0, 0], [.69, ...Z, 'i'], [1, ...Z]] }, glow: [[0, 0], [.1, 0], [.2, 1], [.34, .2], [.5, 2.6], [.64, .3], [.76, 1.4], [.9, 0]],
    ev: [[.02, 's', 'cloth'], [.35, 's', 'cylopen', .6], [.38, 'steam'], [.46, 'steam'], [.68, 's', 'cylclose', .7], [.69, 'k', .3]] }
};
const CLIPS = {
  knife: KNIFE_CLIPS,
  vector: VECTOR_CLIPS,
  m249: M249_CLIPS,
  fal: FAL_CLIPS,
  lever: LEVER_CLIPS,
  aa12: AA12_CLIPS,
  python: {
    reload: { dur: 1.78,
      gun: [[0, ...Z], [.1, -.05, .045, .02, 12, 14, -16], [.155, -.05, .05, .02, 16, 14, -26, 'o'], [.23, -.045, .075, .05, 58, 10, -14, 'o'], [.28, -.045, .062, .05, 50, 10, -14, 'i'], [.4, -.06, .07, -.06, -2, 26, -20], [.5, -.06, .064, -.06, -4, 26, -20], [.53, -.06, .076, -.075, -1, 26, -20, 'o'], [.63, -.055, .07, -.04, 8, 18, -36], [.685, -.03, .045, .02, 8, 6, 16, 'i3'], [.75, -.02, .03, .01, 5, 4, 4, 'o'], [1, ...Z]],
      parts: { crane: [[0, ...Z], [.115, ...Z], [.155, 0, 0, 0, 0, 0, 104, 'b'], [.645, 0, 0, 0, 0, 0, 100], [.685, ...Z, 'i']], drum: [[0, ...Z], [.2, ...Z], [.235, 0, 0, .012, 0, 0, 0, 'o'], [.3, ...Z], [.69, ...Z], [.95, 0, 0, 0, 0, 0, 720, 'o'], [1, 0, 0, 0, 0, 0, 720]], loader: [[0, -.13, -.3, .16, 0, 0, 0], [.33, -.13, -.28, .16, 0, 0, 0], [.45, -.029, -.025, .06, 0, 0, 0], [.525, -.029, -.025, .002, 0, 0, 0, 'i'], [.565, -.029, -.025, .002, 0, 0, 40], [.64, -.06, -.06, .1, 20, 0, 60, 'i'], [.74, -.12, -.36, .16, 60, 0, 90, 'i']] },
      vis: { loader: [[0, 0], [.33, 1], [.74, 0]] },
      lh: [[0, 'L'], [.1, 'L', -.05, .02, .0], [.14, 'L', -.035, .06, -.03], [.24, 'L', -.09, -.12, .05], [.33, 'M', -.13, -.28, .16], [.45, 'M', -.029, -.025, .06], [.525, 'M', -.029, -.025, .002, 0, 0, 0, 'i'], [.565, 'M', -.029, -.025, .002, 0, 0, 25], [.62, 'M', -.06, -.05, .06], [.8, 'L', -.03, -.05, .02], [.93, 'L']],
      ev: [[.02, 's', 'cloth'], [.12, 's', 'cylopen'], [.21, 'shells'], [.215, 's', 'casing'], [.22, 'k', .3], [.52, 's', 'magin'], [.52, 'ammo'], [.525, 'k', .35], [.68, 's', 'cylclose'], [.685, 'k', .5], [.71, 's', 'spin']]
    },
    inspect: INSP.python,
    fire: { dur: .3, parts: { hammer: [[0, ...Z], [.05, 0, 0, 0, 48, 0, 0, 'l'], [.35, 0, 0, 0, 48, 0, 0], [.7, 0, 0, 0, -10, 0, 0], [1, ...Z]] } }
  },
  m4: {
    reload: magReload(1.81, [-.055, .092, -.05, 20, 38, -27], [-.03, -.2, .05, -14]), reloadE: flick(2.38, [-.055, .092, -.05, 20, 38, -27], [-.03, -.2, .05, -14], .045, { finish: 'catch' }), inspect: INSP.m4,
    fire: { dur: .085, parts: { bolt: [[0, ...Z], [.25, 0, 0, .045, 0, 0, 0, 'l'], [1, ...Z]] } }
  },
  mp5: {
    reload: magReload(1.56, [-.05, .09, -.035, 18, 36, -23], [-.02, -.19, -.05, 20]), reloadE: flick(2.13, [-.05, .09, -.035, 18, 36, -23], [-.02, -.19, -.05, 20], .06, { finish: 'slap' }), inspect: INSP.mp5,
    fire: { dur: .07, parts: { trigger: [[0, ...Z], [1, ...Z]] } }
  },
  ak: { // the magazine rocks out forward
    reload: magReload(2.13, [-.055, .094, -.055, 18, 38, -29], [-.02, -.18, -.1, 38]), reloadE: flick(2.75, [-.055, .094, -.055, 18, 38, -29], [-.02, -.18, -.1, 38], .075, { finish: 'rack', locked: false }), inspect: INSP.ak,
    fire: { dur: .1, parts: { bolt: [[0, ...Z], [.3, 0, 0, .07, 0, 0, 0, 'l'], [1, ...Z]] } }
  },
  m16: {
    reload: magReload(1.94, [-.055, .106, -.065, 20, 38, -28], [-.045, -.2, .04, -12]), reloadE: flick(2.5, [-.055, .106, -.065, 20, 38, -28], [-.045, -.2, .04, -12], .045, { part: 'charge', locked: false, far: .1 }), inspect: INSP.m16,
    fire: { dur: .06, parts: { bolt: [[0, ...Z], [.3, 0, 0, .04, 0, 0, 0, 'l'], [1, ...Z]] } }
  },
  r870: {
    rin: { dur: .37, gun: [[0, ...Z], [.7, -.07, .115, -.05, 21, 40, -40, 'o'], [1, -.07, .105, -.05, 18, 40, -37]], lh: [[0, 'L'], [.6, 'M', -.08, -.2, .1], [1, 'M', -.06, -.18, .1]], ev: [[.05, 's', 'cloth']] },
    rshell: { dur: .5, gun: [[0, -.07, .105, -.05, 18, 40, -37], [.45, -.069, .098, -.046, 16, 41, -35], [.6, -.07, .124, -.058, 23, 39, -40, 'o'], [1, -.07, .105, -.05, 18, 40, -37]], parts: { shell: [[0, -.06, -.2, .1, 0, 20, 0], [.36, -.004, -.016, .03, 0, 0, 0], [.55, 0, .006, -.03, 0, 0, 0, 'i'], [1, 0, .01, -.05, 0, 0, 0]] }, vis: { shell: [[0, 1], [.6, 0]] }, lh: [[0, 'M', -.06, -.18, .1], [.36, 'M', -.004, -.016, .03], [.55, 'M', 0, .004, -.02, 0, 0, 0, 'i'], [.64, 'M', 0, -.01, -.02], [1, 'M', -.06, -.18, .1]], ev: [[.55, 's', 'shell'], [.55, 'ammo1'], [.56, 'k', .22]] },
    rout: { dur: .39, gun: [[0, -.07, .105, -.05, 18, 40, -37], [1, ...Z]], lh: [[0, 'M', -.06, -.18, .1], [.75, 'L']], ev: [[.7, 's', 'thunk', .4]] },
    routp: { dur: .69, gun: [[0, -.07, .105, -.05, 18, 40, -37], [.45, -.01, .01, 0, 3, 3, 4], [.58, 0, .0, .02, 5, 0, -4], [.74, 0, .005, -.01, -2, 0, 2], [1, ...Z]], parts: { pump: [[0, ...Z], [.5, ...Z], [.6, 0, 0, .085, 0, 0, 0, 'i'], [.66, 0, 0, .085, 0, 0, 0], [.76, ...Z, 'i']] }, lh: [[0, 'M', -.06, -.18, .1], [.42, 'L'], [.5, 'L'], [.6, 'L', 0, 0, .085, 0, 0, 0, 'i'], [.66, 'L', 0, 0, .085], [.76, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.55, 's', 'pump1'], [.72, 's', 'pump2'], [.74, 'k', .4]] },
    inspect: INSP.r870,
    fire: { dur: .72, gun: [[0, ...Z], [.36, ...Z], [.5, .004, -.006, .02, 5, -2, -7], [.6, .004, -.006, .014, 3, -2, -7], [.7, 0, .004, -.012, -2, 1, 3, 'i'], [1, ...Z]], parts: { pump: [[0, ...Z], [.4, ...Z], [.52, 0, 0, .09, 0, 0, 0, 'i'], [.58, 0, 0, .09, 0, 0, 0], [.7, ...Z, 'i']] }, lh: [[0, 'L'], [.4, 'L'], [.52, 'L', 0, 0, .09, 0, 0, 0, 'i'], [.58, 'L', 0, 0, .09], [.7, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.51, 's', 'pump1'], [.5, 'case'], [.67, 's', 'pump2'], [.69, 'k', .35]] }
  },
  fusion: { reload: (() => { const c = magReload(2.07, [-.05, .085, -.11, 14, 36, -22], [-.1, -.09, -.05, 0]); c.parts.vent = [[0, ...Z], [.08, ...Z], [.14, .016, .02, 0, 0, 0, -40, 'b'], [.72, .016, .02, 0, 0, 0, -40], [.77, ...Z, 'i']]; c.ev.push([.1, 's', 'cylopen'], [.76, 's', 'cylclose'], [.77, 'k', .3]); c.glow = [[0, 0], [.2, 0], [.26, -.6], [.6, -.6], [.68, 2.2], [1, 0]]; return c; })(), inspect: INSP.fusion, fire: { dur: .6, parts: { vent: [[0, ...Z], [.16, ...Z], [.26, .014, .016, 0, 0, 0, -34, 'b'], [.75, .014, .016, 0, 0, 0, -34], [1, ...Z]] } } },
  awm: {
    reload: magReload(2.39, [-.07, .09, -.05, 16, 40, -26], [-.02, -.2, .04, -6]), inspect: INSP.awm,
    fire: { dur: .92, gun: [[0, ...Z], [.24, ...Z], [.36, .0, .01, .01, 3, 1, -10], [.5, .004, .006, .03, 6, 0, -12], [.6, .004, .006, .026, 5, 0, -12], [.74, 0, .0, -.008, -2, 0, -5], [1, ...Z]], parts: { bolt: [[0, ...Z], [.3, ...Z], [.4, 0, 0, 0, 0, 0, 62], [.52, 0, 0, .085, 0, 0, 62, 'i'], [.6, 0, 0, .085, 0, 0, 62], [.7, 0, 0, 0, 0, 0, 62, 'i'], [.78, ...Z]] }, rh: [[0, 'R'], [.18, 'R'], [.3, 'Rb'], [.4, 'Rb', -.02, .04, 0], [.52, 'Rb', -.02, .04, .085, 0, 0, 0, 'i'], [.6, 'Rb', -.02, .04, .085], [.7, 'Rb', -.02, .04, 0, 0, 0, 0, 'i'], [.78, 'Rb'], [.93, 'R']], ev: [[.36, 's', 'cylopen'], [.5, 's', 'boltback'], [.52, 'case'], [.68, 's', 'boltfwd'], [.7, 'k', .25], [.77, 's', 'cylclose', .5]] }
  },
  m79: {
    reload: M79_RELOAD, inspect: INSP.m79, fire: { dur: .3 }
  },
  beam: {
    reload: (() => { const c = magReload(2.13, [-.055, .1, -.05, 18, 38, -26], [-.03, -.19, .02, 6]); c.parts.vent = [[0, ...Z], [.06, ...Z], [.11, 0, .014, 0, 0, 0, 0, 'b'], [.74, 0, .014, 0, 0, 0, 0], [.78, ...Z, 'i']]; c.ev.push([.08, 's', 'cylopen', .6], [.1, 'steam'], [.77, 's', 'cylclose', .7]); c.glow = [[0, 0], [.2, 0], [.26, -.66], [.6, -.66], [.68, 2.4], [1, 0]]; return c; })(),
    inspect: INSP.beam, fire: { dur: .1 }
  },
  rpg: { reload: { dur: 2.28, gun: [[0, ...Z], [.16, -.05, -.04, .08, 26, 22, -10], [.5, -.05, -.05, .08, 24, 22, -10], [.66, -.05, -.035, .1, 27, 22, -10, 'i'], [.74, -.04, -.03, .06, 20, 18, -8, 'o'], [1, ...Z]], parts: { mag: [[0, -.2, -.3, -.2, -20, 0, 0], [.3, -.14, -.2, -.2, -10, 0, 0], [.5, 0, 0, -.14, 0, 0, 0], [.64, ...Z, 'i']] }, vis: { mag: [[0, 0], [.26, 1]] }, lh: [[0, 'L'], [.16, 'L', -.1, -.2, 0], [.3, 'M', -.14, -.2, -.2], [.5, 'M', 0, 0, -.14], [.64, 'M', 0, 0, 0, 0, 0, 0, 'i'], [.7, 'M', 0, -.03, -.03], [.88, 'L']], ev: [[.02, 's', 'cloth'], [.62, 's', 'magin'], [.64, 'ammo'], [.645, 'k', .7], [.7, 's', 'cylclose']] }, inspect: INSP.rpg, fire: { dur: .3 } }
};
{ // empty sniper reload finishes with a bolt cycle
  const c = CLIPS.awm.reload, f = CLIPS.awm.fire, a = .64, q = k => [k[0] * a, ...k.slice(1)], w = k => [a + (k[0] - .24) / .76 * (1 - a), ...k.slice(1)];
  CLIPS.awm.reloadE = { dur: 2.94, gun: [...c.gun.map(q), ...f.gun.filter(k => k[0] > .3).map(w)], lh: c.lh.map(q), rh: f.rh.filter(k => k[0] > .24).map(w), parts: { mag: c.parts.mag.map(q), bolt: f.parts.bolt.filter(k => k[0] > .24).map(w) }, ev: [...c.ev.map(q), ...f.ev.filter(k => k[1] !== 'case').map(w)] }; CLIPS.awm.reloadE.rh.unshift([0, 'R']); CLIPS.awm.reloadE.parts.bolt.unshift([0, ...Z]);
}
// Clips of the free hand. `cam` is where the thing in it is and how it is turned, seen by the player: with zeros it stands upright with its
// face to the eyes. How the hand holds it is written down in carry.js, wrist and arm follow by themselves (rig.js), also for the
// soldier others see (avatar/action.js). Without anything in it the track moves the hand itself, thumb up and pointing ahead.
// From `back` on it returns to the weapon, without it the hand stays there. view: roll of the picture
export const COMMON = {
  // three punches with the free hand that take turns: straight, hook, uppercut
  melee: { dur: .45, fist: 1, back: 0.5, gun: [[0, ...Z], [.14, .02, .008, -.01, 4, 10, -6, 'o'], [.32, .05, -.03, .05, -5, -16, -12, 'i'], [.6, .035, -.02, .03, -3, -9, -7], [1, ...Z]], cam: [[0, -.2, -.2, -.24, 10, 0, -20], [.16, -.23, -.13, -.17, 14, 6, -10, 'o'], [.31, .0, -.022, -.53, 4, -16, -88, 'i3'], [.4, .012, -.026, -.545, 4, -18, -94, 'o'], [.7, -.12, -.12, -.34, 6, 0, -50], [1, -.16, -.2, -.3, 0, 0, -20]], view: [[0, 0], [.14, .7, 0, 0, 0, 0, 0, 'o'], [.32, -1.6, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.22, 's', 'miss', .9], [.3, 'strike']] },
  melee2: { dur: .45, fist: 1, back: 0.52, gun: [[0, ...Z], [.14, .02, .004, -.004, 2, 12, 5, 'o'], [.32, .06, -.03, .04, -4, -20, -16, 'i'], [.6, .04, -.02, .03, -2, -11, -9], [1, ...Z]], cam: [[0, -.26, -.18, -.24, 0, 0, -30], [.17, -.33, -.03, -.27, 0, 10, -60, 'o'], [.31, -.01, .0, -.44, 0, -62, -84, 'i'], [.42, .13, -.015, -.38, 0, -92, -88, 'o'], [.72, -.02, -.14, -.34, 0, -50, -60], [1, -.12, -.2, -.3, 0, 0, -20]], view: [[0, 0], [.15, 1, 0, 0, 0, 0, 0, 'o'], [.34, -2.2, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.22, 's', 'miss', .9], [.3, 'strike']] },
  melee3: { dur: .45, fist: 1, back: 0.52, gun: [[0, ...Z], [.15, .01, -.02, .0, -6, 6, 4, 'o'], [.32, .04, .01, .04, 8, -10, -14, 'i'], [.6, .03, .0, .03, 3, -6, -8], [1, ...Z]], cam: [[0, -.16, -.24, -.26, 10, 0, 40], [.17, -.17, -.26, -.24, 0, 0, 70, 'o'], [.31, -.03, .0, -.44, 62, -10, 60, 'i'], [.42, -.01, .06, -.4, 84, -10, 54, 'o'], [.72, -.08, -.1, -.34, 40, 0, 30], [1, -.12, -.2, -.3, 0, 0, 0]], view: [[0, 0], [.15, -.5, 0, 0, 0, 0, 0, 'o'], [.34, 1.3, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.22, 's', 'miss', .9], [.3, 'strike']] },
  // hold: what the free hand has in it (see carry.js), from and until when
  // t1 and t2 are the two grenades of the loadout, see inHand()
  // a grenade in two halves: up with it and out with the pin, where the clip waits (`stay`) until the key is let go, then the throw
  prime: { dur: .85, stay: 1, next: 'throw', hold: ['t1', 0, 2], gun: [[0, ...Z], [.3, .045, -.035, .035, -5, -9, -11, 'o'], [.55, .042, -.03, .03, -3, -7, -9], [.66, .035, -.022, .03, 0, -5, -14, 'o'], [1, .055, -.05, .05, -8, -13, -14]], cam: [[0, -.22, -.46, -.18, 0, 0, 0], [.36, -.145, -.09, -.35, 16, -40, 4, 's'], [.52, -.135, -.1, -.345, 20, -46, -4], [.64, -.19, -.075, -.325, 4, -22, 26, 'o'], [.76, -.18, -.08, -.32, 14, -26, 16], [1, -.215, -.045, -.265, 36, -22, 12]], view: [[0, 0], [.52, .4], [.64, -.5, 0, 0, 0, 0, 0, 'o'], [1, .9]], ev: [[.04, 's', 'cloth'], [.58, 'ready'], [.59, 'k', .22]] },
  throw: { dur: .5, back: .58, hold: ['t1', 0, .3], gun: [[0, .055, -.05, .05, -8, -13, -14], [.13, .062, -.06, .062, -11, -16, -17], [.34, .034, -.02, .012, 3, -2, -5, 'i'], [.6, .012, -.018, .008, -3, -4, -5], [1, ...Z]], cam: [[0, -.215, -.045, -.265, 36, -22, 12], [.13, -.245, -.005, -.2, 62, -12, 18, 'o'], [.3, -.085, .035, -.52, -26, 0, -14, 'i'], [.44, .0, -.1, -.5, -64, 14, -52, 'o'], [.6, -.03, -.25, -.42, -72, 10, -60]], view: [[0, .9], [.13, 1.5], [.33, -2.2, 0, 0, 0, 0, 0, 'i'], [.62, .5], [1, 0]], ev: [[.28, 's', 'throw'], [.3, 'release'], [.31, 'k', .25]] },
  // the charge goes up over the head and trembles more and more, is drawn back and driven into the ground, which throws the arms up again
  super: { dur: 1.35, back: .7, hold: ['slam', 0, .55], gun: [[0, ...Z], [.12, .1, -.2, .06, -30, -20, -20], [.44, .1, -.21, .07, -33, -22, -22], [.53, .09, -.27, .03, -42, -18, -16, 'i'], [.6, .085, -.2, .05, -26, -16, -20, 'o'], [.68, .09, -.215, .05, -30, -17, -19], [.9, -.006, .012, -.008, 5, 3, -5, 'o'], [1, ...Z]], cam: [[0, -.2, -.62, -.2, 10, -10, 0], [.17, -.125, .0, -.37, 14, -12, 6, 's'], [.2, -.123, .006, -.368, 16, -13, 7], [.235, -.128, .012, -.365, 18, -11, 5], [.27, -.121, .02, -.361, 20, -13, 8], [.3, -.127, .028, -.358, 23, -10, 4], [.33, -.119, .037, -.353, 26, -14, 9], [.36, -.126, .046, -.348, 29, -10, 4], [.43, -.105, .115, -.28, 52, -9, 8, 'o'], [.53, -.035, -.14, -.5, -12, -4, 0, 'i3'], [.555, -.035, -.175, -.49, -14, -4, 0], [.64, -.07, -.1, -.43, 8, -8, -8, 'o'], [.72, -.1, -.2, -.38, 14, -10, -4]], view: [[0, 0], [.16, .6], [.43, 1.8], [.53, -3, 0, 0, 0, 0, 0, 'i'], [.66, .8, 0, 0, 0, 0, 0, 'o'], [1, 0]], ev: [[.0, 's', 'leap', 1], [.535, 'k', 1]] },
  // an injector in the fist, needle down: up with it, then into the leg
  boost: { dur: 1.1, back: .9, fist: 1, hold: ['drive', 0, .9], gun: [[0, ...Z], [.2, .035, -.03, .02, -4, -8, -8, 'o'], [.44, .03, -.05, .03, -8, -6, -6], [1, ...Z]], cam: [[0, -.24, -.44, -.2, 10, -30, 0], [.26, -.13, -.08, -.35, 22, -34, 2, 's'], [.38, -.13, -.06, -.35, 26, -34, 2], [.5, -.12, -.215, -.32, 6, -30, 0, 'i'], [.54, -.122, -.223, -.317, 3, -28, 3], [.58, -.118, -.218, -.322, 7, -32, -2], [.64, -.12, -.215, -.32, 6, -30, 0], [.74, -.15, -.17, -.31, 22, -34, 8, 'o'], [.9, -.24, -.5, -.2, 10, -30, 0]], view: [[0, 0], [.38, .5], [.5, -1.1, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.04, 's', 'cloth'], [.5, 's', 'pin'], [.5, 'k', .7]] },
  // ---- calling a streak: the clip has the name of the streak, and at `release` the call goes out. Until then a change of weapon
  // breaks it off for nothing. tap: how far the thumb is down, and on which of its spots (`press` in carry.js), the last one makes the
  // call; screen: the picture that runs on it, from `on`. They take their time, or nobody would see what is on the phone
  // a phone comes up: the UAV out of a list, the whole map, then the call, and everybody lights up
  uav: { dur: 2.3, back: .94, hold: ['phone', 0, .94], screen: 'uav', on: .61, gun: [[0, ...Z], [.11, .07, -.085, .05, -12, -16, -18, 'o'], [.3, .066, -.08, .05, -11, -15, -16], [.52, .07, -.086, .05, -12, -17, -18], [.8, .067, -.082, .05, -12, -16, -17], [1, ...Z]], cam: [[0, -0.24, -0.44, -0.2, 20, 20, 24], [.18, -.1, -.03, -.3, -10, 15, 2, 's'], [.25, -.101, -.033, -.301, -9, 14, 2], [.3, -.101, -.0365, -.3045, -11.2, 14, 3, 'i'], [.345, -.098, -.029, -.298, -8.5, 16, 1], [.4, -.102, -.033, -.301, -9, 14, 3], [.45, -.101, -.0365, -.3045, -11.2, 14, 3, 'i'], [.495, -.098, -.029, -.298, -8.5, 16, 1], [.56, -.101, -.033, -.301, -9, 14, 2], [.61, -.101, -.039, -.307, -12.4, 14, 3, 'i'], [.655, -.098, -.028, -.296, -8.5, 16, 1, 'o'], [.84, -.1, -.034, -.3, -9, 15, 2], [.94, -0.27, -0.5, -0.2, 20, 20, 24]], tap: taps(2.3, [[.3, .05], [.45, .1, .3], [.61, .16]]), view: [[0, 0], [.18, .5], [.45, .3], [.61, .2], [.84, .5], [1, 0]], ev: [[.02, 's', 'cloth'], [.3, 's', 'ui', .7], [.45, 's', 'ui', .7], [.6, 's', 'link', 1], [.61, 'release']] },
  // the jammer: two bands, then a long press, and it shakes while it works
  jam: { dur: 2.2, back: .93, hold: ['jammer', 0, .93], screen: 'jam', on: .58, gun: [[0, ...Z], [.11, .07, -.085, .05, -12, -16, -18, 'o'], [.3, .066, -.08, .05, -11, -15, -16], [.52, .07, -.086, .05, -12, -17, -18], [.8, .067, -.082, .05, -12, -16, -17], [1, ...Z]], cam: [[0, -0.24, -0.44, -0.2, 20, 20, 24], [.18, -.1, -.05, -.3, -10, 14, 5, 's'], [.24, -.101, -.053, -.301, -9, 13, 5], [.29, -.101, -.0565, -.3045, -11.2, 13, 6, 'i'], [.335, -.098, -.049, -.298, -8.5, 15, 4], [.38, -.102, -.053, -.301, -9, 13, 6], [.43, -.101, -.0565, -.3045, -11.2, 13, 6, 'i'], [.475, -.098, -.049, -.298, -8.5, 15, 4], [.53, -.101, -.053, -.301, -9, 13, 5], [.58, -.101, -.059, -.307, -12.4, 13, 6, 'i'], [.625, -.098, -.048, -.296, -8.5, 15, 4, 'o'], [.66, -.101, -.054, -.302, -10, 14, 7], [.69, -.098, -.05, -.3, -8, 16, 4], [.72, -.1, -.053, -.301, -9, 14, 6], [.82, -.1, -.054, -.3, -9, 14, 5], [.93, -0.27, -0.5, -0.2, 20, 20, 24]], tap: taps(2.2, [[.29, .05], [.43, .05], [.58, .36]]), view: [[0, 0], [.18, .5], [.43, .3], [.58, .2], [.82, .5], [1, 0]], ev: [[.02, 's', 'cloth'], [.29, 's', 'ui', .7], [.43, 's', 'ui', .7], [.565, 's', 'jammer', 1], [.58, 'release'], [.585, 'k', .15]] },
  // the remote of the drone: its picture comes on, rotors and target, then the stick, and off it goes
  drone: { dur: 2.5, back: .95, hold: ['remote', 0, .95], screen: 'drone', on: .6, gun: [[0, ...Z], [.11, .08, -.1, .05, -12, -16, -18, 'o'], [.3, .076, -.095, .05, -11, -15, -16], [.52, .079, -.1, .05, -12, -17, -18], [.8, .077, -.097, .05, -12, -16, -17], [1, ...Z]], cam: [[0, -0.24, -0.44, -0.2, 20, 20, 24], [.17, -.085, -.045, -.31, -14, 12, 3, 's'], [.27, -.086, -.048, -.311, -13, 11, 3], [.32, -.086, -.0515, -.3145, -15.2, 11, 4, 'i'], [.365, -.083, -.044, -.308, -12.5, 13, 2], [.4, -.087, -.048, -.311, -13, 11, 4], [.45, -.086, -.0515, -.3145, -15.2, 11, 4, 'i'], [.495, -.083, -.044, -.308, -12.5, 13, 2], [.55, -.086, -.048, -.311, -13, 11, 3], [.6, -.086, -.054, -.317, -16.4, 11, 4, 'i'], [.645, -.083, -.043, -.306, -12.5, 13, 2, 'o'], [.86, -.085, -.049, -.31, -13, 12, 3], [.95, -0.27, -0.5, -0.2, 20, 20, 24]], tap: taps(2.5, [[.32, .05], [.45, .06], [.6, .3]]), view: [[0, 0], [.17, .6], [.45, .4], [.6, .3], [.86, .6], [1, 0]], ev: [[.02, 's', 'cloth'], [.19, 's', 'scopein', .7], [.32, 's', 'ui', .7], [.45, 's', 'ui', .7], [.595, 's', 'ui', 1], [.6, 'release']] },
  // a laser pointer: it stays up and its red dot goes where you look, until the trigger says there. Then the thumb presses once more, and the dot stays on that place
  strike: { dur: .7, stay: 1, next: 'mark', hold: ['pointer', 0, 2], gun: [[0, ...Z], [.55, .06, -.045, .04, -5, -10, -12, 'o'], [1, .055, -.04, .035, -4, -9, -11]], cam: [[0, -.22, -.42, -.18, 30, -20, 0], [.52, -.118, -.12, -.342, 7, -15, 4, 's'], [.75, -.124, -.13, -.334, 3, -12, 2], [1, -.123, -.129, -.335, 4, -13, 2]], tap: [[0, 0], [.55, 0], [.8, 1], [1, 1]], view: [[0, 0], [.6, .5], [1, .4]], ev: [[.05, 's', 'cloth'], [.8, 's', 'scopein', .9]] },
  mark: { dur: 1, back: .86, hold: ['pointer', 0, .86], gun: [[0, .055, -.04, .035, -4, -9, -11], [.16, .059, -.045, .039, -6, -10, -12], [.5, .056, -.041, .036, -4, -9, -11], [1, ...Z]], cam: [[0, -.123, -.129, -.335, 4, -13, 2], [.08, -.122, -.126, -.337, 5, -13, 2], [.15, -.121, -.132, -.343, 1.5, -13, 1, 'i'], [.24, -.123, -.128, -.334, 5, -13, 2, 'o'], [.36, -.123, -.13, -.336, 3.6, -13, 2], [.52, -.124, -.128, -.335, 4.4, -13, 2], [.86, -.25, -.5, -.18, 30, -20, 0]], tap: [[0, 1], [.07, .1], [.15, 1], [.48, 1], [.6, 0], [1, 0]], view: [[0, .4], [.15, -.3], [.4, .3], [1, 0]], ev: [[.15, 's', 'ui', 1], [.46, 's', 'uiok', .7], [.46, 'release'], [.6, 's', 'cloth', .6]] },
  // a flare: off with the cap, it burns, and away it goes
  crate: { dur: 1.6, back: .82, hold: [['flare', 0, .33], ['torch', .33, .72]], gun: [[0, ...Z], [.2, .045, -.035, .035, -5, -9, -11, 'o'], [.31, .02, -.02, .02, -3, -4, -6], [.36, .05, -.045, .045, -8, -12, -14, 'o'], [.72, .05, -.05, .05, -8, -12, -14], [1, ...Z]], cam: [[0, -.22, -.44, -.18, 0, 0, 0], [.2, -.15, -.08, -.34, 14, -36, -16, 's'], [.27, -.17, -.05, -.33, 18, -34, -8], [.33, -.09, -.13, -.33, 4, -44, -34, 'i'], [.41, -.15, -.055, -.34, 16, -36, -10, 'o'], [.54, -.155, -.05, -.335, 18, -34, -8], [.64, -.24, -.02, -.24, 48, -14, 12, 'o'], [.72, -.1, .02, -.5, -30, 0, -20, 'i'], [.77, -.08, -.08, -.5, -46, 0, -60, 'o'], [.89, -.18, -.5, -.3, -50, 0, -40], [1, -.3, -.6, -.1, 0, 0, 0]], view: [[0, 0], [.27, .3], [.33, -.6, 0, 0, 0, 0, 0, 'i'], [.42, .5], [.64, 1.2], [.73, -1.6, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.03, 's', 'cloth'], [.32, 's', 'pin'], [.33, 's', 'ignite', .9], [.33, 'k', .4], [.33, 'light'], [.7, 's', 'throw'], [.72, 'release']] },
  // the case of the Sentry Gun, down to the ground at arm's length; there it opens by itself
  sentry: { dur: 1.45, back: .74, hold: ['case', 0, .5], gun: [[0, ...Z], [.22, .07, -.06, .05, -8, -14, -16, 'o'], [.5, .08, -.1, .06, -14, -16, -20, 'i'], [.62, .075, -.09, .055, -12, -15, -18], [1, ...Z]], cam: [[0, -.26, -.6, -.22, 30, -20, 0], [.24, -.11, -.075, -.4, 62, -14, 0, 's'], [.32, -.11, -.07, -.41, 63, -15, 0], [.5, -.06, -.36, -.5, 42, -8, 0, 'i'], [.6, -.07, -.36, -.49, 45, -8, 0], [1, -.24, -.5, -.2, 30, -10, 0]], view: [[0, 0], [.26, .8], [.5, -1, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.03, 's', 'cloth'], [.5, 's', 'boxdown', 1], [.5, 'release'], [.5, 'k', .4]] },
  // a pouch full of magazines, tipped over the weapon: twice, then everything is full
  ammo: { dur: 1.5, back: .86, hold: ['pouch', 0, .86], gun: [[0, ...Z], [.2, -.01, -.03, .02, 6, 14, 10, 'o'], [.36, -.012, -.028, .02, 7, 15, 11], [.42, -.01, -.045, .024, 3, 14, 9, 'i'], [.5, -.012, -.028, .02, 8, 15, 12, 'o'], [.56, -.01, -.045, .024, 3, 14, 9, 'i'], [.66, -.01, -.026, .02, 6, 12, 10, 'o'], [1, ...Z]], cam: [[0, -.26, -.42, -.22, 10, -10, 10], [.22, -.13, -.05, -.36, -4, 6, 4, 's'], [.34, -.125, -.03, -.36, -6, 6, 10], [.42, -.085, -.04, -.37, -10, 4, -34, 'i'], [.49, -.1, -.03, -.365, -10, 4, -26, 'o'], [.56, -.08, -.045, -.37, -12, 4, -42, 'i'], [.68, -.13, -.06, -.36, -8, 6, -10, 'o'], [.86, -.27, -.52, -.2, 10, -10, 10]], view: [[0, 0], [.22, .5], [.42, -.4], [.49, .3], [.56, -.7], [1, 0]], ev: [[.03, 's', 'cloth'], [.13, 's', 'pouch', .8], [.42, 's', 'magin', .7], [.42, 'k', .25], [.56, 's', 'magin'], [.56, 'release'], [.56, 'k', .45]] }
};
// A plate for the armour. It comes up close to the eyes, over the edge of the vest, slides in from above until it sticks, and the
// hand on top of it drives it home. `plate` is the moment from which it counts. Vest and weapon stay where they are for the next
// one, plate2, which begins at `back`, so that one clicks every PLATES.time. They are the only ones of these clips that a shot breaks off
{
  const { time } = PLATES, tilt = 24, vest = [-.05, -.098, -.28],
    // where the plate is when it still has `s` metres to go
    over = (s, x = 0, rx = 0, ry = 0, rz = 0) => { const a = tilt * Math.PI / 180, l = s - .112; return [vest[0] + x, vest[1] + l * Math.cos(a), vest[2] - .002 + l * Math.sin(a), tilt + rx, ry, rz]; },
    clip = low => { // low: weapon and vest are in their place already
      const dur = 1.25 * time, c = .8 * time / dur, q = k => c * k, after = k => c + k * time / dur, end = after(.2), worn = (y, rx = 0) => [vest[0], vest[1] + y, vest[2], tilt + rx, 0, 0];
      return { dur, back: end, hold: ['plate', 0, +after(.045).toFixed(4)],
        gun: [...(low ? [[0, .075, -.09, .05, -9, -15, -18]] : [[0, ...Z], [q(.3), .076, -.092, .05, -10, -15, -19, 'o']]), [q(.6), .073, -.087, .05, -9, -14, -18], [q(.86), .07, -.082, .048, -8, -13, -17], [c, .08, -.108, .056, -12, -16, -21, 'i'], [end, .075, -.09, .05, -9, -15, -18, 'o'], [1, ...Z]],
        cam: [[0, -.24, -.5, -.2, 14, 16, 14], [q(.27), -.075, -.006, -.236, 12, 16, 9, 's'], [q(.42), ...over(.23, .002, 1, 7, 3)], [q(.5), ...over(.205, 0, 2, 2, 1)], [q(.61), ...over(.108, 0, 0, 0, -2)], [q(.69), ...over(.104, .005, 1, -3, 6)], [q(.77), ...over(.118, -.004, 0, 3, -5)], [q(.89), ...over(.15, 0, 0, 0, 1)], [c, ...over(0), 'i'], [after(.05), ...over(.008), 'o'], [after(.09), -.1, -.2, -.26, -12, 0, 5], [end, -.24, -.5, -.3, -20, 16, 14, 'l'], [1, -.24, -.5, -.3, -20, 16, 14]],
        vest: [...(low ? [[0, ...worn(0)]] : [[0, ...WORN], [q(.16), ...WORN], [q(.44), ...worn(.004), 's']]), [q(.55), ...worn(.002)], [q(.61), ...worn(-.01, 2)], [q(.7), ...worn(-.001)], [q(.89), ...worn(.011, -2)], [c, ...worn(-.034, 7), 'i'], [end, ...worn(0), 'o'], [1, ...WORN, 'i']],
        view: [[0, 0], [q(.4), .4], [q(.62), -.2], [q(.88), .5], [c, -1.3, 0, 0, 0, 0, 0, 'i'], [1, 0]],
        ev: [[.03, 's', 'cloth'], [q(.6), 's', 'pouch', .6], [q(.6), 'k', .2], [c, 's', 'platein', 1], [c, 'plate'], [c, 'k', .8]] };
    };
  COMMON.plate = clip();
  COMMON.plate2 = clip(true);
}
// the same for the other grenade, which has its own key; what is in the hand depends on the loadout
COMMON.prime2 = { ...COMMON.prime, next: 'throw2', hold: ['t2', 0, 2] };
COMMON.throw2 = { ...COMMON.throw, hold: ['t2', 0, .34] };
// and for the throwing knife out of a kill, whatever the loadout holds
COMMON.prime3 = { ...COMMON.prime, next: 'throw3', hold: ['dagger', 0, 2] };
COMMON.throw3 = { ...COMMON.throw, hold: ['dagger', 0, .3] };
/** names of the clips above: the hands or the whole body are busy with something that nothing else may interrupt */
export const ABLE = new Set(Object.keys(COMMON).filter(n => !/^(melee.|plate)/.test(n)));
/** seconds from the key until the call for streak `u` goes out, and until the hands are free again */
export const callTime = u => { const c = COMMON[u], m = COMMON[c.next], out = q => q.dur * q.ev.find(e => e[1] === 'release' || e[1] === 'plate')[0]; return m ? [c.dur + out(m), c.dur + m.dur] : [out(c), c.dur]; };
/** the device streak `u` is called with, as it looks when it comes out; undefined for those that are used without one */
export const deviceOf = u => COMMON[u]?.hold.flat()[0];
/** what the thumb does at time t of a clip: { tap, spot, late: how far it was down a moment ago, for what follows after it } */
const from = [...Z];
export function thumbAt(c, t, dur) {
  if (!c?.tap) return { tap: 0, spot: 0, late: 0 };
  const late = track(c.tap, t - 0.035 / dur, from)[0];
  track(c.tap, t, from);
  return { tap: from[0], spot: from[1], late };
}
/** what the thumb has touched by time t of a clip: [how often, seconds since the last time] */
export function touches(c, t, dur) {
  c.touch ||= c.tap.filter((k, i) => k[1] >= 1 && !(c.tap[i - 1]?.[1] >= 1)).map(k => k[0]);
  const n = c.touch.filter(at => at <= t).length;
  return [n, n ? (t - c.touch[n - 1]) * dur : 0];
}
/** what the hand holds at time t of a clip, '' for nothing. held: [name, from, to], or several of them */
export const heldAt = (held, t) => (held ? (Array.isArray(held[0]) ? held : [held]).find(h => t >= h[1] && t < h[2])?.[0] : '') || '';
/** the same, but also before the hand has got hold of it and after it let go: by whose grip the hand moves in this clip, '' for a bare one */
export const gripAt = (held, t) => (held ? (Array.isArray(held[0]) ? held.findLast((h, i) => !i || t >= h[1]) : held)[0] : '');
/** where the free hand gets things from and puts them away: below the picture, at the belt */
export const POCKET = [-.25, -.5, -.2, 20, 0, 20];
/** seconds the hand has to get there from the weapon before a clip lifts what it holds, and how long it takes to put away what is not needed any more */
export const REACH = .26, PUT = .2;
/** the time of the `cam` track: a clip that gets something out sets off slowly, because the hand still has to come from the weapon */
export const reached = (t, dur) => { const u = (t * dur) / REACH; return u < 1 ? (u * u * (2 - u) * REACH) / dur : t; };
/** the model for what a clip calls t1 or t2; kit: whoever carries them */
export const inHand = (name, kit) => (name === 't1' || name === 't2' ? kit?.[name] || '' : name);
/** how much of its flames a thing in the hand has: none until the moment in which it is made ready, then they grow. 0 to 1 */
export const litAt = (c, t) => (c === COMMON.prime ? Math.min(1, Math.max(0, ((t - LIGHTS) * c.dur) / 0.2)) : 1);
const LIGHTS = COMMON.prime.ev.find(e => e[1] === 'ready')[0];
/** shows that much of the flames of a model that has some */
export function kindle(model, lit) {
  for (const f of model.getObjectByName('flames')?.children || []) {
    f.visible = lit > 0;
    f.scale.setScalar(f.userData.h * (0.3 + 0.7 * lit));
  }
}
/** seconds until a grenade is ready in the hand, how long the throw takes after that, and when it leaves the hand */
export const THROW = { prime: COMMON.prime.dur, dur: COMMON.throw.dur, release: COMMON.throw.dur * COMMON.throw.ev.find(e => e[1] === 'release')[0] };
/** the animation `n` of weapon `w`. Not every one has something special for an empty magazine */
export const clipOf = (w, n) => COMMON[n] || CLIPS[w][n] || { draw: drawClip, reloadE: CLIPS[w].reload }[n];
/** seconds it takes, as long as nothing speeds it up */
export const clipTime = (w, n) => (n === 'draw' ? WEAPONS[w].equip : clipOf(w, n)?.dur);
/** the animations of a reload with `left` rounds in the weapon, one after the other; `n` is how many go in where that is done by hand */
export const reloadSteps = (w, left = 0, n = WEAPONS[w].mag - left) => WEAPONS[w].shell ? ['rin', ...Array(n).fill('rshell'), left ? 'rout' : 'routp'] : [left ? 'reload' : 'reloadE'];
export const reloadTime = (...of) => reloadSteps(...of).reduce((t, n) => t + clipTime(of[0], n), 0);
