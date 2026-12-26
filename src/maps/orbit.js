// Orbit: a space station above the cloud tops of a giant planet. A round hub, two laboratories, two landing decks, and gaps between them.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face, shell } from './parts.js';
/** roof level */
const R = 3.8;
export default {
  id: 'orbit',
  name: 'Orbit',
  desc: 'Space station above a giant planet. Round hub, glass tubes, no railings where it matters.',
  players: [4, 8],
  view: [
    [24.7, 9, 17],
    [0, 1.5, 0]
  ],
  detail: 1.8,
  steps: { body: 'stone', top: 'dark' },
  theme: {
    sun: [0.44, 0.5, -0.52],
    sunCol: [2.9, 2.5, 2.0],
    sky: {
      horizon: [0.24, 0.17, 0.27],
      mid: [0.028, 0.04, 0.15],
      zenith: [0.008, 0.014, 0.05],
      ground: [0.26, 0.19, 0.28],
      glow: [0.6, 0.32, 0.3],
      halo: [0.34, 0.24, 0.18],
      cloudLo: [0.12, 0.08, 0.13],
      cloudHi: [0.5, 0.27, 0.24],
      planet: 1,
      stars: 1.4
    },
    sea: { lo: [0.2, 0.14, 0.24], hi: [0.95, 0.58, 0.5] },
    fog: { col: [0.24, 0.18, 0.25], density: 0.0014, haze: 0 }, // hardly any air up here
    grade: { lo: [0.95, 0.98, 1.08], hi: [1.03, 1.0, 0.97] },
    lamps: 0.12,
    lampCol: [12, 7.6, 3.4],
    glowCol: [0.35, 2.7, 3.3],
    far: [0.2, 0.18, 0.2],
    drift: [['ice', [0.7, 1.0, 1.3], 1]],
    land: null,
    tex: {
      stone: 'deck',
      floor: 'deck',
      copper: 'ribbed',
      dark: 'cast',
      trim: 'enamel',
      paint: 'enamel',
      paint2: 'sheet',
      rock: 'cast',
      cloth: 'felt',
      accent: 'sheet'
    },
    metal: { stone: 0.1, floor: 0.2, copper: 0.5, dark: 0.4, trim: 0.2, paint: 0.1, paint2: 0.1 },
    pal: {
      stone: [
        [0.78, 0.79, 0.81],
        [0.68, 0.7, 0.73]
      ],
      floor: [
        [0.34, 0.36, 0.4],
        [0.28, 0.3, 0.34]
      ],
      copper: [
        [0.46, 0.49, 0.54],
        [0.36, 0.38, 0.43]
      ],
      dark: [
        [0.13, 0.14, 0.17],
        [0.1, 0.11, 0.13]
      ],
      trim: [
        [0.86, 0.87, 0.89],
        [0.78, 0.79, 0.82]
      ],
      paint: [
        [0.9, 0.3, 0.05],
        [0.78, 0.24, 0.04]
      ],
      paint2: [
        [0.04, 0.16, 0.42],
        [0.03, 0.12, 0.34]
      ],
      rock: [
        [0.2, 0.21, 0.24],
        [0.15, 0.16, 0.19]
      ],
      cloth: [
        [0.88, 0.52, 0.06],
        [0.78, 0.44, 0.05]
      ],
      accent: [
        [0.04, 0.44, 0.52],
        [0.03, 0.36, 0.44]
      ]
    },
    albedo: {
      stone: [1.5, 1.52, 1.58],
      floor: [1.0, 1.05, 1.15],
      copper: [1.0, 1.05, 1.15],
      dark: [0.4, 0.42, 0.5],
      trim: [1.5, 1.52, 1.58],
      paint: [1.2, 0.6, 0.3],
      paint2: [0.3, 0.5, 1.0],
      cloth: [1.1, 0.9, 0.5]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit,
      { flat, cover, facade, prism, railing, slash, sconce } = parts(kit, { slab: { b: 0.04, seg: 1.1 } }),
      C = { sym: false },
      deco = { solid: false };
    const octagon = r => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.cos(((i + 0.5) * Math.PI) / 4) * r, Math.sin(((i + 0.5) * Math.PI) / 4) * r]);
    /** strip of light around a rectangle, on the outside */
    const rim = (x0, x1, z0, z1, y, h = 0.12) => {
      for (const z of [z0, z1]) glow((x0 + x1) / 2, y, z, x1 - x0, h, 0.06);
      for (const x of [x0, x1]) glow(x, y, (z0 + z1) / 2, 0.06, h, z1 - z0);
    };
    // ---------- decks
    prism(octagon(12.6), -0.7, -0.02, 'copper', C);
    {
      // the floor plate is a fine web of rings, so that light and shadow show on it
      const g = new THREE.RingGeometry(0.01, 11.75, 40, 11);
      add(xf(g, 0, 0, 0, 0, -Math.PI / 2), 'floor', { ...C, collide: xf(new THREE.CylinderGeometry(11.75, 11.75, 0.3, 24), 0, -0.15, 0) });
    }
    cyl(0, -7, 0, 2.4, 5.4, 6.4, 8, 'dark', { ...C });
    cyl(0, -15, 0, 0.5, 2.2, 8, 8, 'copper', { ...C, ...deco });
    flat(15, 26.6, -15, 6, 0, 0.7, 'floor');
    flat(-10, 12, -19, -12.6, 0, 0.7, 'floor');
    for (const [x0, x1, z0, z1] of [
      [15, 26.6, -15, 6],
      [-10, 12, -19, -12.6]
    ]) {
      flat(x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8, -0.7, 1.6, 'dark', { seg: 2.4 });
      rim(x0 - 0.16, x1 + 0.16, z0 - 0.16, z1 + 0.16, -0.4);
      for (const z of [z0, z1]) box((x0 + x1) / 2, -0.62, z, x1 - x0 + 0.3, 0.55, 0.3, 'stone', { b: 0.05, seg: 2 });
      for (const x of [x0, x1]) box(x, -0.62, (z0 + z1) / 2, 0.3, 0.55, z1 - z0 + 0.3, 'stone', { b: 0.05, seg: 2 });
    }
    // ---------- hub: eight walls, four wide gates, a hole in the roof
    const A = 8.6,
      side = 2 * A * Math.tan(Math.PI / 8);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        ux = Math.cos(a),
        uz = Math.sin(a),
        put = (off, along, y, w, h, t, m, e) =>
          box(ux * (A + off) - uz * along, y, uz * (A + off) + ux * along, t, h, w, m, { ...C, b: 0.04, seg: 1.2, ry: -a, ...e });
      if (i % 2) {
        // windows in the slanted walls
        put(0, 0, 0, side, 1, 0.4, 'stone');
        put(0, 0, 2.5, side, 0.9, 0.4, 'stone');
        for (const s of [-1, 1]) put(0, s * (side / 2 - 0.45), 1, 0.9, 1.5, 0.4, 'stone');
        put(0, 0, 1, 0.16, 1.5, 0.3, 'copper');
        put(0.24, 0, 0.45, side - 0.4, 0.14, 0.05, 'accent', deco);
      } else {
        for (const s of [-1, 1]) {
          put(0, s * (side / 2 - 0.9), 0, 1.8, 3.4, 0.4, 'stone');
          put(0, s * (side / 2 - 1.86), 0, 0.2, 2.8, 0.6, 'accent', { ...deco, seg: 3 });
          put(0.31, s * (side / 2 - 1.86), 0.1, 0.07, 2.6, 0.03, 'glow', deco);
        }
        put(0, 0, 2.75, side - 3.5, 0.65, 0.4, 'stone');
        put(0.3, 0, 3.0, 1.8, 0.1, 0.24, 'dark', deco);
        put(0.3, 0, 2.93, 1.6, 0.08, 0.18, 'lamp', deco);
      }
      // roof ring in eight pieces, strip of light below its edge
      const r0 = 2.6,
        r1 = 9.8,
        t = Math.tan(Math.PI / 8);
      prism(
        [
          [r0, -r0 * t],
          [r1, -r1 * t],
          [r1, r1 * t],
          [r0, r0 * t]
        ].map(([p, q]) => [ux * p - uz * q, uz * p + ux * q]),
        R - 0.4,
        R,
        'floor',
        C
      );
      put(9.86 - A, 0, R - 0.36, 2 * r1 * t, 0.42, 0.14, 'trim', { b: 0.03, seg: 2 });
      put(9.95 - A, 0, R - 0.24, 2 * 9.95 * t, 0.16, 0.05, 'glow', deco);
      put(6.6 - A, 0, R - 0.46, 2.6, 0.06, 0.2, 'glow');
      put(2.66 - A, 0, R, 2 * r0 * t, 0.16, 0.2, 'accent', { b: 0.03, seg: 3 });
      put(2.66 - A, 0, R + 0.15, 2 * 2.66 * t, 0.03, 0.08, 'glow', deco);
      put(11.66 - A, 0, -0.36, 2 * 11.66 * t, 0.12, 0.05, 'glow', deco);
    }
    // consoles around the core, benches along the windows
    for (const a of [0.785, 2.356]) {
      const x = Math.cos(a) * 3.9,
        z = Math.sin(a) * 3.9;
      box(x, 0, z, 0.9, 1.05, 2.5, 'dark', { b: 0.06, seg: 1.2, ry: -a });
      box(x * 1.01, 1.05, z * 1.01, 0.8, 0.07, 2.3, 'glow', { ...deco, ry: -a });
    }
    // a chest below each window, on the roof one cover on every axis
    for (const a of [0.785, 2.356]) box(Math.cos(a) * 7.55, 0, Math.sin(a) * 7.55, 1, 0.95, 2.2, 'cloth', { b: 0.06, seg: 1.2, ry: -a });
    cover(6.4, 0, 1, 2.4, 1.1, R, { mat: 'copper', cap: 'trim' });
    cover(0, 6.4, 2.4, 1, 1.1, R, { mat: 'cloth', cap: 'dark' });
    // ---------- tubes to the laboratories: glass between ribs
    flat(11, 15.2, -1.7, 1.7, -0.006, 0.5, 'floor');
    for (const x of [11.4, 13.1, 14.8]) {
      const g = new THREE.TorusGeometry(1.75, 0.13, 6, 14, Math.PI);
      add(xf(g, x, 1.3, 0, Math.PI / 2), 'trim');
      add(xf(new THREE.TorusGeometry(1.62, 0.03, 5, 24, Math.PI), x, 1.3, 0, Math.PI / 2), 'glow', deco);
      for (const s of [-1, 1]) box(x, -0.05, s * 1.75, 0.26, 1.4, 0.26, 'trim', { b: 0.03, seg: 2 });
    }
    for (const s of [-1, 1]) {
      box(13.1, 0, s * 1.75, 3.6, 0.8, 0.16, 'stone', { b: 0.03, seg: 1.4 });
      box(13.1, 0.86, s * 1.66, 3.4, 0.06, 0.05, 'glow', deco);
    }
    box(13.1, 2.98, 0, 3.6, 0.1, 0.9, 'copper', { b: 0.03, seg: 2 });
    // open bridges at the corners
    flat(8.4, 15.2, -11.6, -9, 0, 0.35, 'copper');
    railing('x', -11.5, 11.4, 14.9, 0);
    railing('x', -9.1, 9.6, 14.9, 0);
    flat(-1.7, 1.7, -12.8, -11, -0.006, 0.5, 'floor');
    // ---------- laboratory with two rooms and a roof terrace
    const LAB = { mat: 'stone', frame: 'accent' };
    facade(
      'z',
      18.4,
      -14.6,
      -3.4,
      0,
      R - 0.3,
      0.34,
      [
        [-12.4, -9.8, 0, 2.7],
        [-8.4, -5.4, 1.05, 2.5]
      ],
      LAB
    );
    facade('x', -3.4, 18.4, 26.2, 0, R - 0.3, 0.34, [[20.2, 22.8, 0, 2.7]], LAB);
    facade(
      'z',
      26.2,
      -14.6,
      -3.4,
      0,
      R - 0.3,
      0.34,
      [
        [-12.6, -10, 1.05, 2.5],
        [-7.4, -4.8, 1.05, 2.5]
      ],
      LAB
    );
    facade('x', -14.6, 18.4, 26.2, 0, R - 0.3, 0.34, [[20.6, 24, 1.05, 2.5]], LAB);
    facade('x', -9, 18.6, 26, 0, R - 0.3, 0.24, [[22.6, 25, 0, 2.7]], { mat: 'paint2', frame: 'trim' });
    // warm light over the doors, stripes beside them
    sconce('z', 18.23, -11.1, 3.05, -1);
    sconce('x', -3.23, 21.5, 3.05, 1);
    for (let i = 0; i < 3; i++) {
      slash('z', 18.22, -4.1 - i * 0.34, 0.17, -0.5, 1.2, 2.1);
      slash('x', -3.22, 23.7 + i * 0.34, 0.17, 0.5, 1.2, 2.1);
    }
    flat(17.9, 26.7, -15.1, -2.9, R, 0.4, 'floor', { b: 0.05 });
    rim(17.88, 26.72, -15.12, -2.88, R - 0.28, 0.16);
    for (const z of [-12, -6.2]) glow(22.3, R - 0.46, z, 4, 0.06, 0.24);
    // every room has its work bench in the middle, below the lamp
    box(22.3, 0, -12, 2.6, 1.05, 1, 'dark', { b: 0.05, seg: 1.2 });
    box(22.3, 1.05, -12, 2.4, 0.06, 0.8, 'glow', deco);
    box(22.3, 0, -6.2, 1, 1.1, 2.4, 'cloth', { b: 0.05, seg: 1.2 });
    box(26.6, R, -9, 0.2, 0.95, 12, 'trim', { b: 0.04, seg: 1.6 });
    box(22.3, R, -15, 8.6, 0.95, 0.2, 'trim', { b: 0.04, seg: 1.6 });
    cover(22.3, -8.4, 2.4, 1, 1.15, R, { mat: 'copper', cap: 'dark' });
    cover(20.4, -12.6, 2.4, 1, 1.15, R, { mat: 'copper', cap: 'dark' });
    ramp(25.2, 4.4, 0, 25.2, -2.9, R, 2.2, 'copper');
    // yard in front of it: goods in one line beside the way from the tube, one more chest below the window
    cover(17.8, 3.1, 2.4, 1.1, 1.15, 0, { mat: 'cloth', cap: 'dark' });
    cover(21.5, 3.1, 2.4, 1.1, 1.15, 0, { mat: 'paint', cap: 'dark' });
    box(17.55, 0, -6.9, 1.2, 1, 2.4, 'cloth', { b: 0.06, seg: 1.2 });
    // ---------- landing deck with a shuttle
    cyl(-3.4, 0, -15.8, 2.9, 2.9, 0.03, 36, 'dark', deco);
    {
      const g = new THREE.TorusGeometry(2.7, 0.1, 6, 48);
      add(xf(g, -3.4, 0.05, -15.8, 0, Math.PI / 2), 'glow', deco);
      const x = 6.6,
        z = -15.8;
      box(x, 0.55, z, 6.4, 1.7, 2.5, 'stone', { b: 0.3, seg: 1.1 });
      box(x - 3.6, 0.7, z, 1.6, 1.15, 1.9, 'stone', { b: 0.36, seg: 1.1 });
      box(x - 3.3, 1.5, z, 1.4, 0.6, 1.6, 'dark', { b: 0.25, seg: 1.4 });
      box(x + 1.2, 1.98, z, 3, 0.2, 5, 'trim', { b: 0.08, seg: 1.2 });
      box(x + 2.4, 2.2, z, 1.7, 1.5, 0.22, 'paint', { b: 0.06, seg: 1.4 });
      for (const s of [-0.7, 0.7]) {
        cyl(x + 3.1, 1.3, z + s, 0.5, 0.36, 0.7, 14, 'dark', { ...deco, rz: Math.PI / 2 });
        box(x, 1.5, z + s * 1.8, 5, 0.12, 0.04, 'paint', { ...deco, b: 0.01 });
      }
      for (const [u, v] of [
        [-2.6, 0],
        [2, -1],
        [2, 1]
      ])
        box(x + u, 0, z + v, 0.26, 0.6, 0.26, 'dark', { b: 0.03, seg: 2 });
    }
    cover(-8.3, -15.8, 1, 2.4, 1.15, 0, { mat: 'cloth', cap: 'dark' });
    // low edges where a slide would end in space
    const kerb = (axis, at, a, b) =>
      axis === 'x'
        ? box((a + b) / 2, 0, at, b - a, 0.45, 0.26, 'trim', { b: 0.05, seg: 2 })
        : box(at, 0, (a + b) / 2, 0.26, 0.45, b - a, 'trim', { b: 0.05, seg: 2 });
    kerb('x', -18.8, -10, 12);
    kerb('z', -9.8, -18.8, -12.6);
    kerb('z', 11.8, -18.8, -12.6);
    kerb('x', -12.8, -9.8, -2);
    kerb('x', -12.8, 2, 11.8);
    kerb('z', 26.4, -3, 6);
    kerb('x', 5.8, 15.2, 26.4);
    kerb('z', 15.2, 1.9, 5.8);
    kerb('z', 15.2, -8.8, -1.9);
    kerb('z', 15.2, -14.9, -11.7);
    kerb('x', -14.8, 15.2, 18.3);
    // ---------- outside: solar wings, antenna, tanks
    for (const z of [-11, -5]) {
      box(33.5, R - 0.2, z, 11, 0.12, 4.6, 'paint2', { ...deco, b: 0.03, seg: 2.5, rz: 0.12, rx: 0.3 });
      for (let i = 0; i < 6; i++)
        box(28.9 + i * 1.84, R - 0.24 + (i - 2.5) * 0.22, z, 0.08, 0.2, 4.7, 'trim', { ...deco, b: 0.01, seg: 3, rz: 0.12, rx: 0.3 });
      box(28.2, R - 0.3, z, 3.4, 0.2, 0.2, 'copper', { ...deco, b: 0.02, seg: 3 });
    }
    cyl(24.4, R, -13, 0.14, 0.1, 2.3, 12, 'trim', deco);
    {
      const g = shell(new THREE.SphereGeometry(1.7, 28, 6, 0, Math.PI * 2, 0, 0.95), 0.05);
      // the dish sits on top of the mast with its middle, the receiver stands on a rod in front of it
      for (const [m, q] of [
        ['trim', g],
        ['dark', new THREE.CylinderGeometry(0.03, 0.03, 1.36, 8).translate(0, 1.02, 0)],
        ['dark', new THREE.CylinderGeometry(0.13, 0.09, 0.26, 20).translate(0, 0.36, 0)]
      ])
        add(xf(q, 23.78, R + 3.62, -13.9, 0.6, Math.PI - 0.7), m, deco);
    }
    for (const x of [-7, -4.6]) {
      cyl(x, -3.6, -20.1, 1, 1, 4, 20, 'cloth', deco);
      for (const y of [-3, -0.3]) cyl(x, y, -20.1, 1.02, 1.02, 0.12, 20, 'dark', deco);
    }
    const pads = [kit.pad(V(10.6, 0, -14), V(4.4, R, -5), 3.2), kit.pad(V(-10.6, 0, 14), V(-4.4, R, 5), 3.2)];
    return {
      spawns: spawns(
        [
          [24.4, 0, -13, Math.PI / 2, 0],
          [24.6, 0, -5.4, Math.PI / 2, 0],
          [24.6, R, -4.6, Math.PI / 2, 0],
          [21.5, 0, 4.9, Math.PI / 2, 0],
          [17.4, 0, 4.9, Math.PI / 2, 0],
          [10.4, 0, -17.6, face(10.4, -17.6, 0, -14), 0],
          [-0.4, 0, -17.4, Math.PI, 1],
          [-6.6, 0, -18, -Math.PI / 2, 1],
          [16.6, 0, -13.2, Math.PI, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      ammo: [V(20.4, 0, -10.6), V(-20.4, 0, 10.6), V(1.6, 0, -14.4), V(-1.6, 0, 14.4)],
      zones: [V(20.4, 0, 0), V(0, 0, 0), V(-20.4, 0, 0)],
      bounds: { x: 26, z: 18 },
      killY: -14,
      center: V(6, 0, 0),
      banners: []
    };
  }
};
