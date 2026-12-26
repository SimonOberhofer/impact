// Mill: a watermill in the woods in autumn, for 4 to 12 players. The brook runs under the house, so there are three ways through the middle:
// in the water, through the rooms, over the footbridges. Barn and terrace on either side, between them trees, walls and stacks of wood.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** ground floor of the mill, the same height as the terraces, then its loft and eaves */
const T = 1.8,
  L = 5.3,
  EAVES = 7.9;
export default {
  id: 'mill',
  name: 'Mill',
  desc: 'Watermill in the autumn woods. A brook, a barn and plenty of trees to hide behind.',
  players: [4, 12],
  view: [
    [-0.4, 4.4, -20.6],
    [0.8, 3.9, 0]
  ],
  detail: 1.9,
  twin: { paint: 'paint2' },
  steps: { body: 'stone', top: 'wood' },
  theme: {
    sun: [0.6, 0.52, 0.38],
    sunCol: [3.15, 2.2, 1.3],
    sky: {
      horizon: [0.96, 0.82, 0.66],
      mid: [0.34, 0.54, 0.78],
      zenith: [0.07, 0.22, 0.5],
      ground: [0.42, 0.34, 0.22],
      glow: [1.15, 0.92, 0.62],
      halo: [1.05, 0.74, 0.36],
      cloudLo: [0.68, 0.64, 0.66],
      cloudHi: [1.55, 1.36, 1.14],
      planet: 0,
      stars: 0,
      puffs: 0.55
    },
    sea: { lo: [0.52, 0.5, 0.48], hi: [1.1, 1.0, 0.86] },
    fog: { col: [0.74, 0.62, 0.48], density: 0.0024, haze: 0.0042 },
    grade: { lo: [0.96, 0.99, 1.06], hi: [1.045, 1.0, 0.93] },
    glowCol: [4.6, 2.6, 0.7],
    lampCol: [4.6, 3.1, 1.5],
    lamps: 2.6,
    bannerCol: [0.5, 0.16, 0.05],
    land: 'mountains',
    far: [0.42, 0.33, 0.3],
    drift: [
      ['leaf', [0.8, 0.3, 0.05], 1.3],
      ['leaf', [0.7, 0.48, 0.08], 0.9],
      ['pollen', [1.5, 1.15, 0.6], 1]
    ],
    tex: {
      stone: 'brick',
      floor: 'grass',
      copper: 'siding',
      dark: 'bark',
      cloth: 'pavers',
      trim: 'board',
      paint: 'leaves',
      paint2: 'leaves',
      paint3: 'leaves',
      facade: 'shingle',
      accent: 'fabric',
      paint4: 'straw'
    },
    metal: { copper: 0, dark: 0, trim: 0, paint: 0, paint2: 0, facade: 0, accent: 0 },
    pal: {
      stone: [
        [0.54, 0.49, 0.42],
        [0.38, 0.35, 0.29]
      ],
      floor: [
        [0.3, 0.33, 0.08],
        [0.44, 0.34, 0.1]
      ],
      copper: [
        [0.56, 0.2, 0.12],
        [0.44, 0.15, 0.1]
      ],
      dark: [
        [0.36, 0.27, 0.19],
        [0.25, 0.19, 0.14]
      ],
      rock: [
        [0.54, 0.48, 0.4],
        [0.38, 0.35, 0.27]
      ],
      cloth: [
        [0.46, 0.35, 0.23],
        [0.37, 0.28, 0.18]
      ],
      trim: [
        [0.8, 0.73, 0.6],
        [0.74, 0.66, 0.53]
      ],
      // the woods: orange in the east, red in the west, yellow between them
      paint: [
        [0.78, 0.3, 0.05],
        [0.86, 0.44, 0.08]
      ],
      paint2: [
        [0.6, 0.12, 0.05],
        [0.74, 0.22, 0.07]
      ],
      paint3: [
        [0.82, 0.55, 0.09],
        [0.74, 0.44, 0.07]
      ],
      facade: [
        [0.34, 0.22, 0.17],
        [0.26, 0.18, 0.13]
      ],
      accent: [
        [0.88, 0.38, 0.05],
        [0.76, 0.3, 0.04]
      ],
      // straw and sacks
      paint4: [
        [0.78, 0.58, 0.26],
        [0.62, 0.44, 0.18]
      ],
      wood: [
        [0.52, 0.35, 0.2],
        [0.39, 0.26, 0.15]
      ],
      leaf: [
        [0.2, 0.3, 0.08],
        [0.34, 0.36, 0.1]
      ],
      water: [
        [0.03, 0.17, 0.18],
        [0.06, 0.24, 0.22]
      ]
    },
    albedo: {
      stone: [0.98, 0.9, 0.78],
      floor: [0.55, 0.5, 0.22],
      copper: [0.95, 0.5, 0.36],
      dark: [0.55, 0.42, 0.3],
      rock: [0.85, 0.76, 0.62],
      cloth: [0.78, 0.62, 0.44],
      trim: [1.25, 1.15, 0.96],
      paint: [0.95, 0.5, 0.16],
      paint2: [0.85, 0.3, 0.16],
      paint3: [1.0, 0.72, 0.2],
      facade: [0.85, 0.66, 0.54],
      accent: [1.0, 0.5, 0.14],
      paint4: [1.05, 0.82, 0.46],
      wood: [1.0, 0.72, 0.48]
    }
  },
  build(kit) {
    // what is thin does without the chamfer, nobody sees it and it takes a quarter of the light data
    const box = (x, y, z, w, h, d, m, o = {}) => kit.box(x, y, z, w, h, d, m, { ...(Math.min(w, h, d) < 0.26 ? { b: 0 } : {}), ...o }),
      { cyl, ramp, add, xf, fall } = kit,
      { flat, mass, crate, facade, pool, tree, bush, blob, gable, bluff, spruce, sconce } = parts(
        { ...kit, box },
        { slab: { b: 0.05, seg: 1.25, th: 0.3 }, seed: 23 }
      ),
      deco = { solid: false },
      N = { sym: false };
    /** fence of posts and two rails, stops people and shots like any railing */
    const fence = (axis, at, a, b, y = 0, o = {}) => {
      const n = Math.max(1, Math.round((b - a) / 1.9)),
        f = (p, yy, l, h, t, e) =>
          axis === 'x' ? box(p, yy, at, l, h, t, 'wood', { seg: 2, ...o, ...e }) : box(at, yy, p, t, h, l, 'wood', { seg: 2, ...o, ...e });
      for (let i = 0; i <= n; i++) f(a + ((b - a) * i) / n, y, 0.13, 1.12, 0.13);
      for (const h of [0.34, 0.8]) f((a + b) / 2, y + h, b - a, 0.17, 0.07);
    };
    /** wall of field stones with a rounded cap */
    const dry = (axis, x, z, len, h = 1.2, y = 0, o = {}) => {
      const f = (yy, l, hh, t, m) =>
        axis === 'x' ? box(x, yy, z, l, hh, t, m, { b: 0.08, seg: 1, ...o }) : box(x, yy, z, t, hh, l, m, { b: 0.08, seg: 1, ...o });
      f(y - 0.1, len, h - 0.08, 0.62, 'stone');
      f(y + h - 0.2, len + 0.1, 0.2, 0.76, 'stone');
    };
    /** log on the ground */
    const log = (x, z, len, r, ry, y = 0, o = {}) => {
      cyl(x, y + r - len / 2, z, r, r * 0.88, len, 10, 'dark', { ry, rz: Math.PI / 2, ...o });
      for (const s of [-1, 1])
        cyl(x + Math.cos(ry) * s * (len / 2 + 0.01), y + r - 0.02, z - Math.sin(ry) * s * (len / 2 + 0.01), r * 0.8, r * 0.8, 0.04, 10, 'wood', {
          ry,
          rz: Math.PI / 2,
          ...deco
        });
    };
    /** stack of logs between posts, `rows` high */
    const stack = (axis, x, z, len, rows = 4, y = 0) => {
      const r = 0.3;
      for (let k = 0; k < rows; k++)
        for (let i = 0; i < (k % 2 ? 2 : 3); i++) {
          const d = (i - (k % 2 ? 0.5 : 1)) * r * 2,
            h = y + k * r * 1.74;
          axis === 'x' ? log(x, z + d, len, r, 0, h, deco) : log(x + d, z, len, r, Math.PI / 2, h, deco);
        }
      const h = (rows - 1) * r * 1.74 + r * 2;
      // one block to stand on and to hide behind, inside the logs
      box(x, y, z, axis === 'x' ? len - 0.05 : 1.62, h - 0.1, axis === 'x' ? 1.62 : len - 0.05, 'dark', { b: 0, seg: 2 });
      for (const s of [-1, 1])
        for (const e of [-1, 1])
          axis === 'x'
            ? box(x + e * (len / 2 - 0.4), y, z + s * 0.98, 0.14, h + 0.2, 0.14, 'wood')
            : box(x + s * 0.98, y, z + e * (len / 2 - 0.4), 0.14, h + 0.2, 0.14, 'wood');
    };
    /** pumpkin; `lit` ones have a face that looks along yaw */
    const pumpkin = (x, y, z, r, yaw) => {
      const g = new THREE.SphereGeometry(r, 16, 8),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)),
          k = 1 - 0.13 * Math.abs(Math.sin(a * 4)),
          top = 1 - 0.25 * Math.max(0, 1 - Math.hypot(p.getX(i), p.getZ(i)) / (r * 0.5));
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.78 * top, p.getZ(i) * k);
      }
      for (const n of ['uv', 'normal']) g.deleteAttribute(n);
      const m = mergeVertices(g);
      m.computeVertexNormals();
      add(m.translate(x, y + r * 0.7, z), 'accent', deco);
      cyl(x, y + r * 1.2, z, r * 0.13, r * 0.09, r * 0.35, 6, 'leaf', deco);
      if (r > 0.42) box(x, y, z, r * 1.5, r * 1.35, r * 1.5, 'accent', { show: false });
      if (yaw === undefined) return;
      const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
      for (const [u, h, w, t] of [
        [-0.34, 0.95, 0.26, 0.2],
        [0.34, 0.95, 0.26, 0.2],
        [0, 0.5, 0.8, 0.14]
      ])
        box(x + sx * r * 0.88 + sz * u * r, y + h * r - 0.03, z + sz * r * 0.88 - sx * u * r, w * r, t * r, 0.12, 'glow', { ...deco, ry: yaw });
    };
    /** bale of straw */
    const bale = (x, y, z, ry = 0) => {
      box(x, y, z, 1.5, 0.85, 0.95, 'paint4', { ry, b: 0.09, seg: 1 });
      for (const s of [-0.4, 0.4]) box(x + Math.cos(ry) * s, y - 0.01, z - Math.sin(ry) * s, 0.05, 0.88, 0.98, 'wood', { ...deco, ry, seg: 3 });
    };
    /** fallen leaves, a flat heap */
    const heap = (x, z, r, m = 'paint', y = 0) => blob(x, y - 0.04, z, r, 0.16, r * 0.85, m, 0.25, { fine: 1 });

    // ---------- ground on both sides of the brook, paved ways from ramp to stairs to gate
    mass(3.2, 34, -24, 24, -1.2, 0, 'floor', { b: 0, seg: 1.25 });
    pool(-3.2, 3.2, -24, 24, { deep: 0.55, bank: 1.1, banks: ['x0', 'x1'], seg: 0.65, sym: false });
    // Pieces of one height that touch and never overlap, or grass shows between them. Each ends as wide as what it leads to
    const path = (x0, x1, z0, z1, y = 0) => mass(x0, x1, z0, z1, y - 0.06, y + 0.014, 'cloth', { ...deco, b: 0, seg: 1.6 });
    path(8.4, 25.4, 0.4, 4.2); // the road, from the steps of the mill
    path(25.4, 28.6, -4.22, 20.6);
    path(28.6, 31.2, -4.22, -2.2); // foot of the wide ramp
    path(13.4, 18.1, -4.62, -3.1); // foot of the other one
    path(13.4, 15.9, -3.1, 0.4);
    path(20.4, 23.2, 4.2, 7.02); // the gates of the barn
    path(24.58, 25.4, 12.2, 15.2);
    path(11, 13.63, 9.4, 14.3);
    path(8.4, 11, 4.2, 12.1);
    path(5.7, 11, 12.1, 14.3); // to the footbridge
    for (const [x, z, r] of [
      [3.5, -20.5, 0.8],
      [3.7, -14.6, 0.6],
      [3.6, -7.2, 0.5],
      [3.6, 8.4, 0.7],
      [3.7, 16, 0.9],
      [3.4, 20.4, 0.6]
    ])
      blob(x, -0.05, z, r * 1.2, r * 0.7, r, 'rock', 0.25, { fine: 2, solid: true });

    // ---------- the mill: stone below with the brook running through, timber above
    const X = 7,
      Z = 5.5,
      M = { mat: 'trim', frame: 'wood', seg: 1.4 };
    mass(3.2, X, -Z, Z, -0.4, T - 0.3, 'stone', { b: 0.06, seg: 1 });
    mass(3.0, 3.5, -Z - 0.12, Z + 0.12, -0.7, T - 0.3, 'rock', { b: 0.08, seg: 1 });
    flat(-X, X, -Z, Z, T, 0.3, 'wood', { ...N, seg: 1.2 });
    for (const z of [-4.4, -1.5, 1.5, 4.4]) if (z > 0) box(0, T - 0.62, z, 6.2, 0.34, 0.34, 'dark', { seg: 1.5 });
    // the shell stands 0.9 m on stone, the rest is plaster between beams
    const wallE = [
        [0.4, 3, 0, 2.7],
        [-3.8, -1.8, 1.05, 2.5]
      ],
      wallN = [
        [3.6, 6, 0, 2.7],
        [-1.2, 1.2, 1.05, 2.5],
        [-5.4, -3.4, 1.05, 2.5]
      ];
    facade('z', X - 0.17, -Z, Z, T, L - T - 0.3, 0.34, wallE, M);
    facade('x', -Z + 0.17, -X + 0.34, X - 0.34, T, L - T - 0.3, 0.34, wallN, M);
    facade(
      'z',
      X - 0.17,
      -Z,
      Z,
      L,
      EAVES - L,
      0.34,
      [
        [-1.4, 1.2, 0, 2.3],
        [-4.2, -2.8, 0.95, 2]
      ],
      { ...M, mat: 'copper' }
    );
    facade(
      'x',
      -Z + 0.17,
      -X + 0.34,
      X - 0.34,
      L,
      EAVES - L,
      0.34,
      [
        [-1.6, 0.6, 0.95, 2.1],
        [3.4, 5.4, 0.95, 2.1]
      ],
      { ...M, mat: 'copper' }
    );
    // beams on the outside
    for (const [y, h] of [
      [L - 0.34, 0.36],
      [EAVES - 0.2, 0.24]
    ]) {
      box(X + 0.02, y, 0, 0.14, h, Z * 2 + 0.2, 'wood', { ...deco, seg: 2 });
      box(0, y, -Z - 0.02, X * 2 + 0.2, h, 0.14, 'wood', { ...deco, seg: 2 });
    }
    for (const z of [-Z + 0.12, -0.7, 3.9, Z - 0.12]) box(X + 0.02, T, z, 0.12, L - T - 0.3, 0.3, 'wood', { ...deco, seg: 2 });
    for (const x of [-X + 0.12, -2.4, 2.4, X - 0.12]) box(x, T, -Z - 0.02, 0.3, L - T - 0.3, 0.12, 'wood', { ...deco, seg: 2 });
    // loft and the two flights up to it
    flat(-X + 0.1, X - 0.1, -3.35, 3.35, L, 0.3, 'wood', { ...N, seg: 1.2 });
    flat(2.4, X - 0.1, -Z + 0.1, -3.35, L, 0.3, 'wood');
    flat(-X + 0.1, -5.15, -Z + 0.1, -3.35, L, 0.3, 'wood');
    ramp(2.3, -4.35, T, -5.2, -4.35, L, 1.5, 'wood', { cheek: 'dark' });
    fence('x', -3.42, -5, 1.6, L);
    gable(-X, X, -Z, Z, EAVES, 4.1, { over: 0.7, ends: 0.8, end: 'copper', cap: 'wood', sym: false });
    // hoist over the big doors of the loft
    box(X + 0.9, L + 3.05, -0.1, 2.2, 0.24, 0.24, 'wood', { b: 0.02 });
    cyl(X + 1.7, L + 1.4, -0.1, 0.03, 0.03, 1.65, 5, 'dark', deco);
    box(X + 1.7, L + 0.75, -0.1, 0.6, 0.75, 0.5, 'paint4', { ...deco, b: 0.16, seg: 0.6 });
    // inside: the two millstones on the middle line, sacks and a crate in line with each other on either side of it, more sacks behind the stairs
    cyl(3.4, T, 0, 1.15, 1.15, 0.7, 20, 'stone');
    cyl(3.4, T + 0.7, 0, 1.0, 1.0, 0.36, 20, 'rock');
    cyl(3.4, T + 1.06, 0, 0.14, 0.14, L - T - 1.36, 8, 'wood');
    box(3.4, T + 1.75, 0, 1.0, 0.5, 1.0, 'wood', { b: 0.03 });
    cyl(3.4, T + 2.5, 0, 0.85, 0.85, 0.16, 18, 'dark', deco);
    /** sacks of flour in layers, turned a little against each other */
    const sacks = (x, z, layers) => {
      for (let k = 0; k < layers; k++)
        for (const s of [-1, 1]) {
          const ry = 0.12 * Math.sin(k * 2.3 + s) + (k % 2 ? Math.PI / 2 : 0),
            [u, d] = k % 2 ? [s * 0.33, 0] : [0, s * 0.33];
          box(x + u, T + k * 0.3, z + d, 1.15, 0.33, 0.66, 'paint4', { ry, b: 0.14, seg: 0.6 });
        }
    };
    sacks(1.6, 2.6, 4);
    sacks(5.95, 4.6, 3);
    crate(-1.6, T, 2.6, 1.5, 1.15, 1.1);
    // loft: what the hoist has brought stands on either side of its doors, straw along the railing
    crate(5.8, L, 2.5, 1.5, 1.1, 1.5);
    bale(5.8, L, -2.6);
    bale(5.8, L + 0.85, -2.6);
    bale(0.8, L, -2.8);
    for (const y of [L - 0.42, EAVES - 0.1]) {
      box(3.2, y, 1.6, 1.5, 0.09, 0.2, 'lamp', deco);
      if (y > L) box(0, y + 0.02, 0, 0.24, 0.24, Z * 2 - 0.6, 'wood', { ...N, seg: 2 });
      if (y > L) box(3.2, y + 0.02, 0, 0.24, 0.24, Z * 2 - 0.6, 'wood', { seg: 2 });
    }
    sconce('x', -Z - 0.0, 4.8, T + 3.0, -1, 0.8);
    sconce('z', X + 0.0, 1.7, T + 3.0, 1, 0.8);
    // stairs of stone to the door, deck and bridge to the terrace
    ramp(11.4, 1.7, 0, 7.6, 1.7, T, 2.6, 'stone', { cheek: 'rock', filled: true });
    mass(X - 0.02, 7.7, 0.18, 3.22, -0.2, T, 'stone', { b: 0.04 });
    flat(3.4, 6.8, -8.7, -Z + 0.02, T, 0.24, 'wood');
    flat(3.4, 12.6, -11.2, -8.7, T - 0.004, 0.24, 'wood');
    for (const [x, z] of [
      [3.7, -8.4],
      [3.7, -10.9],
      [6.5, -8.9],
      [9.6, -10.9],
      [9.6, -8.95]
    ])
      box(x, -0.5, z, 0.3, T + 0.26, 0.3, 'dark');
    fence('z', 3.5, -11.1, -5.6, T);
    fence('x', -11.1, 3.6, 12.2, T);
    fence('x', -8.8, 8.8, 12.2, T);
    // the wheel in the brook
    const [wx, wy, wz, wr] = [1.1, 1.75, 8.6, 2.55];
    for (const s of [-0.62, 0.62]) {
      for (const r of [wr, wr - 0.42]) {
        const g = new THREE.TorusGeometry(r, 0.085, 5, 30);
        g.deleteAttribute('uv');
        add(xf(g, wx + s, wy, wz, Math.PI / 2), 'wood');
      }
      for (let i = 0; i < 4; i++) box(wx + s, wy - 0.07, wz, 0.12, 0.14, wr * 2, 'wood', { rx: (i * Math.PI) / 4, seg: 3 });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      box(wx, wy + Math.sin(a) * (wr - 0.2) - 0.03, wz + Math.cos(a) * (wr - 0.2), 1.24, 0.06, 0.52, 'wood', { rx: -a, seg: 2 });
    }
    cyl(wx, wy - 1.3, wz, 0.2, 0.2, 2.6, 12, 'dark', { rz: Math.PI / 2 });
    for (const s of [-1.2, 1.2]) box(wx + s, -0.6, wz, 0.26, wy + 0.85, 0.5, 'dark', { b: 0.03 });

    // nobody gets in between the paddles
    box(wx, -0.6, wz, 1.3, 4.6, 3, 'wood', { show: false });

    // ---------- terrace with the miller's cottage and his pumpkins
    mass(12.4, 34, -24, -9, -0.2, T, 'floor', { b: 0, seg: 1.25 });
    // its edge is rock, in blocks that stick out a little
    for (let i = 0; i < 7; i++) {
      const x = 13.6 + i * 1.9;
      if (x > 14.8 && x < 18.4) continue;
      box(x, -0.3, -8.95, 2.1, T + 0.22 + (i % 3) * 0.05, 0.7 + (i % 2) * 0.2, 'rock', { b: 0.16, seg: 0.9, ry: ((i % 3) - 1) * 0.05 });
    }
    for (let i = 0; i < 5; i++) {
      const z = -21.6 + i * 2.2;
      box(12.45, -0.3, z, 0.7 + (i % 2) * 0.2, T + 0.22 + (i % 3) * 0.05, 2.4, 'rock', { b: 0.16, seg: 0.9, ry: ((i % 3) - 1) * 0.05 });
    }
    ramp(16.6, -4.6, 0, 16.6, -9.05, T, 3, 'cloth', { smooth: true });
    ramp(29.4, -4.2, 0, 29.4, -9.05, T, 3.6, 'cloth', { smooth: true });
    for (const [x, z] of [
      [14.1, -7.8],
      [19.1, -7.9],
      [26.5, -7.9]
    ])
      blob(x, 0.2, z, 0.7, 0.9, 1.2, 'rock', 0.25, { fine: 2, solid: true });
    // they reach a little over the ramps
    path(12.55, 30, -13.2, -11.4, T);
    path(17.8, 20.2, -14, -13.2, T); // to the door of the cottage
    path(12.55, 15.1, -11.4, -9.5, T); // from the deck of the mill
    path(15.1, 18.1, -11.4, -8.95, T);
    path(27.6, 31.2, -11.4, -8.95, T);
    const [cx0, cx1, cz0, cz1] = [16.6, 24.4, -20, -14],
      C = { mat: 'stone', frame: 'trim', seg: 1.4 };
    facade(
      'x',
      cz1 - 0.17,
      cx0,
      cx1,
      T,
      3,
      0.34,
      [
        [17.8, 20.2, 0, 2.6],
        [21.4, 23.4, 1.05, 2.3]
      ],
      C
    );
    facade('x', cz0 + 0.17, cx0, cx1, T, 3, 0.34, [[19.4, 21.8, 1.05, 2.3]], C);
    facade('z', cx0 + 0.17, cz0 + 0.34, cz1 - 0.34, T, 3, 0.34, [[-18, -16, 1.05, 2.3]], C);
    facade('z', cx1 - 0.17, cz0 + 0.34, cz1 - 0.34, T, 3, 0.34, [[-18.4, -16, 0, 2.6]], C);
    flat(cx0 + 0.05, cx1 - 0.05, cz0 + 0.05, cz1 - 0.05, T + 0.02, 0.1, 'wood', { b: 0 });
    flat(cx0, cx1, cz0, cz1, T + 3.2, 0.2, 'wood');
    gable(cx0, cx1, cz0, cz1, T + 3.2, 3.4, { over: 0.6, end: 'copper', cap: 'wood' });
    box(cx0 + 1.2, T, -17, 1.1, 8.1, 1.3, 'stone', { b: 0.05, seg: 1.2 });
    box(cx0 + 1.2, T + 8.1, -17, 1.4, 0.24, 1.6, 'rock');
    box(cx0 + 1.79, T + 0.3, -17, 0.06, 0.8, 0.9, 'glow', deco);
    box(20.9, T, -17, 1.9, 0.95, 1.2, 'wood', { b: 0.05, seg: 1 });
    box(23.1, T, -19.34, 1.6, 2, 0.6, 'wood', { b: 0.04, seg: 1 });
    box(20.9, T + 2.95, -17, 1.4, 0.08, 0.22, 'lamp', deco);
    sconce('x', cz1, 19, T + 2.72, 1, 0.8);
    // pumpkins: two carved ones beside the door, two below the window, the patch in rows around the scarecrow behind its fence
    for (const [x, z, r, a] of [
      [17.2, -13.4, 0.5, 0.2],
      [20.9, -13.4, 0.44, -0.2],
      [15.9, -18.7, 0.5],
      [15.9, -15.3, 0.4],
      [26.7, -20.9, 0.55],
      [28.2, -20.9, 0.4],
      [29.7, -20.9, 0.6],
      [26.7, -17.4, 0.4],
      [28.2, -17.4, 0.5],
      [29.7, -17.4, 0.44]
    ])
      pumpkin(x, T, z, r, a);
    fence('x', -15.6, 25.6, 31, T);
    box(28.2, T, -19.2, 0.14, 1.9, 0.14, 'wood');
    box(28.2, T + 1.25, -19.2, 1.7, 0.12, 0.12, 'wood');
    box(28.2, T + 0.8, -19.2, 0.62, 0.75, 0.34, 'copper', { b: 0.08 });
    pumpkin(28.2, T + 1.5, -19.2, 0.26, 0);
    cyl(28.2, T + 1.92, -19.2, 0.36, 0.36, 0.05, 12, 'wood', deco);
    cyl(28.2, T + 1.95, -19.2, 0.2, 0.13, 0.26, 12, 'wood', deco);
    // walls along the edge of the terrace between the ramps, firewood along the fence
    for (const x of [20.6, 25.4]) dry('x', x, -9.9, 3.4, 1.15, T);
    dry('z', 13.4, -16.6, 2.8, 1.15, T);
    stack('x', 28.2, -14.5, 3, 4, T);

    // ---------- barn with the zone: gates at both ends, a loft over half of it
    const [bx0, bx1, bz0, bz1] = [13.6, 24.6, 7, 16],
      B = { mat: 'copper', frame: 'trim', seg: 1.4 },
      BH = 5.8,
      LOFT = 3.4;
    facade('z', bx0 + 0.15, bz0, bz1, 0, BH, 0.3, [[9.6, 13.4, 0, 3.4]], B);
    facade(
      'z',
      bx1 - 0.15,
      bz0,
      bz1,
      0,
      BH,
      0.3,
      [
        [12.4, 15, 0, 2.7],
        [9.4, 12, LOFT, LOFT + 2]
      ],
      B
    );
    facade(
      'x',
      bz0 + 0.15,
      bx0 + 0.3,
      bx1 - 0.3,
      0,
      BH,
      0.3,
      [
        [20.6, 23, 0, 2.7],
        [15.4, 17.4, 1.1, 2.5],
        [19.4, 21.4, LOFT + 0.95, LOFT + 2.1]
      ],
      B
    );
    facade(
      'x',
      bz1 - 0.15,
      bx0 + 0.3,
      bx1 - 0.3,
      0,
      BH,
      0.3,
      [
        [16.4, 18.6, 0, 2.7],
        [21, 23, LOFT + 0.95, LOFT + 2.1]
      ],
      B
    );
    flat(bx0 + 0.02, bx1 - 0.02, bz0 + 0.02, bz1 - 0.02, 0.03, 0.2, 'cloth', { b: 0, seg: 1.2 });
    flat(19.2, bx1 - 0.3, bz0 + 0.3, bz1 - 0.3, LOFT, 0.26, 'wood');
    ramp(19.8 - 7.6 + 2.4, 14.7, 0, 19.25, 14.7, LOFT, 1.0 + 0.5, 'wood', { cheek: 'dark' });
    fence('z', 19.3, 7.5, 13.7, LOFT);
    for (const z of [8.2, 11.2]) box(19.4, 0, z, 0.3, LOFT - 0.26, 0.3, 'dark');
    gable(bx0, bx1, bz0, bz1, BH, 3.6, { over: 0.7, end: 'copper', cap: 'wood' });
    for (const x of [16.4, 19.4, 22.4]) box(x, BH - 0.24, 11.5, 0.24, 0.24, 8.6, 'dark', { seg: 2 });
    // white crosses on the gates that stand open
    for (const s of [-1, 1]) {
      box(bx0 - 0.12, 0.05, 11.5 + s * 2.95, 0.12, 3.3, 1.9, 'copper', deco);
      for (const r of [-0.5, 0.5]) box(bx0 - 0.2, 0.2, 11.5 + s * 2.95, 0.05, 3.1, 0.16, 'trim', { ...deco, rx: r });
    }
    for (const [x, y, z, r] of [
      // below the window, in line with the door, and on both sides of the hatch
      [15.1, 0.03, 7.95, 0],
      [15.1, 0.88, 7.95, 0],
      [16.65, 0.03, 7.95, 0],
      [21.8, 0.03, 10.2, Math.PI / 2],
      [21.8, 0.88, 10.2, Math.PI / 2],
      [21.8, 0.03, 11.75, Math.PI / 2],
      [23.4, LOFT, 14.9, 0],
      [23.4, LOFT, 8, 0],
      [21.2, LOFT, 10.7, Math.PI / 2],
      [21.2, LOFT + 0.85, 10.7, Math.PI / 2]
    ])
      bale(x, y, z, r);
    for (const [x, y] of [
      [16.6, BH - 0.32],
      [22, BH - 0.32],
      [22, LOFT - 0.34]
    ])
      box(x, y, 11.5, 0.22, 0.08, 1.7, 'lamp', deco);
    for (const z of [9.0, 14.0]) sconce('z', bx0, z, 3.55, -1, 0.7);

    // ---------- the woods: trees along the road and in groups at the edges, field walls along the paths, the wood yard below the terrace
    for (const [x, z, h, r, c, m, y] of [
      [11.4, -3.4, 7.4, 0.5, 3.1, 'paint', 0],
      [12.6, 5, 7, 0.42, 2.8, 'paint3', 0],
      [18.6, -2.4, 8, 0.55, 3.3, 'paint', 0],
      [18.6, 5, 7.2, 0.42, 2.8, 'paint', 0],
      [9.4, 17.6, 7.6, 0.5, 3.1, 'paint', 0],
      [5.3, 9.4, 7, 0.4, 2.6, 'paint3', 0],
      [17.6, 19.4, 7.8, 0.5, 3, 'paint3', 0],
      [29.4, 3.2, 7.6, 0.5, 3, 'paint3', 0],
      [29.9, 13.4, 8, 0.52, 3.2, 'paint', 0],
      [6.4, -17, 7.6, 0.5, 3.1, 'paint3', 0],
      [9.6, -20.4, 7, 0.44, 2.7, 'paint', 0],
      [30.8, -12, 7, 0.45, 2.8, 'paint', T],
      [13.9, -22, 6.6, 0.4, 2.5, 'paint3', T]
    ]) {
      tree(x, z, h, r, c, { mat: m, y, trunk: 'dark', fine: 2 });
      heap(x + 0.7, z + 0.6, 1.5, m, y);
    }
    for (const [x, z, r, m] of [
      [12.2, -1.6, 1.1, 'paint'],
      [23, 5.4, 1.2, 'paint3'],
      [26.2, 17.4, 1.3, 'paint'],
      [24, -7.6, 1.2, 'paint3'],
      [8.8, -12.6, 1.2, 'paint']
    ])
      heap(x, z, r, m);
    // the wall that hides the yards where people start, with two gaps
    for (const [z, len] of [
      [-1.2, 3.4],
      [5.8, 3.4],
      [18.6, 4.4]
    ]) {
      dry('z', 25.2, z, len, 2.3);
      bush(25.3, 2.2, z - len * 0.25, 0.6, { fine: 2, mat: 'leaf' });
      bush(25.1, 2.2, z + len * 0.3, 0.5, { fine: 2, mat: 'leaf' });
    }
    // low ones along the road, along the way to the barn and to the footbridge, and a fold in the north
    for (const x of [17.6, 22.4]) dry('x', x, 0.4, 3.2);
    dry('z', 7.8, 8.2, 3);
    dry('x', 9.6, 14.9, 3);
    for (const z of [-15.4, -19]) dry('x', 7.4, z, 3);
    // wood yard: two stacks, between them the pad, in front of them the next log
    for (const x of [20.4, 24.8]) stack('z', x, -6.6, 3, 4);
    stack('x', 21.6, 17.2, 3.4, 4);
    stack('z', 30, 8.3, 3, 4);
    for (const [x, z, len, r, ry] of [
      [8.4, 20.2, 4.2, 0.46, 0.3],
      [22.6, -3, 3.4, 0.42, 0],
      [11, -16.6, 3.6, 0.48, Math.PI / 2],
      [29.6, 17.6, 3.2, 0.45, 0.9]
    ])
      log(x, z, len, r, ry);
    for (const [x, z, sx, sy, sz] of [
      [6.4, 5.6, 1.1, 1.1, 0.9],
      [13.2, 21, 1.4, 1.5, 1.1],
      [30, 0.8, 1.2, 1.3, 1.0],
      [6, -20.6, 1.2, 1.2, 1],
      [30.4, 21.2, 1.4, 1.6, 1.2]
    ])
      blob(x, 0.15, z, sx, sy, sz, 'rock', 0.22, { fine: 2, solid: true });
    // cart on the road, in front of the door of the barn
    box(21.8, 0.62, 2.3, 2.9, 0.16, 1.5, 'wood', { b: 0.03 });
    for (const s of [-1, 1]) {
      box(21.8, 0.76, 2.3 + s * 0.74, 2.9, 0.5, 0.08, 'wood');
      cyl(21.8, 0.55 - 0.05, 2.3 + s * 0.9, 0.62, 0.62, 0.1, 18, 'dark', { rx: Math.PI / 2 });
    }
    box(21.8, 0, 2.3, 1.6, 0.6, 1.1, 'dark');
    pumpkin(21, 0.78, 2.3, 0.42);
    pumpkin(21.9, 0.78, 2.3, 0.36);
    pumpkin(22.7, 0.78, 2.3, 0.4);
    // footbridges over the brook
    ramp(5.8, 13.2, 0, 3.9, 13.2, 0.7, 2.2, 'wood', { cheek: 'dark' });
    ramp(-5.8, 13.2, 0, -3.9, 13.2, 0.7, 2.2, 'wood', { cheek: 'dark' });
    flat(-3.95, 3.95, 12.1, 14.3, 0.7, 0.2, 'wood');
    fence('x', 14.25, -3.9, 3.9, 0.7);
    for (const s of [-1, 1]) box(s * 2, -0.6, 13.2, 0.24, 1.1, 2, 'dark');
    for (const [x, z, r] of [
      [4.6, -12.8, 0.7],
      [4.2, 18, 0.8],
      [12.4, 7.4, 0.7],
      [24.6, 17.4, 0.8],
      [12, -7.4, 0.7],
      [32.2, -1.6, 0.9],
      [31.4, 10.6, 0.9],
      [22.8, 21.4, 0.9]
    ])
      bush(x, 0, z, r, { fine: 2 });
    for (const [x, z, r] of [
      [31, -15, 0.9],
      [24.8, -21.6, 0.9],
      [15.6, -21.4, 0.8]
    ])
      bush(x, T, z, r, { fine: 2 });

    // ---------- rock and woods all around, the brook falls in at one end and leaves through a vault at the other
    bluff(
      32.6,
      23,
      6,
      [
        [0, -1.6],
        [0.35, 0.9],
        [0.9, 3.4],
        [1.7, 6.6],
        [2.4, 10.5],
        [3.3, 15.6],
        [6.4, 19]
      ],
      { rough: 0.45 }
    );
    fall(0, -0.7, -22.75, 3.4, 11.6, 0.5, { only: 0 });
    for (const s of [-1, 1]) {
      box(s * 2.7, -0.8, -22.9, 2, 12.6 + s * 0.8, 1.7, 'rock', { b: 0.3, seg: 1.2, ry: s * 0.12, only: 0 });
      box(s * 2.5, -0.8, 22.7, 1.6, 3.4, 1.4, 'stone', { b: 0.08, seg: 1, only: 0 });
    }
    // solid rock behind the thin ring, where people can swim up to it. The low one is reached from the roofs and goes right into the
    // ring: in a gap between the two somebody would be squeezed through it
    box(0, -0.8, -24.1, 10, 13, 1, 'rock', { ...N, b: 0.3, seg: 1.4 });
    box(0, -0.8, 24.8, 10, 9, 2.4, 'rock', { ...N, b: 0.3, seg: 1.4 });
    box(0, 2.2, 22.7, 6.6, 1.1, 1.4, 'stone', { b: 0.08, seg: 1, only: 0 });
    box(0, -0.8, 22.95, 3.6, 3.2, 0.5, 'dark', { b: 0, only: 0 });
    const crowns = ['paint', 'paint3', 'paint'];
    for (let i = 0; i < 22; i++) {
      const a = ((i + 0.5) / 22) * Math.PI,
        [x, z] = [Math.cos(a) * (41 + (i % 3) * 2), Math.sin(a) * (31 + (i % 2) * 2.4)],
        y = 15.8 + (i % 3) * 0.7;
      if (i % 4 === 3) spruce(x, y, z, 9.5, { mat: 'leaf', trunk: null, foot: 0.02, solid: false });
      else {
        cyl(x, y - 5, z, 0.46, 0.28, 9, 6, 'dark', deco);
        blob(x, y + 5, z, 2.9, 2.5, 2.9, crowns[i % 3], 0.32, { fine: 2 });
        blob(x + 1.5, y + 3.7, z + 0.8, 1.9, 1.6, 1.9, crowns[(i + 1) % 3], 0.32, { fine: 1 });
      }
    }
    return {
      spawns: spawns(
        [
          [31, 0, -1],
          [30.8, 0, 5.6],
          [31, 0, 10.6 + 1.6],
          [31, 0, 16],
          [27.4, 0, 21],
          [27.4, 0, 5.2],
          [31.2, T, -10.2],
          [30.8, T, -14],
          [23.6, T, -22],
          [18.2, T, -22],
          [16, 0, 21.4]
        ].map(([x, y, z]) => [x, y, z, face(x, z, x > 26 && y === 0 ? 26.8 : 12, y ? -9 : z > 8 ? 4 : z < 0 ? 12 : 0), 0]),
        true
      ),
      pads: [kit.pad(V(22.6, 0, -6.6), V(13.8, T, -12), 4), kit.pad(V(-22.6, 0, 6.6), V(-13.8, T, 12), 4)],
      heavy: V(0, T + 0.02, 0),
      zones: [V(17, 0.05, 11.2), V(0, T + 0.02, 0), V(-17, 0.05, -11.2)],
      ammo: [V(22, LOFT, 12.6), V(-22, LOFT, -12.6), V(18.6, T + 0.03, -16.6), V(-18.6, T + 0.03, 16.6), V(0, -0.5, 17.6), V(0, -0.5, -17.6)],
      bounds: { x: 32, z: 22 },
      killY: -14,
      center: V(8, 0, 0),
      banners: []
    };
  }
};
