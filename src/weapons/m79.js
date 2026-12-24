// M79: breaks open at the hinge, the empty case flies out, a new grenade goes into the open end of the barrel.
import * as THREE from 'three';
import { V } from '../util.js';
import { Z } from './moves.js';

const OPEN = -46,
  TILT = 4,
  D = Math.PI / 180,
  HINGE = V(0, 0.012, -0.07),
  REST = V(0, 0.044, 0.07), // the grenade in the closed barrel, seen from the hinge
  HAND = V(0, 0.036, -0.04); // Lm of the model
/** the grenade on its way: [t, x, y, z, rx, ry, rz, ease] seen from the open barrel, z along it; 0 is home */
const SHELL = [
  [0.35, -0.13, -0.23, -0.03, 40, 0, 24],
  [0.43, -0.055, -0.07, 0.115, 16, 0, 10],
  [0.485, 0, 0.002, 0.125, 0, 0, 0],
  [0.52, 0, 0, 0.1, 0, 0, 0],
  [0.585, ...Z, 'i']
];
/** the hand that carries it lies under the case and stays outside while the fingers push it home; it is less steep than the barrel, so that one can see the grenade go in */
const carry = ([t, x, y, z, rx, ry, rz, e]) => {
  const back = Math.max(0, 0.1 - Math.max(z, 0)) * (t > 0.5 ? 0.46 : 0),
    p = V(0, -0.036, -0.01 + back)
      .applyEuler(new THREE.Euler(rx * D, ry * D, rz * D))
      .add(REST)
      .add(V(x, y, z))
      .applyEuler(new THREE.Euler(OPEN * D, 0, 0))
      .add(HINGE)
      .sub(HAND);
  return [t, 'M', p.x, p.y, p.z, TILT + rx * 0.5, 20, 40 + rz, e];
};
export const M79_RELOAD = {
  dur: 1.94,
  gun: [
    [0, ...Z],
    [0.1, -0.05, 0.045, 0.02, 14, 14, -14, 'o'],
    [0.15, -0.05, 0.02, 0.05, 22, 16, -16, 'o'],
    [0.22, -0.055, 0.035, 0.05, 26, 18, -18],
    [0.5, -0.055, 0.03, 0.055, 27, 18, -18],
    [0.585, -0.055, 0.018, 0.045, 23, 18, -18, 'i'],
    [0.62, -0.053, 0.03, 0.052, 26, 17, -17, 'o'],
    [0.68, -0.04, 0.02, 0.05, 20, 12, -10],
    [0.735, -0.03, 0.075, 0.0, 0, 8, -4, 'i3'],
    [0.8, -0.02, 0.035, 0.0, 9, 4, 0, 'o'],
    [1, ...Z]
  ],
  parts: {
    barrel: [
      [0, ...Z],
      [0.1, ...Z],
      [0.16, 0, 0, 0, OPEN, 0, 0, 'b'],
      [0.6, 0, 0, 0, OPEN, 0, 0],
      [0.69, 0, 0, 0, OPEN + 5, 0, 0],
      [0.735, ...Z, 'i3'],
      [1, ...Z]
    ],
    mag: [[0, ...Z], [0.165, ...Z], [0.215, 0, 0.004, 0.12, 0, 0, 0, 'o'], [0.216, ...SHELL[0].slice(1)], ...SHELL, [1, ...Z]]
  },
  vis: {
    mag: [
      [0, 1],
      [0.215, 0],
      [0.35, 1]
    ],
    nose: [
      [0, 0],
      [0.35, 1]
    ]
  }, // what comes out is only the empty case
  lh: [
    [0, 'L'],
    [0.1, 'L'],
    [0.16, 'L', 0, -0.05, 0.02],
    [0.24, 'L', -0.09, -0.2, 0.07],
    ...SHELL.map(carry),
    [0.61, ...carry([0.585, 0, 0, 0.004, 0, 0, 0]).slice(1, 8)],
    [0.655, 'M', -0.06, 0.03, 0.06, TILT, 20, 40],
    [0.71, 'L', 0, -0.05, 0.02],
    [0.735, 'L', 0, 0, 0, 0, 0, 0, 'i'],
    [0.9, 'L']
  ],
  ev: [
    [0.02, 's', 'cloth'],
    [0.11, 's', 'cylopen'],
    [0.16, 'k', 0.3],
    [0.215, 'case'],
    [0.32, 's', 'cloth', 0.6],
    [0.575, 's', 'magin'],
    [0.58, 'ammo'],
    [0.585, 'k', 0.45],
    [0.725, 's', 'cylclose'],
    [0.735, 'k', 0.9]
  ]
};
