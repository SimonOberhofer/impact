// Overgrowth: stepped pyramid in the jungle. King of the hill on top, a tunnel through the core, a stream on both sides.
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'overgrowth',
  name: 'Overgrowth',
  desc: 'Jungle pyramid. Take the top or cut through the core.',
  players: [2, 8],
  view: [
    [2, 9.5, -26],
    [-9, 1, -7.5]
  ],
  podium: [
    [-1, 3, -19],
    [-3.34, 2.3, -9.28]
  ],
  steps: { body: 'stone', top: 'dark' },
  theme: {
    sun: [0.5, 0.66, -0.4],
    sunCol: [3.1, 2.45, 1.4],
    sky: {
      horizon: [0.6, 0.72, 0.62],
      mid: [0.24, 0.5, 0.52],
      zenith: [0.05, 0.22, 0.36],
      ground: [0.26, 0.31, 0.25],
      glow: [1.0, 0.92, 0.66],
      halo: [0.9, 0.8, 0.4],
      cloudLo: [0.5, 0.62, 0.56],
      cloudHi: [1.25, 1.3, 1.05],
      planet: 0.55,
      stars: 0,
      puffs: 0.55
    },
    sea: { lo: [0.3, 0.44, 0.38], hi: [0.92, 1.0, 0.82] },
    fog: { col: [0.42, 0.56, 0.48], density: 0.0045, haze: 0.0055, shafts: 0.007 },
    grade: { lo: [0.94, 1.02, 0.98], hi: [1.04, 1.01, 0.93] },
    glowCol: [0.5, 3.2, 2.6],
    bannerCol: [0.62, 0.3, 0.04],
    land: 'mountains',
    far: [0.24, 0.34, 0.24],
    drift: [
      ['pollen', [1.5, 1.7, 0.6], 1.3],
      ['leaf', [0.28, 0.4, 0.08], 1]
    ],
    tex: { stone: 'brick', floor: 'grass', copper: 'brick', dark: 'pavers', trim: 'enamel', wood: 'bark' },
    metal: { copper: 0, dark: 0 },
    pal: {
      stone: [
        [0.52, 0.49, 0.42],
        [0.3, 0.34, 0.2]
      ],
      floor: [
        [0.22, 0.3, 0.1],
        [0.34, 0.32, 0.17]
      ],
      copper: [
        [0.42, 0.38, 0.31],
        [0.16, 0.28, 0.1]
      ],
      dark: [
        [0.3, 0.3, 0.25],
        [0.18, 0.26, 0.13]
      ],
      trim: [
        [0.85, 0.66, 0.28],
        [0.6, 0.46, 0.2]
      ],
      wood: [
        [0.36, 0.25, 0.16],
        [0.24, 0.26, 0.12]
      ],
      leaf: [
        [0.1, 0.28, 0.08],
        [0.27, 0.42, 0.1]
      ],
      rock: [
        [0.36, 0.34, 0.28],
        [0.18, 0.28, 0.12]
      ],
      water: [
        [0.03, 0.2, 0.19],
        [0.06, 0.26, 0.22]
      ]
    },
    albedo: {
      stone: [0.95, 0.95, 0.75],
      floor: [0.45, 0.58, 0.28],
      copper: [0.85, 0.85, 0.65],
      dark: [0.6, 0.62, 0.48],
      leaf: [0.3, 0.5, 0.15],
      wood: [0.5, 0.38, 0.25]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, fall } = kit,
      { flat, cover, wall, rock, pool, tree, bush, arch, creeper, paint } = parts(kit, { slab: { b: 0.08, seg: 1 } }),
      C = { sym: false },
      deco = { solid: false };
    /** whole: with a capital on top, the others are broken off */
    const column = (x, z, h, y = 0, whole = h > 3) => {
      cyl(x, y, z, 0.55, 0.48, h, 10, 'stone');
      box(x, y - 0.02, z, 1.4, 0.3, 1.4, 'copper', { b: 0.06, seg: 2, ...deco });
      if (whole) box(x, y + h, z, 1.4, 0.35, 1.4, 'copper', { b: 0.06, seg: 2 });
    };
    // ---------- ground, with a stream cut into each long side
    flat(-24, 24, -11, 11, 0, 2, 'floor', { ...C, seg: 1.1 });
    flat(-24, 24, -20.5, -14, 0, 2, 'floor', { seg: 1.1 });
    pool(-26.2, 24.1, -14, -11, { bank: 0.95, banks: ['z0', 'z1'] });
    fall(24.16, -9, -12.5, 0.1, 8.92, 2.7);
    for (const u of [-21.5, -18, -6.6, -1.2, 4.4, 10, 15.6, 21.2])
      for (const z of [-14.05, -10.95]) box(u, -0.3, z, 2.6, 0.38, 0.5, 'copper', { b: 0.05, seg: 2, ...deco });
    // an old bridge of three slabs between kerbs, level with the lawn, carries the zone across
    for (const x of [-13.39, -12, -10.61]) box(x, -0.3, -12.5, 1.37, 0.31, 4.1, 'dark', { b: 0.05, seg: 1 });
    box(-12, -0.7, -12.5, 4.3, 0.42, 3.6, 'copper', { b: 0.04, seg: 2 });
    for (const x of [-14.25, -9.75]) box(x, -0.42, -12.5, 0.36, 0.62, 4.5, 'copper', { b: 0.06, seg: 1 });
    // the spring: a cliff at the end of the stream with a waterfall, out of reach of everybody
    const cliff = (x, z, w, d, h, ry = 0, m = 'rock') => box(x, -3, z, w, h + 3, d, m, { ry, b: 0.35, seg: 1.3 });
    cliff(-28.6, -12.5, 4.6, 3.6, 7.6);
    cliff(-28.2, -16.2, 5, 4.6, 9.4, 0.12);
    cliff(-28.4, -8.6, 5, 4.6, 8.6, -0.1);
    cliff(-31.6, -12.6, 4, 9, 11, 0.06);
    cliff(-25.2, -15.4, 2.4, 2.6, 3.4, 0.3);
    cliff(-25.1, -9.6, 2.2, 2.4, 2.8, -0.35);
    fall(-26.24, -0.6, -12.5, 0.14, 8.3, 2.5);
    fall(-26.6, 7.55, -12.5, 0.9, 0.12, 2.5);
    for (const [x, y, z, r] of [
      [-28, 9.2, -16, 1.9],
      [-27.6, 8.3, -8.8, 1.7],
      [-25.2, 3.2, -15.6, 0.9],
      [-25, 2.6, -9.4, 0.8]
    ])
      bush(x, y, z, r);
    creeper(-25.72, 9.1, -15.8, 1, 0, 4.4);
    creeper(-25.9, 8.3, -9.2, 1, 0, 3.8);
    // ---------- pyramid: three tiers of 1.6 m, tunnel along z through the core
    for (const [x1, z1, y0, y1] of [
      [11, 7.6, 0, 1.55],
      [7.5, 5.2, 1.55, 3.2]
    ]) {
      flat(1.6, x1, -z1, z1, y1, y1 - y0, 'stone', { b: 0.1 });
      box((1.6 + x1) / 2, y1 - 0.32, -z1 - 0.02, x1 - 1.66, 0.22, 0.16, 'copper', { b: 0.04, seg: 2, ...deco });
      box((1.6 + x1) / 2, y1 - 0.32, z1 + 0.02, x1 - 1.66, 0.22, 0.16, 'copper', { b: 0.04, seg: 2, ...deco });
      box(x1 + 0.02, y1 - 0.32, 0, 0.16, 0.22, z1 * 2, 'copper', { b: 0.04, seg: 2, ...deco });
    }
    flat(-1.62, 1.62, -5.2, 5.2, 3.2, 0.45, 'stone', { ...C, b: 0.05 });
    flat(-4.2, 4.2, -3.1, 3.1, 4.8, 1.6, 'stone', { ...C, b: 0.1 });
    box(0, 4.48, -3.12, 8.3, 0.22, 0.16, 'copper', { b: 0.04, seg: 2, ...deco });
    box(4.22, 4.48, 0, 0.16, 0.22, 6.2, 'copper', { b: 0.04, seg: 2, ...deco });
    ramp(15.4, 0, 0, 11, 0, 1.55, 3, 'stone', { filled: true });
    ramp(10.7, 0, 1.55, 7.5, 0, 3.2, 3, 'stone', { filled: true });
    ramp(7.3, 0, 3.2, 4.2, 0, 4.8, 3, 'stone', { filled: true });
    for (const s of [-1, 1]) {
      glow(1.56, 1.7, s * 2.6, 0.05, 0.1, 3.4);
      box(1.72, 0, s * 7.5, 0.7, 2.6, 0.7, 'copper', { b: 0.06, seg: 1 });
    }
    // shrine on top: four columns, roof, stele in the middle
    for (const z of [-2.4, 2.4]) column(3.3, z, 2.9, 4.8, true);
    flat(-4.1, 4.1, -3.1, 3.1, 8.4, 0.4, 'stone', { ...C, seg: 1.4 });
    box(0, 8.4, 0, 4.2, 0.7, 3.2, 'copper', { ...C, b: 0.1, seg: 1.4 });
    box(0, 4.8, 0, 1.5, 2.6, 0.7, 'dark', { ...C, b: 0.08, seg: 0.8 });
    glow(0, 5.3, -0.37, 0.5, 1.5, 0.05);
    // tier cover sits on the corners of each step
    cover(9.6, -6.2, 1.5, 1.5, 1.1, 1.55);
    cover(9.6, 6.2, 1.5, 1.5, 1.1, 1.55);
    cover(6.5, -4.2, 1.2, 1.2, 1.05, 3.2);
    cover(6.5, 4.2, 1.2, 1.2, 1.05, 3.2);
    // ---------- broken colonnade between pyramid and stream
    column(4.4, -9.4, 4.2);
    column(8.2, -9.4, 2.1);
    column(12, -9.4, 3.6);
    cyl(-4.6, 0.5, -9.4, 0.5, 0.5, 3.4, 10, 'stone', { rz: Math.PI / 2, ry: 0 });
    // ---------- ruined chapel (north east): three doors, half a roof
    wall('z', 14.4, -9.27, -3.33, 0, 3.7, 0.7, [[-7.6, -5, 2.7]]);
    wall('x', -3, 14.05, 21.35, 0, 3.7, 0.7, [[16.4, 19, 2.7]]);
    wall('z', 21, -9.27, -3.33, 0, 3.7, 0.7);
    wall('x', -9.6, 14.05, 21.35, 0, 3.7, 0.7, [[16.4, 19, 2.7]]);
    flat(17.6, 21.4, -10, -2.6, 4.0, 0.42, 'copper', { b: 0.06 });
    cover(19.2, -6.3, 1.2, 2.2, 1.15); // the altar, across from the west door
    glow(20.6, 2.4, -6.3, 0.05, 0.12, 2.6);
    // ---------- old tree with roots (south east; rotated copy north west)
    tree(17.6, 8.4, 9.5, 1.3, 5.2);
    for (const [x, z, ry] of [
      [15.2, 9.3, 0.35],
      [19.6, 6.9, 0.7]
    ])
      box(x, -0.2, z, 2.6, 0.95, 0.6, 'wood', { ry, b: 0.2, seg: 0.7 });
    wall('z', 12.2, 3.6, 10.6, 0, 3.2, 0.7, [[5.4, 8, 2.6]]);
    // ---------- far bank: watch terrace with steps, second tree, low walls at the edge
    flat(-3, 7, -20, -16.6, 2.3, 2.3, 'stone', { b: 0.1 });
    ramp(-8.4, -18.4, 0, -3, -18.4, 2.3, 2.8, 'stone', { filled: true });
    cover(5.8, -18.3, 0.6, 2.6, 1.05, 2.3);
    cover(2, -16.85, 3, 0.5, 0.95, 2.3);
    tree(13.6, -17.6, 10.5, 1.1, 4.8);
    wall('z', 18.6, -20.3, -14.4, 0, 3.2, 0.7, [[-18.6, -16, 2.6]]);
    wall('z', -12.6, -20.3, -14.2, 0, 3.2, 0.7, [[-17.4, -14.8, 2.6]]);
    for (const [a, b] of [
      [-23, -14],
      [8, 18]
    ])
      cover((a + b) / 2, -20.2, b - a, 0.6, 0.9);
    for (const z of [-5.6, 5.6]) cover(23.6, z, 0.6, 6.4, 0.9); // open in the middle, where the steps of the pyramid point to
    for (const [x, z, r] of [
      // in the corners of the walls and at the feet of the trees, where nobody treads
      [22.8, -19.2, 1.1],
      [15.2, -18.6, 0.7],
      [-22.8, -18.8, 1.1],
      [22.7, 9.9, 1.1],
      [13.2, 10.1, 0.7],
      [-11.4, -19.5, 0.8],
      [22.7, -9.8, 0.8]
    ])
      bush(x, 0, z, r);
    // creepers over the ruins, all of them flat on the masonry
    creeper(14.0, 3.7, -8.6, -1, 0, 2.4);
    creeper(19.9, 3.75, -2.6, 0, 1, 1.5);
    creeper(12.58, 3.2, 4.3, 1, 0, 1.6);
    creeper(18.98, 3.2, -15.2, 1, 0, 1.9);
    creeper(-12.98, 3.2, -19.2, -1, 0, 1.8);
    creeper(2.6, 8.35, -3.14, 0, -1, 1.4);
    creeper(-4.14, 8.35, -1, -1, 0, 1.9);
    creeper(9.4, 1.55, -7.66, 0, -1, 1.1);
    creeper(6.9, 3.2, 5.26, 0, 1, 1.2);
    creeper(4.6, 2.3, -16.56, 0, 1, 1.5);
    // golden signs in the stone of the pyramid and a golden edge on the shrine
    for (const s of [-1, 1]) {
      paint(s * 3 - 0.5, s * 3 + 0.5, 0.5, 0.58, -7.64, -7.6, 'trim');
      paint(s * 3 - 0.3, s * 3 + 0.3, 0.7, 0.78, -7.64, -7.6, 'trim');
      paint(s * 3 - 0.1, s * 3 + 0.1, 0.9, 1.05, -7.64, -7.6, 'trim');
    }
    box(0, 8.32, -3.13, 8.3, 0.12, 0.1, 'trim', { ...deco, b: 0.02, seg: 2 });
    box(4.13, 8.32, 0, 0.1, 0.12, 6.3, 'trim', { ...deco, b: 0.02, seg: 2 });
    cyl(0, 9.1, 0, 0.9, 0.05, 1.5, 4, 'trim', { ...C, ry: Math.PI / 4 });
    // ---------- cliffs and jungle around the island
    rock(0, -9, 0, 27, 24, 21);
    for (const s of [-1, 1]) {
      rock(17 * s, -8, 13 * s, 13, 20, 12);
      rock(-17 * s, -8, 13 * s, 13, 20, 12);
    }
    for (const [x, z, h, y] of [
      [33, -16, 13, -6],
      [34, 5, 15, -8],
      [29, 20, 14, -9],
      [6, -31, 14, -9],
      [-16, -30, 15, -8]
    ]) {
      cyl(x, y - 3, z, 1.6, 0.9, h + 3, 8, 'wood', deco);
      rock(x, y - 6, z, 6, 12, 6);
      rock(-x, y - 6, -z, 6, 12, 6);
      for (let i = 0; i < 3; i++) bush(x + Math.cos(i * 2.1) * 3, y + h - 1 + i * 0.8, z + Math.sin(i * 2.1) * 3, 4.6);
    }
    arch(28.6, -5, 5, Math.PI / 2, -6, 9, 0.7);
    const pads = [kit.pad(V(21.6, 0, 3.2), V(6.2, 3.2, 2.4), 2.4), kit.pad(V(-21.6, 0, -3.2), V(-6.2, 3.2, -2.4), 2.4)];
    return {
      spawns: spawns(
        [
          [16, 0, -8, Math.PI / 2, 0],
          [22.3, 0, -9, Math.PI, 0],
          [21.4, 0, -17.6, Math.PI / 2, 0],
          [9.6, 0, -18, Math.PI / 2, 0],
          [-10.6, 0, -16, -Math.PI / 2, 1],
          [-17, 0, -17.6, Math.PI, 1],
          [14.6, 0, 6, Math.PI / 2, 0],
          [21, 0, 10, Math.PI / 2, 0],
          [2.6, 0, -15.6, Math.PI, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      zones: [V(12, 0, 12), V(0, 0, 0), V(-12, 0, -12)],
      ammo: [V(17.2, 0, -5), V(-17.2, 0, 5), V(4, 2.3, -18.4), V(-4, 2.3, 18.4)],
      bounds: { x: 24, z: 20 },
      killY: -14,
      center: V(12.6, 0, -1),
      banners: [
        [3.3, 7.4, -3.02, 0.9, 1.9, Math.PI],
        [-3.3, 7.4, 3.02, 0.9, 1.9, 0]
      ]
    };
  }
};
