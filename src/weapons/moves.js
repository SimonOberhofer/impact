// Movements that several weapons share: both kinds of changing a magazine and taking a weapon up. The format is explained in clips.js.

export const Z = [0, 0, 0, 0, 0, 0];
/**
 * What the thumb does on a phone, as keys for `tap`: [t, how far it is down, on which spot]. dur: seconds of the clip, L: for every spot
 * [t of the touch, seconds it stays down, how far it is drawn along towards the next one meanwhile]. It lifts off, is on its way to
 * the next spot at the same time and comes down there, so that it never stops in the air to change its mind
 */
export const taps = (dur, L) => {
  const DOWN = 0.13, UP = 0.12, keys = [[0, 0, 0], [L[0][0] - DOWN / dur, 0, 0]];
  L.forEach(([t, hold, drag = 0], i) => {
    const off = t + hold / dur, next = L[i + 1]?.[0];
    keys.push([t, 1, i], [off, 1, i + drag]);
    if (!next) return void keys.push([off + UP / dur, 0, i], [1, 0, i]);
    // in the air: up while it is on its way, down when it is nearly there
    const air = next - off;
    keys.push([off + air * 0.3, 0.25, i + drag + (1 - drag) * 0.25], [off + air * 0.5, 0, i + drag + (1 - drag) * 0.6], [off + air * 0.72, 0.3, i + 1 - (1 - drag) * 0.1]);
  });
  return keys.map(([t, ...k]) => [+t.toFixed(4), ...k.map(v => +v.toFixed(3))]);
};
/** the pose `T` with something added to it, for the small movements around it */
export const by = (T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => [T[0] + x, T[1] + y, T[2] + z, T[3] + rx, T[4] + ry, T[5] + rz];
export const much = (T, k) => T.map(v => v * k);
/**
 * Reload with rounds left: the weapon comes up in front of the chest with the magazine well towards the eye, the magazine
 * is drawn out, goes to the belt, a full one comes back and is pushed home, which lifts the whole weapon.
 * dur: seconds, T: where the weapon is held meanwhile, m: the way the magazine leaves it
 */
export const magReload = (dur, T, m, extra) => ({ dur, ...extra,
  gun: [[0, ...Z], [.045, .004, -.01, .006, -3, -2, 4], [.15, ...by(T, 0, .006, 0, 3, 2, -3), 'o'], [.2, ...T], [.245, ...by(T, -.002, -.02, .004, -5, 1, -3), 'i'], [.31, ...by(T, 0, .01, 0, 3, 2, 0), 'o'], [.42, ...by(T, .004, .004, 0, 0, 4, 3)], [.56, ...by(T, .004, -.002, .004, -2, 2, 4)], [.63, ...by(T, 0, -.01, 0, -2, 0, 1)], [.67, ...by(T, 0, .03, -.008, 6, -1, -4), 'o'], [.74, ...by(T, 0, -.004, 0, -1, 0, 0)], [.79, ...much(T, .9)], [.93, -.004, -.007, .002, -2, -2, 3], [1, ...Z]],
  parts: { mag: [[0, ...Z], [.205, ...Z], [.245, m[0] * .18, m[1] * .2, m[2] * .18, m[3] * .3, 0, 0, 'i'], [.34, m[0], m[1], m[2], m[3], m[4] || 0, m[5] || 0], [.40, m[0] * 2.2, m[1] * 2.1, m[2] * 2, m[3] * 1.6, 0, 0, 'i'], [.45, m[0] * 2.4, m[1] * 2, m[2] * 1.2, m[3], 0, 0], [.55, m[0] * .7, m[1] * .52, m[2] * .5, m[3] * .8, 0, 0, 'o'], [.605, m[0] * .1, m[1] * .15, m[2] * .1, m[3] * .15, 0, 0], [.655, ...Z, 'i3'], [1, ...Z]] },
  lh: [[0, 'L'], [.05, 'L', -.004, -.006, .004], [.145, 'M', -.03, -.04, .02], [.19, 'M'], [.205, 'M'], [.245, 'M', m[0] * .18, m[1] * .2, m[2] * .18, 0, 0, 0, 'i'], [.34, 'M', m[0], m[1], m[2]], [.40, 'M', m[0] * 2.2, m[1] * 2.1, m[2] * 2, 0, 0, 0, 'i'], [.45, 'M', m[0] * 2.4, m[1] * 2, m[2] * 1.2], [.55, 'M', m[0] * .7, m[1] * .52, m[2] * .5, 0, 0, 0, 'o'], [.605, 'M', m[0] * .1, m[1] * .15, m[2] * .1], [.655, 'M', 0, 0, 0, 0, 0, 0, 'i3'], [.71, 'M'], [.79, 'L', -.05, -.05, .03], [.88, 'L', 0, -.012, 0], [.93, 'L']],
  ev: [[.02, 's', 'cloth'], [.22, 's', 'magout'], [.645, 's', 'magin'], [.65, 'ammo'], [.655, 'k', .5]] });
/** taking the weapon up; during the first part the old one is still being put away, see ViewModel.set */
export const drawClip = { gun: [[0, .04, -.34, .1, -46, -22, 40], [.2, .04, -.34, .1, -46, -22, 40], [.6, -.012, .02, -.012, 8, 5, -9, 'o'], [.8, .003, -.007, .004, -2, -1, 2], [1, ...Z]], lh: [[0, 'L', -.1, -.12, .1], [.4, 'L', -.07, -.06, .06], [.64, 'L', 0, 0, 0, 0, 0, 0, 'i']], ev: [[.02, 's', 'cloth'], [.6, 's', 'thunk', .5], [.64, 'k', .3]] };
/**
 * Empty reload: the spent magazine is flicked out and falls, a fresh one is slammed in, then the action is closed.
 * finish: 'rack' pulls the handle back and lets go, 'slap' knocks a locked handle forward from above,
 *         'catch' hits the bolt release on the left side of the receiver.
 */
export function flick(dur, tilt, m, travel, { far = 0, finish = 'rack', part = 'bolt', locked = true } = {}) {
  const side = by(tilt, .004 - far * .3, -.012, .02 - far, -4, -8, -2), h = q => [m[0] * q, m[1] * q, m[2] * q], back = locked ? travel : 0;
  const open = [[0, 0, 0, back, 0, 0, 0], [.6, 0, 0, back, 0, 0, 0]];
  const act = {
    rack: { part: [...open, [.65, 0, 0, travel * 1.25, 0, 0, 0, 'i'], [.67, 0, 0, travel * 1.25, 0, 0, 0], [.69, ...Z, 'i'], [1, ...Z]], lh: [[.585, 'B', 0, 0, back], [.6, 'B', 0, 0, back], [.65, 'B', 0, 0, travel * 1.25, 0, 0, 0, 'i'], [.675, 'B', -.02, .008, travel * 1.4]], ev: [[.64, 's', 'boltback'], [.685, 's', 'boltfwd'], [.69, 'k', .5]] },
    slap: { part: [...open, [.672, 0, 0, back, 0, 0, 0], [.7, ...Z, 'i'], [1, ...Z]], lh: [[.58, 'B', -.03, .07, travel * 1.1], [.63, 'B', -.03, .09, travel], [.675, 'B', 0, .012, travel, 0, 0, 0, 'i3'], [.7, 'B', .004, -.045, travel * .4, 0, 0, 0, 'o']], ev: [[.685, 's', 'boltfwd'], [.69, 'k', 1]] },
    catch: { part: [...open, [.655, 0, 0, back, 0, 0, 0], [.675, ...Z, 'i'], [1, ...Z]], lh: [[.57, 'M', -.075, .085, .03], [.61, 'M', -.08, .088, .03], [.655, 'M', -.034, .078, .02, 0, 0, 0, 'i3'], [.69, 'M', -.04, .078, .02]], ev: [[.66, 's', 'boltfwd'], [.665, 'k', .6]] }
  }[finish];
  return { dur,
    gun: [[0, ...Z], [.035, .004, -.01, .006, -3, -2, 4], [.08, ...by(much(tilt, .8), 0, .01, 0, 8, 0, 10), 'o'], [.12, ...by(tilt, -.02, -.03, .01, -12, 4, -22), 'i'], [.18, ...by(tilt, 0, .004, 0, 0, 3, -8), 'o'], [.3, ...by(tilt, 0, .012, 0, 2, 3, 4)], [.42, ...by(tilt, 0, -.012, .004, -3, 1, 3)], [.46, ...by(tilt, 0, .036, -.01, 8, 0, -5), 'o'], [.53, ...side], [.585, ...side], [.65, ...by(side, 0, 0, .025, 5), 'i'], [.7, ...by(side, 0, .012, -.018, -4, 2, 4), 'o'], [.78, ...much(tilt, .85)], [.93, -.004, -.007, .002, -2, -2, 3], [1, ...Z]],
    parts: { mag: [[0, ...Z], [.105, ...Z], [.106, ...h(1.9), 0, 0, 0], [.27, ...h(1.9), m[3], 0, 0], [.37, ...h(.42), m[3] * .8, 0, 0], [.41, ...h(.13), m[3] * .2, 0, 0], [.44, ...Z, 'i3'], [1, ...Z]], [part]: act.part },
    vis: { mag: [[0, 1], [.106, 0], [.24, 1]] },
    lh: [[0, 'L'], [.08, 'L', -.04, -.05, .03], [.2, 'M', ...h(1.9)], [.27, 'M', ...h(1.9)], [.37, 'M', ...h(.42)], [.41, 'M', ...h(.13)], [.44, 'M', 0, 0, 0, 0, 0, 0, 'i3'], [.47, 'M'], ...act.lh, [.88, 'L', -.012, -.018, 0], [.95, 'L']],
    ev: [[.02, 's', 'cloth'], [.09, 's', 'magout'], [.105, 'dropmag'], [.11, 'k', .3], [.43, 's', 'magin'], [.44, 'ammo'], [.445, 'k', .8], ...act.ev]
  };
}
