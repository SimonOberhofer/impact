// First-person weapon: keyframed clips on top of layered springs.
import * as THREE from 'three';
import { MODELS, buildHand, anchor, MAT } from './models.js';
import { WEAPONS } from './weapons.js';
import { V, clamp, lerp, damp, smooth, Spring, Spring3, rnd } from './util.js';

const D = Math.PI / 180, E = new THREE.Euler(0, 0, 0, 'YXZ');
const ease = { s: smooth, i: t => t * t, i3: t => t * t * t, o: t => 1 - (1 - t) * (1 - t), l: t => t, b: t => { const c = 2.2; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; } };
function track(tr, t, out) { // [t,x,y,z,rx,ry,rz,ease]
  let i = 0; while (i < tr.length - 1 && tr[i + 1][0] <= t) i++; const a = tr[i], b = tr[Math.min(i + 1, tr.length - 1)], L = b[0] - a[0];
  const k = L > 0 ? (ease[b[7]] || smooth)(clamp((t - a[0]) / L, 0, 1)) : 0; for (let j = 0; j < 6; j++) out[j] = lerp(a[j + 1] || 0, b[j + 1] || 0, k); return out;
}
const Z = [0, 0, 0, 0, 0, 0];
const OFF = [-.13, -.42, .06], magReload = (tilt, m, extra) => ({ ...extra,
  gun: [[0, ...Z], [.13, ...tilt], [.24, tilt[0] - .004, tilt[1] - .012, tilt[2], tilt[3] - 3, tilt[4], tilt[5] - 2, 'i'], [.31, tilt[0], tilt[1] + .012, tilt[2], tilt[3] + 4, tilt[4] + 1, tilt[5], 'o'], [.52, tilt[0] + .004, tilt[1] - .004, tilt[2], tilt[3] - 2, tilt[4], tilt[5] + 2], [.635, tilt[0], tilt[1] - .012, tilt[2], tilt[3] - 1, tilt[4], tilt[5]], [.675, tilt[0], tilt[1] + .03, tilt[2] - .006, tilt[3] + 5, tilt[4], tilt[5] - 3, 'o'], [.78, tilt[0] * .7, tilt[1] * .6, tilt[2] * .7, tilt[3] * .4, tilt[4] * .6, tilt[5] * .6], [1, ...Z]],
  parts: { mag: [[0, ...Z], [.21, ...Z], [.25, m[0] * .15, m[1] * .15, m[2] * .15, m[3] * .3, 0, 0, 'i'], [.37, m[0], m[1], m[2], m[3], m[4] || 0, m[5] || 0, 'i'], [.40, m[0] * 1.6, m[1] * 1.6, m[2] * 1.6, m[3], 0, 0], [.55, m[0] * .5, m[1] * .42, m[2] * .5, m[3] * .8, 0, 0], [.6, m[0] * .12, m[1] * .14, m[2] * .12, m[3] * .2, 0, 0], [.655, ...Z, 'i'], [1, ...Z]] },
  lh: [[0, 'L'], [.14, 'M', -.02, -.03, .02], [.2, 'M'], [.21, 'M'], [.25, 'M', m[0] * .15, m[1] * .15, m[2] * .15, 0, 0, 0, 'i'], [.37, 'M', m[0], m[1], m[2], 0, 0, 0, 'i'], [.40, 'M', m[0] * 1.6, m[1] * 1.6, m[2] * 1.6], [.55, 'M', m[0] * .5, m[1] * .42, m[2] * .5], [.6, 'M', m[0] * .12, m[1] * .14, m[2] * .12], [.655, 'M', 0, 0, 0, 0, 0, 0, 'i'], [.7, 'M'], [.88, 'L', -.015, -.02, 0], [.95, 'L']],
  ev: [[.02, 's', 'cloth'], [.22, 's', 'magout'], [.42, 's', 'grab'], [.645, 's', 'magin'], [.65, 'ammo'], [.655, 'k', .5], [.9, 's', 'thunk', .35]] });
const drawClip = { gun: [[0, .05, -.26, .06, -48, 14, 26], [.55, -.006, .012, .0, 5, -2, -4, 'o'], [.78, .002, -.004, 0, -1.5, .5, 1], [1, ...Z]], lh: [[0, 'L', -.06, -.12, .08], [.42, 'L', -.01, -.02, 0], [.62, 'L']], ev: [[.02, 's', 'cloth'], [.5, 's', 'thunk', .5], [.52, 'k', .25]] };
const TR = [-.045, .035, .02, 10, 16, -24];
/** empty reload: the spent magazine is flicked out and falls, a fresh one is slammed in, then the action is racked */
function flick(tilt, m, travel, far = 0) {
  const [a, b, c, d, e, f] = tilt, side = [a - .01 - far * .3, b + .012, c + .02 - far, d - 2, e - 4, f - 6], h = q => [m[0] * q, m[1] * q, m[2] * q];
  return {
    gun: [[0, ...Z], [.07, a * .7, b + .02, c, d + 10, e, f * .4, 'o'], [.115, a - .02, b - .015, c + .01, d - 6, e + 12, f - 34, 'i'], [.17, a - .01, b + .01, c, d, e + 8, f - 20, 'o'], [.31, a, b + .06, c - .06, d + 8, e + 8, f + 6], [.425, a, b + .048, c - .06, d + 6, e + 8, f + 8], [.455, a, b + .1, c - .07, d + 15, e + 8, f + 2, 'o'], [.53, ...side], [.585, ...side], [.65, side[0], side[1], side[2] + .025, side[3] + 5, side[4], side[5], 'i'], [.7, side[0], side[1] + .01, side[2] - .016, side[3] - 4, side[4] + 2, side[5] + 4, 'o'], [.8, a * .4, b * .5, c * .4, d * .2, e * .4, f * .3], [1, ...Z]],
    parts: { mag: [[0, ...Z], [.105, ...Z], [.106, ...h(1.9), 0, 0, 0], [.27, ...h(1.9), m[3], 0, 0], [.37, ...h(.42), m[3] * .8, 0, 0], [.41, ...h(.13), m[3] * .2, 0, 0], [.44, ...Z, 'i3'], [1, ...Z]], bolt: [[0, 0, 0, travel, 0, 0, 0], [.6, 0, 0, travel, 0, 0, 0], [.65, 0, 0, travel * 1.25, 0, 0, 0, 'i'], [.67, 0, 0, travel * 1.25, 0, 0, 0], [.69, ...Z, 'i'], [1, ...Z]] },
    vis: { mag: [[0, 1], [.106, 0], [.24, 1]] },
    lh: [[0, 'L'], [.08, 'L', -.04, -.05, .03], [.2, 'M', ...h(1.9)], [.27, 'M', ...h(1.9)], [.37, 'M', ...h(.42)], [.41, 'M', ...h(.13)], [.44, 'M', 0, 0, 0, 0, 0, 0, 'i3'], [.47, 'M'], [.585, 'B', 0, 0, travel], [.6, 'B', 0, 0, travel], [.65, 'B', 0, 0, travel * 1.25, 0, 0, 0, 'i'], [.675, 'B', -.02, .008, travel * 1.4], [.88, 'L', -.012, -.018, 0], [.95, 'L']],
    ev: [[.02, 's', 'cloth'], [.09, 's', 'magout'], [.105, 'dropmag'], [.11, 'k', .3], [.24, 's', 'grab'], [.43, 's', 'magin'], [.44, 'ammo'], [.442, 's', 'slapm'], [.445, 'k', .8], [.64, 's', 'boltback'], [.685, 's', 'boltfwd'], [.69, 'k', .5], [.93, 's', 'thunk', .35]]
  };
}
// one inspection per weapon, each showing off what that weapon does
const INSP = {
  dauer: { dur: 3.7, // pull the magazine, weigh it, slap it home, show the other side
    gun: [[0, ...Z], [.09, -.09, .055, .0, 8, 60, -14, 'o'], [.24, -.1, .06, .0, 11, 67, -22], [.32, -.06, .12, -.05, 20, 40, -30], [.38, -.06, .132, -.05, 23, 39, -32, 'o'], [.55, -.062, .127, -.045, 21, 42, -34], [.6, -.06, .112, -.05, 18, 40, -30], [.625, -.06, .15, -.06, 26, 40, -34, 'o'], [.71, -.01, .055, -.01, 14, -42, 26], [.86, .0, .062, -.015, 11, -54, 36], [1, ...Z]],
    parts: { mag: [[0, ...Z], [.34, ...Z], [.38, -.01, -.06, .015, -5, 0, 0, 'i'], [.45, -.05, -.10, .05, -20, 50, 14], [.53, -.05, -.095, .05, -26, 74, 20], [.585, -.006, -.05, .012, -4, 0, 0], [.615, ...Z, 'i3'], [1, ...Z]] },
    lh: [[0, 'L'], [.24, 'L'], [.32, 'M'], [.34, 'M'], [.38, 'M', -.01, -.06, .015, 0, 0, 0, 'i'], [.45, 'M', -.05, -.10, .05, 0, 24, 8], [.53, 'M', -.05, -.095, .05, 0, 38, 12], [.585, 'M', -.006, -.05, .012], [.615, 'M', 0, 0, 0, 0, 0, 0, 'i3'], [.65, 'M'], [.72, 'L', -.06, -.1, .02], [.86, 'L', -.06, -.1, .02], [.97, 'L']],
    ev: [[.02, 's', 'cloth'], [.34, 's', 'magout'], [.44, 's', 'cloth', .5], [.61, 's', 'magin'], [.612, 's', 'slapm', .8], [.615, 'k', .7], [.7, 's', 'cloth'], [.95, 's', 'thunk', .3]] },
  amts: { dur: 3.5, // barrel roll in the air, then a look into the chamber
    gun: [[0, ...Z], [.1, -.06, .05, -.02, 10, 42, -10, 'o'], [.22, -.07, .055, -.02, 12, 48, -14], [.28, -.05, .0, -.01, -4, 14, 0], [.36, -.05, .115, -.03, 8, 8, 0, 'o'], [.42, -.05, .118, -.03, 6, 6, 0], [.5, -.05, .02, -.01, -3, 4, 0, 'i'], [.55, -.05, .05, .0, 6, 10, -6, 'o'], [.64, -.13, .05, -.16, 14, 34, -28], [.8, -.135, .052, -.16, 15, 37, -31], [.85, -.13, .056, -.16, 12, 33, -26, 'o'], [1, ...Z]],
    sp: [[0, ...Z], [.29, ...Z], [.485, 0, 0, 0, 0, 0, -360, 's'], [1, 0, 0, 0, 0, 0, -360]],
    parts: { bolt: [[0, ...Z], [.68, ...Z], [.73, 0, 0, .05, 0, 0, 0], [.8, 0, 0, .05, 0, 0, 0], [.825, ...Z, 'i'], [1, ...Z]] }, glow: [[0, 0], [.28, 0], [.4, 1.2], [.52, 0], [.7, 0], [.76, .9], [.86, 0]],
    lh: [[0, 'L'], [.23, 'L'], [.29, 'L', -.09, -.16, .06], [.47, 'L', -.07, -.12, .04], [.51, 'L', 0, 0, 0, 0, 0, 0, 'i'], [.57, 'L'], [.67, 'B'], [.73, 'B', 0, 0, .05], [.8, 'B', 0, 0, .05], [.825, 'B', -.012, 0, .06], [.94, 'L']],
    ev: [[.02, 's', 'cloth'], [.3, 's', 'whoosh', .5], [.4, 's', 'whoosh', .4], [.5, 's', 'grab'], [.505, 's', 'slapm', .6], [.505, 'k', .6], [.7, 's', 'boltback', .7], [.82, 's', 'boltfwd'], [.825, 'k', .35]] },
  tuer: { dur: 3.4, // press check, then a full flip around the grip
    gun: [[0, ...Z], [.09, -.08, .055, .01, 10, 56, -12, 'o'], [.2, -.085, .058, .01, 12, 62, -18], [.29, -.02, .06, .02, 16, -36, 34], [.34, -.02, .058, .035, 18, -36, 36], [.48, -.02, .062, .035, 20, -40, 40], [.52, -.02, .066, .01, 13, -34, 30, 'o'], [.6, -.05, .0, .02, -6, 4, 0], [.68, -.07, .05, -.17, 4, 4, 0, 'o'], [.8, -.065, .04, -.16, 2, 2, 0], [.84, -.05, .015, .02, -9, 0, 4, 'i'], [.89, -.02, .02, .0, 3, 0, 0, 'o'], [1, ...Z]],
    sp: [[0, ...Z], [.585, ...Z], [.62, 0, 0, 0, -14, 0, 0], [.82, 0, 0, 0, 360, 0, 0, 's'], [1, 0, 0, 0, 360, 0, 0]],
    parts: { pump: [[0, ...Z], [.3, ...Z], [.345, 0, 0, .055, 0, 0, 0], [.48, 0, 0, .055, 0, 0, 0], [.515, ...Z, 'i'], [1, ...Z]] },
    lh: [[0, 'L'], [.3, 'L'], [.345, 'L', 0, 0, .055], [.48, 'L', 0, 0, .055], [.515, 'L', 0, 0, 0, 0, 0, 0, 'i'], [.55, 'L'], [.61, 'L', -.12, -.2, .06], [.8, 'L', -.1, -.16, .05], [.84, 'L', 0, 0, 0, 0, 0, 0, 'i']],
    ev: [[.02, 's', 'cloth'], [.32, 's', 'pump1', .7], [.505, 's', 'pump2'], [.515, 'k', .5], [.63, 's', 'whoosh2', .5], [.72, 's', 'whoosh', .4], [.83, 's', 'slapm', .8], [.84, 'k', .8]] },
  gluh: { dur: 3.8, // swirl it like a mug, let it breathe, admire the glow
    gun: [[0, ...Z], [.09, -.08, .055, .0, 9, 58, -12, 'o'], [.22, -.09, .06, .0, 12, 64, -20], [.3, -.05, .09, .05, 44, 20, -8], [.36, -.03, .1, .05, 46, 14, -2], [.41, -.05, .108, .05, 49, 20, -9], [.46, -.072, .1, .05, 46, 27, -16], [.51, -.05, .092, .05, 43, 20, -9], [.56, -.03, .1, .05, 46, 14, -2], [.61, -.05, .1, .05, 46, 20, -8], [.7, -.01, .05, -.01, 13, -44, 28], [.86, .0, .058, -.015, 11, -54, 37], [1, ...Z]],
    parts: { vent: [[0, ...Z], [.68, ...Z], [.72, .016, .02, 0, 0, 0, -44, 'b'], [.87, .016, .02, 0, 0, 0, -40], [.9, ...Z, 'i'], [1, ...Z]] }, glow: [[0, 0], [.28, 0], [.36, 1.4], [.41, .8], [.46, 1.8], [.51, 1.1], [.58, 2.2], [.68, .6], [.74, 2.6], [.86, 1.2], [1, 0]],
    lh: [[0, 'L'], [.22, 'L'], [.3, 'L', -.08, -.15, .04], [.9, 'L', -.08, -.15, .04], [.98, 'L']],
    ev: [[.02, 's', 'cloth'], [.34, 's', 'cloth', .6], [.45, 's', 'cloth', .6], [.55, 's', 'cloth', .6], [.7, 's', 'cylopen'], [.72, 'steam'], [.78, 'steam'], [.89, 's', 'cylclose'], [.9, 'k', .3]] },
  fern: { dur: 4, // side view, open the bolt, check the chamber, close it with a twist
    gun: [[0, ...Z], [.1, -.13, .06, .03, 8, 58, -10, 'o'], [.3, -.15, .065, .03, 10, 66, -18], [.42, -.1, .05, -.12, 14, -20, 34], [.52, -.1, .046, -.10, 17, -22, 38], [.7, -.1, .052, -.10, 19, -25, 42], [.76, -.1, .05, -.13, 12, -20, 32, 'o'], [.86, -.01, .03, .01, 5, -8, 8], [1, ...Z]],
    parts: { bolt: [[0, ...Z], [.44, ...Z], [.48, 0, 0, 0, 0, 0, 62], [.53, 0, 0, .085, 0, 0, 62], [.7, 0, 0, .085, 0, 0, 62], [.75, 0, 0, 0, 0, 0, 62, 'i'], [.79, ...Z], [1, ...Z]] }, glow: [[0, 0], [.08, 0], [.2, 1.6], [.34, 0], [.5, 0], [.6, 1], [.76, 0]],
    rh: [[0, 'R'], [.36, 'R'], [.44, 'Rb'], [.48, 'Rb', -.02, .04, 0], [.53, 'Rb', -.02, .04, .085], [.7, 'Rb', -.02, .04, .085], [.75, 'Rb', -.02, .04, 0, 0, 0, 0, 'i'], [.79, 'Rb'], [.88, 'R']],
    ev: [[.02, 's', 'cloth'], [.46, 's', 'cylopen', .7], [.52, 's', 'boltback'], [.74, 's', 'boltfwd'], [.75, 'k', .35], [.785, 's', 'cylclose', .6]] },
  polter: { dur: 3, // two proud pats on the tube
    gun: [[0, ...Z], [.12, -.1, .06, .02, 6, 46, -8, 'o'], [.36, -.11, .065, .02, 8, 52, -12], [.4, -.105, .05, .02, 6, 51, -14, 'i'], [.46, -.11, .066, .02, 8, 52, -12, 'o'], [.52, -.105, .05, .02, 6, 51, -14, 'i'], [.6, -.11, .066, .02, 8, 52, -12, 'o'], [.78, -.03, .04, .0, 14, -10, 8], [1, ...Z]],
    lh: [[0, 'L'], [.24, 'L'], [.35, 'L', -.09, .13, .04, 0, 0, 40], [.4, 'L', -.055, .08, .04, 0, 0, 40, 'i'], [.46, 'L', -.09, .13, .04, 0, 0, 40], [.52, 'L', -.055, .08, .04, 0, 0, 40, 'i'], [.62, 'L', -.09, .08, .04, 0, 0, 20], [.78, 'L']],
    ev: [[.02, 's', 'cloth'], [.39, 's', 'slapm', .9], [.4, 'k', .4], [.51, 's', 'slapm', .9], [.52, 'k', .4], [.95, 's', 'thunk', .4]] }
};
const CLIPS = {
  sonntag: {
    reload: {
      gun: [[0, ...Z], [.1, -.05, .045, .02, 12, 14, -16], [.155, -.05, .05, .02, 16, 14, -26, 'o'], [.23, -.045, .075, .05, 58, 10, -14, 'o'], [.28, -.045, .062, .05, 50, 10, -14, 'i'], [.4, -.05, .03, .03, -6, 20, -22], [.5, -.05, .026, .03, -8, 20, -22], [.53, -.05, .036, .02, -5, 20, -22, 'o'], [.63, -.05, .04, .02, 6, 16, -36], [.685, -.03, .045, .02, 8, 6, 16, 'i3'], [.75, -.02, .03, .01, 5, 4, 4, 'o'], [1, ...Z]],
      parts: { crane: [[0, ...Z], [.115, ...Z], [.155, 0, 0, 0, 0, 0, 104, 'b'], [.645, 0, 0, 0, 0, 0, 100], [.685, ...Z, 'i']], drum: [[0, ...Z], [.2, ...Z], [.235, 0, 0, .012, 0, 0, 0, 'o'], [.3, ...Z], [.69, ...Z], [.95, 0, 0, 0, 0, 0, 720, 'o'], [1, 0, 0, 0, 0, 0, 720]], loader: [[0, -.13, -.3, .16, 0, 0, 0], [.33, -.13, -.28, .16, 0, 0, 0], [.45, -.029, -.025, .06, 0, 0, 0], [.525, -.029, -.025, .002, 0, 0, 0, 'i'], [.565, -.029, -.025, .002, 0, 0, 40], [.64, -.06, -.06, .1, 20, 0, 60, 'i'], [.74, -.12, -.36, .16, 60, 0, 90, 'i']] },
      vis: { loader: [[0, 0], [.33, 1], [.74, 0]] },
      lh: [[0, 'L'], [.1, 'L', -.05, .02, .0], [.14, 'L', -.035, .06, -.03], [.24, 'L', -.09, -.12, .05], [.33, 'M', -.13, -.28, .16], [.45, 'M', -.029, -.025, .06], [.525, 'M', -.029, -.025, .002, 0, 0, 0, 'i'], [.565, 'M', -.029, -.025, .002, 0, 0, 25], [.62, 'M', -.06, -.05, .06], [.8, 'L', -.03, -.05, .02], [.93, 'L']],
      ev: [[.02, 's', 'cloth'], [.12, 's', 'cylopen'], [.21, 'shells'], [.215, 's', 'casing'], [.22, 'k', .3], [.36, 's', 'grab'], [.515, 's', 'magin'], [.52, 'ammo'], [.525, 'k', .35], [.68, 's', 'cylclose'], [.685, 'k', .5], [.71, 's', 'spin']]
    },
    inspect: { dur: 3.3,
      gun: [[0, ...Z], [.1, -.07, .07, .03, 14, 50, -18, 'o'], [.24, -.072, .073, .03, 17, 56, -23], [.285, -.055, .06, .04, 10, 26, -40], [.32, -.05, .07, .05, 20, 20, -26, 'o'], [.44, -.07, .1, .08, 40, 22, -10], [.56, -.068, .098, .08, 37, 26, -14], [.6, -.05, .07, .05, 18, 14, 14, 'i3'], [.67, -.03, .05, .03, 4, 4, 2, 'o'], [.74, -.02, .062, .02, 2, 2, 0], [.88, -.02, .05, .02, -2, 0, 0], [.91, -.015, .035, .0, -7, 0, 3, 'o'], [1, ...Z]],
      sp: [[0, ...Z], [.69, ...Z], [.72, 0, 0, 0, 24, 0, 0, 's'], [.89, 0, 0, 0, -720, 0, 0, 'o'], [1, 0, 0, 0, -720, 0, 0]],
      parts: { crane: [[0, ...Z], [.265, ...Z], [.3, 0, 0, 0, 0, 0, 104, 'b'], [.575, 0, 0, 0, 0, 0, 100], [.605, ...Z, 'i']], drum: [[0, ...Z], [.34, ...Z], [.57, 0, 0, 0, 0, 0, 1080, 'o'], [1, 0, 0, 0, 0, 0, 1080]] },
      lh: [[0, 'L'], [.09, 'L', -.08, -.16, .05], [.27, 'L', -.12, -.2, .06], [.33, 'L', -.075, .01, .0], [.345, 'L', -.075, -.02, .0], [.45, 'L', -.12, -.2, .06], [.9, 'L', -.12, -.2, .06], [.98, 'L']],
      ev: [[.02, 's', 'cloth'], [.275, 's', 'cylopen'], [.29, 'k', .2], [.34, 's', 'spin'], [.42, 's', 'spin', .4], [.595, 's', 'cylclose'], [.605, 'k', .5], [.71, 's', 'whoosh', .35], [.76, 's', 'whoosh', .4], [.81, 's', 'whoosh', .3], [.89, 's', 'grab'], [.9, 'k', .4]] },
    fire: { dur: .3, parts: { hammer: [[0, ...Z], [.05, 0, 0, 0, 48, 0, 0, 'l'], [.35, 0, 0, 0, 48, 0, 0], [.7, 0, 0, 0, -10, 0, 0], [1, ...Z]] } }
  },
  dauer: { reload: magReload(TR, [-.03, -.2, .05, -14]), inspect: INSP.dauer, fire: { dur: .085, parts: { bolt: [[0, ...Z], [.25, 0, 0, .05, 0, 0, 0, 'l'], [1, ...Z]] } } },
  amts: { reload: magReload([-.03, .05, .0, 16, 24, -26], [-.05, -.2, .04, 14]), inspect: INSP.amts, fire: { dur: .06, parts: { bolt: [[0, ...Z], [.3, 0, 0, .04, 0, 0, 0, 'l'], [1, ...Z]] } } },
  tuer: {
    rin: { gun: [[0, ...Z], [.7, -.05, .05, .02, 14, 22, 34, 'o'], [1, -.05, .045, .02, 12, 22, 32]], lh: [[0, 'L'], [.6, 'M', -.08, -.2, .1], [1, 'M', -.06, -.18, .1]], ev: [[.05, 's', 'cloth']] },
    rshell: { gun: [[0, -.05, .045, .02, 12, 22, 32], [.5, -.05, .04, .022, 11, 22, 32], [.62, -.05, .056, .012, 15, 21, 30, 'o'], [1, -.05, .045, .02, 12, 22, 32]], parts: { shell: [[0, -.06, -.2, .1, 0, 20, 0], [.36, -.004, -.016, .03, 0, 0, 0], [.55, 0, .006, -.03, 0, 0, 0, 'i'], [1, 0, .01, -.05, 0, 0, 0]] }, vis: { shell: [[0, 1], [.6, 0]] }, lh: [[0, 'M', -.06, -.18, .1], [.36, 'M', -.004, -.016, .03], [.55, 'M', 0, .004, -.02, 0, 0, 0, 'i'], [.64, 'M', 0, -.01, -.02], [1, 'M', -.06, -.18, .1]], ev: [[.52, 's', 'shell'], [.55, 'ammo1'], [.56, 'k', .22]] },
    rout: { gun: [[0, -.05, .045, .02, 12, 22, 32], [1, ...Z]], lh: [[0, 'M', -.06, -.18, .1], [.75, 'L']], ev: [[.7, 's', 'thunk', .4]] },
    routp: { gun: [[0, -.05, .045, .02, 12, 22, 32], [.45, -.01, .01, 0, 3, 3, 4], [.58, 0, .0, .02, 5, 0, -4], [.74, 0, .005, -.01, -2, 0, 2], [1, ...Z]], parts: { pump: [[0, ...Z], [.5, ...Z], [.6, 0, 0, .085, 0, 0, 0, 'i'], [.66, 0, 0, .085, 0, 0, 0], [.76, ...Z, 'i']] }, lh: [[0, 'M', -.06, -.18, .1], [.42, 'L'], [.5, 'L'], [.6, 'L', 0, 0, .085, 0, 0, 0, 'i'], [.66, 'L', 0, 0, .085], [.76, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.55, 's', 'pump1'], [.72, 's', 'pump2'], [.74, 'k', .4]] },
    inspect: INSP.tuer,
    fire: { dur: .72, gun: [[0, ...Z], [.36, ...Z], [.5, .004, -.006, .02, 5, -2, -7], [.6, .004, -.006, .014, 3, -2, -7], [.7, 0, .004, -.012, -2, 1, 3, 'i'], [1, ...Z]], parts: { pump: [[0, ...Z], [.4, ...Z], [.52, 0, 0, .09, 0, 0, 0, 'i'], [.58, 0, 0, .09, 0, 0, 0], [.7, ...Z, 'i']] }, lh: [[0, 'L'], [.4, 'L'], [.52, 'L', 0, 0, .09, 0, 0, 0, 'i'], [.58, 'L', 0, 0, .09], [.7, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.46, 's', 'pump1'], [.5, 'case'], [.67, 's', 'pump2'], [.69, 'k', .35]] }
  },
  gluh: { reload: (() => { const c = magReload([-.05, .03, .02, 8, 34, -30], [-.17, -.06, .06, 0]); c.parts.vent = [[0, ...Z], [.08, ...Z], [.14, .016, .02, 0, 0, 0, -40, 'b'], [.72, .016, .02, 0, 0, 0, -40], [.77, ...Z, 'i']]; c.ev.push([.1, 's', 'cylopen'], [.76, 's', 'cylclose'], [.77, 'k', .3]); c.glow = [[0, 0], [.2, 0], [.26, -.6], [.6, -.6], [.68, 2.2], [1, 0]]; return c; })(), inspect: INSP.gluh, fire: { dur: .6, parts: { vent: [[0, ...Z], [.16, ...Z], [.26, .014, .016, 0, 0, 0, -34, 'b'], [.75, .014, .016, 0, 0, 0, -34], [1, ...Z]] } } },
  fern: {
    reload: magReload([-.04, .04, .02, 10, 18, -24], [-.02, -.2, .04, -6]), inspect: INSP.fern,
    fire: { dur: .92, gun: [[0, ...Z], [.24, ...Z], [.36, .0, .01, .01, 3, 1, -10], [.5, .004, .006, .03, 6, 0, -12], [.6, .004, .006, .026, 5, 0, -12], [.74, 0, .0, -.008, -2, 0, -5], [1, ...Z]], parts: { bolt: [[0, ...Z], [.3, ...Z], [.4, 0, 0, 0, 0, 0, 62], [.52, 0, 0, .085, 0, 0, 62, 'i'], [.6, 0, 0, .085, 0, 0, 62], [.7, 0, 0, 0, 0, 0, 62, 'i'], [.78, ...Z]] }, rh: [[0, 'R'], [.18, 'R'], [.3, 'Rb'], [.4, 'Rb', -.02, .04, 0], [.52, 'Rb', -.02, .04, .085, 0, 0, 0, 'i'], [.6, 'Rb', -.02, .04, .085], [.7, 'Rb', -.02, .04, 0, 0, 0, 0, 'i'], [.78, 'Rb'], [.93, 'R']], ev: [[.36, 's', 'cylopen'], [.5, 's', 'boltback'], [.52, 'case'], [.68, 's', 'boltfwd'], [.7, 'k', .25], [.77, 's', 'cylclose', .5]] }
  },
  polter: { reload: { gun: [[0, ...Z], [.16, -.05, -.04, .08, 26, 22, -10], [.5, -.05, -.05, .08, 24, 22, -10], [.66, -.05, -.035, .1, 27, 22, -10, 'i'], [.74, -.04, -.03, .06, 20, 18, -8, 'o'], [1, ...Z]], parts: { mag: [[0, -.2, -.3, -.2, -20, 0, 0], [.3, -.14, -.2, -.2, -10, 0, 0], [.5, 0, 0, -.14, 0, 0, 0], [.64, ...Z, 'i']] }, vis: { mag: [[0, 0], [.26, 1]] }, lh: [[0, 'L'], [.16, 'L', -.1, -.2, 0], [.3, 'M', -.14, -.2, -.2], [.5, 'M', 0, 0, -.14], [.64, 'M', 0, 0, 0, 0, 0, 0, 'i'], [.7, 'M', 0, -.03, -.03], [.88, 'L']], ev: [[.02, 's', 'cloth'], [.3, 's', 'grab'], [.62, 's', 'magin'], [.64, 'ammo'], [.645, 'k', .7], [.7, 's', 'cylclose']] }, inspect: INSP.polter, fire: { dur: .3 } }
};
CLIPS.dauer.reloadE = flick(TR, [-.03, -.2, .05, -14], .05); CLIPS.amts.reloadE = flick([-.03, .05, .0, 16, 24, -26], [-.05, -.2, .04, 14], .045, .17);
{ // empty sniper reload finishes with a bolt cycle
  const c = CLIPS.fern.reload, f = CLIPS.fern.fire, a = .64, q = k => [k[0] * a, ...k.slice(1)], w = k => [a + (k[0] - .24) / .76 * (1 - a), ...k.slice(1)];
  CLIPS.fern.reloadE = { gun: [...c.gun.map(q), ...f.gun.filter(k => k[0] > .3).map(w)], lh: c.lh.map(q), rh: f.rh.filter(k => k[0] > .24).map(w), parts: { mag: c.parts.mag.map(q), bolt: f.parts.bolt.filter(k => k[0] > .24).map(w) }, ev: [...c.ev.map(q), ...f.ev.filter(k => k[1] !== 'case').map(w)] }; CLIPS.fern.reloadE.rh.unshift([0, 'R']); CLIPS.fern.reloadE.parts.bolt.unshift([0, ...Z]);
}
// ability clips move the left hand in camera space
const COMMON = {
  melee: { dur: .45, open: 1, gun: [[0, ...Z], [.16, .05, -.03, .05, -4, -14, -12, 'o'], [.34, .07, -.05, .06, -6, -20, -16], [.6, .05, -.03, .04, -4, -12, -8], [1, ...Z]], cam: [[0, -.30, -.42, -.10, 0, 0, 0], [.15, -.42, .02, -.26, -20, 40, 30, 'o'], [.2, -.43, .03, -.27, -20, 48, 34], [.36, .10, -.015, -.46, -8, -36, 74, 'i'], [.44, .22, -.04, -.38, -4, -62, 84, 'o'], [.8, -.05, -.46, -.2, 0, -20, 60], [1, -.3, -.6, -.1, 0, 0, 0]], ev: [[.1, 's', 'whoosh2', .9], [.3, 'strike']] },
  throw: { dur: .44, open: 1, orb: [.0, .42], gun: [[0, ...Z], [.2, .05, -.04, .04, -6, -10, -12, 'o'], [.45, .05, -.05, .05, -8, -12, -14], [1, ...Z]], cam: [[0, -.22, -.44, -.18, 0, 0, 0], [.22, -.2, -.08, -.32, 30, -10, 10, 'o'], [.3, -.24, -.02, -.24, 48, -8, 12], [.42, -.10, .02, -.52, -40, 0, 0, 'i'], [.52, -.08, -.08, -.5, -70, 0, 0, 'o'], [.8, -.18, -.5, -.3, -60, 0, 0], [1, -.3, -.6, -.1, 0, 0, 0]], ev: [[.02, 's', 'cloth'], [.32, 's', 'throw'], [.41, 'release']] },
  super: { dur: 1.35, open: 1, orb: [0, .72], big: 1, gun: [[0, ...Z], [.12, .1, -.2, .06, -30, -20, -20], [.85, .1, -.22, .06, -34, -20, -20], [1, ...Z]], cam: [[0, -.2, -.45, -.2, 0, 0, 0], [.16, -.12, .02, -.36, 60, -4, 8, 'o'], [.42, -.10, .09, -.34, 72, -4, 8], [.52, -.02, -.22, -.46, -50, 0, 0, 'i3'], [.62, -.02, -.24, -.44, -54, 0, 0], [.86, -.2, -.5, -.3, -40, 0, 0], [1, -.3, -.6, -.1, 0, 0, 0]], ev: [[.0, 's', 'superup'], [.4, 's', 'whoosh2', 1]] }
};
export const clipOf = (w, n) => COMMON[n] || (n === 'draw' ? drawClip : CLIPS[w][n]);
const flashTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,235,190,.95)'); g.addColorStop(.4, 'rgba(255,150,60,.4)'); g.addColorStop(1, 'rgba(255,80,10,0)'); x.fillStyle = g; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + (i % 2) * .2, L = i % 2 ? 40 : 62; x.beginPath(); x.moveTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + .32) * 13, Math.sin(a + .32) * 13); x.lineTo(Math.cos(a - .32) * 13, Math.sin(a - .32) * 13); x.fill(); } x.beginPath(); x.arc(0, 0, 30, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); return t; };
export const FLASHCOL = { warm: [3.6, 2.0, .9], teal: [1.2, 3.6, 3.2], pellet: [4, 2, .8], fusion: [5, 1.9, .5], sniper: [2.2, 3.2, 4], '': [4, 1.8, .7] };

export class ViewModel {
  constructor(R, sound) {
    this.R = R; this.sound = sound; this.root = new THREE.Group(); R.vmScene.add(this.root); this.gun = new THREE.Group(); this.root.add(this.gun);
    this.models = {}; this.hr = buildHand(false); this.hl = buildHand(true); this.ho = buildHand(true, 'open'); this.root.add(this.hr, this.hl, this.ho);
    this.sun = new THREE.DirectionalLight(0xffb070, 7); this.fl = new THREE.PointLight(0xffa050, 0, 2, 1.5); this.key = new THREE.DirectionalLight(0xcfe0f0, 1.5); this.key.position.set(-.5, .8, .7); this.root.add(this.key, this.key.target); R.vmScene.environment = R.scene.environment; R.vmScene.add(this.sun, this.sun.target, this.fl); this.sunK = 1;
    const ft = this.flashTex = flashTex(); this.flash = new THREE.Group(); this.fm = new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); const pg = new THREE.PlaneGeometry(1, 1);
    this.f1 = new THREE.Mesh(pg, this.fm); this.f2 = new THREE.Mesh(pg, this.fm); this.f2.rotation.y = Math.PI / 2; this.f3 = new THREE.Mesh(pg, this.fm); this.f3.rotation.x = Math.PI / 2; this.flash.add(this.f1, this.f2, this.f3); this.flash.visible = false; this.gun.add(this.flash);
    this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(.032, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.4, .5) })); this.root.add(this.orb); this.orbL = new THREE.PointLight(0xff8030, 0, 1.6, 1.5); this.orb.add(this.orbL);
    this.sPos = new Spring3(5.2, .42); this.sRot = new Spring3(4.6, .38); this.sway = new Spring3(3.4, .62); this.mv = new Spring3(3, .7);
    this.phase = 0; this.sprint = 0; this.main = null; this.fireC = null; this.xf = 0; this.t = 0; this.heat = 0; this.lhP = V(); this.lhQ = new THREE.Quaternion(); this.gOff = [...Z]; this.gPrev = [...Z]; this.cases = []; this.onEvent = () => { };
    const cg = new THREE.CylinderGeometry(.0048, .0048, .022, 8); this.caseMesh = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(cg, MAT.brass); m.visible = false; R.vmScene.add(m); return { m, v: V(), w: V(), t: 9 }; }); this.ci = 0;
    this.set('sonntag', true);
  }
  model(id) { if (!this.models[id]) { const m = this.models[id] = MODELS[id](); m.a = { L: anchor(m.L), M: anchor(m.Lm), B: anchor(m.Lb || m.L), R: anchor(m.R), Rb: anchor(m.Rb || m.R) }; m.a.M.q = m.a.M.q; if (m.dot) { const d = new THREE.Mesh(new THREE.RingGeometry(m.dot[3] ? .0021 : 0, m.dot[3] ? .0027 : .0009, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 1.6, .5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); d.position.set(m.dot[0], m.dot[1], -m.dot[2]); m.group.add(d); if (m.dot[3]) { const e = new THREE.Mesh(new THREE.CircleGeometry(.00055, 12), d.material); e.position.copy(d.position); m.group.add(e); } } m.group.visible = false; this.gun.add(m.group); for (const n of ['loader', 'shell']) if (m.parts[n]) m.parts[n].visible = false; } return this.models[id]; }
  set(id, quiet) { if (this.m) this.m.group.visible = false; this.id = id; this.m = this.model(id); this.w = WEAPONS[id]; this.m.group.visible = true; this.flash.position.copy(this.m.muzzle); this.fireC = null; this.drumA = 0; this.drumT = 0; this.main = null; this.rest(); if (!quiet) this.play('draw', this.w.equip); }
  rest() { for (const [n, p] of Object.entries(this.m.parts)) { p.position.copy(p.userData.rest); p.rotation.set(0, 0, 0); if (n === 'loader' || n === 'shell') p.visible = false; else if (n === 'mag') p.visible = true; } }
  play(name, dur, then) { const c = clipOf(this.id, name); this.snap(); this.main = { c, name, dur: dur || c.dur || 1, t: 0, ei: 0, then }; c.ev?.sort((a, b) => a[0] - b[0]); }
  stop() { if (this.main) { this.snap(); this.main = null; } }
  snap() { this.gPrev = [...this.gOff]; this.pP = this.hl.position.clone(); this.pQ = this.hl.quaternion.clone(); this.xf = 1; }
  get busy() { return this.main?.name; }
  fire() {
    const k = this.w.vm, a = 1 - .45 * this.ads; this.sPos.kick(rnd(-1, 1) * k.z * 3, k.y * 26 * a, k.z * 33 * (1 - .25 * this.ads)); this.sRot.kick(k.up * 27 * a, rnd(-1, 1) * k.up * 5 * a, rnd(-1, 1) * k.roll * 26 * a);
    const c = CLIPS[this.id].fire; if (c) this.fireC = { c, dur: c.dur, t: 0, ei: 0 }; if (this.id === 'sonntag') this.drumT += 60;
    const col = FLASHCOL[this.w.tracer], big = { fern: 1.7, tuer: 1.6, sonntag: 1.35, gluh: 1.3, polter: 1.9, dauer: .8, amts: .85 }[this.id]; this.fm.color.setRGB(...col); this.flashT = .045; this.flashS = big * rnd(.85, 1.15); this.flash.rotation.z = rnd(6.28); this.fl.color.setRGB(col[0] / 4, col[1] / 4, col[2] / 4); this.flP = 5 * big; this.heat = Math.min(1.6, this.heat + .12 * big);
    if (this.id === 'dauer' || this.id === 'amts') this.eject();
  }
  eject(n = 1, back) { for (let i = 0; i < n; i++) { const c = this.caseMesh[this.ci++ % 18]; c.t = 0; c.m.visible = true; this.gun.updateMatrixWorld(); c.m.position.copy(this.m.eject).applyMatrix4(this.gun.matrixWorld); c.m.scale.setScalar(this.id === 'tuer' ? 1.8 : this.id === 'sonntag' ? 1.3 : this.id === 'fern' ? 1.5 : 1); c.v.set(back ? rnd(-.3, .1) : rnd(.9, 1.4), back ? rnd(-.1, .4) : rnd(.7, 1.3), back ? rnd(.5, 1.0) : rnd(-.1, .35)).applyQuaternion(this.root.quaternion); c.w.set(rnd(-20, 20), rnd(-20, 20), rnd(-20, 20)); } }
  dropMag() { const src = this.m.parts.mag; if (!src) return; const d = this.drops ||= {}, o = d[this.id] ||= (() => { const c = src.clone(); c.visible = false; this.R.vmScene.add(c); return { m: c, v: V(), w: V(), t: 9 }; })(); src.updateWorldMatrix(true, false); src.matrixWorld.decompose(o.m.position, o.m.quaternion, o.m.scale); o.m.visible = true; o.t = 0; o.v.set(-.55, .15, -.15).applyQuaternion(this.root.quaternion); o.w.set(rnd(2, 5), rnd(-3, 3), rnd(5, 9)); this.sound.play('magdrop', { vol: .5, delay: .42 }); }
  /** muzzle position in world space, corrected for the different weapon FOV */
  muzzleWorld(cam, out = V()) { out.copy(this.m.muzzle).applyMatrix4(this.gun.matrix); const k = Math.tan(cam.fov * D / 2) / Math.tan(this.R.vmCamera.fov * D / 2); out.x *= k; out.y *= k; return out.applyQuaternion(cam.quaternion).add(cam.position); }
  events(r) { const ev = r.c.ev; if (!ev) return; while (r.ei < ev.length && ev[r.ei][0] <= r.t / r.dur) { const e = ev[r.ei++]; if (e[1] === 's') this.sound.play(e[2], { vol: e[3] ?? .75, wet: .12 }); else if (e[1] === 'k') { this.sPos.kick(0, e[2] * .9, e[2] * .3); this.sRot.kick(e[2] * 160, rnd(-1, 1) * e[2] * 40, rnd(-1, 1) * e[2] * 90); } else if (e[1] === 'shells') this.eject(6, true); else if (e[1] === 'dropmag') this.dropMag(); else if (e[1] === 'steam') this.onEvent('steam'); else if (e[1] === 'case') { this.eject(); this.sound.play('casing', { vol: .5, delay: .28 }); } else this.onEvent(e[1]); } }
  update(dt, s) {
    this.t += dt; this.ads = s.ads; const g = this.gun, m = this.m, A = 1 - s.ads, sp = Math.min(1.4, s.speed / 6.3);
    // clips
    const add = [...Z], o = [...Z]; let spin = null, glow = 0, hand = null, rhand = null, cam = null, open = false, orb = 0;
    for (const p of Object.values(m.parts)) { p.position.copy(p.userData.rest); p.rotation.set(0, 0, 0); }
    if (m.parts.mag) m.parts.mag.visible = this.id !== 'polter' || s.mag > 0; if (m.parts.loader) m.parts.loader.visible = false; if (m.parts.shell) m.parts.shell.visible = false;
    let done = null; for (const key of ['fireC', 'main']) {
      const r = this[key]; if (!r) continue; r.t += dt; this.events(r); if (this[key] !== r) continue; const t = Math.min(1, r.t / r.dur), c = r.c;
      if (c.gun) { track(c.gun, t, o); for (let i = 0; i < 6; i++) add[i] += o[i]; }
      for (const [n, tr] of Object.entries(c.parts || {})) { const p = m.parts[n]; if (!p) continue; track(tr, t, o); p.position.x += o[0]; p.position.y += o[1]; p.position.z += o[2]; p.rotation.set(p.rotation.x + o[3] * D, p.rotation.y + o[4] * D, p.rotation.z + o[5] * D); }
      for (const [n, tr] of Object.entries(c.vis || {})) { let v = 0; for (const k of tr) if (t >= k[0]) v = k[1]; if (m.parts[n]) m.parts[n].visible = !!v; }
      if (c.sp) spin = track(c.sp, t, [...Z]); if (c.glow) { let q = 0; while (q < c.glow.length - 1 && c.glow[q + 1][0] <= t) q++; const A1 = c.glow[q], B1 = c.glow[Math.min(q + 1, c.glow.length - 1)]; glow = lerp(A1[1], B1[1], B1[0] > A1[0] ? smooth((t - A1[0]) / (B1[0] - A1[0])) : 0); } if (c.lh) hand = [c.lh, t]; if (c.rh) rhand = [c.rh, t]; if (c.cam) { cam = track(c.cam, t, [...Z]); open = true; if (c.orb && t >= c.orb[0] && t < c.orb[1]) orb = c.big ? .6 + t * 2.2 : 1; }
      if (r.t >= r.dur) done = (done || []).concat(key);
    }
    if (done) for (const k of done) { const r = this[k]; if (k === 'main') { this.snap(); this.main = null; r.then?.(); if (!this.main) this.onEvent('done:' + r.name); } else this[k] = null; }
    this.xf = Math.max(0, this.xf - dt / .13); const xf = smooth(this.xf); this.gOff = add; if (xf > 0 && !(Math.abs(this.gPrev[3]) > 180)) for (let i = 0; i < 6; i++) add[i] = lerp(add[i], this.gPrev[i], xf);
    if (m.parts.drum) { this.drumA = damp(this.drumA, this.drumT, 22, dt); m.parts.drum.rotation.z += this.drumA * D; }
    if (m.parts.trigger) m.parts.trigger.rotation.x += (s.trigger ? 14 : 0) * D; if (this.hr.userData.index) this.hr.userData.index.rotation.y = damp(this.hr.userData.index.rotation.y, s.trigger ? .28 : .05, 40, dt);
    // look sway, movement lean, bob
    this.sway.x.t = clamp(s.dy * .9, -5, 5) * (.35 + .65 * A); this.sway.y.t = clamp(s.dx * .9, -7, 7) * (.35 + .65 * A); this.sway.z.t = clamp(s.dx * .7, -6, 6) * (.4 + .6 * A) - s.vx * .5 * (.3 + .7 * A); this.sway.step(dt);
    this.mv.x.t = -s.vx * .0014; this.mv.y.t = s.grounded ? 0 : clamp(-s.vy * .0045, -.035, .04); this.mv.z.t = -s.vz * -.0012; this.mv.step(dt);
    this.sPos.step(dt); this.sRot.step(dt);
    this.sprint = damp(this.sprint, s.sprint && !this.main ? 1 : 0, s.sprint ? 11 : 22, dt); const S = smooth(this.sprint), sl = this.slide = damp(this.slide || 0, s.sliding ? 1 : 0, 11, dt);
    const moving = s.grounded && !s.sliding ? sp : 0; this.bobA = damp(this.bobA || 0, moving, 10, dt); this.phase += dt * (5.2 + 4.4 * Math.min(1.4, sp)) * (moving > .05 ? 1 : .0); const ph = this.phase, ba = this.bobA * (1 - .88 * s.ads) * (1 + 1.9 * S);
    const bx = Math.sin(ph) * .0062 * ba, by = -Math.abs(Math.cos(ph)) * .0082 * ba + .003 * ba, br = Math.sin(ph) * 1.1 * ba, brt = Math.cos(ph * 2) * .55 * ba, bre = Math.sin(this.t * 1.3), bre2 = Math.sin(this.t * .85 + 1);
    const at = smooth(s.ads), arc = Math.sin(at * Math.PI), hp = m.hip, ax = -m.sight.x, ay = -m.sight.y, az = -m.ads, ch = s.charge || 0;
    let x = lerp(hp[0], ax, at), y = lerp(hp[1], ay, at) - arc * .012, z = lerp(hp[2], az, at), rx = arc * 2.2, ry = lerp(1.6, 0, at), rz = arc * -5;
    x += -.075 * S - .03 * sl * A; y += -.045 * S + .012 * sl * A; z += .035 * S; rx += -9 * S + 3 * sl * A; ry += 40 * S + 4 * sl * A; rz += 16 * S - 17 * sl * A;
    x += add[0] + bx + this.mv.x.x + this.sPos.x.x + bre2 * .0009 * A; y += add[1] + by + this.mv.y.x + this.sPos.y.x + bre * .0016 * (A * .85 + .15 * .2); z += add[2] + this.mv.z.x + this.sPos.z.x;
    rx += add[3] + brt + this.sRot.x.x - this.sway.x.x + this.mv.y.x * -110 * (.2 + .8 * A) + bre * .18 * A; ry += add[4] + br * .8 + this.sRot.y.x + this.sway.y.x; rz += add[5] + br * -1.2 + this.sRot.z.x + this.sway.z.x;
    if (ch > 0) { const q = ch * ch; x += rnd(-1, 1) * .0012 * q; y += rnd(-1, 1) * .0012 * q; z += .012 * q; }
    g.position.set(x, y, z); E.set(rx * D, ry * D, rz * D); g.quaternion.setFromEuler(E); g.updateMatrix(); this.camRoll = this.main && !open ? (add[5] * .05 + add[4] * -.012) * D : 0; const gm = spin ? g.matrix.clone() : g.matrix, gq = spin ? g.quaternion.clone() : g.quaternion; if (spin) { g.quaternion.multiply(new THREE.Quaternion().setFromEuler(E.set(spin[3] * D, spin[4] * D, spin[5] * D))); g.updateMatrix(); }
    // hands
    const place = (h, tr, base, M = gm, Q = gq) => { const p = V(), q = new THREE.Quaternion(); if (tr) { const [k, t] = tr; let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const a = k[i], b = k[Math.min(i + 1, k.length - 1)], L = b[0] - a[0], u = L > 0 ? (ease[b[8]] || smooth)(clamp((t - a[0]) / L, 0, 1)) : 0; const P = (w, op, oq) => { const c = m.a[w[1]]; op.set((w[2] || 0) + c.p.x, (w[3] || 0) + c.p.y, (w[4] || 0) + c.p.z); oq.setFromEuler(E.set((w[5] || 0) * D, (w[6] || 0) * D, (w[7] || 0) * D)).multiply(c.q); }; const p2 = V(), q2 = new THREE.Quaternion(); P(a, p, q); P(b, p2, q2); p.lerp(p2, u); q.slerp(q2, u); } else { p.copy(m.a[base].p); q.copy(m.a[base].q); } h.position.copy(p).applyMatrix4(M); h.quaternion.copy(Q).multiply(q); };
    place(this.hr, rhand, 'R'); place(this.hl, hand, 'L'); if (xf > 0 && this.pP) { this.hl.position.lerp(this.pP, xf); this.hl.quaternion.slerp(this.pQ, xf); }
    this.ho.visible = open; this.hl.visible = !open; if (open) { this.ho.position.set(cam[0], cam[1], cam[2]); this.ho.quaternion.setFromEuler(E.set(cam[3] * D, cam[4] * D, cam[5] * D)); }
    this.orb.visible = orb > 0; if (orb) { this.orb.position.set(-.012, .035, -.05).applyQuaternion(this.ho.quaternion).add(this.ho.position); this.orb.scale.setScalar(orb * (1 + .08 * Math.sin(this.t * 40))); this.orbL.intensity = 1.6 * orb; } else this.orbL.intensity = 0;
    const el = (h, ex, ey, ez) => { const arm = h.userData.arm, w = arm.position.clone().applyQuaternion(h.quaternion).add(h.position), zz = V(ex, ey, ez).sub(w).normalize(), xx = V(0, 1, 0).cross(zz).normalize(), yy = zz.clone().cross(xx); arm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz)).premultiply(h.quaternion.clone().invert()); };
    el(this.hr, .30 - .1 * at, -.40, .14); el(this.hl, -.30 + .06 * at, -.44, .06); if (open) el(this.ho, -.34, -.5, .1);
    // flash, glow and heat
    this.flashT = (this.flashT || 0) - dt; const f = Math.max(0, this.flashT / .045); this.flash.visible = f > 0; if (f > 0) { const q = this.flashS * (.55 + .45 * f); this.f1.scale.setScalar(.2 * q); this.f2.scale.set(.42 * q, .13 * q, 1); this.f3.scale.set(.13 * q, .42 * q, 1); this.f2.position.z = this.f3.position.z = -.1 * q; this.fm.opacity = f; }
    this.flP = damp(this.flP || 0, 0, 26, dt); this.fl.intensity = this.flP + ch * .8; this.fl.position.copy(m.muzzle).applyMatrix4(g.matrix).applyQuaternion(this.root.quaternion); this.heat = Math.max(0, this.heat - dt * .45); this.glut = damp(this.glut || 0, s.glut || 0, 6, dt);
    m.glow.color.copy(m.glow.userData.base).multiplyScalar(.7 + ch * ch * 2.2 + Math.min(1, this.heat) * .8 + glow + this.glut * (1.3 + .5 * Math.sin(this.t * 9)) + .06 * Math.sin(this.t * 3));
    // environment follows the real camera
    this.root.quaternion.copy(this.R.camera.quaternion); this.R.vmCamera.quaternion.copy(this.R.camera.quaternion); const vf = lerp(54, this.w.fullScope ? 40 : 44, at); if (Math.abs(vf - this.R.vmCamera.fov) > .01) { this.R.vmCamera.fov = vf; this.R.vmCamera.updateProjectionMatrix(); }
    this.sunK = damp(this.sunK, s.sun, 9, dt); this.sun.position.copy(s.sunDir); this.sun.intensity = .25 + 5.0 * this.sunK; this.R.vmScene.environmentIntensity = .95 + .3 * this.sunK;
    for (const c of this.caseMesh) if (c.m.visible) { c.t += dt; c.v.y -= 6.5 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; if (c.t > .75) c.m.visible = false; }
    for (const c of Object.values(this.drops || {})) if (c.m.visible) { c.t += dt; c.v.y -= 6.5 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.z += c.w.z * dt; if (c.t > .7 || s.hidden) c.m.visible = false; }
    this.root.visible = !s.hidden; for (const c of this.caseMesh) if (s.hidden) c.m.visible = false;
    g.scale.setScalar(1); this.sway.x.t = this.sway.y.t = 0;
  }
}
