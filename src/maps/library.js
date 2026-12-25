// Library: an old house full of books, for 4 to 8 players. Two floors around a reading hall with a glass roof, rows of shelves on either side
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
  players: [4, 8],
  view: [
    [9.2, 6.9, 5],
    [-3, 5.7, -2.6]
  ],
  sounds: 'gallery', // the background of that map, until this one has its own in sound/
  detail: 1.7,
  twin: { paint: 'paint2', cloth: 'paint3' },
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
      stone: 'smooth',
      floor: 'marble',
      copper: 'smooth',
      dark: 'planks',
      rock: 'marble',
      cloth: 'smooth',
      trim: 'matte',
      paint: 'books',
      paint2: 'books',
      paint3: 'smooth',
      facade: 'grass',
      accent: 'smooth',
      wood: 'planks'
    },
    sound: { trim: 'stone', copper: 'metal', cloth: 'soft', paint3: 'soft', accent: 'metal' },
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
    const R = { cap: 'dark' };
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
    ramp(6.2, 10.85, 0, -2.25, 10.85, U, 2, 'wood', { cheek: 'dark' });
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
    for (let i = 0; i < 8; i++) {
      if (i % 4 === 1 || i % 4 === 3) continue;
      if (i > 3) continue;
      const a = (i * Math.PI) / 4 + 0.2,
        [x, z] = [Math.cos(a) * 2.7, Math.sin(a) * 2.7];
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
    table('x', -3.8, 5.0, 3);
    table('z', 5.0, 4.6, 2.6);
    for (const s of [-1, 1]) carpet(-6.2 + (s > 0 ? 8 : 0), -1.6 + (s > 0 ? 8 : 0), 7.7, 9.3);

    // ---------- shelves on the ground floor: three rows with gaps that never line up
    for (const [x, a, b] of [
      [11.1, -10.6, -7.4],
      [11.1, -4.6, 0.2],
      [11.1, 3.6, 8.2],
      [14.3, -9, -4.2],
      [14.3, -1.4, 2.2],
      [14.3, 5, 9.6],
      [17.5, -11.6, -8],
      [17.5, -5.6, -0.8],
      [17.5, 2, 6.6]
    ])
      shelf('z', x, (a + b) / 2, b - a);
    shelf('x', 20.2, -9.6, 2.9);
    shelf('x', 19.2, -2.6, 2.6, { rows: 2 });
    for (const [z, h] of [
      [-10.4, 5],
      [-3.4, 5]
    ])
      shelf('z', 21.4, z, 3, { deep: 0.5, rows: h });
    for (const [x, z] of [
      [12.7, -6],
      [12.7, 3],
      [15.9, -2.8],
      [15.9, 7.4],
      [19, 7.4],
      [19.4, -6.8],
      [9, -9.4],
      [9, 0],
      [9, 9.4]
    ])
      light(x, U - 0.3, z);
    // ladders lean on the shelves
    for (const [x, z] of [
      [10.55, -2.6],
      [16.95, 4.4]
    ]) {
      for (const s of [-1, 1]) box(x - 0.1, 0, z + s * 0.24, 0.05, 2.75, 0.06, 'wood', { ...deco, rz: -0.11 });
      for (let i = 1; i < 8; i++) box(x - 0.24 + i * 0.036, i * 0.33, z, 0.05, 0.05, 0.46, 'wood', deco);
    }

    // ---------- rooms along the south wall, the same turned round along the north wall
    // print shop with the zone: press, cases of type
    shelf('x', 12.9, 18.7, 3, { deep: 0.5, rows: 6 });
    shelf('x', 19.1, 18.7, 3.6, { deep: 0.5, rows: 6 });
    box(12, 0, 15.6, 1.6, 1.15, 2.6, 'dark', { b: 0.05, seg: 1 });
    for (const s of [-1, 1]) box(12, 1.15, 15.6 + s * 1.0, 0.3, 1.3, 0.3, 'accent', { b: 0.03 });
    box(12, 2.35, 15.6, 0.44, 0.34, 2.5, 'accent', { b: 0.04 });
    cyl(12, 1.24, 15.6, 0.09, 0.09, 1.31, 10, 'copper', deco);
    box(12, 1.13, 15.6, 1, 0.14, 1.2, 'accent', deco);
    box(18.6, 0, 14.2, 2.8, 1.1, 0.9, 'wood', { b: 0.05, seg: 1 });
    box(18.6, 1.1, 14.2, 2.7, 0.1, 0.95, 'trim', { rx: 0.1 });
    box(19.6, 0, 16.6, 0.9, 1.1, 1.5, 'wood', { b: 0.05, seg: 1 });
    box(15.6, 0, 12.9, 1.6, 1.25, 0.8, 'dark', { b: 0.05, seg: 1 });
    carpet(13.6, 17.8, 14.9, 17.9);
    for (const x of [13.4, 18.4]) light(x, U - 0.3, 15.5, 0.5);
    // reading room: long tables, books up to the ceiling
    table('x', -1.6, 14.6, 5);
    table('x', 4.4, 16.8, 5);
    shelf('x', -2.8, 18.7, 2.8, { deep: 0.5, rows: 6 });
    shelf('x', 2.8, 18.7, 2.8, { deep: 0.5, rows: 6 });
    shelf('x', 3.6, 12.5, 5, { deep: 0.5, rows: 6 });
    shelf('z', -5.4, 17.2, 2.4, { rows: 3 });
    for (const x of [-4.4, 0.8, 6.6]) light(x, U - 0.3, 15.4, 0.5);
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
    drawers('x', -12.6, 15.2, 3);
    drawers('z', -16.6, 16.6, 2.6);
    drawers('z', -19.4, 14.4, 2.4);
    shelf('x', -12.2, 18.7, 3.4, { deep: 0.5, rows: 6 });
    shelf('x', -19.2, 18.7, 3.6, { deep: 0.5, rows: 6 });
    for (const x of [-12, -18.6]) light(x, U - 0.3, 15.4, 0.5);

    // ---------- upper floor: shelves in the galleries, rooms with maps and globes
    for (const [axis, x, z, len, rows] of [
      ['z', 9.9, -8.6, 4.4, 5],
      ['z', 9.9, 0, 3.4, 3],
      ['z', 9.9, 6.8, 3.8, 5],
      ['x', 14.8, -6.2, 3.6, 5],
      ['x', 15, 7.6, 3.4, 5],
      ['z', 18.4, -7, 3.6, 5],
      ['x', 14.4, -9.4, 2.8, 3],
      ['z', 21.4, -2.6, 3.2, 5]
    ])
      shelf(axis, x, z, len, { y: U, rows });
    table('z', 8.2, -4.4, 2.8, { y: U });
    drawers('x', 3.6, 8.4, 2.6, U);
    table('x', -1.6, 15.4, 4, { y: U });
    shelf('x', -8.6, 13.4, 2.8, { y: U, rows: 3 });
    shelf('z', 2.6, 16.8, 3.4, { y: U });
    drawers('z', 10.4, 15.6, 2.8, U);
    shelf('z', 14.6, 15, 4, { y: U });
    table('x', 18.2, 15.6, 3.4, { y: U });
    shelf('z', -14.8, 16.8, 3.6, { y: U });
    drawers('x', -18.4, 15, 2.6, U);
    for (const [x, z] of [
      [9.9, -4],
      [9.9, 3.4],
      [15, -8],
      [19.6, 6],
      [15, 9.8],
      [19.6, -4.4],
      [-3, 15.4],
      [10.4, 13.8],
      [18, 15.4],
      [-16, 14.8],
      [0, 8.6]
    ]) {
      cyl(x, TOP - 1.9, z, 0.025, 0.025, 1.9, 5, 'copper', deco);
      light(x, TOP - 1.8, z, 0.5);
    }
    for (const x of [10.4, 20.4, -9.4, -18]) shelf('x', x, 18.7, 3.2, { y: U, deep: 0.5, rows: 6 });

    // ---------- entrance halls: marble heads on plinths, benches, palms in pots
    /** tall vase on a plinth */
    const vase = (x, z) => {
      box(x, 0, z, 0.95, 1.1, 0.95, 'rock', { b: 0.05, seg: 0.9 });
      box(x, 0, z, 1.1, 0.2, 1.1, 'trim', { b: 0.03 });
      box(x, 1.1, z, 1.05, 0.1, 1.05, 'trim');
      for (const [m, line] of [
        ['copper', [0.25, 0, 0.22, 0.06, 0.11, 0.12]],
        ['accent', [0.11, 0.12, 0.27, 0.3, 0.37, 0.52, 0.38, 0.72, 0.29, 0.92, 0.15, 1.05]],
        // the lip goes over the edge, and down inside there is a wall as well
        ['copper', [0.15, 1.05, 0.16, 1.15, 0.255, 1.25, 0.26, 1.265, 0.245, 1.265, 0.14, 1.16, 0.13, 1.05]],
        ['accent', [0.13, 1.05, 0.27, 0.88, 0.34, 0.6, 0.2, 0.3, 0.01, 0.28]]
      ]) {
        const g = new THREE.LatheGeometry(
          line.flatMap((v, i) => (i % 2 ? [new THREE.Vector2(line[i - 1], v)] : [])),
          28
        );
        g.deleteAttribute('uv');
        add(g.translate(x, 1.2, z), m);
      }
    };
    vase(24.4, -11.4);
    vase(24.4, 6.6);
    vase(25.4, 13);
    for (const [x, z, w, d] of [
      [25, -2.6, 0.8, 3.4],
      [24.6, 2.2, 0.8, 2.6],
      [25.6, -16.6, 2.4, 0.8]
    ]) {
      box(x, 0, z, w, 1.05, d, 'dark', { b: 0.05, seg: 1 });
      box(x, 1.05, z, w + 0.1, 0.08, d + 0.1, 'rock');
    }
    for (const [x, z] of [
      [23, -18.2],
      [23, 18.2],
      [27.2, 2.7],
      [27.2, -2.7]
    ]) {
      cyl(x, 0, z, 0.36, 0.46, 0.8, 14, 'accent');
      for (let i = 0; i < 3; i++) bush(x + Math.cos(i * 2.1) * 0.16, 0.95 + i * 0.3, z + Math.sin(i * 2.1) * 0.16, 0.5 - i * 0.07, { fine: 1 });
    }
    carpet(23.4, 26.6, -10, -4.6);
    carpet(23.4, 26.6, 8, 12);
    for (const z of [-12, -4, 4, 12]) {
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
          [26.6, 0, -8.6],
          [23.6, 0, -3.4],
          [26.6, 0, 4.6],
          [23.6, 0, 8.6],
          [26.6, 0, 10],
          [26.4, 0, 15.6],
          [23.8, 0, 16],
          [20.4, U, 14],
          [20.2, 0, -14.6]
        ].map(([x, y, z]) => [x, y, z, x > 22 ? face(x, z, 25, z > 0 ? -3 : 3) : face(x, z, 12, z), 0]),
        true
      ),
      pads: [kit.pad(V(-1, 0, -5.2), V(0, U, -8.5), 2.4), kit.pad(V(1, 0, 5.2), V(0, U, 8.5), 2.4)],
      heavy: V(0, 0.03, 0),
      zones: [V(15.6, 0.02, 16.4), V(0, 0.02, 0), V(-15.6, 0.02, -16.4)],
      ammo: [V(12.7, 0, -2), V(-12.7, 0, 2), V(3, U, 13.6), V(-3, U, -13.6), V(19.4, U, -9.6), V(-19.4, U, 9.6)],
      bounds: { x: 28, z: 19 },
      killY: -14,
      center: V(0, 0, 4.4),
      banners: []
    };
  }
};
