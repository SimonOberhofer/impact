// Library: an old house full of books, for 4 to 12 players. Two floors around a reading hall with a glass roof, rows of shelves on either side
// of it, small rooms behind them. People start in the entrance halls at both ends and see nothing of the rest from there.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from '../util.js';
import { parts, spawns, face, shell } from './parts.js';
/** upper floor and ceiling. Rows of books are half a metre high, so floors lie at multiples of that */
const U = 4,
  TOP = 9.5;
export default {
  id: 'library',
  name: 'Library',
  desc: 'Two floors of shelves around a sunlit reading hall.',
  players: [4, 12],
  view: [
    [9.2, 6.9, 5],
    [-3, 5.7, -2.6]
  ],
  detail: 1.7,
  twin: { paint: 'paint2', cloth: 'paint3' },
  steps: { body: 'dark', top: 'floor' },
  theme: {
    sun: [0.42, 0.72, 0.36],
    sunCol: [3.1, 2.45, 1.6],
    sky: {
      horizon: [0.86, 0.84, 0.78],
      mid: [0.36, 0.56, 0.8],
      zenith: [0.08, 0.24, 0.52],
      ground: [0.4, 0.44, 0.34],
      glow: [1.0, 0.9, 0.7],
      halo: [0.9, 0.7, 0.42],
      cloudLo: [0.66, 0.7, 0.76],
      cloudHi: [1.5, 1.4, 1.24],
      planet: 0,
      stars: 0,
      puffs: 0.6
    },
    sea: { lo: [0.5, 0.56, 0.56], hi: [1.05, 1.02, 0.94] },
    fog: { col: [0.72, 0.62, 0.46], density: 0.0016, haze: 0.0045, shafts: 0.008 },
    grade: { lo: [0.98, 0.99, 1.04], hi: [1.04, 1.0, 0.94] },
    glowCol: [0.35, 2.3, 1.1],
    lampCol: [4.8, 3.3, 1.7],
    lamps: 2.6,
    bannerCol: [0.05, 0.24, 0.16],
    land: 'town',
    far: [0.4, 0.4, 0.4],
    drift: [['dust', [1.9, 1.5, 0.95], 2.4]],
    tex: {
      stone: 'render',
      floor: 'marble',
      copper: 'enamel',
      dark: 'planks',
      rock: 'marble',
      cloth: 'fabric',
      trim: 'gypsum',
      paint: 'books',
      paint2: 'books',
      paint3: 'fabric',
      facade: 'grass',
      accent: 'enamel',
      wood: 'planks'
    },
    metal: { copper: 0.7, dark: 0, trim: 0, paint: 0, paint2: 0, paint3: 0, facade: 0, accent: 0.2 },
    pal: {
      stone: [
        [0.76, 0.66, 0.48],
        [0.64, 0.54, 0.38]
      ],
      floor: [
        [0.6, 0.55, 0.46],
        [0.42, 0.36, 0.28]
      ],
      copper: [
        [0.72, 0.5, 0.2],
        [0.55, 0.37, 0.14]
      ],
      dark: [
        [0.32, 0.18, 0.1],
        [0.23, 0.13, 0.07]
      ],
      rock: [
        [0.66, 0.6, 0.5],
        [0.46, 0.38, 0.3]
      ],
      cloth: [
        [0.05, 0.27, 0.18],
        [0.04, 0.21, 0.15]
      ],
      trim: [
        [0.8, 0.74, 0.62],
        [0.74, 0.68, 0.56]
      ],
      // the books: reds and browns in the east, greens and blues in the west
      paint: [
        [0.62, 0.16, 0.1],
        [0.62, 0.45, 0.22]
      ],
      paint2: [
        [0.1, 0.34, 0.32],
        [0.52, 0.46, 0.28]
      ],
      paint3: [
        [0.48, 0.08, 0.07],
        [0.38, 0.06, 0.06]
      ],
      facade: [
        [0.16, 0.34, 0.08],
        [0.28, 0.42, 0.12]
      ],
      accent: [
        [0.06, 0.26, 0.34],
        [0.05, 0.2, 0.28]
      ],
      wood: [
        [0.5, 0.31, 0.16],
        [0.38, 0.23, 0.12]
      ],
      leaf: [
        [0.12, 0.32, 0.08],
        [0.26, 0.42, 0.11]
      ]
    },
    albedo: {
      stone: [1.25, 1.14, 0.94],
      floor: [1.05, 0.95, 0.8],
      copper: [0.9, 0.68, 0.36],
      dark: [0.72, 0.46, 0.3],
      rock: [1.1, 1.0, 0.86],
      cloth: [0.25, 0.6, 0.42],
      trim: [1.3, 1.2, 1.02],
      paint: [0.8, 0.5, 0.36],
      paint2: [0.5, 0.66, 0.6],
      paint3: [0.8, 0.26, 0.22],
      facade: [0.4, 0.5, 0.24],
      accent: [0.3, 0.55, 0.65],
      wood: [0.95, 0.66, 0.42]
    }
  },
  build(kit) {
    // what is thin does without the chamfer, nobody sees it and it takes a quarter of the light data
    const box = (x, y, z, w, h, d, m, o = {}) => kit.box(x, y, z, w, h, d, m, { ...(Math.min(w, h, d) < 0.26 ? { b: 0 } : {}), ...o }),
      { cyl, ramp, add, xf } = kit,
      { flat, mass, facade, railing, bars, bush, tree } = parts({ ...kit, box }, { slab: { b: 0.05, seg: 1.25, th: 0.3 } }),
      deco = { solid: false },
      N = { sym: false };
    /** the same call along x or z: u runs along the axis, d across it */
    const along = axis => (x, z, u, d, y, l, h, t, m, o) =>
      axis === 'x' ? box(x + u, y, z + d, l, h, t, m, o) : box(x + d, y, z + u, t, h, l, m, o);
    /** bookcase, free-standing or against a wall. Its boards are half a metre apart, like the rows of the texture */
    const shelf = (axis, x, z, len, { y = 0, rows = 5, deep = 0.62, ...o } = {}) => {
      const f = (...a) => along(axis)(x, z, ...a),
        h = rows * 0.5;
      f(0, 0, y, len - 0.12, h, deep - 0.12, 'paint', { b: 0, seg: 1.1, ...o });
      for (let i = 1; i < rows; i++) f(0, 0, y + i * 0.5 - 0.03, len - 0.1, 0.06, deep - 0.02, 'dark', { ...o, ...deco, seg: 4 });
      for (const s of [-1, 1]) f(s * (len / 2 - 0.04), 0, y, 0.09, h + 0.1, deep, 'dark', { ...o, seg: 1.4 });
      f(0, 0, y + h, len + 0.08, 0.14, deep + 0.1, 'dark', { ...o, seg: 1.4 });
      f(0, 0, y + h + 0.03, len + 0.1, 0.03, deep + 0.12, 'copper', { ...o, ...deco, seg: 3 });
    };
    /** round pillar of marble with foot and head */
    const pillar = (x, z, y, h, r = 0.4, o = {}) => {
      cyl(x, y, z, r, r * 0.9, h, 16, 'rock', o);
      box(x, y, z, r * 2.6, 0.3, r * 2.6, 'trim', { b: 0.04, seg: 2, ...o });
      box(x, y + h - 0.32, z, r * 2.7, 0.32, r * 2.7, 'trim', { b: 0.04, seg: 2, ...o });
      cyl(x, y + 0.3, z, r * 1.14, r * 1.05, 0.12, 16, 'copper', { ...o, ...deco });
      cyl(x, y + h - 0.44, z, r * 1.02, r * 1.14, 0.12, 16, 'copper', { ...o, ...deco });
    };
    /** green lamp of a reading desk */
    const reading = (x, y, z, axis = 'x', o = {}) => {
      cyl(x, y, z, 0.11, 0.08, 0.05, 10, 'copper', { ...deco, ...o });
      cyl(x, y + 0.04, z, 0.02, 0.02, 0.36, 5, 'copper', { ...deco, ...o });
      axis === 'x' ? box(x, y + 0.36, z, 0.42, 0.1, 0.17, 'glow', o) : box(x, y + 0.36, z, 0.17, 0.1, 0.42, 'glow', o);
    };
    /** heavy table on two feet with lamps and open books */
    const table = (axis, x, z, len, { y = 0, ...o } = {}) => {
      const f = (...a) => along(axis)(x, z, ...a);
      f(0, 0, y + 0.86, len, 0.12, 1.3, 'dark', { b: 0.03, seg: 1, ...o });
      f(0, 0, y + 0.98, len - 0.3, 0.015, 1, 'cloth', { ...o, ...deco });
      for (const s of [-1, 1]) f(s * (len / 2 - 0.45), 0, y, 0.22, 0.86, 1.05, 'dark', o);
      f(0, 0, y + 0.25, len - 0.9, 0.62, 0.1, 'dark', { ...o, seg: 1.4 });
      const n = Math.max(1, Math.round(len / 2.2));
      for (let i = 0; i < n; i++) {
        const u = -len / 2 + ((i + 0.5) * len) / n;
        axis === 'x' ? reading(x + u, y + 0.99, z, 'x', { ...deco, ...o }) : reading(x, y + 0.99, z + u, 'z', { ...deco, ...o });
        f(u + 0.55, 0.3, y + 0.99, 0.42, 0.04, 0.3, 'trim', { ...o, ...deco });
        f(u - 0.6, -0.28, y + 0.99, 0.3, 0.16, 0.22, i % 2 ? 'cloth' : 'accent', { ...o, ...deco });
      }
    };
    /** flat lamp under a ceiling */
    const light = (x, y, z, r = 0.42, o = {}) => {
      cyl(x, y - 0.1, z, r + 0.06, r + 0.1, 0.1, 12, 'copper', { ...deco, ...o });
      cyl(x, y - 0.17, z, r * 0.8, r, 0.08, 12, 'lamp', { ...deco, ...o });
    };
    /** carpet with a border */
    const carpet = (x0, x1, z0, z1, y = 0) => {
      mass(x0, x1, z0, z1, y, y + 0.012, 'copper', { ...deco, b: 0, seg: 2 });
      mass(x0 + 0.12, x1 - 0.12, z0 + 0.12, z1 - 0.12, y, y + 0.02, 'cloth', { ...deco, b: 0, seg: 1.4 });
    };

    // ---------- ground floor and garden, walls with windows on both floors
    box(0, -1, 0, 57.6, 1, 39.6, 'floor', { ...N, b: 0, seg: 1.2 });
    const sill = [1.2, 3.4],
      tall = [U + 1, U + 4.6],
      W = { mat: 'stone', frame: 'trim', seg: 1.7 },
      holes = (list, [lo, hi], w) => list.map(u => [u - w / 2, u + w / 2, lo, hi]);
    const south = [-24.8, -15.6, -5.6, 0, 5.6, 15.6, 24.8],
      east = [-13, -6.4, 6.4, 13];
    facade('x', 19.4, -28.8, 28.8, 0, TOP, 0.8, [...holes(south, sill, 2.4), ...holes(south, tall, 2.8)], W);
    facade('z', 28.4, -19, 19, 0, TOP, 0.8, [...holes(east, sill, 2.4), ...holes([-13, -6.4, 0, 6.4, 13], tall, 2.8)], W);
    for (const u of south) {
      bars('x', 19.4, u, sill[0], 2.4, sill[1] - sill[0], 'dark');
      bars('x', 19.4, u, tall[0], 2.8, tall[1] - tall[0], 'dark');
    }
    for (const u of east) bars('z', 28.4, u, sill[0], 2.4, sill[1] - sill[0], 'dark');
    for (const u of [-13, -6.4, 0, 6.4, 13]) bars('z', 28.4, u, tall[0], 2.8, tall[1] - tall[0], 'dark');
    // entrance, shut
    box(27.95, 0, 0, 0.16, 3.4, 3, 'dark', { seg: 1.1 });
    for (const s of [-1, 1]) {
      box(27.92, 0, s * 1.72, 0.4, 3.7, 0.44, 'rock', { b: 0.03, seg: 1.5 });
      box(27.86, 0.5, s * 0.75, 0.05, 2.4, 1, 'wood', deco);
      cyl(27.8, 1.5, s * 0.16, 0.05, 0.05, 0.3, 8, 'copper', deco);
    }
    box(27.9, 3.7, 0, 0.5, 0.4, 4.2, 'trim', { b: 0.04, seg: 2 });
    mass(-28.9, 28.9, 18.94, 19.02, 0, 0.9, 'dark', { ...deco, seg: 1.5 });
    mass(27.94, 28.02, -19, 19, 0, 0.9, 'dark', { ...deco, seg: 1.5 });
    box(0, -1.3, 0, 110, 0.8, 90, 'facade', { ...N, ...deco, b: 0, seg: 4 });
    for (const [x, z, h] of [
      [-21, 27, 7],
      [3.4, 27.5, 6.6],
      [12, 31, 9],
      [21, 27.4, 7],
      [37, 2.6, 7],
      [39, 13, 9]
    ])
      tree(x, z, h, 0.36, 2.6, { ...deco, fine: 1 });
    for (let i = 0; i < 9; i++) bush(-24 + i * 6, -0.4, 22.2, 1.5, { fine: 1 });

    // ---------- roof with a lantern of glass over the hall
    const G = 6.6;
    mass(G, 29.2, -20.2, 20.2, TOP, TOP + 0.3, 'stone', { b: 0, seg: 1.9 });
    mass(-G, G, G, 20.2, TOP, TOP + 0.3, 'stone', { b: 0, seg: 1.6 });
    for (const [a, b] of [
      [-G - 0.2, G + 0.2],
      [-G, G]
    ]) {
      if (a < -G) box(0, TOP - 0.1, G + 0.06, b - a, 1, 0.3, 'trim', { b: 0.04, seg: 1.6 });
      else box(G + 0.06, TOP - 0.1, 0, 0.3, 1, b - a, 'trim', { b: 0.04, seg: 1.6 });
    }
    /** bar between two points */
    const beam = (a, b, r, m, o = {}) => {
      const [p, q] = [V(...a), V(...b)],
        g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 6, 1, true);
      g.deleteAttribute('uv');
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()));
      const c = p.add(q).multiplyScalar(0.5);
      add(g.translate(c.x, c.y, c.z), m, { ...o, ...deco });
    };
    const ridge = [0, 13.4, 0];
    for (const k of [-1, -0.66, -0.33, 0, 0.33, 0.66]) {
      beam([k * G, TOP + 0.9, G], k === -1 ? ridge : [k * G * 0.35, 13.4 - 3 * 0.35, G * 0.35], 0.07, 'dark');
      beam([G, TOP + 0.9, -k * G], k === -1 ? ridge : [G * 0.35, 13.4 - 3 * 0.35, -k * G * 0.35], 0.07, 'dark');
    }
    for (const t of [0.35, 0.68]) {
      const [r, y] = [G * t, 13.4 - 3 * t];
      beam([-r, y, r], [r, y, r], 0.06, 'dark');
      beam([r, y, r], [r, y, -r], 0.06, 'dark');
    }

    // ---------- upper floor: a gallery around the hall, over the shelves with a well in it, over the rooms at the sides
    const storey = (x0, x1, z0, z1, i = 0) => {
      flat(x0, x1, z0, z1, U - 0.03 - i * 0.003, 0.27, 'stone', { b: 0.02, seg: 1.4 });
      flat(x0, x1, z0, z1, U - i * 0.003, 0.028, 'wood', { b: 0, seg: 1.3 });
    };
    storey(G, 12.6, -12, 12);
    storey(12.6, 17.2, -12, -3.6);
    storey(12.6, 17.2, 3.6, 12);
    storey(17.2, 19.5, -12, 12);
    storey(19.5, 21.7, -12, -0.1);
    storey(19.5, 21.7, 9.2, 12);
    storey(-G, G, G, 9.7);
    storey(-G, -2.3, 9.7, 12);
    storey(-G, 21.7, 12, 18.98, 1);
    storey(-21.7, -G, 12, 18.98, 1);
    // brass edge along everything that looks into the hall and the well
    for (const [axis, at, a, b] of [
      ['x', G - 0.02, -G, G],
      ['z', G - 0.02, -G, G],
      ['z', 12.62, -3.6, 3.6],
      ['z', 17.18, -3.6, 3.6],
      ['x', -3.62, 12.6, 17.2],
      ['x', 3.62, 12.6, 17.2]
    ])
      axis === 'x'
        ? box((a + b) / 2, U - 0.26, at, b - a, 0.2, 0.08, 'copper', { ...deco, seg: 2 })
        : box(at, U - 0.26, (a + b) / 2, 0.08, 0.2, b - a, 'copper', { ...deco, seg: 2 });
    const R = { cap: 'dark', b: 0 }; // thin: without the chamfer, like everything thin here
    for (const [axis, at, a, b] of [
      ['z', G + 0.1, -6.6, -2.4],
      ['z', G + 0.1, 0.2, 6.6],
      ['x', G + 0.1, -6.6, -1],
      ['x', G + 0.1, 1.8, 6.6],
      ['z', 12.5, -3.6, 0.6],
      ['z', 17.3, -1, 3.6],
      ['x', -3.7, 12.6, 17.2],
      ['x', 3.7, 12.6, 17.2],
      ['z', 19.42, 0.2, 9.2],
      ['x', 9.28, 19.5, 21.6],
      ['x', 9.62, -1.6, 6.5]
    ])
      railing(axis, at, a, b, U, R);
    // grand stairs beside the hall, narrow ones among the shelves
    // the cheek stands in front of the wall: inside it the two would flicker
    ramp(6.2, 10.75, 0, -2.25, 10.75, U, 1.78, 'wood', { cheek: 'dark' });
    // where no floor meets the wall over the stairs, the gap between the walls of the two storeys
    mass(-2.3, G, 11.85, 12, U - 0.3, U, 'stone', { b: 0, seg: 1.5 });
    ramp(20.55, 8.9, 0, 20.55, -0.05, U, 1.7, 'wood', { cheek: 'dark' });

    // ---------- walls inside: entrance halls at both ends, a row of rooms along the long sides
    const D = 2.8,
      I = { mat: 'stone', frame: 'dark', seg: 1.5 };
    facade(
      'z',
      21.85,
      -19,
      19,
      0,
      U,
      0.3,
      [
        [-17.2, -14.6, 0, D],
        [-8, -5.4, 0, D],
        [1.4, 4, 1.1, 2.6],
        [9.4, 11.6, 0, D],
        [14.6, 17.2, 0, D]
      ],
      I
    );
    facade(
      'z',
      21.85,
      -19,
      19,
      U,
      TOP - U,
      0.3,
      [
        [-17, -14, 1, 3.6],
        [-7.4, -4.4, 1, 3.6],
        [2.6, 5.6, 1, 3.6],
        [13.4, 16.4, 1, 3.6]
      ],
      I
    );
    facade(
      'x',
      12,
      G,
      21.7,
      0,
      U - 0.3,
      0.3,
      [
        [7, 9.2, 0, D],
        [11, 13.4, 0, D],
        [15, 17, 1.1, 2.6],
        [18.4, 20.6, 0, D]
      ],
      I
    );
    facade('x', 12, -G, G, 0, U - 0.3, 0.3, [[-6.3, -3.9, 0, D]], I);
    facade(
      'x',
      12,
      -21.7,
      -G,
      0,
      U - 0.3,
      0.3,
      [
        [-20.6, -18, 0, D],
        [-16.4, -14, 1.1, 2.6],
        [-12, -9.6, 0, D]
      ],
      I
    );
    facade(
      'x',
      12,
      G,
      21.7,
      U,
      TOP - U,
      0.3,
      [
        [8, 10.4, 0, D],
        [14, 17, 1, 3.4],
        [18.2, 20.6, 0, D]
      ],
      I
    );
    facade(
      'x',
      12,
      -G,
      G,
      U,
      TOP - U,
      0.3,
      [
        [-5.8, -3.2, 0, D],
        [0, 3, 1, 3.4]
      ],
      I
    );
    facade(
      'x',
      12,
      -21.7,
      -G,
      U,
      TOP - U,
      0.3,
      [
        [-20.4, -18, 0, D],
        [-14.6, -11.6, 1, 3.4],
        [-9.8, -7.4, 0, D]
      ],
      I
    );
    facade('z', 10, 12.15, 19, 0, U - 0.3, 0.3, [[14, 16.4, 0, D]], I);
    facade('z', -8.4, 12.15, 19, 0, U - 0.3, 0.3, [[15.4, 17.8, 0, D]], I);
    facade('z', 6.4, 12.15, 19, U, TOP - U, 0.3, [[15.6, 18, 0, D]], I);
    facade('z', -10.8, 12.15, 19, U, TOP - U, 0.3, [[13, 15.4, 0, D]], I);

    // ---------- the hall: pillars, a round desk, the great globe under the glass
    for (const [x, z] of [
      [7.1, 7.1],
      [7.1, -7.1],
      [7.1, 2.4],
      [7.1, -2.4],
      [2.4, 7.1],
      [-2.4, 7.1]
    ]) {
      pillar(x, z, 0, U - 0.3, 0.36);
      if (Math.abs(x) > 7 && Math.abs(z) > 7) pillar(x + 0.2, z + Math.sign(z) * 0.2, U, TOP - U, 0.34);
    }
    [
      [4.4, 'copper'],
      [4.25, 'floor'],
      [3.2, 'copper'],
      [3.1, 'accent'],
      [1.5, 'copper']
    ].forEach(([r, m], i) => cyl(0, 0, 0, r, r, 0.008 + i * 0.007, 40, m, { ...N, ...deco }));
    // a desk on each of the four sides; the ways to the middle lead between them, from the corners
    for (const a of [0, Math.PI / 2]) {
      const [x, z] = [Math.cos(a) * 2.7, Math.sin(a) * 2.7];
      box(x, 0, z, 2.3, 1.02, 0.6, 'dark', { ry: Math.PI / 2 - a, b: 0.04, seg: 0.9 });
      box(x, 1.02, z, 2.4, 0.09, 0.76, 'rock', { ry: Math.PI / 2 - a, b: 0.02, seg: 1.2 });
      reading(x, 1.11, z, Math.abs(x) > Math.abs(z) ? 'z' : 'x', deco);
    }
    // globe: land in brass on a dark sea, in two rings
    const GY = 8,
      GR = 1.35,
      ball = new THREE.IcosahedronGeometry(1, 12),
      sides = { copper: [], accent: [] },
      p = ball.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const q = [0, 1, 2].map(k => V().fromBufferAttribute(p, i + k)),
        c = q[0].clone().add(q[1]).add(q[2]).normalize(),
        land =
          Math.sin(c.x * 3.1 + 1.2) * Math.sin(c.y * 2.7 + 0.4) * Math.sin(c.z * 3.3 + 2.1) +
            0.35 * Math.sin(c.x * 7 + c.y * 5) * Math.sin(c.z * 6 + 1) +
            0.1 * Math.sin(c.x * 17) * Math.sin(c.y * 19) >
          0.16;
      for (const k of q) sides[land ? 'copper' : 'accent'].push(...k.multiplyScalar(land ? GR * 1.02 : GR).toArray());
    }
    for (const [m, list] of Object.entries(sides)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      const k = shell(g, m === 'copper' ? GR * 0.02 : 0, false); // land has a coast down to the sea
      add(k.rotateZ(0.4).translate(0, GY, 0), m, { ...N, collide: new THREE.IcosahedronGeometry(GR, 2).translate(0, GY, 0) });
    }
    for (const [r, rx, rz] of [
      [1.75, Math.PI / 2, 0],
      [1.95, 0, 0.4],
      [1.62, 0.5, 0]
    ]) {
      const g = new THREE.TorusGeometry(r, 0.055, 6, 44);
      g.deleteAttribute('uv');
      add(xf(g, 0, GY, 0, 0, rx, rz), 'copper', { ...N, ...deco });
    }
    cyl(0, GY + 1.3, 0, 0.05, 0.05, 13.36 - GY - 1.3, 8, 'copper', { ...N, ...deco });
    // a table in every corner, a runner behind the pillars
    for (const s of [-1, 1]) table('x', s * 4.4, 5, 3);
    carpet(-6.2, 6.2, 7.8, 9.3);

    // ---------- shelves on the ground floor: three rows of equal shelves around the well. The middle row is shifted by half a shelf,
    // like bricks, so that nobody looks through all three
    for (const x of [11.1, 17.5]) for (const z of [-6.4, 0, 6.4]) shelf('z', x, z, 4.4);
    for (const s of [-1, 1]) {
      shelf('z', 14.3, s * 3.2, 4.4);
      shelf('z', 14.3, s * 8.7, 2.6);
    }
    // on the wall: a shelf on either side of the door, a table in front of the one by the stairs
    for (const s of [-1, 1]) shelf('z', 21.4, -6.7 + s * 3.1, 3, { deep: 0.5 });
    table('z', 19.4, -3.6, 2.8);
    // lamps over the aisles
    for (const x of [9, 12.7, 15.9, 18.7]) for (const z of [-6.4, 6.4]) light(x, U - 0.3, z);
    light(9, U - 0.3, 0);
    // ladders lean on the middle of the outer rows
    for (const [x, z] of [
      [10.55, 0],
      [16.95, 0]
    ]) {
      for (const s of [-1, 1]) box(x - 0.1, 0, z + s * 0.24, 0.05, 2.75, 0.06, 'wood', { ...deco, rz: -0.11 });
      for (let i = 1; i < 8; i++) box(x - 0.24 + i * 0.036, i * 0.33, z, 0.05, 0.05, 0.46, 'wood', deco);
    }

    // ---------- rooms along the south wall, the same turned round along the north wall
    // Every one of them is laid out from its windows: books on the piers between them, what the room is for on their axis.
    // print shop with the zone: the press at the head, a bench with cases of type on either side, the carpet between them
    for (const s of [-1, 1]) shelf('x', 15.6 + s * 3.1, 18.7, 3, { deep: 0.5, rows: 6 });
    box(15.6, 0, 13.5, 2.6, 1.15, 1.6, 'dark', { b: 0.05, seg: 1 });
    for (const s of [-1, 1]) box(15.6 + s, 1.15, 13.5, 0.3, 1.3, 0.3, 'accent', { b: 0.03 });
    box(15.6, 2.35, 13.5, 2.5, 0.34, 0.44, 'accent', { b: 0.04 });
    cyl(15.6, 1.24, 13.5, 0.09, 0.09, 1.31, 10, 'copper', deco);
    box(15.6, 1.13, 13.5, 1.2, 0.14, 1, 'accent', deco);
    for (const s of [-1, 1]) {
      box(15.6 + s * 2.7, 0, 16.2, 0.9, 1.1, 2.6, 'wood', { b: 0.05, seg: 1 });
      box(15.6 + s * 2.7, 1.1, 16.2, 0.95, 0.1, 2.5, 'trim', { rz: -s * 0.1 });
      light(15.6 + s * 2.7, U - 0.3, 16.2, 0.5);
    }
    carpet(13.8, 17.4, 14.8, 17.6);
    // reading room: a long table at each of the three windows, books between them and all along the wall behind
    for (const x of [-5.6, 0, 5.6]) {
      table('z', x, 16, 3.2);
      light(x, U - 0.3, 16, 0.5);
    }
    for (const x of [-2.8, 2.8]) shelf('x', x, 18.7, 2.8, { deep: 0.5, rows: 6 });
    for (const x of [-1.4, 1.8, 5]) shelf('x', x, 12.5, 3.1, { deep: 0.5, rows: 6 });
    // catalogue: cabinets full of drawers
    const knob = mergeVertices(new THREE.OctahedronGeometry(0.05).deleteAttribute('uv').deleteAttribute('normal'));
    knob.computeVertexNormals();
    /** cabinet of small drawers with brass knobs */
    const drawers = (axis, x, z, len, y = 0) => {
      const f = (...a) => along(axis)(x, z, ...a);
      f(0, 0, y, len, 1.3, 0.8, 'wood', { b: 0.04, seg: 1 });
      f(0, 0, y + 1.3, len + 0.1, 0.07, 0.9, 'dark');
      for (let i = 0, n = Math.round(len / 0.5); i < n; i++)
        for (const h of [0.3, 0.7, 1.08])
          for (const s of [-1, 1]) {
            const [u, d] = [-len / 2 + ((i + 0.5) * len) / n, s * 0.41];
            add(xf(knob.clone(), x + (axis === 'x' ? u : d), y + h, z + (axis === 'x' ? d : u)), 'copper', deco);
          }
    };
    // three in a row, the middle one at the window
    for (const x of [-18.6, -15.6, -12.6]) drawers('z', x, 15.8, 2.6);
    for (const s of [-1, 1]) {
      shelf('x', -15.6 + s * 3.1, 18.7, 3.2, { deep: 0.5, rows: 6 });
      light(-15.6 + s * 1.5, U - 0.3, 15.8, 0.5);
    }

    // ---------- upper floor: shelves in two rows on either side of the well, a table between two shelves along the hall
    for (const s of [-1, 1]) {
      shelf('x', 14.9, s * 6.2, 4, { y: U });
      shelf('x', 14.9, s * 9.2, 4, { y: U, rows: 3 });
      shelf('z', 9.9, s * 6.6, 4, { y: U });
      drawers('x', s * 4.2, 8.4, 2.6, U);
    }
    table('z', 9.9, 0, 3.4, { y: U });
    for (const s of [-1, 1]) shelf('z', 21.4, -5.9 + s * 3.4, 3, { y: U, deep: 0.5 });
    // rooms, again from their windows: a study, a map room and the archive
    table('x', 15.6, 15.6, 4, { y: U });
    for (const s of [-1, 1]) shelf('z', 15.6 + s * 3.3, 15.4, 3.4, { y: U });
    table('x', -2.8, 15.6, 4, { y: U });
    for (const s of [-1, 1]) drawers('z', -2.8 + s * 4, 15.6, 2.6, U);
    drawers('z', -15.6, 15.8, 2.6, U);
    for (const s of [-1, 1]) shelf('z', -15.6 + s * 2.2, 15.8, 3.4, { y: U });
    for (const [x, z] of [
      [9.9, 0],
      [9, -9.9],
      [9, 9.9],
      [14.9, -7.7],
      [14.9, 7.7],
      [18.4, -6.2],
      [18.4, 6.2],
      [0, 8.3],
      [15.6, 15.6],
      [-2.8, 15.6],
      [-15.6, 15.8]
    ]) {
      cyl(x, TOP - 1.9, z, 0.025, 0.025, 1.9, 5, 'copper', deco);
      light(x, TOP - 1.8, z, 0.5);
    }
    for (const [x, len] of [
      [18.8, 3],
      [12.4, 3],
      [2.8, 2.6],
      [-2.8, 2.6],
      [-12.5, 2.9],
      [-18.7, 2.9]
    ])
      shelf('x', x, 18.7, len, { y: U, deep: 0.5, rows: 6 });

    // ---------- entrance halls
    /** tall vase on a plinth */
    const vase = (x, z) => {
      box(x, 0, z, 0.95, 1.1, 0.95, 'rock', { b: 0.05, seg: 0.9 });
      box(x, 0, z, 1.1, 0.2, 1.1, 'trim', { b: 0.03 });
      box(x, 1.1, z, 1.05, 0.1, 1.05, 'trim');
      for (const [m, line] of [
        ['copper', [0.25, 0, 0.22, 0.06, 0.11, 0.12]],
        ['accent', [0.11, 0.12, 0.205, 0.2, 0.3, 0.33, 0.365, 0.5, 0.38, 0.66, 0.35, 0.82, 0.265, 0.96, 0.15, 1.05]],
        // the lip goes over the edge, and down inside there is a wall as well
        ['copper', [0.15, 1.05, 0.17, 1.16, 0.26, 1.25, 0.25, 1.265, 0.14, 1.16, 0.13, 1.05]],
        ['accent', [0.13, 1.05, 0.33, 0.7, 0.01, 0.3]]
      ]) {
        const g = new THREE.LatheGeometry(
          line.flatMap((v, i) => (i % 2 ? [new THREE.Vector2(line[i - 1], v)] : [])),
          24
        );
        g.deleteAttribute('uv');
        add(g.translate(x, 1.2, z), m);
      }
    };
    /** bench to sit on from both sides, with cushions and one back in the middle */
    const bench = (x, z, len) => {
      box(x, 0, z, 0.16, 1.06, len, 'dark', { seg: 1.4 });
      box(x, 0.24, z, 1.16, 0.12, len - 0.1, 'dark', { seg: 2 });
      for (const s of [-1, 1]) {
        box(x + s * 0.34, 0.36, z, 0.5, 0.13, len - 0.24, 'cloth', { b: 0.04, seg: 2 });
        box(x + s * 0.13, 0.49, z, 0.1, 0.46, len - 0.24, 'cloth', { ...deco, seg: 2 });
        box(x, 0, z + s * (len / 2 - 0.06), 1.24, 0.72, 0.13, 'dark', { seg: 2 });
      }
      box(x, 1.05, z, 0.22, 0.05, len + 0.06, 'copper', { ...deco, seg: 3 });
    };
    // The hall is laid out along its middle, x 25, the same to both sides of the entrance: the porter's desk faces the door, then a bench
    // on a carpet under a chandelier at each window, with a vase between them. Palms stand on the piers between the windows.
    mass(23.95, 24.85, -1.7, 1.7, 0, 1.02, 'dark', { seg: 1 });
    mass(23.87, 24.93, -1.8, 1.8, 1.02, 1.1, 'rock', { b: 0.02, seg: 1.4 });
    for (const z of [-0.95, 0, 0.95]) box(24.87, 0.2, z, 0.05, 0.64, 0.78, 'wood', deco);
    for (const s of [-1, 1]) reading(24.4, 1.1, s * 1.3, 'z', deco);
    carpet(25.3, 27.3, -1.5, 1.5);
    for (const s of [-1, 1]) {
      vase(25, s * 9.7);
      for (const z of [6.4, 13]) {
        carpet(23.4, 26.6, s * z - 2.4, s * z + 2.4);
        bench(25, s * z, 3.2);
      }
      for (const [x, z] of [
        [27.3, 2.7],
        [27.3, 9.7],
        [27.3, 16.4],
        [22.8, 18.2]
      ]) {
        cyl(x, 0, s * z, 0.36, 0.46, 0.8, 14, 'accent');
        for (let i = 0; i < 3; i++) bush(x + Math.cos(i * 2.1) * 0.16, 0.95 + i * 0.3, s * z + Math.sin(i * 2.1) * 0.16, 0.5 - i * 0.07, { fine: 1 });
      }
    }
    for (const z of [-13, -6.4, 0, 6.4, 13]) {
      cyl(25, 5.4, z, 0.03, 0.03, TOP - 5.4, 5, 'copper', deco);
      const g = new THREE.TorusGeometry(0.75, 0.05, 6, 20);
      g.deleteAttribute('uv');
      add(xf(g, 25, 5.4, z, 0, Math.PI / 2), 'copper', deco);
      for (let i = 0; i < 6; i++) cyl(25 + Math.cos(i * 1.047) * 0.75, 5.42, z + Math.sin(i * 1.047) * 0.75, 0.07, 0.1, 0.2, 8, 'lamp', deco);
    }

    return {
      spawns: spawns(
        [
          [26.6, 0, -17.8],
          [26.4, 0, -13.8],
          [26.6, 0, -8.2],
          [23.4, 0, -3.4],
          [26.6, 0, 4.4],
          [23.4, 0, 8.2],
          [26.6, 0, 11.4],
          [26.4, 0, 15],
          [23.6, 0, 16],
          [20.4, U, 14],
          [20.2, 0, -14.6]
        ].map(([x, y, z]) => [x, y, z, x > 22 ? face(x, z, 25, z > 0 ? -3 : 3) : face(x, z, 12, z), 0]),
        true
      ),
      pads: [kit.pad(V(0, 0, -5.4), V(0, U, -8.5), 2.4), kit.pad(V(0, 0, 5.4), V(0, U, 8.5), 2.4)],
      heavy: V(0, 0.03, 0),
      zones: [V(15.6, 0.02, 16.2), V(0, 0.02, 0), V(-15.6, 0.02, -16.2)],
      ammo: [V(12.7, 0, 0), V(-12.7, 0, 0), V(3, U, 13.6), V(-3, U, -13.6), V(19.4, U, -9.6), V(-19.4, U, 9.6)],
      bounds: { x: 28, z: 19 },
      killY: -14,
      center: V(0, 0, 4.4),
      banners: []
    };
  }
};
