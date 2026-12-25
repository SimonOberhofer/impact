// Models of the streaks that are not in models.js: the two planes in the sky, and what a hand holds. -z is forward.
import { Build } from './builder.js';
import { glowMat } from './materials.js';

/** a reconnaissance plane: long wings, a tail like an upside-down V and a propeller at the back */
function plane(skin, glow) {
  const b = new Build(glow);
  b.prof(skin, [[-0.42, 0.03], [-0.4, 0.07], [0.1, 0.085], [0.24, 0.125, 0.17, 0.12], [0.4, 0.06, 0.38, 0.125], [0.36, 0.0, 0.41, 0.0], [-0.36, 0.0]], 0.105, 0.03); // prettier-ignore
  b.box(skin, 0, 0.07, 0.03, 1.5, 0.014, 0.1, 0.005).box('dark', 0, 0.072, -0.028, 1.44, 0.008, 0.02, 0.001);
  for (const s of [-1, 1]) {
    b.box(skin, s * 0.13, -0.035, -0.36, 0.27, 0.01, 0.075, 0.004, [0, 0, -s * 0.72]);
    b.box('glow', s * 0.752, 0.07, 0.03, 0.006, 0.012, 0.05, 0.001).box('glow', s * 0.62, 0.061, 0.03, 0.16, 0.006, 0.034, 0.001);
    b.cyl('dark', s * 0.05, -0.075, 0.12, 0.007, 0.08, { axis: 'y' }).cyl('rubber', s * 0.05, -0.085, 0.12, 0.02, 0.016, { axis: 'x' });
  }
  b.cyl('dark', 0, 0.045, -0.47, 0.026, 0.05).box('rubber', 0, 0.045, -0.475, 0.34, 0.022, 0.008, 0.002);
  return b;
}
export const uavMesh = glow =>
  plane('grey', glow)
    .cyl('dark', 0, -0.03, 0.27, 0.036, 0.04, { axis: 'y' })
    .cyl('black', -0.03, -0.045, 0.27, 0.034, 0.06, { axis: 'x' })
    .cyl('glass', 0, -0.045, 0.298, 0.019, 0.01)
    .done({}).group;
/** the same plane in black: transmitters under the wings and a row of aerials on its back */
export function jamMesh(glow) {
  const b = plane('black', glow);
  for (const s of [-1, 1]) {
    b.box('dark', s * 0.36, 0.045, 0.03, 0.014, 0.04, 0.06, 0.002)
      .cyl('grey', s * 0.36, 0.0, -0.1, 0.034, 0.24, { b: 0.008 })
      .cyl('dark', s * 0.36, 0.0, 0.14, 0.034, 0.05, { r2: 0.012, b: 0.002 })
      .tor('glow', s * 0.36, 0.0, 0.1, 0.0345, 0.003);
  }
  for (let i = 0; i < 4; i++) b.box('steel', 0, 0.125 - i * 0.004, 0.08 - i * 0.09, 0.005, 0.085, 0.022, 0.001, [0.35, 0, 0]);
  return b.done({}).group;
}
/** the charge that drives you into the ground: a weight with a spike */
export function slamMesh() {
  const b = new Build(glowMat(7, 1.6, 0.3));
  b.cyl('steel', 0, -0.17, 0, 0.004, 0.11, { axis: 'y', r2: 0.05, b: 0.001 })
    .cyl('dark', 0, -0.06, 0, 0.09, 0.03, { axis: 'y', r2: 0.13, b: 0.004 })
    .cyl('dark', 0, -0.03, 0, 0.13, 0.045, { axis: 'y', b: 0.006 })
    .cyl('glow', 0, 0.015, 0, 0.118, 0.022, { axis: 'y', seg: 32 })
    .cyl('dark', 0, 0.037, 0, 0.13, 0.05, { axis: 'y', b: 0.006 })
    .cyl('black', 0, 0.087, 0, 0.1, 0.02, { axis: 'y', r2: 0.07, b: 0.004 })
    .tor('glow', 0, 0.107, 0, 0.045, 0.004, { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.box('steel', Math.sin(a) * 0.128, 0.026, Math.cos(a) * 0.128, 0.022, 0.12, 0.022, 0.004, [0, -a, 0]);
  }
  return b.tube('rubber', [[-0.092, 0.1, 0], [-0.086, 0.19, 0], [0.086, 0.19, 0], [0.092, 0.1, 0]], 0.0135).done({}).group; // prettier-ignore
}
/** an injector, lying on its side with the needle ahead */
export function driveMesh() {
  const b = new Build(glowMat(1.7, 0.75, 0.06));
  b.cyl('glow', 0, 0, -0.045, 0.0155, 0.09, { seg: 24 })
    .cyl('black', 0, 0, -0.085, 0.022, 0.04, { b: 0.004 })
    .cyl('black', 0, 0, 0.045, 0.022, 0.03, { b: 0.004, r2: 0.014 })
    .cyl('steel', 0, 0, 0.075, 0.007, 0.018, { r2: 0.004 })
    .cyl('steel', 0, 0, 0.093, 0.0014, 0.05)
    .cyl('steel', 0, 0, -0.125, 0.008, 0.04)
    .cyl('dark', 0, 0, -0.135, 0.02, 0.012, { b: 0.003 })
    .box('dark', 0, 0, -0.078, 0.085, 0.012, 0.014, 0.003);
  for (const a of [0.5, 2.6, 4.7]) b.box('steel', Math.cos(a) * 0.0185, Math.sin(a) * 0.0185, 0, 0.005, 0.005, 0.1, 0.001, [0, 0, a]);
  return b.done({}).group;
}
