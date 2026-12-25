// Models of what a streak puts into the world: Sentry Gun, Attack Drone and the crate of a Supply Drop; and the launch pads of the maps. In metres, -z is forward.
import * as THREE from 'three';
import { Build, rounded } from './builder.js';
import { can, corners, latch, mirror, screws } from './fittings.js';
import { glowMat } from './materials.js';

const TAU = Math.PI * 2;
export function sentryMesh(glow) {
  const b = new Build(glow);
  // three braced legs under a post
  b.cyl('dark', 0, 0.26, 0, 0.045, 0.4, { axis: 'y', b: 0.006 })
    .cyl('steel', 0, 0.235, 0, 0.032, 0.03, { axis: 'y', b: 0.004 })
    .cyl('olive', 0, 0.43, 0, 0.068, 0.09, { axis: 'y', b: 0.008, seg: 32 })
    .cyl('steel', 0, 0.61, 0, 0.09, 0.04, { axis: 'y', b: 0.008, seg: 36 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 3,
      x = Math.sin(a),
      f = Math.cos(a),
      at = (r, y) => [x * r, y, f * r];
    b.box('dark', x * 0.075, 0.475, f * 0.075, 0.05, 0.06, 0.05, 0.005, [0, -a, 0])
      .tube('olive', [at(0.07, 0.475), at(0.23, 0.26), at(0.39, 0.045)], 0.022, 6)
      .tube('dark', [at(0.31, 0.153), at(0.395, 0.038)], 0.0265, 2)
      .tube('steel', [at(0.03, 0.29), at(0.13, 0.285), at(0.215, 0.28)], 0.009, 3)
      .cyl('rubber', x * 0.4, 0, f * 0.4, 0.056, 0.022, { axis: 'y', b: 0.006, seg: 28 })
      .cyl('dark', x * 0.4, 0.02, f * 0.4, 0.034, 0.018, { axis: 'y', b: 0.004, seg: 24 });
  }
  // a fork that carries the gun
  b.part('head', [0, 0.65, 0])
    .cyl('dark', 0, 0.648, 0, 0.125, 0.03, { axis: 'y', b: 0.006, seg: 40 })
    .frame(
      'olive',
      [[-0.15, 0.675], [0.15, 0.675], [0.178, 0.703], [0.178, 0.925], [0.16, 0.958], [0.13, 0.958], [0.126, 0.95], [0.126, 0.74], [0.112, 0.725], [-0.112, 0.725], [-0.126, 0.74], [-0.126, 0.95], [-0.13, 0.958], [-0.16, 0.958], [-0.178, 0.925], [-0.178, 0.703]], // prettier-ignore
      -0.08,
      0.16,
      0.007
    );
  mirror(s => {
    b.cyl('dark', s * 0.174, 0.9, 0, 0.045, 0.014, { axis: 'out', b: 0.004, seg: 32 }).cyl('steel', s * 0.187, 0.9, 0, 0.024, 0.008, {
      axis: 'out',
      b: 0.003,
      seg: 6
    });
    b.box('dark', s * 0.18, 0.78, 0, 0.008, 0.09, 0.1, 0.003);
  });
  screws(b, 0.1845, [[-0.035, 0.75], [0.035, 0.75], [-0.035, 0.81], [0.035, 0.81]], { r: 0.0065 }); // prettier-ignore
  b.part('gun', [0, 0.9, 0], 'head')
    .prof(
      'olive',
      [
        [-0.26, 0.84],
        [-0.262, 0.95],
        [-0.225, 0.985],
        [0.11, 0.985],
        [0.155, 0.962],
        [0.155, 0.83],
        [0.12, 0.805],
        [-0.22, 0.805]
      ],
      0.215,
      0.014
    ) // prettier-ignore
    .box('dark', 0, 0.895, 0.165, 0.176, 0.14, 0.035, 0.007)
    .box('dark', 0, 0.99, -0.06, 0.13, 0.022, 0.28, 0.005)
    .box('black', 0, 0.9, -0.265, 0.15, 0.1, 0.02, 0.005)
    .box('dark', 0, 0.835, -0.268, 0.05, 0.018, 0.06, 0.004);
  // cooling slots, screws and the cover of the action
  for (let i = 0; i < 6; i++) b.box('black', 0, 1.001, 0.045 - i * 0.022, 0.09, 0.003, 0.009, 0.0008);
  screws(
    b,
    0.107,
    [
      [-0.235, 0.86],
      [-0.235, 0.94],
      [0.13, 0.86],
      [0.13, 0.94]
    ],
    { r: 0.0065, s: -1 }
  );
  b.box('dark', -0.108, 0.915, -0.06, 0.008, 0.06, 0.16, 0.003).box('steel', -0.113, 0.915, -0.06, 0.005, 0.02, 0.13, 0.0015);
  // two barrels in one jacket
  mirror(s => {
    const x = s * 0.042;
    b.cyl('dark', x, 0.88, 0.175, 0.033, 0.17, { b: 0.004, seg: 28 })
      .cyl('steel', x, 0.88, 0.33, 0.0175, 0.2, { b: 0.002 })
      .cyl('dark', x, 0.88, 0.5, 0.027, 0.09, { b: 0.004, bore: 0.0125, seg: 28 });
    for (const f of [0.522, 0.546, 0.57]) b.box('black', x, 0.88, f - 0.008, 0.0555, 0.02, 0.01, 0.002);
    for (let i = 0; i < 4; i++)
      b.cyl('black', x + s * 0.0318, 0.88, 0.2 + i * 0.034, 0.0085, 0.0024, { axis: 'out', seg: 20 }).cyl(
        'black',
        x,
        0.9118,
        0.2 + i * 0.034,
        0.0085,
        0.0022,
        { axis: 'y', seg: 20 }
      );
  });
  b.box('dark', 0, 0.88, 0.345, 0.15, 0.024, 0.02, 0.004);
  // the eye that looks for enemies, and the lamp that says whose it is
  b.box('black', 0, 0.955, 0.176, 0.13, 0.042, 0.05, 0.007)
    .cyl('dark', -0.034, 0.955, 0.195, 0.0175, 0.014, { bore: 0.0145, deep: 0.005, b: 0.002 })
    .cyl('glass', -0.034, 0.955, 0.2, 0.0145, 0.005, { seg: 28 })
    .box('glow', 0.024, 0.955, 0.201, 0.05, 0.008, 0.003, 0.001)
    .box('dark', 0, 1.004, -0.15, 0.05, 0.016, 0.07, 0.004)
    .box('glow', 0, 1.013, -0.15, 0.014, 0.005, 0.05, 0.001)
    .box('glow', 0, 0.92, -0.2755, 0.07, 0.007, 0.003, 0.001);
  // ammunition out of a can on its side
  b.box('dark', 0.13, 0.87, -0.06, 0.05, 0.05, 0.1, 0.004);
  can(b, 0.208, 0.845, -0.06, 0.72);
  for (let i = 0; i < 6; i++) {
    const a = 0.75 + (i / 5) * 1.6,
      x = 0.146 + Math.cos(a) * 0.05,
      y = 0.93 + Math.sin(a) * 0.03;
    b.cyl('brass', x, y, -0.09, 0.0085, 0.05, { seg: 20 }).cyl('steel', x, y, -0.04, 0.0065, 0.022, { seg: 20, r2: 0.002 });
  }
  return b.done({}).group;
}
export function droneMesh(glow) {
  const b = new Build(glow);
  b.part('head')
    .prof(
      'black',
      [
        [-0.2, -0.03],
        [-0.212, 0.018],
        [-0.165, 0.05],
        [0.09, 0.055],
        [0.19, 0.022],
        [0.21, -0.012],
        [0.17, -0.044],
        [-0.16, -0.05]
      ],
      0.2,
      0.016
    ) // prettier-ignore
    .prof(
      'dark',
      [
        [-0.13, -0.036],
        [-0.13, 0.034],
        [0.09, 0.034],
        [0.09, -0.036]
      ],
      0.236,
      0.008
    )
    // battery under a strap
    .box('grey', 0, 0.067, -0.045, 0.13, 0.04, 0.2, 0.009)
    .box('strap', 0, 0.068, -0.045, 0.137, 0.046, 0.032, 0.004)
    .box('steel', 0.034, 0.0925, -0.045, 0.03, 0.005, 0.042, 0.0015)
    .cyl('dark', 0, 0.055, 0.105, 0.03, 0.014, { axis: 'y', b: 0.004, seg: 28 })
    // the eye ahead, the lamps ahead and behind
    .cyl('dark', 0, 0.004, 0.185, 0.034, 0.034, { b: 0.005, bore: 0.026, deep: 0.007, seg: 32 })
    .cyl('glass', 0, 0.004, 0.206, 0.026, 0.0066, { seg: 32 })
    .cyl('rubber', 0.06, 0.03, -0.17, 0.005, 0.095, { axis: 'y', r2: 0.003 });
  mirror(s => {
    b.box('glow', s * 0.066, 0.006, 0.206, 0.04, 0.007, 0.012, 0.001).box('glow', s * 0.055, 0.006, -0.213, 0.036, 0.008, 0.006, 0.001);
    // skids
    for (const f of [-0.09, 0.11]) b.tube('dark', [[s * 0.09, -0.03, f], [s * 0.125, -0.07, f], [s * 0.145, -0.118, f]], 0.007, 5); // prettier-ignore
    b.tube('rubber', [[s * 0.146, -0.108, -0.17], [s * 0.146, -0.122, -0.14], [s * 0.146, -0.122, 0.15], [s * 0.146, -0.1, 0.19]], 0.009, 14); // prettier-ignore
  });
  screws(
    b,
    0.1185,
    [
      [-0.1, 0.012],
      [0.06, 0.012],
      [-0.1, -0.016],
      [0.06, -0.016]
    ],
    { r: 0.006 }
  );
  for (const x of [-1, 1])
    for (const f of [-1, 1]) {
      const mx = x * 0.36,
        mf = f * 0.32;
      b.part('head')
        .tube(
          'dark',
          [
            [x * 0.1, 0, f * 0.1],
            [x * 0.23, 0.024, f * 0.21],
            [mx, 0.046, mf]
          ],
          0.0165,
          8
        ) // prettier-ignore
        .tube(
          'black',
          [
            [x * 0.1, 0, f * 0.1],
            [x * 0.145, 0.009, f * 0.138]
          ],
          0.024,
          2
        ) // prettier-ignore
        .cyl('black', mx, 0.02, mf, 0.032, 0.038, { axis: 'y', b: 0.005, seg: 28 })
        .cyl('steel', mx, 0.056, mf, 0.03, 0.03, { axis: 'y', b: 0.004, seg: 28 })
        .cyl('glow', mx, 0.016, mf, 0.011, 0.005, { axis: 'y', b: 0.001, seg: 20 })
        // a ring around the rotor on three spokes
        .tor('black', mx, 0.09, mf, 0.2, 0.009, { rot: [Math.PI / 2, 0, 0], seg: 48 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + Math.atan2(-x, -f);
        b.box('black', mx + Math.sin(a) * 0.113, 0.078, mf + Math.cos(a) * 0.113, 0.009, 0.008, 0.178, 0.0016, [0, -a, 0]);
      }
      b.part(`rotor${x}${f}`, [mx, 0.1, mf], 'head').cyl('dark', mx, 0.086, mf, 0.014, 0.022, { axis: 'y', b: 0.003, seg: 20 });
      for (const s of [-1, 1]) b.plan('rubber', [[s * 0.008, -0.009], [s * 0.05, -0.019], [s * 0.178, -0.011], [s * 0.185, 0], [s * 0.178, 0.009], [s * 0.05, 0.016], [s * 0.008, 0.009]], 0.099, 0.004, 0.001, { x: mx, f: mf }); // prettier-ignore
    }
  b.part('gun', [0, -0.09, 0.04], 'head')
    .cyl('dark', 0, -0.062, 0.04, 0.03, 0.02, { axis: 'y', b: 0.004, seg: 28 })
    .prof(
      'dark',
      [
        [-0.07, -0.125],
        [-0.075, -0.075],
        [-0.06, -0.06],
        [0.12, -0.062],
        [0.14, -0.078],
        [0.14, -0.112],
        [0.12, -0.125]
      ],
      0.062,
      0.006
    ) // prettier-ignore
    .box('black', 0.048, -0.098, 0.03, 0.044, 0.062, 0.09, 0.006)
    .cyl('steel', 0, -0.095, 0.13, 0.0125, 0.2, { b: 0.002 })
    .cyl('dark', 0, -0.095, 0.135, 0.021, 0.06, { b: 0.004, seg: 28 })
    .cyl('dark', 0, -0.095, 0.32, 0.019, 0.06, { b: 0.003, bore: 0.009, seg: 28 });
  screws(
    b,
    0.031,
    [
      [-0.045, -0.09],
      [0.1, -0.09]
    ],
    { r: 0.005, s: -1 }
  );
  for (const f of [0.338, 0.358]) b.box('black', 0, -0.095, f, 0.0395, 0.012, 0.008, 0.0015);
  return b.done({}).group;
}
/** cargo parachute above a crate: cloth in gores, taped seams, twelve lines */
function chute(b) {
  const N = 12,
    R = 1.7,
    END = Math.PI * 0.42,
    // the cloth bulges between the seams, most of all at its rim
    puff = (a, t) => 1 + 0.045 * (t / END) * Math.abs(Math.sin((a * N) / 2)),
    at = (a, t) => [Math.sin(a) * Math.sin(t) * R * puff(a, t), 2.4 + Math.cos(t) * R * puff(a, t), Math.cos(a) * Math.sin(t) * R * puff(a, t)],
    g = new THREE.SphereGeometry(1, N * 6, 10, 0, TAU, 0, END),
    P = g.attributes.position;
  b.part('chute');
  for (let i = 0; i < P.count; i++) {
    const t = Math.acos(Math.min(1, P.getY(i)));
    const [x, y, z] = at(Math.atan2(P.getX(i), P.getZ(i)), t);
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  b.add('canvas', g);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU,
      seam = [0.05, 0.35, 0.7, 1, END].map(t => at(a, t)).map(([x, y, z]) => [x * 1.003, y + 0.004, -z]),
      [x, y, f] = seam[4],
      c = [Math.sign(Math.sin(a + 0.26)) * 0.44, 0.83, -Math.sign(Math.cos(a + 0.26)) * 0.34];
    b.tube('strap', seam, 0.012, 10).tube('strap', [[x, y, f], c], 0.007, 1);
  }
}
/** crate on a parachute; the canopy is the part `chute` */
export function crateMesh() {
  const b = new Build(glowMat(0.5, 3, 1.2)),
    P = (w, h, r, y) => rounded(w, h, r, 0, y);
  b.box('olive', 0, 0.39, 0, 0.96, 0.64, 0.76, 0.018)
    .box('dark', 0, 0.705, 0, 0.94, 0.02, 0.74, 0.004)
    .box('olive', 0, 0.765, 0, 0.98, 0.115, 0.78, 0.022);
  for (const x of [-0.3, 0.3]) b.box('black', x, 0.04, 0, 0.14, 0.08, 0.74, 0.012);
  corners(b, [0, 0.445, 0], [0.98, 0.76, 0.78], 0.13, 0.008, 0.014);
  mirror(s => {
    // long sides: ribs, two latches, the mark, and lamps on the lid
    for (const x of [-0.36, 0.36]) b.box('olive', x, 0.37, s * 0.383, 0.06, 0.5, 0.022, 0.007);
    b.frame('olive', P(0.56, 0.44, 0.04, 0.37), s * 0.383 - 0.009, 0.018, 0.005, { holes: [P(0.51, 0.39, 0.025, 0.37)] });
    b.box('white', 0, 0.37, s * 0.3805, 0.21, 0.062, 0.006, 0.001).box('white', 0, 0.37, s * 0.3806, 0.062, 0.21, 0.006, 0.001);
    for (const x of [-0.25, 0.25]) latch(b, x, 0.705, s * 0.384, 2.1);
    b.box('dark', 0, 0.775, s * 0.391, 0.34, 0.03, 0.008, 0.003).box('glow', 0, 0.775, s * 0.396, 0.31, 0.012, 0.004, 0.001);
    // short sides: a handle in its recess
    b.box('dark', s * 0.482, 0.42, 0, 0.012, 0.15, 0.3, 0.004)
      .tube(
        'rubber',
        [
          [s * 0.486, 0.46, -0.1],
          [s * 0.514, 0.45, -0.092],
          [s * 0.514, 0.45, 0.092],
          [s * 0.486, 0.46, 0.1]
        ],
        0.013,
        12
      ) // prettier-ignore
      .box('olive', s * 0.483, 0.2, 0, 0.022, 0.05, 0.5, 0.007)
      .box('dark', s * 0.4905, 0.775, 0, 0.008, 0.03, 0.26, 0.003)
      .box('glow', s * 0.4955, 0.775, 0, 0.004, 0.012, 0.23, 0.001);
    for (const f of [-0.12, 0.12]) b.box('steel', s * 0.489, 0.46, f * 0.85, 0.014, 0.04, 0.03, 0.003);
    // slings over the lid for the parachute
    b.box('strap', s * 0.25, 0.825, 0, 0.05, 0.008, 0.795, 0.002).box('steel', s * 0.25, 0.831, 0, 0.07, 0.008, 0.045, 0.002);
  });
  b.label('SUPPLY', 0.4895, 0.3, 0, 0.06, '#c9ccb4', 1).label('SUPPLY', -0.4895, 0.3, 0, 0.06, '#c9ccb4', -1);
  chute(b);
  return b.done({}).group;
}
/** launch pad: a low plate with a dark tread, bolted down, and a ring of light. The arrow and the beam belong to the map (world.js) */
export function padMesh(glow) {
  const b = new Build(glow);
  b.cyl('dark', 0, -0.02, 0, 1.2, 0.1, { axis: 'y', b: 0.03, r2: 1.14, seg: 64 })
    .cyl('steel', 0, 0.07, 0, 1.075, 0.03, { axis: 'y', b: 0.01, seg: 64 })
    .cyl('dark', 0, 0.08, 0, 1.05, 0.045, { axis: 'y', b: 0.012, seg: 64 })
    .cyl('black', 0, 0.12, 0, 0.98, 0.014, { axis: 'y', b: 0.005, seg: 64 })
    .cyl('glow', 0, 0.128, 0, 0.752, 0.02, { axis: 'y', b: 0.006, seg: 64, tube: 0.7 })
    .cyl('dark', 0, 0.12, 0, 0.785, 0.02, { axis: 'y', b: 0.005, seg: 64, tube: 0.75 })
    .cyl('dark', 0, 0.12, 0, 0.702, 0.02, { axis: 'y', b: 0.005, seg: 64, tube: 0.665 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU,
      [x, f] = [Math.sin(a), Math.cos(a)];
    // ribs against slipping between the ring and the edge, bolts on every second one
    b.box('dark', x * 0.885, 0.137, f * 0.885, 0.06, 0.008, 0.15, 0.003, [0, -a, 0]);
    if (i % 2)
      b.cyl('steel', x * 1.02, 0.12, f * 1.02, 0.022, 0.014, { axis: 'y', b: 0.004, seg: 6 }).box(
        'dark',
        x * 1.12,
        0.03,
        f * 1.12,
        0.16,
        0.08,
        0.12,
        0.012,
        [0, -a, 0]
      );
  }
  return b.done({}).group;
}
