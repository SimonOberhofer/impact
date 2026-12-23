// M79: breaks open at the hinge, the empty case flies out, a new grenade goes into the open end of the barrel.
import * as THREE from 'three';
import { V } from '../util.js';
import { Z } from './moves.js';

const OPEN = -46, TILT = 4, D = Math.PI / 180,
  HINGE = V(0, 0.012, -0.07), REST = V(0, 0.044, 0.07), // the grenade in the closed barrel, seen from the hinge
  HAND = V(0, 0.036, -0.04); // Lm of the model
/** the grenade on its way: [t, x, y, z, rx, ry, rz, ease] seen from the open barrel, z along it; 0 is home */
const SHELL = [[.35, -.13, -.23, -.03, 40, 0, 24], [.43, -.055, -.07, .115, 16, 0, 10], [.485, 0, .002, .125, 0, 0, 0], [.52, 0, 0, .1, 0, 0, 0], [.585, ...Z, 'i']];
/** the hand that carries it lies under the case and stays outside while the fingers push it home; it is less steep than the barrel, so that one can see the grenade go in */
const carry = ([t, x, y, z, rx, ry, rz, e]) => {
  const back = Math.max(0, .1 - Math.max(z, 0)) * (t > .5 ? .46 : 0),
    p = V(0, -.036, -.01 + back).applyEuler(new THREE.Euler(rx * D, ry * D, rz * D)).add(REST).add(V(x, y, z)).applyEuler(new THREE.Euler(OPEN * D, 0, 0)).add(HINGE).sub(HAND);
  return [t, 'M', p.x, p.y, p.z, TILT + rx * .5, 20, 40 + rz, e];
};
export const M79_RELOAD = {
  gun: [[0, ...Z], [.1, -.05, .045, .02, 14, 14, -14, 'o'], [.15, -.05, .02, .05, 22, 16, -16, 'o'], [.22, -.055, .035, .05, 26, 18, -18], [.5, -.055, .03, .055, 27, 18, -18], [.585, -.055, .018, .045, 23, 18, -18, 'i'], [.62, -.053, .03, .052, 26, 17, -17, 'o'], [.68, -.04, .02, .05, 20, 12, -10], [.735, -.03, .075, .0, 0, 8, -4, 'i3'], [.8, -.02, .035, .0, 9, 4, 0, 'o'], [1, ...Z]],
  parts: {
    barrel: [[0, ...Z], [.1, ...Z], [.16, 0, 0, 0, OPEN, 0, 0, 'b'], [.6, 0, 0, 0, OPEN, 0, 0], [.69, 0, 0, 0, OPEN + 5, 0, 0], [.735, ...Z, 'i3'], [1, ...Z]],
    mag: [[0, ...Z], [.165, ...Z], [.215, 0, .004, .12, 0, 0, 0, 'o'], [.216, ...SHELL[0].slice(1)], ...SHELL, [1, ...Z]]
  },
  vis: { mag: [[0, 1], [.215, 0], [.35, 1]], nose: [[0, 0], [.35, 1]] }, // what comes out is only the empty case
  lh: [[0, 'L'], [.1, 'L'], [.16, 'L', 0, -.05, .02], [.24, 'L', -.09, -.2, .07], ...SHELL.map(carry), [.61, ...carry([.585, 0, 0, .004, 0, 0, 0]).slice(1, 8)], [.655, 'M', -.06, .03, .06, TILT, 20, 40], [.71, 'L', 0, -.05, .02], [.735, 'L', 0, 0, 0, 0, 0, 0, 'i'], [.9, 'L']],
  ev: [[.02, 's', 'cloth'], [.11, 's', 'cylopen'], [.16, 'k', .3], [.215, 'case'], [.32, 's', 'cloth', .6], [.575, 's', 'magin'], [.58, 'ammo'], [.585, 'k', .45], [.725, 's', 'cylclose'], [.735, 'k', .9]]
};
