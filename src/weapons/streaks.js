// Models of the streaks that are not in models.js: the two planes in the sky, and what a hand holds. -z is forward.
import * as THREE from 'three';
import { Build } from './builder.js';
import { glowMat } from './materials.js';

/** a reconnaissance plane: long wings, a tail like an upside-down V and a propeller at the back */
function plane(skin, glow) {
  const b = new Build(glow);
  b.prof(skin, [[-0.42, 0.03], [-0.4, 0.07], [0.1, 0.085], [0.24, 0.125, 0.17, 0.12], [0.4, 0.06, 0.38, 0.125], [0.36, 0.0, 0.41, 0.0], [-0.36, 0.0]], 0.105, 0.03); // prettier-ignore
  // wings that get slimmer to their tips, with their flaps
  b.plan(skin, [[-0.752, 0.05], [0, 0.088], [0.752, 0.05], [0.752, 0.002], [0, -0.03], [-0.752, 0.002]], 0.063, 0.014, 0.004); // prettier-ignore
  // intake on the back, exhaust, the seam of the nose, and hatches
  b.prof(
    'dark',
    [
      [-0.34, 0.07],
      [-0.33, 0.112],
      [-0.21, 0.108],
      [-0.17, 0.074]
    ],
    0.046,
    0.006
  )
    .box('black', 0, 0.096, -0.189, 0.032, 0.018, 0.006, 0.002, [0.5, 0, 0])
    .box('dark', 0, 0.0845, 0.02, 0.07, 0.004, 0.09, 0.0015)
    .cyl('dark', 0, 0.045, -0.47, 0.026, 0.055, { r2: 0.036, seg: 28 })
    .cyl('steel', 0, 0.045, -0.492, 0.009, 0.026, { r2: 0.016 });
  for (const s of [-1, 1]) {
    b.plan('dark', [[s * 0.16, -0.021], [s * 0.7, 0.0045], [s * 0.7, 0.0005], [s * 0.16, -0.0285]], 0.0635, 0.0145, 0.001); // prettier-ignore
    b.box('dark', s * 0.0525, 0.045, 0.18, 0.004, 0.03, 0.07, 0.0015).cyl('dark', s * 0.031, 0.069, -0.3, 0.009, 0.05, { b: 0.002, bore: 0.006 });
    b.box(skin, s * 0.13, -0.035, -0.36, 0.27, 0.01, 0.075, 0.004, [0, 0, -s * 0.72]).box(
      'dark',
      s * 0.13,
      -0.035,
      -0.392,
      0.2,
      0.0085,
      0.014,
      0.001,
      [0, 0, -s * 0.72]
    );
    b.box('glow', s * 0.752, 0.07, 0.028, 0.006, 0.01, 0.04, 0.001).box('glow', s * 0.6, 0.061, 0.026, 0.16, 0.005, 0.014, 0.001);
    b.cyl('dark', s * 0.036, -0.075, 0.12, 0.006, 0.1, { axis: 'y' })
      .cyl('rubber', s * 0.036 - 0.007, -0.085, 0.12, 0.02, 0.014, { axis: 'x', b: 0.004 })
      .cyl('steel', s * 0.036 - 0.009, -0.085, 0.12, 0.008, 0.018, { axis: 'x', b: 0.001 });
    // one blade of the propeller
    b.frame('rubber', [[s * 0.008, 0.037], [s * 0.06, 0.03], [s * 0.165, 0.036], [s * 0.172, 0.045], [s * 0.165, 0.052], [s * 0.06, 0.058], [s * 0.008, 0.053]], -0.482, 0.006, 0.0012); // prettier-ignore
  }
  return b;
}
export const uavMesh = glow =>
  plane('grey', glow)
    .cyl('dark', 0, -0.03, 0.27, 0.036, 0.04, { axis: 'y', b: 0.004, seg: 32 })
    .add('black', new THREE.SphereGeometry(0.037, 28, 18).translate(0, -0.044, -0.27))
    .cyl('dark', 0, -0.047, 0.296, 0.022, 0.012, { bore: 0.0175, deep: 0.004, b: 0.002, seg: 28 })
    .cyl('glass', 0, -0.047, 0.302, 0.0175, 0.003, { seg: 28 })
    .done({}).group;
/** the same plane in black: transmitters under the wings and a row of aerials on its back */
export function jamMesh(glow) {
  const b = plane('black', glow);
  for (const s of [-1, 1]) {
    b.box('dark', s * 0.36, 0.045, 0.03, 0.014, 0.04, 0.06, 0.002)
      .cyl('grey', s * 0.36, 0.0, -0.1, 0.034, 0.24, { b: 0.008, seg: 32 })
      .cyl('dark', s * 0.36, 0.0, 0.14, 0.034, 0.05, { r2: 0.012, b: 0.002, seg: 32 })
      .cyl('dark', s * 0.36, 0.0, -0.04, 0.0352, 0.012, { b: 0.002, seg: 32 })
      .cyl('dark', s * 0.36, 0.0, 0.05, 0.0352, 0.012, { b: 0.002, seg: 32 })
      .tor('glow', s * 0.36, 0.0, 0.1, 0.0345, 0.0016);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283 + 1.57;
      b.box('dark', s * 0.36 + Math.cos(a) * 0.042, Math.sin(a) * 0.042, -0.075, 0.022, 0.004, 0.045, 0.001, [0, 0, a]);
    }
  }
  for (let i = 0; i < 4; i++) b.prof('steel', [0, 1, 2, 3].map(k => [[0.0, -0.045], [-0.024, 0.042], [-0.034, 0.042], [-0.022, -0.045]][k]).map(([f, y]) => [0.095 - i * 0.055 + f, 0.118 + y]), 0.005, 0.0012); // prettier-ignore
  return b.done({}).group;
}
/** the charge that is driven into the ground: a heavy stick grenade, its head hangs below the fist and strikes with a plate and three prongs */
export function slamMesh() {
  const b = new Build(glowMat(7, 1.6, 0.3)),
    y = (mat, r, from, to, o = {}) => b.cyl(mat, 0, from, 0, r, to - from, { axis: 'y', b: 0.0015, seg: 40, ...o });
  // handle with a cap on top, whose ring holds the safety pin
  y('dark', 0.0155, -0.066, 0.056, { seg: 28 });
  for (let i = 0; i < 8; i++) y('rubber', 0.0175, -0.0535 + i * 0.0135, -0.0425 + i * 0.0135, { seg: 28 });
  y('steel', 0.0165, 0.054, 0.059, { seg: 28 });
  y('dark', 0.0185, 0.059, 0.071, { seg: 28, b: 0.003 });
  b.cyl('steel', -0.024, 0.065, 0, 0.0022, 0.048, { axis: 'x', seg: 20 }).tor('steel', 0.03, 0.0535, 0, 0.0115, 0.0016, {
    rot: [0, 0.5, 0],
    seg: 28
  });
  // head: a drum with a shoulder, screwed to a collar
  y('dark', 0.0235, -0.073, -0.06, { b: 0.003 });
  y('olive', 0.054, -0.09, -0.073, { r2: 0.026 });
  y('olive', 0.058, -0.166, -0.088, { b: 0.004 });
  y('white', 0.0584, -0.109, -0.103, { b: 0.0005 });
  y('dark', 0.0605, -0.1315, -0.119, { b: 0.002 });
  y('glow', 0.0612, -0.1268, -0.1237, { b: 0.0005 });
  y('dark', 0.0605, -0.176, -0.162, { b: 0.003 });
  y('steel', 0.052, -0.186, -0.174, { b: 0.003 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    b.cyl('steel', Math.sin(a) * 0.0598, -0.169, Math.cos(a) * 0.0598, 0.0042, 0.0022, { axis: 'out', b: 0.0006, seg: 20 });
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.cyl('dark', Math.sin(a) * 0.034, -0.191, Math.cos(a) * 0.034, 0.0095, 0.007, { axis: 'y', b: 0.0015, seg: 6 });
    b.cyl('steel', Math.sin(a) * 0.034, -0.222, Math.cos(a) * 0.034, 0.0014, 0.032, { axis: 'y', r2: 0.0065, b: 0.0004, seg: 20 });
  }
  return b.done({}).group;
}
/** an injector, lying on its side with the needle ahead: a glass tube in a cage, a shining thread of what is in it */
export function driveMesh() {
  const b = new Build(glowMat(1.7, 0.75, 0.06));
  b.cyl('serum', 0, 0, -0.045, 0.0128, 0.09, { seg: 28 })
    .cyl('glow', 0, 0, -0.044, 0.0035, 0.088, { seg: 20 })
    .cyl('vial', 0, 0, -0.0453, 0.0158, 0.0906, { seg: 28, tube: 0.0145 })
    .cyl('black', 0, 0, -0.085, 0.022, 0.042, { b: 0.004, seg: 28 })
    .cyl('black', 0, 0, 0.043, 0.022, 0.032, { b: 0.004, r2: 0.014, seg: 28 })
    .cyl('dark', 0, 0, -0.0568, 0.0228, 0.006, { b: 0.0015, seg: 28 })
    .cyl('dark', 0, 0, 0.0482, 0.0225, 0.006, { b: 0.0015, seg: 28 })
    .cyl('steel', 0, 0, 0.072, 0.007, 0.021, { r2: 0.004 })
    .cyl('steel', 0, 0, 0.091, 0.0014, 0.052)
    .cyl('steel', 0, 0, -0.125, 0.008, 0.045)
    .cyl('dark', 0, 0, -0.135, 0.02, 0.012, { b: 0.003, seg: 28 })
    .cyl('rubber', 0, 0, -0.138, 0.016, 0.005, { b: 0.0015, seg: 28 })
    .box('dark', 0, 0, -0.0775, 0.085, 0.012, 0.012, 0.003);
  for (const a of [0.5, 2.6, 4.7]) b.box('steel', Math.cos(a) * 0.0185, Math.sin(a) * 0.0185, 0, 0.005, 0.005, 0.1, 0.001, [0, 0, a]);
  return b.done({}).group;
}
