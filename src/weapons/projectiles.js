// Meshes for everything that flies or lies around: grenades, rockets and ammo boxes.
import { Build } from './builder.js';
import { glowMat } from './materials.js';

const GREEN = [0.5, 3, 1.2];
/** fragmentation grenade with lever and pin */
export const grenadeMesh = () => fragOn(new Build(glowMat(5, 0.6, 0.4))).done({}).group;
/** the same as a part of something else */
export function fragOn(b) {
  b.cyl('olive', 0, -0.064, 0, 0.031, 0.014, { axis: 'y', r2: 0.0405, b: 0.003 })
    .cyl('olive', 0, -0.052, 0, 0.0385, 0.076, { axis: 'y' })
    .cyl('olive', 0, 0.022, 0, 0.0415, 0.022, { axis: 'y', r2: 0.024, b: 0.003 });
  for (const y of [-0.05, -0.0255, -0.001]) b.cyl('olive', 0, y, 0, 0.0415, 0.0225, { axis: 'y', b: 0.0022, seg: 32 });
  // the fuze with its lever, which lies over the shoulder on the side of the fingers, and the ring of the pin
  b.cyl('dark', 0, 0.042, 0, 0.0165, 0.018, { axis: 'y' })
    .prof(
      'steel',
      [
        [-0.024, 0.06],
        [-0.026, 0.069],
        [-0.008, 0.08],
        [0.018, 0.08],
        [0.0255, 0.074],
        [0.02, 0.058],
        [-0.01, 0.055]
      ],
      0.021,
      0.002
    ) // prettier-ignore
    .cyl('dark', -0.0125, 0.0675, 0.004, 0.0042, 0.025, { axis: 'x', b: 0.001 })
    .prof(
      'steel',
      [
        [0.012, 0.0805],
        [0.026, 0.0775],
        [0.05, 0.022, 0.044, 0.05],
        [0.0495, -0.014],
        [0.0465, -0.014],
        [0.0465, 0.022, 0.041, 0.049],
        [0.022, 0.0725]
      ],
      0.0135,
      0.0008
    ) // prettier-ignore
    .tor('steel', 0.026, 0.061, 0.022, 0.0185, 0.0019, { rot: [0, 0.6, 0], seg: 32 })
    .cyl('glow', 0, 0.079, 0, 0.004, 0.004, { axis: 'y' });
  return b;
}
/** 40 mm round of the M79 in flight */
export function shellMesh() {
  return new Build(glowMat(...GREEN))
    .cyl('olive', 0, 0, -0.05, 0.024, 0.055, { seg: 20 })
    .cyl('brass', 0, 0, 0.005, 0.024, 0.05, { seg: 20, r2: 0.007, b: 0.004 })
    .done({}).group;
}
export function rocketMesh() {
  const b = new Build(glowMat(6, 3.4, 1));
  b.cyl('dark', 0, 0, -0.3, 0.015, 0.2)
    .cyl('olive', 0, 0, -0.1, 0.018, 0.05, { r2: 0.043, b: 0.001 })
    .cyl('olive', 0, 0, -0.05, 0.043, 0.04, { b: 0.001 })
    .cyl('olive', 0, 0, -0.01, 0.044, 0.13, { r2: 0.012, b: 0.001 })
    .cyl('steel', 0, 0, 0.12, 0.0105, 0.03, { r2: 0.006 });
  for (let i = 0; i < 4; i++)
    b.box('dark', i % 2 ? 0 : (i - 1) * 0.04, i % 2 ? (i - 2) * 0.04 : 0, -0.29, i % 2 ? 0.003 : 0.055, i % 2 ? 0.055 : 0.003, 0.05, 0.0008);
  return b.cyl('glow', 0, 0, -0.31, 0.012, 0.01).done({}).group;
}
/** green ammo can */
export function ammoMesh() {
  const b = new Build(glowMat(...GREEN));
  b.box('olive', 0, 0, 0, 0.17, 0.19, 0.32, 0.01)
    .box('olive', 0, 0.105, 0, 0.18, 0.03, 0.33, 0.006)
    .box('dark', 0, 0.09, 0.168, 0.06, 0.06, 0.012, 0.003);
  b.tube(
    'dark',
    [
      [0, 0.12, -0.06],
      [0, 0.155, -0.04],
      [0, 0.155, 0.04],
      [0, 0.12, 0.06]
    ],
    0.006
  );
  for (const s of [-1, 1]) b.box('glow', s * 0.086, 0.0, 0, 0.003, 0.018, 0.2, 0.001);
  return b.done({}).group;
}
