// What modes are about: the tag somebody drops and the bomb. In metres, standing on the ground.
import * as THREE from 'three';
import { Build, rounded } from './builder.js';
import { corners, latch, mirror, screws } from './fittings.js';

/** a big tag of stamped steel on a ball chain, with a rim of light in the colour of the team */
export function tagMesh(lamp) {
  const b = new Build(lamp),
    eye = rounded(0.036, 0.036, 0.0179, 0, 0.122, 5);
  b.frame('steel', rounded(0.191, 0.311, 0.0615, 0, 0, 8), -0.007, 0.014, 0.003, { holes: [eye] })
    .frame('glow', rounded(0.2, 0.32, 0.066, 0, 0, 8), -0.0085, 0.017, 0.0025, { holes: [rounded(0.189, 0.309, 0.0605, 0, 0, 8)] })
    .frame('dark', rounded(0.05, 0.05, 0.0249, 0, 0.122, 6), -0.0085, 0.017, 0.002, { holes: [rounded(0.0344, 0.0344, 0.0171, 0, 0.122, 5)] });
  // name, number and blood group of nobody
  mirror(s => {
    for (const [y, w] of [
      [0.055, 0.112],
      [0.025, 0.084],
      [-0.005, 0.12],
      [-0.035, 0.064],
      [-0.065, 0.1],
      [-0.095, 0.04]
    ])
      // prettier-ignore
      for (let x = 0; x < w - 0.001; x += 0.014) b.box('dark', -0.061 + x + 0.005, y, s * 0.0068, 0.0092, 0.015, 0.0016, 0.0004);
  });
  // the chain runs through the hole and the tag hangs on it
  b.add('steel', new THREE.TorusGeometry(1, 0.03, 6, 44).scale(0.0505, 0.066, 0.03).rotateY(-1.148).translate(0, 0.1985, 0));
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2,
      r = Math.sin(a) * 0.046;
    b.add('steel', new THREE.IcosahedronGeometry(0.0074, 1).translate(r * 0.45, 0.1985 - Math.cos(a) * 0.066, r));
  }
  return b.done({}).group;
}
/** three charges strapped to a case with a clock on it */
export function bombMesh(lamp) {
  const b = new Build(lamp);
  b.box('black', 0, 0.066, 0, 0.44, 0.112, 0.27, 0.012)
    .box('dark', 0, 0.122, 0, 0.43, 0.006, 0.262, 0.0015)
    .box('black', 0, 0.138, 0, 0.446, 0.028, 0.276, 0.009);
  corners(b, [0, 0.081, 0], [0.446, 0.142, 0.276], 0.045, 0.004, 0.007);
  mirror(s => {
    for (const x of [-0.09, 0, 0.09]) b.box('black', x, 0.062, s * 0.136, 0.018, 0.086, 0.008, 0.0025);
    b.box('black', s * 0.222, 0.062, 0, 0.008, 0.086, 0.1, 0.0025);
  });
  for (const x of [-0.135, 0.135]) latch(b, x, 0.118, 0.137, 1.1);
  b.tube('rubber', [[-0.055, 0.1, 0.136], [-0.05, 0.1, 0.17], [0.05, 0.1, 0.17], [0.055, 0.1, 0.136]], 0.0095, 14); // prettier-ignore
  for (const x of [-0.055, 0.055]) b.box('dark', x, 0.1, 0.14, 0.026, 0.026, 0.012, 0.003);
  // the charges in their straps, each with its detonator
  for (const f of [-0.078, 0, 0.078]) {
    b.cyl('olive', -0.076, 0.188, f, 0.0335, 0.24, { axis: 'x', b: 0.005, seg: 32 })
      .cyl('dark', 0.156, 0.188, f, 0.035, 0.024, { axis: 'x', b: 0.004, seg: 32 })
      .cyl('dark', -0.086, 0.188, f, 0.035, 0.024, { axis: 'x', b: 0.004, seg: 32 })
      .cyl('white', 0.036, 0.188, f, 0.0339, 0.012, { axis: 'x', b: 0.0004, seg: 32 })
      .cyl('brass', 0.178, 0.188, f, 0.009, 0.02, { axis: 'x', b: 0.002, seg: 20 })
      .tube(f ? 'rubber' : 'red', [[0.196, 0.188, f], [0.222, 0.2, f * 0.9], [0.2, 0.232, f * 0.7], [0.06, 0.234, f * 0.5], [-0.07, 0.232, f * 0.3], [-0.105, 0.205, f * 0.3]], 0.0038, 26); // prettier-ignore
  }
  for (const x of [-0.03, 0.11])
    b.box('strap', x, 0.2245, 0, 0.026, 0.006, 0.19, 0.002)
      .box('strap', x, 0.186, 0.114, 0.026, 0.08, 0.006, 0.002)
      .box('strap', x, 0.186, -0.114, 0.026, 0.08, 0.006, 0.002)
      .box('steel', x, 0.2285, 0.035, 0.036, 0.006, 0.028, 0.0018);
  // the clock: a housing with its display, keys and an aerial
  b.prof(
    'dark',
    [
      [-0.095, 0.15],
      [-0.095, 0.196],
      [-0.085, 0.206],
      [0.085, 0.206],
      [0.095, 0.196],
      [0.095, 0.15]
    ],
    0.1,
    0.006,
    { x: -0.152 }
  ) // prettier-ignore
    .box('black', -0.152, 0.207, 0.042, 0.074, 0.008, 0.074, 0.003)
    .box('glow', -0.152, 0.2112, 0.05, 0.05, 0.002, 0.018, 0.0005)
    .box('glow', -0.152, 0.2112, 0.022, 0.05, 0.002, 0.004, 0.0005)
    .cyl('glow', -0.12, 0.205, -0.078, 0.0062, 0.01, { axis: 'y', b: 0.002, seg: 20 })
    .cyl('rubber', -0.188, 0.2, -0.08, 0.0055, 0.034, { axis: 'y', r2: 0.0035, seg: 20 });
  for (let i = 0; i < 9; i++) b.box('rubber', -0.174 + (i % 3) * 0.022, 0.2078, -0.016 - Math.floor(i / 3) * 0.02, 0.016, 0.007, 0.0135, 0.0018);
  screws(
    b,
    0.2025,
    [
      [-0.075, 0.178],
      [0.075, 0.178]
    ],
    { r: 0.0045, s: -1 }
  );
  return b.done({}).group;
}
