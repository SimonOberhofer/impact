// Highvale: the first large map. A mountain village between two brooks: clock tower and square in the middle, a sawmill on one side,
// a cable car on the other, farms on the terraces above. Everybody starts behind the last houses and has a way to go.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** the terraces, and the upper floor and the eaves of a house above its ground */
const T = 1.8,
  U = 3.5,
  R = 6.4;
export default {
  id: 'highvale',
  name: 'Highvale',
  desc: 'Large mountain village. Long ways, two brooks and a clock tower in the middle.',
  players: [6, 12],
  view: [
    [-25, 12.5, 24],
    [4, 5, -5]
  ],
  podium: [
    [-40, 2.3, 14],
    [-31.2, 3, 9.3]
  ],
  sounds: 'suburb', // the background of that map, until this one has its own in sound/
  detail: 2,
  twin: { paint: 'paint2' },
  theme: {
    sun: [0.52, 0.62, 0.42],
    sunCol: [2.95, 2.4, 1.7],
    sky: {
      horizon: [0.66, 0.8, 0.94],
      mid: [0.18, 0.44, 0.84],
      zenith: [0.03, 0.17, 0.52],
      ground: [0.34, 0.42, 0.36],
      glow: [1.0, 0.93, 0.78],
      halo: [0.85, 0.7, 0.44],
      cloudLo: [0.62, 0.72, 0.84],
      cloudHi: [1.5, 1.45, 1.36],
      planet: 0,
      stars: 0,
      puffs: 0.75
    },
    sea: { lo: [0.46, 0.6, 0.66], hi: [1.05, 1.08, 1.06] },
    fog: { col: [0.56, 0.7, 0.86], density: 0.0018, haze: 0.0018 },
    grade: { lo: [0.95, 0.99, 1.06], hi: [1.035, 1.005, 0.95] },
    glowCol: [3.4, 2.7, 1.5],
    lampCol: [4.4, 3.2, 1.8],
    lamps: 3,
    bannerCol: [0.62, 0.08, 0.06],
    land: 'alps',
    far: [0.27, 0.33, 0.4],
    drift: [
      ['pollen', [1.4, 1.3, 0.8], 1.1],
      ['leaf', [0.34, 0.44, 0.1], 0.5]
    ],
    tex: {
      stone: 'plaster',
      floor: 'grass',
      copper: 'brick',
      dark: 'smooth',
      cloth: 'pavers',
      trim: 'matte',
      paint: 'plaster',
      paint2: 'plaster',
      facade: 'shingle',
      accent: 'bark',
      paint3: 'grass'
    },
    sound: { trim: 'wood' },
    metal: { copper: 0, dark: 0.1, trim: 0, paint: 0, paint2: 0, facade: 0 },
    pal: {
      stone: [
        [0.72, 0.7, 0.64],
        [0.5, 0.46, 0.4]
      ],
      floor: [
        [0.15, 0.33, 0.07],
        [0.29, 0.42, 0.11]
      ],
      copper: [
        [0.43, 0.42, 0.4],
        [0.31, 0.32, 0.29]
      ],
      dark: [
        [0.13, 0.14, 0.15],
        [0.1, 0.1, 0.11]
      ],
      cloth: [
        [0.5, 0.46, 0.4],
        [0.39, 0.37, 0.33]
      ],
      trim: [
        [0.82, 0.79, 0.7],
        [0.76, 0.72, 0.63]
      ],
      paint: [
        [0.8, 0.55, 0.2],
        [0.55, 0.42, 0.26]
      ],
      paint2: [
        [0.66, 0.2, 0.13],
        [0.5, 0.26, 0.18]
      ],
      facade: [
        [0.3, 0.19, 0.14],
        [0.22, 0.15, 0.12]
      ],
      accent: [
        [0.36, 0.25, 0.16],
        [0.25, 0.18, 0.12]
      ],
      wood: [
        [0.46, 0.28, 0.15],
        [0.33, 0.2, 0.11]
      ],
      rock: [
        [0.46, 0.46, 0.45],
        [0.3, 0.32, 0.3]
      ],
      leaf: [
        [0.12, 0.31, 0.07],
        [0.25, 0.42, 0.1]
      ],
      water: [
        [0.03, 0.2, 0.24],
        [0.06, 0.28, 0.3]
      ],
      paint3: [
        [0.05, 0.19, 0.08],
        [0.1, 0.27, 0.1]
      ]
    },
    albedo: {
      stone: [1.15, 1.12, 1.02],
      floor: [0.38, 0.52, 0.22],
      copper: [0.75, 0.74, 0.7],
      cloth: [0.85, 0.8, 0.72],
      trim: [1.3, 1.25, 1.1],
      paint: [1.25, 0.95, 0.5],
      paint2: [1.05, 0.5, 0.4],
      facade: [0.5, 0.38, 0.32],
      wood: [1.2, 0.86, 0.56],
      rock: [0.6, 0.6, 0.6]
    }
  },
  build(kit) {
    const { ramp, cyl, glow, add, xf, fall } = kit,
      /** laths and posts are too thin for anybody to see that their edges are sharp */
      box = (x, y, z, w, h, d, mat, o = {}) => kit.box(x, y, z, w, h, d, mat, [w, h, d].sort((a, b) => a - b)[1] < 0.3 ? { ...o, b: 0 } : o),
      { flat, mass, cover, facade, pool, tree, bush, spruce, gable, bluff, rope, bunting, sconce } = parts(kit, {
        seed: 6,
        slab: { b: 0.05, seg: 1.2 }
      }),
      C = { sym: false },
      EAST = { only: 0 },
      WEST = { only: 1 },
      deco = { solid: false };
    // ---------- ground: square, lawns, two brooks, the terraces in opposite corners
    flat(-13, 13, -12, 12, 0, 1.5, 'cloth', C);
    flat(-13, 13, -31, -12, 0, 1.5, 'floor');
    flat(-2.4, 3.4, -23, -12.05, 0.03, 0.4, 'cloth', { b: 0.02 });
    pool(13, 17, -31, 31, { bank: 0.95, banks: ['x0', 'x1'], seg: 0.65 });
    flat(17, 46.5, -6.5, 2.6, 0, 1.5, 'cloth');
    flat(17, 21, -31, -6.5, 0, 1.5, 'cloth');
    flat(17, 46.5, 2.6, 31, 0, 1.5, 'floor');
    flat(19.4, 34.4, 5, 21, 0.03, 0.4, 'cloth', { b: 0.02 });
    flat(20.9, 46.5, -31, -6.6, T, 3.3, 'floor');
    for (const [a, b] of [
      [-31, -21.4],
      [-18.6, -6.86]
    ])
      mass(20.62, 21.04, a, b, -0.3, T + 0.14, 'copper', { b: 0.06 });
    for (const [a, b] of [
      [20.6, 23.6],
      [26.4, 37.6],
      [40.4, 46.5]
    ])
      mass(a, b, -6.84, -6.4, -0.3, T + 0.14, 'copper', { b: 0.06 });
    ramp(17.7, -20, 0, 21, -20, T, 2.8, 'copper', { cheek: 'copper' });
    for (const x of [25, 39]) ramp(x, -3.4, 0, x, -6.6, T, 2.8, 'copper', { filled: true });
    // stones along the water
    for (const x of [12.96, 17.04])
      for (const z of [-26.4, -16.2, -10.6, -7, 3.4, 7.2, 15.6, 19.6, 23.4, 27.6])
        box(x, -0.3, z + (x > 15 ? 0.7 : 0), 0.5, 0.38, 2.3, 'copper', { b: 0, seg: 2, ...deco });

    /** geraniums: a tuft of leaves with a few red heads on it */
    const flowers = (x, y, z, o = {}) => {
      bush(x, y, z, 0.2, { fine: 1, ...o });
      for (const [u, h, v] of [
        [-0.1, 0.15, 0.06],
        [0.09, 0.18, -0.02]
      ])
        box(x + u, y + h, z + v, 0.085, 0.075, 0.085, 'paint2', { ...deco, b: 0, seg: 3, ry: x + u * 9, ...o });
    };
    // ---------- houses in the style of the valley: plaster below, wood above, balcony under a wide gable
    /**
     * One with two floors to fight in, ridge along z, its front looks towards +z. Openings of both floors by side:
     * f front, b back, l and r its left and right. The stairs go up along the left wall to the back
     */
    const chalet = (x0, x1, z0, z1, y, { low, high, mat = 'stone', o = {} }) => {
      const wall = (axis, at, a, b, h0, h, holes, side, m, inner) =>
          facade(axis, at, a, b, y + h0, h, 0.3, holes, { mat: m, lining: [inner, side], frame: 'wood', ...o }),
        [xa, xb, za, zb] = [x0 + 0.15, x1 - 0.15, z0 + 0.15, z1 - 0.15],
        G = U - 0.1,
        W = R - U + 0.1,
        slot = z0 + 2.6, // where the stairs end
        foot = z1 - 1.4;
      flat(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, y + 0.08, 0.5, 'wood', o);
      for (const [h0, h, H, m, inner] of [
        [0, G, low, mat, 'trim'],
        [U, W, high, 'wood', 'trim']
      ]) {
        wall('x', zb, x0, x1, h0, h, H.f || [], -1, m, inner);
        wall('x', za, x0, x1, h0, h, H.b || [], 1, m, inner);
        wall('z', xa, z0 + 0.3, z1 - 0.3, h0, h, H.l || [], 1, m, inner);
        wall('z', xb, z0 + 0.3, z1 - 0.3, h0, h, H.r || [], -1, m, inner);
      }
      // upper floor with the hole for the stairs
      flat(x0 + 1.9, x1 + 0.12, z0 - 0.12, z1 + 0.12, y + U, 0.3, 'wood', o);
      flat(x0 - 0.12, x0 + 1.9, z0 - 0.12, slot, y + U, 0.3, 'wood', o);
      flat(x0 - 0.12, x0 + 1.9, foot - 0.7, z1 + 0.12, y + U, 0.3, 'wood', o);
      ramp(x0 + 1.1, foot, y + 0.08, x0 + 1.1, slot, y + U, 1.36, 'wood', { cheek: 'trim', ...o });
      box(x0 + 1.95, y + U, (slot + foot) / 2 - 0.2, 0.1, 0.95, foot - slot - 0.5, 'wood', { b: 0.02, seg: 2, ...o });
      flat(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, y + R + 0.12, 0.25, 'wood', { seg: 1.5, ...o });
      gable(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, y + R + 0.1, (x1 - x0) * 0.29, { axis: 'z', over: 1, ends: 1.7, ...o });
      // balcony along the front, on posts, with flowers
      const bz = z1 + 1.7;
      flat(x0 - 0.1, x1 + 0.1, z1 + 0.12, bz, y + U, 0.22, 'wood', o);
      box((x0 + x1) / 2, y + U, bz - 0.06, x1 - x0 + 0.2, 0.92, 0.1, 'wood', { b: 0.02, seg: 1.6, ...o });
      box((x0 + x1) / 2, y + U + 0.9, bz - 0.06, x1 - x0 + 0.3, 0.08, 0.2, 'wood', { b: 0.02, seg: 3, ...o, ...deco });
      for (const x of [x0 - 0.04, x1 + 0.04]) {
        box(x, y + U, z1 + 0.85, 0.1, 0.92, 1.6, 'wood', { b: 0.02, seg: 2, ...o });
        box(x, y, bz - 0.12, 0.22, U - 0.2, 0.22, 'wood', { b: 0.02, seg: 2, ...o });
        box(x, y + U + 0.9, bz - 0.12, 0.16, R - U - 0.7, 0.16, 'wood', { b: 0.02, seg: 3, ...o, ...deco });
      }
      for (let i = 0, n = Math.round((x1 - x0) / 1.5); i < n; i++) {
        const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
        box(x, y + U + 0.6, bz + 0.1, 1.1, 0.22, 0.24, 'wood', { b: 0.02, seg: 3, ...o, ...deco });
        for (const s of [-0.3, 0.3]) flowers(x + s, y + U + 0.78, bz + 0.12, o);
      }
      for (const h of [U - 0.38, R - 0.16]) glow((x0 + x1) / 2 + 0.6, y + h, (z0 + z1) / 2, 0.9, 0.06, 0.5, { ...o, mat: 'lamp' });
    };
    /** shutters beside a window of a wall that looks along `out` */
    const shutters = (axis, at, l, r, y, h, out, o = {}) => {
      for (const u of [l - 0.42, r + 0.42])
        axis === 'x'
          ? box(u, y, at + out * 0.2, 0.62, h, 0.07, 'paint2', { b: 0.02, seg: 2, ...o, ...deco })
          : box(at + out * 0.2, y, u, 0.07, h, 0.62, 'paint2', { b: 0.02, seg: 2, ...o, ...deco });
    };
    const door = [0, 2.5],
      win = [1.05, 2.35],
      up = [0, 2.4],
      wide = [0.95, 2.25];

    // the inn at the square, with a side door to the bridge
    chalet(3.5, 12, -23, -13, 0, {
      low: {
        f: [
          [6.4, 8.8, ...door],
          [9.9, 11.3, ...win]
        ],
        b: [[8.8, 11, ...door]],
        r: [
          [-19.8, -17.4, ...door],
          [-15.8, -14.4, ...win]
        ]
      },
      high: {
        f: [
          [5.4, 7.2, ...up],
          [8.6, 10.6, ...up]
        ],
        b: [[6.6, 9.2, ...wide]],
        r: [[-20.4, -17.6, ...wide]],
        l: [[-18.6, -16.4, ...wide]]
      }
    });
    // bar beside the back door, a table below the lamp on both floors, wardrobe and bed against the walls
    cover(7.2, -21.2, 3, 0.8, 1.1, 0.08, { mat: 'wood', cap: 'trim' });
    box(8.35, 0.08, -17.8, 2, 0.78, 1, 'wood', { b: 0.05, seg: 2 });
    box(10.6, U, -22.3, 2.2, 1.9, 0.7, 'wood', { b: 0.04, seg: 2 });
    box(10.7, U, -15.2, 2.1, 0.6, 1.6, 'trim', { b: 0.08, seg: 2 });
    box(8.35, U, -18, 1.7, 0.78, 1, 'wood', { b: 0.05, seg: 2 });
    // the smithy beside it: two arches to the square, a room behind, no way up
    {
      const [x0, x1, z0, z1] = [-11.6, -2.5, -22.4, -13],
        w = (axis, at, a, b, holes, side, t = 0.4) =>
          facade(axis, at, a, b, 0, 3.4, t, holes, { mat: 'copper', lining: ['trim', side], frame: 'wood' });
      flat(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, 0.07, 0.5, 'copper');
      w(
        'x',
        z1 - 0.2,
        x0,
        x1,
        [
          [-10.6, -7.8, 0, 2.75],
          [-6.3, -3.5, 0, 2.75]
        ],
        -1
      );
      w('x', z0 + 0.2, x0, x1, [[-6.4, -4.2, 0, 2.5]], 1);
      w(
        'z',
        x0 + 0.2,
        z0 + 0.4,
        z1 - 0.4,
        [
          [-20.6, -18.4, 0, 2.5],
          [-16.4, -14.8, 1.05, 2.3]
        ],
        1
      );
      w('z', x1 - 0.2, z0 + 0.4, z1 - 0.4, [[-17, -14.7, 0, 2.5]], -1);
      facade('x', -17.8, x0 + 0.4, x1 - 0.4, 0.07, 3.3, 0.3, [[-10.4, -8, 0, 2.5]], { mat: 'trim', frame: 'wood' });
      mass(x0 - 0.15, x1 + 0.15, z0 - 0.15, z1 + 0.15, 3.35, 6.1, 'paint', { seg: 1.4 });
      box((x0 + x1) / 2, 3.28, z1 + 0.12, x1 - x0 + 0.5, 0.2, 0.24, 'wood', { b: 0.03, seg: 2, ...deco });
      gable(x0 - 0.15, x1 + 0.15, z0 - 0.15, z1 + 0.15, 6.05, 2.7, { over: 0.9, end: 'paint' });
      for (const x of [-10, -7.05, -4.1]) {
        box(x, 4.15, z1 + 0.16, 1, 1.25, 0.06, 'dark', { ...deco, b: 0.01, seg: 3 });
        box(x, 4.05, z1 + 0.18, 1.2, 0.1, 0.16, 'trim', { ...deco, b: 0.01, seg: 3 });
        box(x, 5.4, z1 + 0.18, 1.2, 0.1, 0.12, 'trim', { ...deco, b: 0.01, seg: 3 });
        shutters('x', z1, x - 0.5, x + 0.5, 4.15, 1.25, 1);
      }
      // hearth, anvil and shelves
      box(-3.6, 0.07, -20.6, 1.5, 1.1, 1.7, 'copper', { b: 0.05, seg: 1 });
      box(-3.6, 1.17, -20.6, 1.1, 0.06, 1.3, 'lamp', deco);
      box(-7, 0.07, -15.6, 1.3, 1.05, 0.7, 'dark', { b: 0.08, seg: 1.4 });
      box(-10.9, 0.07, -21.2, 0.6, 2, 1.6, 'wood', { b: 0.03, seg: 2 });
      for (const x of [-9.4, -4.8]) glow(x, 3.24, -15.4, 0.8, 0.06, 0.4, { mat: 'lamp' });
      cyl(-3.6, 5.6, -20.6, 0.55, 0.5, 4.2, 4, 'copper', { ry: Math.PI / 4 });
    }

    // ---------- the hall with the clock tower: open below, a deck around the tower above, one flight of stairs on each side
    const D = 3.9;
    for (const s of [-1, 1]) box(4.75, 0, s * 4.75, 1.3, D - 0.3, 1.3, 'copper', { b: 0.08, seg: 1 });
    for (const [x, z, w, d] of [
      [4.75, 0, 0.36, 8.4],
      [0, 4.75, 8.4, 0.36]
    ])
      box(x, D - 0.75, z, w, 0.42, d, 'wood', { b: 0.03, seg: 1.4 });
    for (const z of [-2.4, 0, 2.4]) box(0, D - 0.62, z, 10.6, 0.3, 0.26, 'wood', { ...C, ...deco, b: 0.02, seg: 2 });
    flat(-5.7, 5.7, -5.7, 5.7, D, 0.34, 'wood', { ...C, seg: 1 });
    cover(4.75, -2.7, 0.5, 2.6, 1.05);
    cover(2.7, 4.75, 2.6, 0.5, 1.05);
    ramp(11.6, -4.6, 0, 5.7, -4.6, D, 1.8, 'wood', { cheek: 'wood' });
    const rail = (x0, x1, z0, z1) => box((x0 + x1) / 2, D, (z0 + z1) / 2, x1 - x0, 0.95, z1 - z0, 'wood', { b: 0.03, seg: 1.4 });
    rail(5.52, 5.64, -3.55, 5.5);
    rail(-5.64, 5.64, -5.64, -5.52);
    for (const x of [-4.2, -1.4, 1.4, 4.2]) {
      box(x, D + 0.6, -5.74, 1.5, 0.22, 0.22, 'wood', { b: 0.02, seg: 3, ...deco });
      for (const s of [-0.45, 0, 0.45]) flowers(x + s, D + 0.78, -5.76);
    }
    {
      const W = 2.05,
        o = { ...C, ...deco };
      mass(-W, W, -W, W, D, 15.4, 'stone', { ...C, seg: 1.3 });
      for (const y of [D, 9.6, 14.9]) box(0, y, 0, W * 2 + 0.36, 0.34, W * 2 + 0.36, 'copper', { ...o, b: 0.05, seg: 2 });
      for (const x of [-W, W]) for (const z of [-W, W]) box(x, D, z, 0.5, 11.2, 0.5, 'copper', { ...o, b: 0.05, seg: 2 });
      box(0, 15.3, 0, W * 2 + 0.9, 0.24, W * 2 + 0.9, 'wood', { ...o, b: 0.04, seg: 2 });
      // the clock on every side, bells above it
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          out = (d, u, y, w, h, t, mat, e = {}) => {
            const c = new THREE.BoxGeometry(w, h, t);
            c.deleteAttribute('uv');
            c.rotateZ(e.rz || 0).translate(u, y, W + d);
            add(c.rotateY(a), mat, o);
          },
          disc = (r, d, mat) => {
            const c = new THREE.CylinderGeometry(r, r, 0.1, 36);
            c.deleteAttribute('uv');
            add(
              c
                .rotateX(Math.PI / 2)
                .translate(0, 12.3, W + d)
                .rotateY(a),
              mat,
              o
            );
          };
        disc(1.42, 0.04, 'wood');
        disc(1.28, 0.08, 'trim');
        for (let k = 0; k < 12; k++) {
          const b = (k * Math.PI) / 6;
          out(0.14, Math.sin(b) * 1.08, 12.3 + Math.cos(b) * 1.08, k % 3 ? 0.06 : 0.11, 0.26, 0.03, 'dark', { rz: -b });
        }
        for (const [b, l, w] of [
          [-0.9, 0.68, 0.12],
          [0.45, 1.0, 0.075]
        ])
          out(0.16, (Math.sin(b) * l) / 2, 12.3 + (Math.cos(b) * l) / 2, w, l, 0.03, 'dark', { rz: -b });
        for (const u of [-0.72, 0.72]) {
          out(0.02, u, 16.6, 0.86, 1.9, 0.12, 'dark');
          out(0.05, u, 17.6, 1.06, 0.14, 0.16, 'copper');
        }
        out(0.03, 0, 6.9, 0.9, 1.5, 0.08, 'dark');
        out(0.06, 0, 6.05, 1.2, 0.12, 0.2, 'copper');
        out(0.06, 0, 7.7, 1.2, 0.12, 0.14, 'copper');
      }
      mass(-W + 0.1, W - 0.1, -W + 0.1, W - 0.1, 15.4, 18.2, 'stone', { ...o, seg: 1.6 });
      box(0, 18.1, 0, W * 2 + 0.7, 0.26, W * 2 + 0.7, 'wood', { ...o, b: 0.05, seg: 2 });
      // onion dome with a golden ball
      const dome = new THREE.LatheGeometry(
        [
          [2.5, 0],
          [2.15, 0.5],
          [1.55, 1],
          [1.5, 1.35],
          [1.95, 1.95],
          [2.1, 2.6],
          [1.75, 3.4],
          [1.0, 4.2],
          [0.42, 4.9],
          [0.16, 5.8],
          [0.05, 7]
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        8
      );
      dome.deleteAttribute('uv');
      const shell = dome.toNonIndexed();
      shell.computeVertexNormals();
      add(xf(shell, 0, 18.3, 0, Math.PI / 8), 'facade', o);
      const ball = new THREE.IcosahedronGeometry(0.34, 2);
      ball.deleteAttribute('uv');
      add(xf(ball, 0, 25.4, 0), 'glow', o);
      box(0, 25.6, 0, 0.06, 1.3, 0.06, 'dark', o);
    }
    for (const x of [-2.6, 2.6]) glow(x, D - 0.42, 0, 0.6, 0.07, 0.6, { ...C, mat: 'lamp' });

    // ---------- the square: market stalls, planters, a maypole here and a fountain there
    const stall = (x, z, axis) => {
      const f = (u, v, y, l, w, h, m, e) => (axis === 'x' ? box(x + u, y, z + v, l, h, w, m, e) : box(x + v, y, z + u, w, h, l, m, e)),
        thin = { ...deco, b: 0.02, seg: 3 };
      f(0, 0, 0, 3, 1.05, 1.02, 'wood', { b: 0.04, seg: 1.2 });
      f(0, 0, 1.02, 3.2, 1.2, 0.08, 'trim', { b: 0.02, seg: 2 });
      for (const u of [-1.45, 1.45]) for (const v of [-0.6, 0.6]) f(u, v, 0, 0.1, 0.1, v < 0 ? 2.75 : 2.35, 'wood', thin);
      for (let i = 0; i < 7; i++)
        f(-1.5 + i * 0.5, 0, 2.5, 0.51, 2, 0.06, i % 2 ? 'trim' : 'paint', {
          ...deco,
          b: 0,
          seg: 3,
          ...(axis === 'x' ? { rx: 0.22 } : { rz: -0.22 })
        });
      for (const [u, m] of [
        [-0.9, 'paint2'],
        [0, 'leaf'],
        [0.85, 'paint']
      ])
        (f(u, 0, 1.1, 0.7, 0.8, 0.14, 'wood', thin), bush(axis === 'x' ? x + u : x, 1.16, axis === 'x' ? z : z + u, 0.28, { mat: m, fine: 1 }));
    };
    // stalls to both sides of the street in the north and south and beside the bridge, planters at the mouth of the street
    for (const x of [-4.6, 5.6]) stall(x, -9.4, 'x');
    stall(10, 3.6, 'z');
    for (const [x, z, w, d] of [
      [-3, -11.2, 1.1, 2.4],
      [4, -11.2, 1.1, 2.4]
    ]) {
      box(x, -0.05, z, w, 0.85, d, 'copper', { b: 0.07, seg: 1.3 });
      for (let i = 0; i < 4; i++)
        bush(x + (w > d ? i * 0.6 - 0.9 : 0), 0.78, z + (w > d ? 0 : i * 0.55 - 0.82), 0.4, { mat: i % 2 ? 'leaf' : 'paint2', fine: 2 });
    }
    for (const o of [EAST, WEST]) cyl(10, -0.1, 8.6, 1.5, 1.4, 0.95, 8, 'copper', o);
    cyl(10, 0.8, 8.6, 0.13, 0.08, 13, 8, 'trim', { ...EAST, open: false });
    for (const [y, r] of [
      [11.4, 1.05],
      [9.6, 1.45]
    ]) {
      const ring = new THREE.TorusGeometry(r, 0.13, 6, 24).rotateX(Math.PI / 2);
      ring.deleteAttribute('uv');
      add(xf(ring, 10, y, 8.6), 'leaf', { ...EAST, ...deco });
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        box(10 + Math.cos(a) * r, y - 1.5, 8.6 + Math.sin(a) * r, 0.1, 1.5, 0.03, i % 2 ? 'paint2' : 'trim', { ...EAST, ...deco, b: 0, seg: 2 });
      }
    }
    spruce(10, 13, 8.6, 2.4, { mat: 'paint3', foot: 0.05, ...EAST, solid: false });
    kit.water(-11, -9, -9.6, -7.6, 0.86, { sym: false, seg: 0.4 });
    cyl(10, 0.8, 8.6, 0.35, 0.22, 1.8, 8, 'copper', WEST);
    for (const s of [-1, 1]) fall(10 + s * 0.42, 0.88, 8.6, 0.05, 1.1, 0.16, WEST);

    // ---------- bridges: a covered one in the middle, stone to the terrace, planks to the mill
    mass(12.6, 17.4, -4.4, 0.4, -0.34, 0.02, 'wood', { b: 0.03 });
    for (const z of [-4.3, 0.3]) {
      box(15, 0, z, 4.7, 1.05, 0.16, 'wood', { b: 0.03, seg: 1.8 });
      box(15, 2.3, z, 4.7, 0.5, 0.14, 'wood', { b: 0.03, seg: 1.6 });
      for (const x of [12.7, 14.23, 15.77, 17.3]) box(x, 0, z, 0.2, 2.9, 0.22, 'wood', { b: 0.02, seg: 2 });
    }
    gable(12.7, 17.3, -4.35, 0.35, 2.85, 1.5, { over: 0.6, ends: 0.5 });
    glow(15, 2.75, -2, 0.4, 0.3, 0.4, { mat: 'lamp' });
    mass(12.6, 17.4, -21.4, -18.6, -0.5, 0.03, 'copper', { b: 0.04 });
    for (const z of [-21.3, -18.7]) box(14.9, 0, z, 4.2, 0.8, 0.36, 'copper', { b: 0.06, seg: 1.2 });
    mass(12.6, 17.4, 10.8, 13.2, -0.3, 0.02, 'wood', { b: 0.03 });
    for (const z of [10.86, 13.14]) {
      box(15, 0.86, z, 4.8, 0.09, 0.1, 'wood', { b: 0.02, seg: 3 });
      for (const x of [12.7, 15, 17.3]) box(x, 0, z, 0.12, 0.95, 0.12, 'wood', { b: 0.02, seg: 3 });
    }
    // where the water comes from and where it goes: a cleft in the rock
    fall(15, -0.5, -30.6, 3, 9.6, 0.14);
    fall(15, 8.98, -31.3, 3, 0.12, 1.4);
    for (const [x, h, w] of [
      [12.6, 19, 2.4],
      [17.4, 18, 2.6]
    ])
      box(x, -2, -31, w, h, 2.6, 'rock', { b: 0.4, seg: 1.4, ry: x > 15 ? 0.2 : -0.16 });

    // ---------- sawmill, and the station of the cable car on the other side: the same hall, other machines
    {
      const [x0, x1, z0, z1, H] = [20, 33.6, 6, 20, 6],
        w = (axis, at, a, b, holes, side) => facade(axis, at, a, b, 0, H, 0.3, holes, { mat: 'wood', lining: ['wood', side], frame: 'trim' });
      w(
        'z',
        x0,
        z0 - 0.15,
        z1 + 0.15,
        [
          [10.4, 15.6, 0, 3.4],
          [7, 9, 4.15, 5.3]
        ],
        1
      );
      w(
        'x',
        z0,
        x0 + 0.15,
        x1 - 0.15,
        [
          [21.6, 24, 0, 2.6],
          [26.4, 30.4, 1.1, 2.4],
          [22.4, 25.4, 4.15, 5.3],
          [27.6, 30.6, 4.15, 5.3]
        ],
        1
      );
      w(
        'z',
        x1,
        z0 - 0.15,
        z1 + 0.15,
        [
          [15.9, 19.1, 0, 3.2],
          [7, 9, 4.15, 5.3]
        ],
        -1
      );
      w(
        'x',
        z1,
        x0 + 0.15,
        x1 - 0.15,
        [
          [21.4, 25.4, 1.05, 3.4],
          [27, 32.4, 0, 3.4]
        ],
        -1
      );
      for (const [a, b] of [
        [x0, 'z'],
        [x1, 'z']
      ])
        box(a, -0.05, 13, 0.5, 0.6, 14.4, 'copper', { b: 0.04, seg: 2, ...deco, only: b === 'z' ? undefined : 0 });
      gable(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, H - 0.05, 3.2, { over: 0.9 });
      for (const x of [22.7, 26.8, 30.9]) {
        box(x, H - 0.3, 13, 0.26, 0.32, 13.8, 'wood', { b: 0.02, seg: 2, ...deco });
        box(x, H, 13, 0.22, 3.16, 0.22, 'wood', { b: 0.02, seg: 3, ...deco });
        for (const z of [9.6, 16.4]) glow(x, H - 0.42, z, 0.8, 0.1, 0.8, { mat: 'lamp' });
      }
      // the loft over the road side
      flat(x0 + 0.1, x1 - 0.1, z0 + 0.1, 9.7, 3.2, 0.26, 'wood', { seg: 1.2 });
      ramp(32.5, 15.4, 0, 32.5, 9.7, 3.2, 1.5, 'wood', { cheek: 'wood' });
      box(25.9, 3.2, 9.62, 11.5, 0.95, 0.1, 'wood', { b: 0.02, seg: 1.4 });
      for (const x of [23.4, 28.2]) box(x, 0, 9.5, 0.3, 3, 0.3, 'wood', { b: 0.03, seg: 2 });
      box(26.5, 3.2, 6.85, 1.6, 1.1, 1.2, 'wood', { b: 0.04, seg: 1.4 });
      box(28.4, 0, 6.85, 2.6, 1.15, 1.3, 'wood', { b: 0.04, seg: 1.2 });
      // machine with a log on it, or a cabin in the station: the same size for everybody who hides behind it
      box(23.4, 0, 17.4, 3.6, 0.85, 1.3, 'dark', { ...EAST, b: 0.05, seg: 1.2 });
      cyl(25.1, 1.22, 17.4, 0.36, 0.34, 3.4, 10, 'accent', { ...EAST, ...deco, rz: Math.PI / 2 });
      const blade = new THREE.CylinderGeometry(0.72, 0.72, 0.04, 28).rotateX(Math.PI / 2);
      blade.deleteAttribute('uv');
      add(xf(blade, 23.1, 1.1, 17.4), 'copper', { ...EAST, ...deco });
      box(23.4, 0, 17.4, 3.6, 1.5, 1.5, 'paint2', { ...WEST, b: 0.16, seg: 1.2 });
      box(23.4, 0.75, 17.4, 3.3, 0.6, 1.54, 'dark', { ...WEST, ...deco, b: 0.03, seg: 3 });
      const logs = (x, z, axis, L, n = 3, o = {}) => {
        for (let row = 0; row < n; row++)
          for (let i = 0; i < n - row; i++) {
            const v = (i - (n - row - 1) / 2) * 0.62,
              y = 0.3 + row * 0.53;
            axis === 'x'
              ? cyl(x, y - L / 2, z + v, 0.32, 0.3, L, 7, 'accent', { rz: Math.PI / 2, ...o })
              : cyl(x + v, y - L / 2, z, 0.32, 0.3, L, 7, 'accent', { rx: Math.PI / 2, ...o });
          }
      };
      logs(29.7, 17.4, 'z', 3.4);
      // yard and forest behind the mill
      for (const s of [-1, 1]) logs(29.7 + s * 5.6, 23.8, 'z', 4.2); // to both sides of the gate
      logs(18.8, 17.7, 'z', 3, 2);
      logs(5.4, 26.4, 'x', 3.6);
      // a wheel in the brook, and the ropes into the mountains
      const wheel = (r, t, z) => {
        const g = new THREE.TorusGeometry(r, t, 5, 26).rotateY(Math.PI / 2);
        g.deleteAttribute('uv');
        add(xf(g, z, 1.5, 8), 'wood', { ...EAST, ...deco });
      };
      for (const x of [17.7, 18.7]) (wheel(2.2, 0.1, x), wheel(0.5, 0.12, x));
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        box(18.2, 1.5 + Math.cos(a) * 2.05 - 0.35, 8 + Math.sin(a) * 2.05, 1, 0.7, 0.06, 'wood', { ...EAST, ...deco, b: 0, seg: 3, rx: a });
        if (i % 3 === 0) for (const x of [17.7, 18.7]) box(x, 1.5 - 2.1, 8, 0.1, 4.2, 0.1, 'wood', { ...EAST, ...deco, b: 0, seg: 4, rx: a / 2 });
      }
      box(18.2, -0.4, 8, 1.1, 2.7, 3.2, 'wood', { show: false, ...EAST });
      box(18.2, 0, 8, 1.1, 2.3, 3.2, 'copper', { ...WEST, b: 0.08, seg: 1.2 });
      cyl(19.2, 1.4, 8, 0.12, 0.12, 0.2, 8, 'dark', { ...EAST, ...deco, rz: Math.PI / 2 });
      for (const z of [15, 18]) rope([33.8, 6.4, z], [92, 44, z + 14], 5, { r: 0.05, ...WEST });
      for (const [t, z] of [
        [0.34, 15],
        [0.72, 18]
      ]) {
        const [x, y, q] = [33.8 + 58.2 * t, 6.4 + 37.6 * t - 10 * t * (1 - t) - 3.2, z + 14 * t];
        box(x, y, q, 2.6, 2.1, 2, 'paint2', { ...WEST, ...deco, b: 0.25, seg: 2 });
        box(x, y + 0.9, q, 2.66, 0.8, 2.06, 'dark', { ...WEST, ...deco, b: 0.05, seg: 3 });
        box(x, y + 2, q, 0.12, 1.3, 0.12, 'dark', { ...WEST, ...deco, b: 0, seg: 3 });
      }
    }

    // ---------- the road from the start to the bridge
    const cart = (x, z, axis) => {
      const f = (u, v, y, l, w, h, m, e) => (axis === 'x' ? box(x + u, y, z + v, l, h, w, m, e) : box(x + v, y, z + u, w, h, l, m, e));
      f(0, 0, 0.55, 3.2, 1.5, 0.16, 'wood', { b: 0.03, seg: 1.4 });
      for (const v of [-0.72, 0.72]) f(0, v, 0.7, 3.2, 0.08, 0.5, 'wood', { b: 0.02, seg: 2 });
      f(0, 0, 0.7, 2.9, 1.3, 1.15, 'paint', { b: 0.3, seg: 0.8 });
      for (const u of [-0.95, 0.95])
        for (const v of [-0.86, 0.86]) {
          const p = axis === 'x' ? [x + u, z + v] : [x + v, z + u];
          cyl(p[0], 0.5 - 0.05, p[1], 0.5, 0.5, 0.1, 14, 'wood', { ...deco, ...(axis === 'x' ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 }) });
        }
      f(0, 0, 0, 2.8, 1.3, 0.56, 'dark', { show: false });
    };
    cart(29.4, -2, 'x');
    cart(10, 26.4, 'x');
    // a wall on either side of the way off the bridge
    for (const s of [-1, 1]) cover(21.6, -2 + s * 2.9, 0.7, 3.2, 1.2, 0, { mat: 'copper', cap: 'copper', seg: 1.1 });
    // the well
    cyl(33.8, 0, 0.4, 1.05, 1, 0.95, 12, 'copper');
    for (const s of [-1, 1]) box(33.8 + s * 0.95, 0, 0.4, 0.14, 3, 0.14, 'wood', { b: 0.02, seg: 3 });
    gable(32.7, 34.9, -0.4, 1.2, 2.4, 0.6, { over: 0.2, end: null });
    // walls that hide the start, with a gate for the road
    mass(36.4, 37, -6.4, -4.4, 0, 2.9, 'copper');
    mass(36.4, 37, 0.2, 5.4, 0, 2.9, 'copper');
    box(36.7, 2.9, -2.1, 0.9, 0.5, 8.6, 'wood', { b: 0.05, seg: 1.6 });
    box(36.7, 2.85, 2.8, 0.8, 0.2, 5.4, 'facade', { b: 0.04, seg: 2, ...deco });
    // barn at the start: open at both ends
    {
      const w = (axis, at, a, b, holes, side) => facade(axis, at, a, b, 0, 3.4, 0.3, holes, { mat: 'wood', lining: ['wood', side], frame: 'trim' });
      w('z', 37.4, 5.2, 12.6, [[7.6, 10.4, 0, 2.7]], 1);
      w('z', 43.2, 5.2, 12.6, [], -1);
      w('x', 5.3, 37.55, 43.05, [[39.4, 41.8, 0, 2.7]], 1);
      w('x', 12.5, 37.55, 43.05, [[38.8, 41.4, 0, 2.7]], -1);
      gable(37.3, 43.3, 5.2, 12.6, 3.35, 2, { axis: 'z', over: 0.6 });
      box(42.3, 0, 9, 1.4, 1.2, 2.2, 'paint', { b: 0.1, seg: 1 });
      glow(40.3, 3.1, 9, 0.5, 0.1, 0.5, { mat: 'lamp' });
    }

    // ---------- the terrace: farmhouse, garden walls, orchard
    chalet(25, 34, -24.4, -14.4, T, {
      mat: 'paint',
      low: {
        f: [
          [28.8, 31.2, ...door],
          [32.1, 33.3, ...win]
        ],
        b: [[30.4, 32.6, ...door]],
        l: [[-23.8, -21.9, ...door]],
        r: [
          [-19.4, -17.2, ...door],
          [-22.6, -21.2, ...win]
        ]
      },
      high: {
        f: [
          [27.6, 29.4, ...up],
          [30.8, 32.6, ...up]
        ],
        b: [[28.6, 31.4, ...wide]],
        r: [[-20.8, -18, ...wide]],
        l: [[-19.6, -17.4, ...wide]]
      }
    });
    cover(30.1, -19.4, 0.9, 2.8, 1.1, T + 0.08, { mat: 'wood', cap: 'trim' });
    box(32.4, T + U, -22.8, 2.2, 0.6, 1.9, 'trim', { b: 0.08, seg: 1.4 });
    box(33.3, T + U, -16.2, 0.7, 1.9, 1.8, 'wood', { b: 0.04, seg: 2 });
    box(30.1, T + U, -19.4, 1.7, 0.78, 1, 'wood', { b: 0.05, seg: 2 });
    // front garden: walls on three sides, its gate in line with the door
    for (const s of [-1, 1]) {
      cover(30 + s * 3.9, -9.6, 4.4, 0.6, 1.15, T, { mat: 'copper', cap: 'copper', seg: 1.1 });
      cover(30 + s * 6.4, -12.1, 0.6, 3.8, 1.15, T, { mat: 'copper', cap: 'copper', seg: 1.1 });
    }
    // round bales in rows
    for (const [x, z, y] of [
      [37.2, -18.6, T],
      [37.2, -20.5, T],
      [37.2, -22.4, T],
      [19, -10.4, 0],
      [19, -12.3, 0]
    ])
      cyl(x, y + 0.05, z, 0.78, 0.78, 1.5, 14, 'paint', { b: 0 });
    // wood pile and trough at the back walls of the inn and the smithy
    box(6.6, 0, -23.9, 3.4, 1.35, 1, 'accent', { b: 0.1, seg: 1.3 });
    box(-9.4, 0, -23.4, 2.4, 0.9, 1, 'copper', { b: 0.06, seg: 1.2 });
    box(11.4, 0, -26.6, 1.6, 2.2, 1.6, 'wood', { b: 0.04, seg: 1.2 });
    gable(10.6, 12.2, -27.4, -25.8, 2.15, 0.6, { over: 0.3 });
    // trees: fruit in a row behind the farmhouse, spruces towards the rock. Trunks are solid, crowns out of the way
    for (const [x, z, h, y] of [
      [24, -27.6, 4.4, T],
      [29, -27.6, 4.6, T],
      [34, -27.6, 4.2, T]
    ]) {
      cyl(x, y - 0.2, z, 0.26, 0.17, h - 0.4, 8, 'accent');
      for (let i = 0; i < 3; i++) bush(x + Math.cos(i * 2.1) * 0.9, y + h - 0.9 + (i % 2) * 0.5, z + Math.sin(i * 2.1) * 0.9, 1.35);
    }
    for (const [x, z, h] of [
      [21.4, 27.4, 11],
      [28.6, 28, 12],
      [32.2, 25.4, 10],
      [38.8, 27, 12],
      [42.6, 18.4, 11],
      [19.4, 22.6, 9.5],
      [-2.2, -28, 10],
      [6.6, -28.4, 11]
    ])
      spruce(x, 0, z, h, { mat: 'paint3', trunk: 'accent', foot: 0.24 });
    for (const [x, z, w, h, d, ry] of [
      [32.8, 27.6, 2.4, 1.5, 1.7, 0.4],
      [41.4, 23.6, 2.2, 1.7, 1.8, -0.5],
      [18.6, 26.2, 1.8, 1.3, 1.6, 0.9],
      [-12, -28.6, 2, 1.4, 1.6, 0.3]
    ])
      box(x, -0.3, z, w, h, d, 'rock', { ry, b: 0.38, seg: 0.6 });
    for (const [x, z, r, y] of [
      [22.6, -7.5, 0.7, T],
      [27.4, -7.5, 0.7, T],
      [12.4, -12.6, 0.6, 0],
      [-12.3, -12.7, 0.7, 0],
      [34.6, 21.2, 0.8, 0],
      [18, 4.4, 0.5, 0]
    ])
      bush(x, y, z, r, { fine: 2 });

    // ---------- lamps and flags over the streets, all of them higher than anybody can stand
    for (const [a, b] of [
      [
        [5.6, 9.2, -12.4],
        [2.2, 9.6, -2.2]
      ],
      [
        [-4.6, 7.6, -12.6],
        [-2.2, 9.6, -2.2]
      ]
    ])
      bunting(a, b, 0.35, 12, ['paint2', 'trim', 'paint', 'leaf']);
    for (const [axis, at, u, y, out] of [
      ['x', -12.98, 9.35, 2.75, 1],
      ['x', -12.98, -7.05, 2.95, 1],
      ['x', 5.98, 25.2, 2.8, -1],
      ['z', 19.83, 9.6, 3.1, -1]
    ])
      sconce(axis, at, u, y, out, 0.7);
    // ---------- the mountains begin right behind the last fence
    bluff(
      44.6,
      29.8,
      7,
      [
        [0, -1.6],
        [0.35, 0.9],
        [0.95, 3.4],
        [1.8, 6.8],
        [2.8, 10.6],
        [4, 14.6],
        [7.4, 18]
      ],
      { rough: 0.5 }
    );
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI + 0.06,
        [x, z] = [Math.cos(a) * 53.5, Math.sin(a) * 38.5],
        h = 9 + ((i * 7) % 5) * 1.3;
      spruce(x + Math.sin(i * 5) * 1.6, 14.4 + Math.sin(i * 3) * 0.8, z + Math.cos(i * 7) * 1.2, h, {
        mat: 'paint3',
        trunk: null,
        foot: 0.02,
        solid: false
      });
    }
    const pads = [kit.pad(V(23.6, T, -15.6), V(8.4, 0, -7), 2.6), kit.pad(V(-23.6, T, 15.6), V(-8.4, 0, 7), 2.6)];
    return {
      spawns: spawns(
        [
          [41.6, 0, -4.4, Math.PI / 2, 0],
          [42.2, 0, 0.6, Math.PI / 2, 0],
          [40.4, 0, 8.6, Math.PI / 2, 0],
          [41.6, 0, 15.4, Math.PI / 2, 0],
          [37.8, 0, 19.2, Math.PI / 2, 0],
          [40.2, 0, 25.4, face(40, 25, 26, 13), 0],
          [41.8, T, -10.6, Math.PI / 2, 0],
          [42, T, -17, Math.PI / 2, 0],
          [40.4, T, -24.4, Math.PI / 2, 0],
          [35.6, T, -26.4, face(36, -26, 22, -20), 0],
          [26, 0, 27, face(26, 27, 10, 14), 0],
          [18.8, 0, -27.6, Math.PI, 0],
          [9.4, 0, -25.4, Math.PI, 0],
          [-4.6, 0, -24.4, Math.PI, 1]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      zones: [V(26.4, 0.03, 13.4), V(0, 0, 0), V(-26.4, 0.03, -13.4)],
      ammo: [V(25.4, 0, 8), V(-25.4, 0, -8), V(0.4, 0.03, -20), V(-0.4, 0.03, 20), V(38.4, T, -10), V(-38.4, T, 10), V(19, 0, -24), V(-19, 0, 24)],
      bounds: { x: 44, z: 29 },
      killY: -14,
      center: V(0, 0, 3),
      banners: []
    };
  }
};
