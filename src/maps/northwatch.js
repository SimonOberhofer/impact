// Northwatch: large polar fortress. Hollow keep in the middle, crevasses, long ramparts. For full lobbies.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'northwatch',
  name: 'Northwatch',
  desc: 'Frozen fort with a hollow keep, crevasses and long ramparts.',
  players: [4, 12],
  view: [
    [0, 8, -26.5],
    [0, 1.5, 0]
  ],
  podium: [
    [-8, 1.5, -14],
    [0, 0, 0]
  ],
  detail: 1.12,
  steps: { body: 'stone', top: 'copper' },
  theme: {
    sun: [0.58, 0.47, -0.52],
    sunCol: [3.1, 2.05, 1.45],
    sky: {
      horizon: [0.9, 0.56, 0.5],
      mid: [0.24, 0.4, 0.6],
      zenith: [0.03, 0.11, 0.3],
      ground: [0.32, 0.38, 0.5],
      glow: [1.0, 0.55, 0.5],
      halo: [1.1, 0.62, 0.42],
      cloudLo: [0.26, 0.52, 0.54],
      cloudHi: [0.75, 1.25, 1.05],
      planet: 0.9,
      stars: 0.8,
      puffs: 0.25
    },
    sea: { lo: [0.34, 0.44, 0.6], hi: [1.0, 0.82, 0.82] },
    drift: [['snow', [0.85, 0.92, 1.05], 1]],
    fog: { col: [0.52, 0.54, 0.68], density: 0.0036, haze: 0.0035 },
    grade: { lo: [0.94, 0.99, 1.08], hi: [1.03, 1.0, 0.96] },
    pal: {
      stone: [
        [0.47, 0.53, 0.6],
        [0.34, 0.42, 0.5]
      ],
      floor: [
        [0.6, 0.66, 0.73],
        [0.45, 0.53, 0.62]
      ],
      copper: [
        [0.18, 0.27, 0.34],
        [0.15, 0.32, 0.36]
      ],
      leaf: [
        [0.04, 0.13, 0.09],
        [0.07, 0.2, 0.13]
      ],
      wood: [
        [0.26, 0.18, 0.13],
        [0.19, 0.14, 0.1]
      ],
      dark: [
        [0.13, 0.16, 0.2],
        [0.11, 0.14, 0.18]
      ],
      rock: [
        [0.62, 0.72, 0.8],
        [0.4, 0.52, 0.62]
      ],
      trim: [
        [0.75, 0.8, 0.85],
        [0.55, 0.62, 0.7]
      ],
      cloth: [
        [0.7, 0.3, 0.08],
        [0.55, 0.22, 0.06]
      ]
    },
    // slightly raised on purpose: keeps interiors readable
    albedo: {
      stone: [1.35, 1.45, 1.6],
      floor: [1.25, 1.35, 1.5],
      copper: [0.6, 0.9, 1.0],
      dark: [0.6, 0.7, 0.85],
      rock: [0.65, 0.78, 0.9],
      cloth: [0.7, 0.3, 0.1],
      trim: [0.7, 0.75, 0.8]
    },
    tex: { floor: 'snow', rock: 'snow', stone: 'brick' },
    glowCol: [0.55, 3.4, 2.0],
    bannerCol: [0.7, 0.27, 0.05],
    land: 'mountains',
    far: [0.4, 0.46, 0.56]
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit,
      { flat, cover, pillar, wall, arch, rock, sconce, fir } = parts(kit, { slab: { b: 0.06, seg: 1, th: 0.45 } }),
      C = { sym: false },
      deco = { solid: false };
    const D = 4.6,
      R = 3.6;
    /** faceted ice column, h tall, flat top to stand on */
    const ice = (x, z, r, h, ry = 0, y = -0.1) => cyl(x, y, z, r * 1.12, r * 0.9, h - y, 6, 'rock', { ry });
    // ---------- ground plates with a crevasse on each side of the keep
    box(0, -2, 0, 60, 2, 24, 'floor', { ...C, b: 0.12, seg: 1.05 });
    box(0, -2, -19, 60, 2, 8, 'floor', { b: 0.12, seg: 1.05 });
    box(-17.5, -2, -13.5, 25, 2, 3.04, 'floor', { b: 0.1, seg: 1 });
    box(22, -2, -13.5, 16, 2, 3.04, 'floor', { b: 0.1, seg: 1 });
    box(5, -0.6, -13.5, 2.6, 0.6, 3.3, 'stone', { b: 0.06, seg: 0.6 });
    glow(4.5, -0.42, -12.06, 17, 0.1, 0.05, { ry: 0 });
    glow(4.5, -0.42, -14.94, 17, 0.1, 0.05);
    box(30.1, -0.6, 0, 0.35, 0.8, 46.2, 'copper', { b: 0.06 });
    box(0, -0.6, -23.1, 60, 0.8, 0.35, 'copper', { b: 0.06 });
    // ---------- keep: hall with four gates, open roof hole, roof deck
    wall('z', 8.6, -7, 7, 0, D - 0.35, 0.8, [[0.6, 3.6, 2.9]]);
    wall('x', -6.6, -8.22, 8.22, 0, D - 0.35, 0.8, [[-6, -3, 2.9]]);
    flat(-9, 9, -7, -2.6, D);
    flat(2.8, 9, -2.6, 2.6, D);
    box(9.02, D - 0.5, 0, 0.24, 0.4, 14.2, 'copper', { b: 0.05, ...deco });
    box(0, D - 0.5, -7.02, 18, 0.4, 0.24, 'copper', { b: 0.05, ...deco });
    glow(9.16, D - 0.3, 0, 0.05, 0.08, 12);
    glow(-5, D - 0.3, -7.16, 6, 0.08, 0.05);
    glow(2.72, D - 0.3, 0, 0.05, 0.08, 4.6);
    glow(0, D - 0.3, -2.52, 5, 0.08, 0.05);
    pillar(3.4, -3.2, 0, D - 0.45, 1.0);
    pillar(-3.4, -3.2, 0, D - 0.45, 1.0);
    cyl(0, 0, 0, 1.5, 1.35, 0.3, 6, 'dark', C);
    cyl(0, 0.3, 0, 1.1, 1.1, 0.05, 28, 'trim', { ...C, ...deco });
    cover(6, -4.2, 1.1, 2.4, 1.2);
    cover(0, -4.7, 2.4, 0.8, 1.2);
    glow(8.16, 2.6, -3.2, 0.05, 0.1, 4.4);
    glow(3.4, 3.0, -6.16, 5, 0.1, 0.05);
    // battlements and a broken turret as cover on the roof
    for (const [x, w] of [
      [-7.6, 2.4],
      [-3.2, 2.4]
    ])
      cover(x, -6.75, w, 0.45, 1.05, D);
    for (const [z, w] of [
      [5.6, 2.2],
      [1.4, 2.4]
    ])
      cover(8.75, z, 0.45, w, 1.05, D);
    box(6.1, D, 3.9, 0.7, 3.2, 2.8, 'stone', { b: 0.08, seg: 0.8 });
    cover(4.4, -4.6, 1.3, 1.3, 1.25, D);
    // beacon above the roof hole: landmark and view blocker between the towers
    cyl(0, 6.6, 0, 0.5, 1.5, 1.6, 6, 'dark', C);
    cyl(0, 8.2, 0, 1.5, 1.1, 5, 6, 'dark', C);
    cyl(0, 13.2, 0, 1.2, 0.05, 3.2, 6, 'trim', C);
    for (const y of [8.2, 10.6]) cyl(0, y, 0, 1.68, 1.6, 0.18, 6, 'copper', { ...C, ...deco });
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      glow(Math.sin(a) * 1.22, 8.7, Math.cos(a) * 1.22, 0.12, 3.8, 0.12);
    }
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.5, 6.2, 0.5, 1, 6, 1);
      add(xf(g, 2.35, D + 2.3, 2.1 * s, s > 0 ? Math.PI / 4 : (Math.PI * 3) / 4, -0.62), 'copper');
    }
    // ramp up along the keep
    ramp(-1.3, -8.6, 0, 7.6, -8.6, D, 2.6);
    flat(7.5, 11, -9.95, -7, D);
    flat(9, 11, -7, -6.05, D);
    pillar(10.4, -9.3, 0, D - 0.45, 0.9);
    // ---------- courtyard (east; west is the rotated copy)
    const guard = [17.8, 0];
    cyl(...[guard[0], 0, guard[1]], 1.9, 1.7, 0.7, 6, 'stone');
    cyl(guard[0], 0.7, guard[1], 1.0, 0.55, 5.2, 6, 'dark');
    cyl(guard[0], 5.9, guard[1], 0.75, 0.05, 1.8, 6, 'trim');
    for (const a of [0, 1, 2]) glow(guard[0] + Math.cos(a * 2.09 + 0.5) * 0.82, 1.4, guard[1] + Math.sin(a * 2.09 + 0.5) * 0.82, 0.1, 3.2, 0.1);
    // four low walls frame the obelisk, two tall screens close the corners towards the keep and the rampart
    cover(13.4, 0, 1, 3.4, 1.2);
    cover(22.2, 0, 1, 3.4, 1.2);
    cover(17.8, -4.6, 3.4, 1, 1.2);
    cover(17.8, 4.6, 3.4, 1, 1.2);
    const screen = (x, z, w, d) => {
      box(x, 0, z, w, 3, d, 'stone', { b: 0.08, seg: 0.8 });
      box(x, 2.96, z, w + 0.2, 0.2, d + 0.2, 'copper', { b: 0.04 });
    };
    screen(13.4, -7.2, 0.8, 4.4);
    screen(22.2, 7.2, 0.8, 4.4);
    screen(20.4, -9.0, 4.4, 0.8);
    // ---------- rampart along the outer edge, arcade below
    flat(26.4, 30, -12.2, 9.4, R);
    box(26.38, R - 0.5, -1.4, 0.24, 0.4, 21.6, 'copper', { b: 0.05, ...deco });
    glow(26.24, R - 0.3, -1.4, 0.05, 0.08, 19);
    for (const z of [-9.6, -5.4, -1.2, 3, 7.2]) pillar(26.95, z, 0, R - 0.45, 0.9);
    wall('z', 29.7, -12.2, 9.4, 0, R - 0.35, 0.6);
    for (const z of [-7.5, 0.9]) box(28.6, 0, z, 1.7, R - 0.45, 0.6, 'stone', { b: 0.06 });
    glow(29.36, 2.4, -3.2, 0.05, 0.1, 6);
    glow(29.36, 2.4, 5.2, 0.05, 0.1, 6);
    for (const [z, w] of [
      [-9, 3],
      [-4, 3],
      [1, 3],
      [6, 3]
    ])
      cover(29.75, z, 0.5, w, 1.05, R);
    // on the inner side the cover stands opposite the gaps of the outer one
    for (const z of [-6.5, 3.5]) cover(26.6, z, 0.45, 2.6, 1.0, R);
    box(28.7, R, -1.5, 1.5, 2.6, 0.7, 'stone', { b: 0.07, seg: 0.8 });
    ramp(28.2, 17.6, 0, 28.2, 9.4, R, 2.8);
    // ---------- corner tower, ground room with two gates, terrace level with the rampart and a perch
    wall('z', 20.35, -20.4, -13, 0, R - 0.35, 0.7, [[-18.4, -15.8, 2.7]]);
    wall('x', -20.05, 20.7, 29.4, 0, R - 0.35, 0.7);
    wall('x', -13, 20.7, 29.4, 0, R - 0.35, 0.7, [[23.6, 26.2, 2.7]]);
    wall('z', 29.7, -20.4, -12.2, 0, R - 0.35, 0.6);
    flat(20, 30, -20.4, -12.2, R);
    box(25, R - 0.5, -20.42, 10, 0.4, 0.24, 'copper', { b: 0.05, ...deco });
    box(19.98, R - 0.5, -16.3, 0.24, 0.4, 8.2, 'copper', { b: 0.05, ...deco });
    glow(20.72, 2.7, -14.4, 0.05, 0.1, 2);
    glow(25, 2.5, -19.66, 4, 0.1, 0.05);
    cover(25, -16.9, 1.4, 1.4, 1.2);
    box(26.2, R, -18.4, 3.6, 2.2, 3.4, 'stone', { b: 0.1, seg: 0.8 });
    box(26.2, R + 2.0, -18.4, 3.8, 0.24, 3.6, 'copper', { b: 0.05 });
    cover(20.3, -18.6, 0.5, 2.6, 1.05, R);
    cover(22.6, -20.1, 2.8, 0.5, 1.05, R);
    cover(29.75, -16.2, 0.5, 4, 1.05, R);
    cover(20.3, -14.2, 0.5, 2, 1.05, R);
    cyl(26.2, R + 2.2, -19.6, 0.22, 0.12, 6.5, 8, 'dark');
    glow(26.2, R + 8.7, -19.6, 0.4, 0.5, 0.4);
    // ---------- northern walk: ruined screens between the crevasse and the abyss
    wall('z', 13.6, -22.6, -15.4, 0, 3.6, 0.7, [[-20.4, -17.8, 2.7]]);
    // the bridge is their middle: a wall across from it, cover to the left and right, an opening behind
    wall('x', -17.6, 2.5, 7.5, 0, 3.0, 0.7);
    for (const x of [0.7, 9.3]) cover(x, -20.4, 1.1, 2.6, 1.2);
    box(-3.6, 0, -18.2, 0.7, 3.2, 4.2, 'stone', { b: 0.07, seg: 0.8 });
    cover(17, -19.4, 1.2, 2, 1.2);
    arch(5, -13.5, 1.9, 0, 0, 2.6, 0.34);
    for (const [a, b] of [
      [-28, -19.5],
      [-16.5, -9.5],
      [-6.5, 3.5],
      [6.5, 18]
    ])
      cover((a + b) / 2, -22.7, b - a, 0.5, 1.0);
    cover(29.75, 20.4, 0.5, 4.6, 1.0);
    // ---------- ice garden (north west; the rotated copy is south east)
    for (const [x, z, r, h, a] of [
      [-12.4, -16.6, 1.5, 2.2, 0.2],
      [-13.6, -19.0, 1.2, 1.2, 0.8],
      [-17.6, -15.2, 1.7, 3.1, 0.5],
      [-19.4, -17.4, 1.3, 1.5, 0.1],
      [-18.2, -20.6, 1.6, 3.4, 0.9],
      [-23.4, -14.0, 1.6, 2.4, 0.3],
      [-22.0, -12.4, 1.2, 1.2, 0.7],
      [-24.2, -19.4, 1.5, 1.4, 0.4],
      [-15.2, -12.4, 1.2, 1.3, 0.6],
      [-10.2, -20.8, 1.0, 1.1, 0.2]
    ])
      ice(x, z, r, h, a);
    for (const [x, z, h, rx, rz] of [
      [-19.0, -15.7, 5.4, 0.2, 0.25],
      [-17.4, -21.2, 5.8, -0.15, -0.2]
    ])
      cyl(x, 0, z, 0.62, 0.08, h, 6, 'rock', { rx, rz });
    for (const [x, z] of [
      [-14.9, -16.9],
      [-21.2, -16.2]
    ]) {
      cyl(x, -0.05, z, 0.3, 0.02, 1.0, 6, 'glow', deco);
      cyl(x + 0.4, -0.05, z + 0.2, 0.2, 0.02, 0.6, 6, 'glow', { ...deco, rz: -0.3 });
    }
    // ---------- icicles under every edge, warm lamps at the gates, firs around the fort
    const icicles = (axis, at, a, b, y) => {
      for (let u = a, i = 0; u < b; i++) {
        const h = 0.22 + 0.55 * Math.abs(Math.sin(i * 2.7 + at)) ** 2,
          [x, z] = axis === 'x' ? [u, at] : [at, u];
        // upside down: the thin end hangs
        cyl(x, y - h, z, 0.008, 0.035 + h * 0.05, h, 5, 'rock', { ...deco, seg: 3 });
        u += 0.16 + 0.42 * Math.abs(Math.sin(i * 1.9 + a));
      }
    };
    icicles('z', 9.05, -6.8, 6.8, D - 0.45);
    icicles('x', -7.05, -8.8, -1.6, D - 0.45);
    icicles('z', 26.35, -12, 9.2, R - 0.45);
    icicles('z', 19.95, -20.2, -12.4, R - 0.45);
    icicles('x', -12.15, 20.2, 26.2, R - 0.45);
    icicles('x', 2.55, 2.9, 8.2, D - 0.43);
    for (const [axis, at, u, y, out] of [
      ['z', 9, -0.5, 3, 1],
      ['z', 9, 4.15, 3, 1],
      ['x', -7, -6.5, 3, -1],
      ['x', -7, -1.9, 3, -1],
      ['z', 20, -19.3, 2.75, -1],
      ['x', -12.65, 27.2, 2.75, 1],
      ['z', 29.4, -9.6, 2.6, -1],
      ['x', -6.2, 0, 3.3, 1]
    ])
      sconce(axis, at, u, y, out, 0.8);
    for (const [x, z, h] of [
      [33.4, -21, 12],
      [36.5, -17.5, 15],
      [33, -4.5, 11],
      [37.5, 0.5, 14],
      [32.8, 10.5, 12.5],
      [38, 11, 16],
      [31.5, 26.5, 13],
      [24.5, 28, 15],
      [17.5, 27, 11.5],
      [6.5, 29, 14],
      [-3.5, 27.4, 12],
      [-9.5, 30, 15.5],
      [-22, 27.5, 13]
    ])
      fir(x, -5.4, z, h);
    // ---------- skyline and rock
    arch(12, -27.5, 6.5, 0, -8, 12, 0.7);
    cyl(35, -12, 6, 2.2, 1.2, 30, 6, 'stone');
    cyl(35, 18, 6, 1.6, 0.05, 5, 6, 'copper');
    cyl(36, -12, -13, 1.5, 0.8, 24, 6, 'stone');
    cyl(36, 12, -13, 1.1, 0.05, 4, 6, 'copper');
    for (const [x, z, h] of [
      [33, 15, 13],
      [35.5, 18, 9],
      [-13, -37, 14],
      [-19, -41, 20]
    ])
      cyl(x, -12, z, 2.4, 0.1, h + 12, 6, 'rock', { rz: x > 0 ? -0.12 : 0.06 });
    rock(0, -7.5, 0, 31, 24, 13);
    for (const s of [-1, 1]) {
      rock(16 * s, -7, 18 * s, 17, 19, 9);
      rock(-16 * s, -7, 18 * s, 17, 19, 9);
      rock(23 * s, -7, 0, 12, 19, 15);
    }
    const pads = [];
    for (const s of [1, -1]) {
      pads.push(kit.pad(V(16.4 * s, 0, 10.2 * s), V(2.8 * s, D, 5.3 * s), 2.8));
      pads.push(kit.pad(V(17.2 * s, 0, -15.2 * s), V(24 * s, R, -14.6 * s), 1.8));
    }
    const banners = [];
    for (const b of [
      [9.12, 4, -3, 1.3, 2.8, Math.PI / 2],
      [9.12, 4, 5.4, 1.3, 2.8, Math.PI / 2],
      [-7.6, 4, -7.12, 1.2, 2.6, Math.PI],
      [24.3, 5.7, -16.62, 1.2, 1.9, 0],
      [19.9, 3.2, -14.4, 1.1, 2.2, -Math.PI / 2],
      [26.3, 3.1, 5.1, 1.2, 1.9, -Math.PI / 2]
    ])
      banners.push(b, [-b[0], b[1], -b[2], b[3], b[4], b[5] + Math.PI]);
    return {
      spawns: spawns(
        [
          [22.3, 0, -14.8, Math.PI, 0],
          [28, 0, -10.2, Math.PI, 0],
          [28.2, 0, 5, 0, 0],
          [28, R, -6.4, Math.PI / 2, 0],
          [21.4, 0, 20.4, 0.5, 0],
          [16.8, 0, -21, Math.PI / 2, 0],
          [5, 0, -20, Math.PI, 0],
          [24.6, 0, 8.6, 0.8, 0],
          [-26.8, 0, -21, -2.4, 1],
          [6.4, 0, -1.6, Math.PI / 2, 0],
          [-9, 0, -16.8, Math.PI, 1]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.35, 0),
      zones: [V(12, 0, 12), V(0, 0.33, 0), V(-12, 0, -12)],
      ammo: [V(28.2, 0, -4), V(-28.2, 0, 4), V(-1, 0, -17), V(1, 0, 17)],
      bounds: { x: 30, z: 23 },
      killY: -14,
      center: V(11, 0, 5),
      banners
    };
  }
};
