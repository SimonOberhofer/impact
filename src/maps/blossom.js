// Blossom: a Japanese garden above the clouds. A pavilion stands in a pond, terraces and tea houses face each other across it.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** pavilion and tea house floor, terrace, upper pavilion floor */
const F = 0.8,
  T = 2.4,
  U = 4.4;
export default {
  id: 'blossom',
  name: 'Blossom',
  desc: 'Temple garden with a pond. The pavilion sees everything.',
  players: [3, 8],
  view: [
    [11, 5, 14],
    [-1, 3, -1]
  ],
  podium: [
    [14, 1.5, 0.5],
    [0, 0, 0]
  ],
  detail: 1.8,
  steps: { body: 'stone', top: 'wood' },
  theme: {
    sun: [0.5, 0.52, 0.42],
    sunCol: [3.1, 2.15, 1.55],
    sky: {
      horizon: [0.95, 0.66, 0.66],
      mid: [0.42, 0.48, 0.78],
      zenith: [0.1, 0.18, 0.5],
      ground: [0.5, 0.42, 0.5],
      glow: [1.1, 0.78, 0.7],
      halo: [0.9, 0.56, 0.44],
      cloudLo: [0.7, 0.56, 0.7],
      cloudHi: [1.45, 1.15, 1.1],
      planet: 1,
      stars: 0.2,
      puffs: 0.5
    },
    sea: { lo: [0.52, 0.46, 0.62], hi: [1.12, 0.9, 0.92] },
    fog: { col: [0.7, 0.55, 0.66], density: 0.0028, haze: 0.0032 },
    grade: { lo: [0.98, 0.97, 1.07], hi: [1.03, 0.995, 0.97] },
    glowCol: [3.8, 2.5, 1.3],
    bannerCol: [0.6, 0.06, 0.08],
    land: 'mountains',
    far: [0.5, 0.42, 0.52],
    drift: [['petal', [1.0, 0.45, 0.6], 1.6]],
    tex: {
      stone: 'rock',
      floor: 'pavers',
      copper: 'shingle',
      dark: 'planks',
      trim: 'gypsum',
      paint: 'lacquer',
      paint2: 'lacquer',
      wood: 'planks',
      cloth: 'sand',
      rock: 'grass',
      facade: 'bark'
    },
    metal: { copper: 0, dark: 0, trim: 0, paint: 0, paint2: 0, facade: 0 },
    pal: {
      stone: [
        [0.44, 0.44, 0.46],
        [0.32, 0.36, 0.32]
      ],
      floor: [
        [0.5, 0.48, 0.47],
        [0.38, 0.4, 0.38]
      ],
      copper: [
        [0.2, 0.23, 0.29],
        [0.15, 0.18, 0.24]
      ],
      dark: [
        [0.2, 0.12, 0.08],
        [0.14, 0.09, 0.07]
      ],
      trim: [
        [0.9, 0.86, 0.76],
        [0.86, 0.81, 0.71]
      ],
      paint: [
        [0.72, 0.1, 0.05],
        [0.6, 0.08, 0.05]
      ],
      paint2: [
        [0.36, 0.52, 0.16],
        [0.28, 0.42, 0.14]
      ],
      wood: [
        [0.6, 0.42, 0.25],
        [0.48, 0.32, 0.19]
      ],
      cloth: [
        [0.8, 0.76, 0.7],
        [0.7, 0.67, 0.63]
      ],
      rock: [
        [0.2, 0.32, 0.1],
        [0.34, 0.42, 0.14]
      ],
      facade: [
        [0.3, 0.2, 0.17],
        [0.22, 0.15, 0.13]
      ],
      leaf: [
        [0.92, 0.42, 0.56],
        [1.0, 0.66, 0.74]
      ],
      water: [
        [0.03, 0.2, 0.22],
        [0.05, 0.28, 0.27]
      ]
    },
    albedo: {
      stone: [0.7, 0.7, 0.7],
      floor: [0.85, 0.82, 0.8],
      trim: [1.35, 1.25, 1.1],
      paint: [1.0, 0.35, 0.25],
      wood: [0.95, 0.68, 0.44],
      cloth: [1.0, 0.96, 0.9],
      rock: [0.4, 0.5, 0.25],
      leaf: [1.0, 0.6, 0.7],
      dark: [0.4, 0.3, 0.22],
      water: [0.2, 0.4, 0.4]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit,
      { flat, facade, tree, bush, rock, prism, pool } = parts(kit, { seed: 21, slab: { b: 0.04, seg: 1.1 } }),
      C = { sym: false },
      deco = { solid: false };
    /** hipped roof with a wide edge, cut off at the top */
    const roof = (x, y, z, w, d, h, o = {}) => {
      const g = new THREE.CylinderGeometry(0.28, 0.7071, 1, 4, 3);
      g.rotateY(Math.PI / 4);
      // the edge swings upwards
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = p.getY(i) + 0.5,
          r = 1 - 0.3 * Math.sin(k * Math.PI);
        p.setXYZ(i, p.getX(i) * w * r, k * h, p.getZ(i) * d * r);
      }
      const n = g.toNonIndexed();
      n.computeVertexNormals();
      n.deleteAttribute('uv');
      add(xf(n, x, y, z), 'copper', o);
      box(x, y - 0.16, z, w + 0.05, 0.18, d + 0.05, 'dark', { ...o, b: 0.03, seg: 2 });
      box(x, y + h - 0.05, z, w * 0.42, 0.22, 0.3, 'copper', { ...o, b: 0.05, seg: 2 });
    };
    /** stone lantern */
    const lantern = (x, z, y = 0) => {
      cyl(x, y, z, 0.34, 0.28, 0.24, 6, 'stone');
      cyl(x, y + 0.2, z, 0.14, 0.14, 0.75, 6, 'stone');
      cyl(x, y + 0.95, z, 0.2, 0.32, 0.14, 6, 'stone');
      box(x, y + 1.08, z, 0.3, 0.3, 0.3, 'glow', deco);
      cyl(x, y + 1.36, z, 0.46, 0.08, 0.3, 6, 'stone');
    };
    /** red gate across a path that runs along the axis */
    const torii = (x, z, axis, y = 0, w = 3.4, h = 3.7) => {
      const at = (u, v, y0, l, t, hh, m, e) => (axis === 'x' ? box(x + v, y + y0, z + u, t, hh, l, m, e) : box(x + u, y + y0, z + v, l, hh, t, m, e));
      for (const s of [-1, 1]) {
        cyl(...(axis === 'x' ? [x, y, z + (s * w) / 2] : [x + (s * w) / 2, y, z]), 0.24, 0.2, h, 12, 'paint');
        at((s * w) / 2, 0, -0.05, 0.6, 0.6, 0.4, 'dark', { b: 0.05, seg: 2 });
      }
      at(0, 0, h - 0.95, w + 0.9, 0.2, 0.28, 'paint', { b: 0.03, seg: 2 });
      at(0, 0, h - 0.05, w + 1.9, 0.36, 0.3, 'paint', { b: 0.05, seg: 2 });
      at(0, 0, h + 0.24, w + 2.3, 0.5, 0.16, 'dark', { b: 0.04, seg: 2 });
    };
    // ---------- the island
    prism(
      [
        [-25, -17.4],
        [8, -18],
        [24.6, -17],
        [25.4, -6],
        [25, 17.4],
        [-8, 18],
        [-24.6, 17],
        [-25.4, 6]
      ].map(([x, z]) => [x, z]),
      -3,
      -0.95,
      'stone',
      C
    );
    rock(0, -7.3, 0, 29, 24, 21);
    // lawn around the pond, laid as strips
    flat(-25, 25, -17.4, -8.2, 0, 1, 'rock', { seg: 1.3 });
    flat(12, 25, -8.2, 8.2, 0, 1, 'rock', { seg: 1.3 });
    pool(-12, 12, -8.2, 8.2, { mat: 'stone', ...C });
    // stones around the pond, low enough to step over
    for (let i = 0; i < 9; i++) box(-10.6 + i * 2.66, -0.3, -8.2, 2.4, 0.44, 0.7, 'stone', { b: 0.12, seg: 1.2, ry: (i % 3) * 0.06 - 0.06 });
    for (let i = 0; i < 6; i++)
      if (i !== 2 && i !== 3) box(12, -0.3, -6.8 + i * 2.72, 0.7, 0.44, 2.4, 'stone', { b: 0.12, seg: 1.2, ry: (i % 3) * 0.06 - 0.06 });
    // paths
    flat(12, 25, -1.6, 1.6, 0.04, 0.3, 'floor');
    flat(-25, 14, -9.9, -8.6, 0.03, 0.3, 'floor');
    // ---------- pavilion in the pond
    flat(-5.6, 5.6, -4.6, 4.6, F, 1.5, 'stone', { ...C, b: 0.08 });
    flat(-5.3, 5.3, -4.3, 4.3, F + 0.05, 0.1, 'wood', { ...C, b: 0.02 });
    for (const x of [-4.6, -1.7, 1.7, 4.6]) {
      cyl(x, F, -3.6, 0.24, 0.22, U - F - 0.3, 12, 'paint');
      cyl(x, F, -3.6, 0.34, 0.34, 0.2, 12, 'dark', deco);
    }
    flat(-5.4, 5.4, -4.4, 4.4, U, 0.3, 'wood', C);
    box(0, U - 0.46, -4.4, 10.8, 0.3, 0.24, 'paint', { b: 0.03, seg: 2 });
    box(5.4, U - 0.46, 0, 0.24, 0.3, 8.8, 'paint', { b: 0.03, seg: 2 });
    glow(3.2, U - 0.72, 0, 0.36, 0.36, 0.36);
    // screens inside, open to all sides
    facade('z', 2.6, -1.8, 1.8, F, U - F - 0.2, 0.14, [], { mat: 'trim', frame: 'dark' });
    for (const z of [-1.8, -0.6, 0.6, 1.8]) box(2.6, F, z, 0.2, U - F - 0.3, 0.09, 'dark', { ...deco, b: 0.01, seg: 3 });
    for (const y of [1, 2]) box(2.6, F + y, 0, 0.19, 0.07, 3.56, 'dark', { ...deco, b: 0.01, seg: 3 });
    // upper floor with a red balustrade
    const guard = (axis, at, a, b, y) => {
      const c = (a + b) / 2,
        f = (p, y0, l, h, t, e) =>
          axis === 'x' ? box(p, y0, at, l, h, t, 'paint', { b: 0.02, seg: 3, ...e }) : box(at, y0, p, t, h, l, 'paint', { b: 0.02, seg: 3, ...e });
      f(c, y + 0.86, b - a + 0.2, 0.1, 0.16, {});
      f(c, y + 0.4, b - a, 0.08, 0.06, {});
      f(c, y + 0.08, b - a, 0.08, 0.06, {});
      for (let i = 0, n = Math.max(1, Math.round((b - a) / 1.6)); i <= n; i++) f(a + ((b - a) * i) / n, y - 0.2, 0.1, 1.1, 0.1, deco);
    };
    guard('x', -4.3, -5.3, 1.2, U);
    guard('z', 5.3, -2.2, 4.3, U);
    for (const [x, z] of [
      [-4.8, -3.8],
      [4.9, -1.8]
    ])
      cyl(x, U, z, 0.2, 0.18, 3.2, 12, 'paint');
    roof(0, U + 3.2, 0, 12.6, 10.6, 2.6, C);
    glow(0, U + 2.7, 0, 0.4, 0.4, 0.4, C);
    box(0, U, 1.6, 2.6, 1, 0.9, 'dark', { b: 0.06, seg: 1.2 });
    // stairs to the upper floor stand in the water
    ramp(3.6, -10.8, 0, 3.6, -4.4, U, 2.2, 'stone');
    // arched bridge to the bank
    ramp(13.6, 0, 0.02, 10.4, 0, F + 0.5, 2.8, 'wood', { smooth: true });
    flat(7.6, 10.42, -1.4, 1.4, F + 0.5, 0.3, 'wood');
    ramp(5.2, 0, F, 7.62, 0, F + 0.5, 2.8, 'wood', { smooth: true });
    for (const s of [-1.45, 1.45]) {
      box(9, F + 0.5, s, 3, 0.8, 0.14, 'paint', { b: 0.03, seg: 1.4 });
      for (const x of [7.5, 10.5]) cyl(x, F + 0.1, s, 0.13, 0.13, 1.45, 10, 'paint');
    }
    // ---------- terrace behind a stone wall, with a row of gates on it
    flat(-22, -4, -17.2, -11.4, T, T, 'stone', { b: 0.1, seg: 1.2 });
    flat(-21.8, -4.2, -17, -11.6, T + 0.04, 0.1, 'cloth', { seg: 1.2 });
    for (const x of [-19.8, -17, -14.2]) torii(x, -14.3, 'x', T, 3.2, 3.5);
    ramp(1.6, -14.3, 0, -4, -14.3, T, 3, 'stone', { filled: true });
    ramp(-23.1, -6.2, 0, -23.1, -11.4, T, 2.2, 'stone', { filled: true });
    flat(-24.6, -21.9, -17.2, -11.4, T, T, 'stone', { b: 0.1 });
    // rock garden on the terrace
    box(-9.6, T - 0.3, -15.4, 2.2, 1.6, 1.4, 'stone', { b: 0.35, seg: 0.8, ry: 0.3 });
    box(-7.2, T - 0.3, -13, 1.2, 1.1, 1, 'stone', { b: 0.25, seg: 0.8, ry: 0.8 });
    box(-11.8, T - 0.3, -12.2, 1.5, 1.4, 0.8, 'stone', { b: 0.22, seg: 0.8, ry: 0.1 });
    // ---------- tea house on a wooden platform
    flat(13, 23, -16.4, -7.4, F, F + 0.1, 'wood', { b: 0.03 });
    ramp(11.4, -11.8, 0, 13.1, -11.8, F, 3, 'wood', { filled: true });
    ramp(17.6, -5.8, 0, 17.6, -7.5, F, 3, 'wood', { filled: true });
    const paper = { mat: 'trim', frame: 'dark' };
    facade('z', 15, -14.8, -8.8, F, 2.9, 0.16, [[-13.4, -10.8, 0, 2.4]], paper);
    facade('x', -8.8, 15, 21.6, F, 2.9, 0.16, [[16.2, 19, 0, 2.4]], paper);
    facade('z', 21.6, -14.8, -8.8, F, 2.9, 0.16, [[-14, -11.6, 0, 2.4]], paper);
    facade('x', -14.8, 15, 21.6, F, 2.9, 0.16, [[17.2, 19.6, 0.9, 2.2]], paper);
    // wooden grid on the paper walls
    for (const [x0, x1, z] of [
      [15, 16.1, -8.8],
      [19.1, 21.6, -8.8],
      [15, 17.1, -14.8],
      [19.7, 21.6, -14.8]
    ])
      for (let i = 0, n = Math.max(1, Math.round((x1 - x0) / 0.62)); i <= n; i++)
        box(x0 + ((x1 - x0) * i) / n, F, z, 0.07, 2.8, 0.24, 'dark', { ...deco, b: 0.01, seg: 4 });
    for (const [z0, z1, x] of [
      [-14.8, -13.5, 15],
      [-10.7, -8.8, 15],
      [-11.5, -8.8, 21.6]
    ])
      for (let i = 0, n = Math.max(1, Math.round((z1 - z0) / 0.62)); i <= n; i++)
        box(x, F, z0 + ((z1 - z0) * i) / n, 0.24, 2.8, 0.07, 'dark', { ...deco, b: 0.01, seg: 4 });
    for (const x of [13.4, 22.6]) for (const z of [-16, -7.8]) box(x, F, z, 0.24, 2.8, 0.24, 'dark', { b: 0.03, seg: 2 });
    flat(12.4, 23.6, -17, -6.8, F + 3, 0.2, 'dark', { b: 0.03, seg: 1.4 });
    roof(18, F + 3.05, -11.9, 12.4, 11.4, 2.3);
    // low table on a mat in the middle of the room, a cushion on every side, the lamp above it; a chest against the wall
    box(18.3, F, -11.8, 3.9, 0.03, 3.1, 'cloth', { b: 0, seg: 1.2 });
    box(18.3, F, -11.8, 2.2, 0.5, 1.4, 'dark', { b: 0.05, seg: 1.2 });
    for (const [x, z] of [
      [-1.5, 0],
      [1.5, 0],
      [0, -1.1],
      [0, 1.1]
    ])
      box(18.3 + x, F + 0.03, -11.8 + z, 0.56, 0.12, 0.56, 'paint', { ...deco, b: 0.05, seg: 2 });
    glow(18.3, F + 2.3, -11.8, 0.36, 0.36, 0.36);
    box(16.1, F, -14.35, 1.6, 0.95, 0.6, 'dark', { b: 0.04, seg: 1.4 });
    for (const x of [15.7, 16.5]) box(x, F + 0.2, -14.04, 0.68, 0.56, 0.03, 'wood', deco);
    // ---------- main gate at each end of the bridge path
    torii(20.6, 0, 'x', 0.04, 4.4, 4.6);
    // lanterns in pairs, left and right of where a way begins
    for (const s of [-1, 1]) {
      lantern(15, s * 2.6);
      lantern(3.6 + s * 1.95, -11.2);
      lantern(17.6 + s * 2.1, -5.7);
    }
    // ---------- cherry trees and bushes
    const cherry = (x, z, h) => {
      tree(x, z, h, 0.5, 3.3, { trunk: 'facade' });
    };
    cherry(8.4, -14.6, 5.4);
    cherry(23.2, 4.6, 5.8);
    cherry(-15.6, -9.2, 5.2);
    cherry(23.2, -4.6, 5);
    for (const [x, z, r] of [
      [13.6, 5.4, 0.9],
      [13.8, -6.2, 0.7],
      [6.2, -12.6, 0.8],
      [24, 9.6, 0.8]
    ])
      bush(x, 0, z, r);
    // bamboo: thin enough to shoot through, thick enough to hide
    for (let i = 0; i < 16; i++)
      cyl(4.8 + i * 0.32, 0, -16.7 + ((i * 0.61) % 0.9), 0.07, 0.05, 5 + ((i * 1.7) % 1.6), 6, 'paint2', {
        rz: (((i * 7) % 5) - 2) * 0.02,
        solid: false
      });
    // water lilies and a big red gate that stands in the clouds behind the garden, where the path points to
    for (const [x, z, r] of [
      [-8.6, -5.4, 0.42],
      [-7.7, -6.1, 0.3],
      [-9.6, -4.4, 0.34],
      [7.8, -5.9, 0.4],
      [8.7, -5.2, 0.28],
      [9.4, 3.6, 0.36],
      [8.4, 4.6, 0.44],
      [-1.2, -6.6, 0.33]
    ])
      cyl(x, -0.09, z, r, r, 0.025, 9, 'paint2', deco);
    for (const [x, z] of [
      [-8.4, -5.5],
      [7.9, -5.7],
      [8.6, 4.4]
    ])
      bush(x, -0.06, z, 0.1);
    {
      const X = 44,
        far = { ...deco, seg: 5 };
      for (const v of [-5.4, 5.4]) {
        cyl(X, -16, v, 0.95, 0.8, 26, 14, 'paint', far);
        cyl(X, -16, v, 1.25, 1.2, 12, 14, 'dark', far);
      }
      box(X, 6.2, 0, 0.8, 1.1, 13.4, 'paint', { ...far, b: 0.08 });
      box(X, 9.2, 0, 1.1, 1.2, 16.4, 'paint', { ...far, b: 0.12 });
      box(X, 10.35, 0, 1.6, 0.5, 18, 'dark', { ...far, b: 0.1 });
      box(X, 7.3, 0, 0.5, 1.9, 0.9, 'paint', { ...far, b: 0.05 });
    }
    // cover on the lawn: moss-grown boulders
    box(16.6, -0.3, 4.8, 2.4, 1.6, 1.5, 'stone', { b: 0.38, seg: 0.8, ry: -0.3 });
    box(14, -0.3, -4.5, 1.6, 1.45, 1.2, 'stone', { b: 0.3, seg: 0.8, ry: 0.5 });
    box(-19, -0.3, -8.8, 1.8, 1.5, 1.3, 'stone', { b: 0.32, seg: 0.8, ry: 0.2 });
    // ---------- garden wall with a tiled cap along the edge
    const edge = (axis, at, a, b, y = 0) => {
      const c = (a + b) / 2,
        L = b - a;
      axis === 'x'
        ? box(c, y - 0.2, at, L, 1.5, 0.36, 'trim', { b: 0.03, seg: 1.4 })
        : box(at, y - 0.2, c, 0.36, 1.5, L, 'trim', { b: 0.03, seg: 1.4 });
      axis === 'x'
        ? box(c, y + 1.28, at, L + 0.2, 0.2, 0.8, 'copper', { b: 0.07, seg: 2 })
        : box(at, y + 1.28, c, 0.8, 0.2, L + 0.2, 'copper', { b: 0.07, seg: 2 });
    };
    edge('x', -17.1, -24.8, -4, T);
    edge('x', -17.1, -3.8, 24.8);
    edge('z', 24.8, -17, -3);
    edge('z', 24.8, 3, 17);
    edge('z', -24.7, -17, -11.6, T);
    // view over the clouds at the end of the path
    guard('z', 24.9, -2.8, 2.8, 0);
    const pads = [kit.pad(V(13.4, 0, 7.4), V(9.6, T, 12.8), 1.6), kit.pad(V(-13.4, 0, -7.4), V(-9.6, T, -12.8), 1.6)];
    return {
      spawns: spawns(
        [
          [23, F, -12, Math.PI / 2, 0],
          [22.6, 0, -5.8, Math.PI / 2, 0],
          [18.6, F, -10.4, Math.PI / 2, 0],
          [10.6, 0, -15.4, face(10.6, -15.4, 4, -12), 0],
          [23.4, 0, 1.2, Math.PI / 2, 0],
          [20.4, 0, 9.4, Math.PI / 2, 0],
          [-21.6, T, -14.2, -Math.PI / 2, 1],
          [-12, T, -14.4, -Math.PI / 2, 1],
          [-20.4, 0, -5.4, face(-20.4, -5.4, -10, -6), 1]
        ],
        true
      ),
      pads,
      heavy: V(0, F + 0.05, 0),
      ammo: [V(16.4, F, -13.4), V(-16.4, F, 13.4), V(-16, T, -12.6), V(16, T, 12.6)],
      zones: [V(18.4, 0, 0), V(0, F + 0.05, 0), V(-18.4, 0, 0)],
      bounds: { x: 24, z: 17 },
      killY: -12,
      center: V(9, -0.27, 5),
      banners: []
    };
  }
};
