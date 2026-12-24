// Weapon animations as keyframes.
//   gun    [t, x, y, z, rx, ry, rz, ease]   offset of the weapon, t from 0 to 1, degrees
//   parts  the same per moving part, vis switches parts on and off
//   lh/rh  [t, anchor, x, y, z, rx, ry, rz, ease]  hand positions relative to an anchor of the model
//   dur    seconds. This is the only place that says how long a reload takes: the weapon is ready when its animation is over, and
//          bots, the loadout page, the sounds and what others see all go by it, see clipTime() and reloadTime()
// Without an ease a key is passed without stopping, see curve().
//   ev     [t, kind, value, volume]  s sound, k knock, ammo, dropmag, case ...
import { clamp, lerp, smooth } from '../util.js';
import { Z, drawClip, flick, look, magReload } from './moves.js';
import { WEAPONS } from './data.js';
import { KNIFE_CLIPS } from './knife.js';
import { VECTOR_CLIPS } from './vector.js';
import { M249_CLIPS } from './m249.js';
import { M79_RELOAD } from './m79.js';
import { FAL_CLIPS } from './fal.js';
import { LEVER_CLIPS } from './lever.js';
import { AA12_CLIPS } from './aa12.js';

export const ease = { s: smooth, i: t => t * t, i3: t => t * t * t, o: t => 1 - (1 - t) * (1 - t), l: t => t, b: t => { const c = 2.2; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; } };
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
// what each weapon shows of itself, see look(): the turn that suits its shape, and whatever moves without a hand on it
const INSP = {
  m4: look([-.1, .06, 0, 11, 66, -20], [0, .062, -.015, 11, -54, 36]),
  m16: look([-.1, .058, -.02, 12, 62, -18], [0, .062, -.03, 12, -50, 32], { dur: 3 }),
  r870: look([-.085, .058, .01, 12, 62, -18], [-.01, .06, .01, 14, -44, 36]),
  fusion: look([-.09, .06, 0, 12, 64, -20], [0, .058, -.015, 11, -54, 37], { parts: { vent: [[0, ...Z], [.22, ...Z], [.26, .016, .02, 0, 0, 0, -42, 'b'], [.41, .016, .02, 0, 0, 0, -42], [.44, ...Z, 'i'], [1, ...Z]] }, ev: [[.23, 's', 'cylopen', .6], [.26, 'steam'], [.43, 's', 'cylclose', .6]], glow: [[0, 0], [.14, 0], [.34, 1.4], [.5, .4], [.66, 2.2], [1, 0]] }),
  awm: look([-.15, .065, .03, 10, 66, -18], [-.03, .05, -.04, 12, -34, 34], { dur: 3.1 }),
  rpg: look([-.11, .065, .02, 8, 52, -12], [-.02, .045, 0, 12, -22, 16], { dur: 3 }),
  mp5: look([-.075, .055, 0, 11, 58, -18], [0, .055, -.012, 10, -52, 34], { dur: 2.5 }),
  ak: look([-.085, .055, 0, 11, 62, -18], [-.01, .062, -.01, 13, -44, 42]),
  m79: look([-.09, .06, 0, 12, 60, -20], [-.01, .06, 0, 14, -42, 30], { dur: 2.6 }),
  python: look([-.072, .073, .03, 17, 56, -23], [-.03, .07, .03, 16, -46, 26], { dur: 2.6 }),
  beam: look([-.09, .06, 0, 12, 64, -20], [0, .058, -.012, 11, -52, 36], { glow: [[0, 0], [.14, 0], [.36, 1], [.5, .2], [.66, 2.4], [1, 0]] })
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
      ev: [[.02, 's', 'cloth'], [.12, 's', 'cylopen'], [.21, 'shells'], [.215, 's', 'casing'], [.22, 'k', .3], [.515, 's', 'magin'], [.52, 'ammo'], [.525, 'k', .35], [.68, 's', 'cylclose'], [.685, 'k', .5], [.71, 's', 'spin']]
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
    rshell: { dur: .5, gun: [[0, -.07, .105, -.05, 18, 40, -37], [.45, -.069, .098, -.046, 16, 41, -35], [.6, -.07, .124, -.058, 23, 39, -40, 'o'], [1, -.07, .105, -.05, 18, 40, -37]], parts: { shell: [[0, -.06, -.2, .1, 0, 20, 0], [.36, -.004, -.016, .03, 0, 0, 0], [.55, 0, .006, -.03, 0, 0, 0, 'i'], [1, 0, .01, -.05, 0, 0, 0]] }, vis: { shell: [[0, 1], [.6, 0]] }, lh: [[0, 'M', -.06, -.18, .1], [.36, 'M', -.004, -.016, .03], [.55, 'M', 0, .004, -.02, 0, 0, 0, 'i'], [.64, 'M', 0, -.01, -.02], [1, 'M', -.06, -.18, .1]], ev: [[.52, 's', 'shell'], [.55, 'ammo1'], [.56, 'k', .22]] },
    rout: { dur: .39, gun: [[0, -.07, .105, -.05, 18, 40, -37], [1, ...Z]], lh: [[0, 'M', -.06, -.18, .1], [.75, 'L']], ev: [[.7, 's', 'thunk', .4]] },
    routp: { dur: .69, gun: [[0, -.07, .105, -.05, 18, 40, -37], [.45, -.01, .01, 0, 3, 3, 4], [.58, 0, .0, .02, 5, 0, -4], [.74, 0, .005, -.01, -2, 0, 2], [1, ...Z]], parts: { pump: [[0, ...Z], [.5, ...Z], [.6, 0, 0, .085, 0, 0, 0, 'i'], [.66, 0, 0, .085, 0, 0, 0], [.76, ...Z, 'i']] }, lh: [[0, 'M', -.06, -.18, .1], [.42, 'L'], [.5, 'L'], [.6, 'L', 0, 0, .085, 0, 0, 0, 'i'], [.66, 'L', 0, 0, .085], [.76, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.55, 's', 'pump1'], [.72, 's', 'pump2'], [.74, 'k', .4]] },
    inspect: INSP.r870,
    fire: { dur: .72, gun: [[0, ...Z], [.36, ...Z], [.5, .004, -.006, .02, 5, -2, -7], [.6, .004, -.006, .014, 3, -2, -7], [.7, 0, .004, -.012, -2, 1, 3, 'i'], [1, ...Z]], parts: { pump: [[0, ...Z], [.4, ...Z], [.52, 0, 0, .09, 0, 0, 0, 'i'], [.58, 0, 0, .09, 0, 0, 0], [.7, ...Z, 'i']] }, lh: [[0, 'L'], [.4, 'L'], [.52, 'L', 0, 0, .09, 0, 0, 0, 'i'], [.58, 'L', 0, 0, .09], [.7, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.46, 's', 'pump1'], [.5, 'case'], [.67, 's', 'pump2'], [.69, 'k', .35]] }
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
// ability clips move the left hand in camera space; from `back` on it returns to the weapon, without it the hand stays there. view: roll of the picture
const COMMON = {
  // three punches with the free hand that take turns: straight, hook, uppercut
  melee: { dur: .45, fist: 1, back: 0.5, gun: [[0, ...Z], [.14, .02, .008, -.01, 4, 10, -6, 'o'], [.32, .05, -.03, .05, -5, -16, -12, 'i'], [.6, .035, -.02, .03, -3, -9, -7], [1, ...Z]], cam: [[0, -.2, -.2, -.24, 10, 0, -20], [.16, -.23, -.13, -.17, 14, 6, -10, 'o'], [.31, .0, -.022, -.53, 4, -16, -88, 'i3'], [.4, .012, -.026, -.545, 4, -18, -94, 'o'], [.7, -.12, -.12, -.34, 6, 0, -50], [1, -.16, -.2, -.3, 0, 0, -20]], view: [[0, 0], [.14, .7, 0, 0, 0, 0, 0, 'o'], [.32, -1.6, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.1, 's', 'whoosh2', .9], [.3, 'strike']] },
  melee2: { dur: .45, fist: 1, back: 0.52, gun: [[0, ...Z], [.14, .02, .004, -.004, 2, 12, 5, 'o'], [.32, .06, -.03, .04, -4, -20, -16, 'i'], [.6, .04, -.02, .03, -2, -11, -9], [1, ...Z]], cam: [[0, -.26, -.18, -.24, 0, 0, -30], [.17, -.33, -.03, -.27, 0, 10, -60, 'o'], [.31, -.01, .0, -.44, 0, -62, -84, 'i'], [.42, .13, -.015, -.38, 0, -92, -88, 'o'], [.72, -.02, -.14, -.34, 0, -50, -60], [1, -.12, -.2, -.3, 0, 0, -20]], view: [[0, 0], [.15, 1, 0, 0, 0, 0, 0, 'o'], [.34, -2.2, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.1, 's', 'whoosh2', .9], [.3, 'strike']] },
  melee3: { dur: .45, fist: 1, back: 0.52, gun: [[0, ...Z], [.15, .01, -.02, .0, -6, 6, 4, 'o'], [.32, .04, .01, .04, 8, -10, -14, 'i'], [.6, .03, .0, .03, 3, -6, -8], [1, ...Z]], cam: [[0, -.16, -.24, -.26, 10, 0, 40], [.17, -.17, -.26, -.24, 0, 0, 70, 'o'], [.31, -.03, .0, -.44, 62, -10, 60, 'i'], [.42, -.01, .06, -.4, 84, -10, 54, 'o'], [.72, -.08, -.1, -.34, 40, 0, 30], [1, -.12, -.2, -.3, 0, 0, 0]], view: [[0, 0], [.15, -.5, 0, 0, 0, 0, 0, 'o'], [.34, 1.3, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.1, 's', 'whoosh2', .9], [.3, 'strike']] },
  // hold: what the free hand has in it (see props.js), from and until when
  // a grenade in two halves: up with it and out with the pin, where the clip waits (`stay`) until the key is let go, then the throw
  prime: { dur: .85, stay: 1, hold: ['grenade', 0, 2], gun: [[0, ...Z], [.3, .045, -.035, .035, -5, -9, -11, 'o'], [.58, .04, -.03, .03, -3, -7, -9], [.66, .046, -.04, .04, -7, -11, -12, 'o'], [1, .05, -.045, .045, -7, -12, -13]], cam: [[0, -.22, -.44, -.18, 0, 0, 0], [.38, -.15, -.095, -.35, 16, -40, 4, 'o'], [.56, -.147, -.09, -.345, 18, -44, 2], [.66, -.172, -.094, -.335, 12, -30, 18, 'o'], [1, -.185, -.085, -.32, 24, -24, 10]], view: [[0, 0], [.56, .3], [.66, -.3], [1, .7]], ev: [[.04, 's', 'cloth'], [.58, 's', 'pin'], [.59, 'k', .22]] },
  throw: { dur: .42, back: .62, hold: ['grenade', 0, .34], gun: [[0, .05, -.045, .045, -7, -12, -13], [.4, .05, -.05, .05, -8, -12, -14], [1, ...Z]], cam: [[0, -.185, -.085, -.32, 24, -24, 10], [.17, -.23, -.03, -.24, 48, -14, 12, 'o'], [.34, -.10, .02, -.5, -30, 0, 0, 'i'], [.46, -.08, -.08, -.5, -70, 0, 0, 'o'], [.78, -.18, -.5, -.3, -60, 0, 0], [1, -.3, -.6, -.1, 0, 0, 0]], view: [[0, .7], [.17, 1.2], [.38, -1.6, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.18, 's', 'throw'], [.34, 'release']] },
  super: { dur: 1.35, back: .74, hold: ['slam', 0, .52], gun: [[0, ...Z], [.12, .1, -.2, .06, -30, -20, -20], [.85, .1, -.22, .06, -34, -20, -20], [1, ...Z]], cam: [[0, -.2, -.45, -.2, 0, 0, 0], [.16, -.12, .02, -.36, 60, -4, 8, 'o'], [.42, -.10, .09, -.34, 72, -4, 8], [.52, -.02, -.22, -.46, -50, 0, 0, 'i3'], [.62, -.02, -.24, -.44, -54, 0, 0], [.86, -.2, -.5, -.3, -40, 0, 0], [1, -.3, -.6, -.1, 0, 0, 0]], ev: [[.0, 's', 'superup'], [.4, 's', 'whoosh2', 1]] },
  // an injector in the fist, needle down: up with it, then into the leg
  boost: { dur: .8, back: .6, fist: 1, hold: ['drive', 0, .68], gun: [[0, ...Z], [.2, .035, -.03, .02, -4, -8, -8, 'o'], [.44, .03, -.05, .03, -8, -6, -6], [1, ...Z]], cam: [[0, -.24, -.44, -.2, 0, 0, 0], [.26, -.13, -.1, -.36, 10, -10, 0, 'o'], [.38, -.13, -.08, -.36, 14, -10, 0], [.5, -.12, -.27, -.33, -6, -10, 0, 'i'], [.62, -.12, -.27, -.33, -6, -10, 0], [1, -.24, -.46, -.2, 0, 0, 0]], view: [[0, 0], [.38, .5], [.5, -1.1, 0, 0, 0, 0, 0, 'i'], [1, 0]], ev: [[.04, 's', 'cloth'], [.5, 's', 'pin'], [.5, 'k', .7]] }
};
/** seconds until a grenade is ready in the hand, how long the throw takes after that, and when it leaves the hand */
export const THROW = { prime: COMMON.prime.dur, dur: COMMON.throw.dur, release: COMMON.throw.dur * COMMON.throw.ev.find(e => e[1] === 'release')[0] };
/** the animation `n` of weapon `w`. Not every one has something special for an empty magazine */
export const clipOf = (w, n) => COMMON[n] || CLIPS[w][n] || { draw: drawClip, reloadE: CLIPS[w].reload }[n];
/** seconds it takes, as long as nothing speeds it up */
export const clipTime = (w, n) => (n === 'draw' ? WEAPONS[w].equip : clipOf(w, n)?.dur);
/** the animations of a reload with `left` rounds in the weapon, one after the other; `n` is how many go in where that is done by hand */
export const reloadSteps = (w, left = 0, n = WEAPONS[w].mag - left) => WEAPONS[w].shell ? ['rin', ...Array(n).fill('rshell'), left ? 'rout' : 'routp'] : [left ? 'reload' : 'reloadE'];
export const reloadTime = (...of) => reloadSteps(...of).reduce((t, n) => t + clipTime(of[0], n), 0);
