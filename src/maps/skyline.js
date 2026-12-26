// Skyline: four rooftops in a checkerboard, a hanging platform in the middle, nothing but air in between.
import * as THREE from 'three';
import { V, rng } from '../util.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'skyline',
  name: 'Skyline',
  desc: 'Four rooftops, five crossings and a long way down.',
  players: [3, 8],
  view: [
    [24.7, 9, -18],
    [0, 1.5, 0]
  ],
  podium: [
    [17.5, 2, -12.25],
    [0, 0, 0]
  ],
  steps: { body: 'stone', top: 'copper' },
  theme: {
    sun: [-0.7, 0.34, 0.46],
    sunCol: [3.6, 1.75, 1.15],
    sky: {
      horizon: [1.0, 0.42, 0.32],
      mid: [0.36, 0.22, 0.5],
      zenith: [0.03, 0.07, 0.26],
      ground: [0.22, 0.13, 0.28],
      glow: [1.1, 0.4, 0.28],
      halo: [1.3, 0.6, 0.35],
      cloudLo: [0.3, 0.16, 0.36],
      cloudHi: [1.2, 0.5, 0.62],
      planet: 0,
      stars: 0.9,
      puffs: 0.3
    },
    sea: { lo: [0.13, 0.09, 0.24], hi: [0.72, 0.3, 0.46] },
    fog: { col: [0.42, 0.2, 0.36], density: 0.0034, haze: 0.0032 },
    grade: { lo: [0.94, 0.98, 1.09], hi: [1.04, 0.995, 0.96] },
    lamps: 0.6,
    glowCol: [0.35, 2.6, 4.2],
    bannerCol: [0.08, 0.3, 0.62],
    far: [0.2, 0.12, 0.24],
    drift: [
      ['spark', [0.5, 1.6, 2.6], 0.5],
      ['dust', [1.1, 0.7, 0.9], 1]
    ],
    windowCol: [2.6, 1.7, 0.85],
    land: null,
    tex: { stone: 'concrete', floor: 'asphalt', copper: 'plate', dark: 'cast', trim: 'enamel' },
    metal: { copper: 0.5 },
    pal: {
      stone: [
        [0.6, 0.58, 0.58],
        [0.46, 0.45, 0.48]
      ],
      floor: [
        [0.36, 0.36, 0.4],
        [0.27, 0.27, 0.31]
      ],
      copper: [
        [0.3, 0.33, 0.4],
        [0.22, 0.24, 0.3]
      ],
      dark: [
        [0.13, 0.13, 0.17],
        [0.1, 0.1, 0.14]
      ],
      trim: [
        [0.75, 0.78, 0.85],
        [0.55, 0.58, 0.66]
      ],
      paint: [
        [0.72, 0.16, 0.26],
        [0.35, 0.12, 0.18]
      ],
      paint2: [
        [0.36, 0.39, 0.46],
        [0.28, 0.28, 0.33]
      ],
      wood: [
        [0.46, 0.33, 0.22],
        [0.34, 0.25, 0.18]
      ],
      facade: [
        [0.16, 0.16, 0.23],
        [0.16, 0.16, 0.23]
      ],
      leaf: [
        [0.1, 0.24, 0.12],
        [0.2, 0.32, 0.14]
      ],
      rock: [
        [0.3, 0.28, 0.34],
        [0.2, 0.2, 0.26]
      ]
    },
    albedo: {
      stone: [1.05, 0.95, 1.1],
      floor: [0.75, 0.7, 0.85],
      copper: [0.7, 0.72, 0.85],
      dark: [0.4, 0.4, 0.5],
      facade: [0.4, 0.35, 0.5],
      paint2: [0.8, 0.8, 0.95]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit,
      { flat, cover, wall, railing, sconce, creeper, rope } = parts(kit, { slab: { b: 0.06, seg: 1 } }),
      C = { sym: false },
      deco = { solid: false };
    /** tower body with a roof slab and a bright cornice */
    const tower = (x0, x1, z0, z1) => {
      flat(x0, x1, z0, z1, 0, 0.8, 'floor', { seg: 1.05 });
      flat(x0 + 0.25, x1 - 0.25, z0 + 0.25, z1 - 0.25, -0.8, 46, 'facade', { seg: 8 });
      for (const z of [z0, z1]) box((x0 + x1) / 2, -0.75, z, x1 - x0 + 0.3, 0.5, 0.3, 'stone', { b: 0.05, seg: 2 });
      for (const x of [x0, x1]) box(x, -0.75, (z0 + z1) / 2, 0.3, 0.5, z1 - z0 + 0.3, 'stone', { b: 0.05, seg: 2 });
    };
    /** air handling unit */
    const unit = (x, z, w = 2.6, d = 1.7, h = 1.5, y = 0) => {
      box(x, y, z, w, h, d, 'paint2', { b: 0.06, seg: 1 });
      box(x, y + h - 0.1, z, w + 0.12, 0.14, d + 0.12, 'dark', { b: 0.03, seg: 2 });
      for (const s of w > 2 ? [-0.6, 0.6] : [0]) cyl(x + s, y + h + 0.03, z, 0.42, 0.42, 0.1, 16, 'trim', deco);
    };
    // ---------- west tower (rotated copy: east tower)
    tower(-26, -4, -18, 2);
    tower(8, 23, -19, -7);
    // penthouse: three doors, inner wall, walkable roof with stairs
    wall('x', -3, -20, -11, 0, 3.4, 0.5, [[-17, -14.4, 2.6]]);
    wall('z', -11, -11.2, -2.8, 0, 3.4, 0.5, [[-8.4, -5.8, 2.6]]);
    wall('x', -11, -20, -11, 0, 3.4, 0.5, [[-14.4, -11.8, 2.6]]);
    wall('z', -20, -11.2, -2.8, 0, 3.4, 0.5);
    flat(-20.4, -10.6, -11.4, -2.6, 3.7, 0.42, 'stone');
    wall('z', -15.6, -9, -5, 0, 3.4, 0.4);
    // reception desk across from the door, behind the inner wall a sofa, a low table and a shelf on one axis
    cover(-13.4, -7.1, 0.8, 2.4, 1.1);
    const lounge = (x, y, w, h, d, m, o) => box(x, y, -7, w, h, d, m, { b: 0.04, seg: 1.4, ...o });
    lounge(-17.7, 0, 3.4, 0.02, 3.4, 'paint', { ...deco, b: 0 });
    lounge(-16.3, 0.06, 0.9, 0.36, 2.6, 'cloth');
    lounge(-15.98, 0.4, 0.26, 0.5, 2.6, 'cloth');
    for (const s of [-1, 1]) box(-16.3, 0.06, -7 + s * 1.4, 0.9, 0.58, 0.22, 'cloth', { b: 0.04, seg: 1.6 });
    lounge(-17.7, 0.34, 0.8, 0.08, 1.5, 'wood', { b: 0.02 });
    for (const s of [-1, 1]) box(-17.7, 0, -7 + s * 0.55, 0.6, 0.35, 0.08, 'dark', { b: 0.02, seg: 2 });
    lounge(-19.5, 0, 0.45, 0.8, 3, 'wood');
    lounge(-19.72, 1.2, 0.06, 1.2, 2.1, 'dark', deco);
    for (const y of [1.08, 2.46]) glow(-19.72, y, -7, 0.05, 0.05, 2.1, { mat: 'lamp' });
    glow(-15.6, 3.1, -4, 6, 0.08, 0.1);
    glow(-15.6, 3.1, -10, 6, 0.08, 0.1);
    glow(-10.72, 2.95, -7.1, 0.06, 0.1, 3);
    glow(-15.7, 2.95, -2.72, 3, 0.1, 0.06);
    ramp(-21.7, -0.6, 0, -21.7, -8.2, 3.7, 2.1);
    flat(-22.8, -20.2, -10.6, -8.2, 3.7, 0.4, 'stone');
    railing('x', -2.75, -20.2, -16.6, 3.7);
    railing('x', -2.75, -14, -10.8, 3.7);
    railing('z', -10.75, -11.2, -8, 3.7);
    unit(-15.6, -7, 3.2, 2, 1.3, 3.7);
    box(-18.6, 3.7, -7, 0.5, 2.2, 3, 'stone', { b: 0.05 });
    // plant row on one line, water tank in the corner, billboard on the north edge
    for (const z of [-15.2, -11.2, -7.2, -3.2]) unit(-7.4, z, 1.7, 2.6);
    cyl(-23.6, 1.9, -15.4, 1.7, 1.7, 3.4, 14, 'paint');
    cyl(-23.6, 5.3, -15.4, 1.8, 0.1, 0.9, 14, 'dark');
    for (const a of [0, 1, 2, 3]) box(-23.6 + (a & 1 ? 1.05 : -1.05), 0, -15.4 + (a & 2 ? 1.05 : -1.05), 0.2, 2, 0.2, 'dark', { b: 0.02, seg: 3 });
    for (const x of [-18.6, -15, -11.4]) box(x, 0, -17.4, 0.22, 3.2, 0.22, 'dark', { b: 0.02, seg: 3 });
    box(-15, 2.9, -17.4, 9, 4.6, 0.35, 'dark', { b: 0.05, seg: 1.5 });
    box(-15, 3.2, -17.2, 8.4, 4, 0.1, 'paint', { ...deco, b: 0.02, seg: 1.5 });
    glow(-15, 7.62, -17.3, 9, 0.1, 0.12);
    glow(-15, 2.8, -17.3, 9, 0.1, 0.12);
    // the picture on it: a neon sun over a skyline of bars
    {
      const g = new THREE.TorusGeometry(1.15, 0.09, 8, 40);
      add(xf(g, -16.6, 5.4, -17.08), 'lamp', deco);
      for (const [i, w] of [0.55, 1.35, 1.75].entries()) box(-16.6, 5.0 + i * 0.34, -17.1, w, 0.1, 0.06, 'lamp', { ...deco, b: 0 });
    }
    for (const [i, h] of [0.9, 1.7, 1.2, 2.3, 1.5, 2.8, 1.9, 1.1].entries()) glow(-14.7 + i * 0.5, 3.55, -17.1, 0.28, h, 0.06);
    glow(-15, 3.4, -17.1, 7.9, 0.06, 0.06);
    // parapets with gaps where the crossings start
    for (const [a, b] of [
      [-25.7, -21.5],
      [-9.5, -4.5]
    ])
      cover((a + b) / 2, -17.7, b - a, 0.5, 0.95);
    cover(-25.7, -8, 0.5, 19, 0.95);
    wall('z', -4.3, -10.4, -4.6, 0, 2.8, 0.4);
    glow(-4.07, 2.5, -7.5, 0.05, 0.1, 4.6);
    for (const s of [-1, 1]) cover(-18 + s * 4.8, 1.7, 5.4, 0.5, 0.95);
    // ---------- north east tower: landing pad, stairhead, rotated copy south west
    cyl(15.5, 0, -13, 5.7, 4.2, 0.75, 32, 'copper');
    {
      const g = new THREE.TorusGeometry(3.7, 0.05, 6, 56);
      add(xf(g, 15.5, 0.77, -13, 0, Math.PI / 2), 'glow', deco);
    }
    for (const s of [-1, 1]) box(15.5 + s * 0.8, 0.74, -13, 0.3, 0.03, 2.4, 'trim', { ...deco, b: 0.005, seg: 3 });
    box(15.5, 0.74, -13, 1.4, 0.03, 0.3, 'trim', { ...deco, b: 0.005, seg: 3 });
    box(21.3, 0, -17.2, 2.6, 2.9, 2.8, 'stone', { b: 0.06, seg: 1 });
    box(21.3, 2.8, -17.2, 2.9, 0.2, 3.1, 'dark', { b: 0.04, seg: 2 });
    box(21.3, 0, -15.78, 1.3, 2.2, 0.1, 'dark', { ...deco, b: 0.02 });
    glow(21.3, 2.4, -15.74, 1.2, 0.1, 0.08);
    unit(9.7, -17.4, 2.4, 1.7);
    cover(22.7, -11, 0.5, 7, 0.95);
    cover(15.6, -18.7, 6, 0.5, 0.95);
    cover(8.3, -9, 0.5, 3, 0.95);
    wall('x', -7.3, 8.6, 14.8, 0, 2.8, 0.4);
    glow(11.7, 2.5, -7.07, 5, 0.1, 0.05);
    // ---------- crossings: covered bridge, scaffold, hanging platform
    flat(-4.2, 8.2, -14.8, -11.2, 0, 0.4, 'copper');
    flat(-4.4, 8.4, -14.9, -11.1, 3.3, 0.3, 'paint2', { b: 0.04 });
    for (const x of [-3.7, 0, 4, 7.7]) for (const z of [-14.7, -11.3]) box(x, -0.1, z, 0.22, 3.2, 0.22, 'dark', { b: 0.02, seg: 3 });
    railing('x', -14.7, -3.6, 7.6, 0);
    railing('x', -11.3, -3.6, 7.6, 0);
    glow(2, 2.92, -13, 9, 0.06, 0.16);
    box(2, 0, -13.9, 0.5, 3, 1.6, 'paint2', { b: 0.04 });
    flat(16.6, 19.4, -7.2, -1.8, 0.02, 0.22, 'wood', { b: 0.03 });
    railing('z', 16.7, -6.8, -2.2, 0.02);
    railing('z', 19.3, -6.8, -2.2, 0.02);
    flat(-3.3, 3.3, -3.3, 3.3, 0, 0.5, 'copper', { ...C, seg: 0.8 });
    flat(-4.3, -3, -1.3, 1.3, 0.03, 0.16, 'wood', { b: 0.02 });
    box(3.2, -0.35, 0, 0.25, 0.5, 6.8, 'trim', { b: 0.03, seg: 2 });
    box(0, -0.35, 3.2, 6.8, 0.5, 0.25, 'trim', { b: 0.03, seg: 2 });
    box(2.2, 0, -2.3, 1.7, 2.7, 1.5, 'paint', { b: 0.06, seg: 0.9 });
    box(2.2, 1.4, -1.53, 1.2, 0.8, 0.05, 'dark', { ...deco, b: 0.01 });
    box(2.2, 2.65, -2.3, 1.9, 0.14, 1.7, 'dark', { b: 0.03, seg: 2 });
    for (const s of [-1, 1]) {
      const g = new THREE.CylinderGeometry(0.045, 0.045, 15.6, 6);
      g.deleteAttribute('uv');
      add(xf(g, 1.55, 7.6, 1.55 * s, s > 0 ? Math.PI / 4 : (Math.PI * 3) / 4, -0.285), 'dark', deco);
    }
    // crane that carries the platform
    box(0, -46, -27, 1.8, 62, 1.8, 'trim', { ...C, ...deco, b: 0.05, seg: 5 });
    box(0, 15.2, -10, 1.2, 1.3, 48, 'trim', { ...C, ...deco, b: 0.05, seg: 5 });
    box(0, 14.2, -30.5, 2.6, 2.4, 3, 'dark', { ...C, ...deco, b: 0.06, seg: 3 });
    glow(0, 16.5, 13.6, 0.3, 0.3, 0.3, C);
    // ---------- the city: tall blocks standing in the clouds
    const r = rng(33);
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 6.283 + r() * 0.1,
        R = 62 + r() * 110,
        w = 12 + r() * 16,
        d = 12 + r() * 16,
        top = -14 + r() * 26 + (R > 100 ? r() * 34 : 0),
        x = Math.cos(a) * R,
        z = Math.sin(a) * R;
      box(x, -80, z, w, 80 + top, d, 'facade', { ...C, ...deco, b: 0.1, seg: 60 });
      if (r() > 0.5) box(x, top, z, w * 0.55, 5 + r() * 9, d * 0.55, 'facade', { ...C, ...deco, b: 0.1, seg: 60 });
      if (r() > 0.72) glow(x, top + 1, z, 0.4, 14, 0.4, C);
      // ledges and a machine house, so that no tower ends like a box
      const o = { ...C, ...deco, b: 0, seg: 60 };
      box(x, top - 0.6, z, w + 0.8, 0.9, d + 0.8, 'stone', o);
      if (i % 3 === 0) box(x, top - 13, z, w + 0.6, 0.7, d + 0.6, 'stone', o);
      if (i % 4 === 1) {
        box(x + w * 0.22, top, z - d * 0.2, 0.5, 16, 0.5, 'dark', o);
        box(x + w * 0.22, top + 16, z - d * 0.2, 0.8, 0.8, 0.8, 'lamp', o);
      }
    }
    // the tallest tower of the city, in steps up to a lit crown
    {
      const [x, z] = [72, -58],
        o = { ...C, ...deco, b: 0, seg: 60 };
      for (const [i, [w, y0, y1]] of [
        [24, -80, 30],
        [18, 30, 50],
        [12, 50, 66],
        [6, 66, 76]
      ].entries()) {
        box(x, y0, z, w, y1 - y0, w, 'facade', { ...o, ry: 0.4 });
        box(x, y1 - 0.8, z, w + 1, 1, w + 1, 'stone', { ...o, ry: 0.4 });
        glow(x, y1 + 0.2, z, w + 1.1, 0.35, w + 1.1, { ...C, ry: 0.4, mat: i % 2 ? 'glow' : 'lamp' });
      }
      cyl(x, 76, z, 1.4, 0.1, 26, 6, 'trim', o);
      glow(x, 101, z, 1.2, 1.2, 1.2, C);
    }
    // evening lights over the roofs, hung on masts, lamps at the doors, green on the walls
    const mast = (x, y, z, top) => cyl(x, y, z, 0.07, 0.05, top - y, 8, 'dark');
    mast(-4.3, 2.75, -10.2, 9.2);
    mast(13, 0.9, -18.7, 9.4);
    const bulbs = (a, b, sag, n) =>
      rope(a, b, sag, {
        n,
        hang: (x, y, z) => {
          cyl(x, y - 0.12, z, 0.05, 0.05, 0.12, 6, 'dark', deco);
          cyl(x, y - 0.3, z, 0.07, 0.1, 0.18, 8, 'lamp', deco);
        }
      });
    bulbs([-10.6, 7.7, -17.4], [-4.3, 9.1, -10.2], 0.5, 9);
    bulbs([-4.3, 9.1, -10.2], [13, 9.3, -18.7], 1.2, 18);
    for (const [axis, at, u, y, out] of [
      ['z', -10.75, -8.9, 2.55, 1],
      ['x', -11.25, -13.1, 2.85, -1],
      ['z', -4.5, -7.5, 2.4, -1],
      ['x', -7.5, 11.7, 2.4, -1]
    ])
      sconce(axis, at, u, y, out, 1);
    for (const [x, y, z, nx, nz, d] of [
      [-20.25, 3.4, -4, -1, 0, 1.6],
      [-10.72, 3.4, -3.6, 1, 0, 1.4],
      [-18, 3.4, -11.28, 0, -1, 1.7],
      [-4.05, 2.75, -5.4, 1, 0, 1.3],
      [13.8, 2.75, -7.05, 0, 1, 1.4],
      [19.95, 2.8, -16.6, -1, 0, 1.4]
    ])
      creeper(x, y, z, nx, nz, d);
    const pads = [kit.pad(V(9.8, 0, -8.6), V(-12.4, 3.7, -4.6), 2.4), kit.pad(V(-9.8, 0, 8.6), V(12.4, 3.7, 4.6), 2.4)];
    return {
      spawns: spawns(
        [
          [-24, 0, -11, -Math.PI / 2, 1],
          [-17.4, 0, -9.7, Math.PI, 1],
          [-13.4, 0, -14.4, -Math.PI / 2, 1],
          [-5.6, 0, -1.4, -Math.PI / 2, 1],
          [-24, 0, 0, -Math.PI / 2, 1],
          [21.4, 0, -12, Math.PI / 2, 0],
          [9.6, 0, -15.6, Math.PI / 2, 0],
          [-5.4, 0, -16.4, -Math.PI / 2, 1]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      zones: [V(15.5, 0.75, -13), V(0, 0, 0), V(-15.5, 0.75, 13)],
      ammo: [V(-13.4, 0, -9.7), V(13.4, 0, 9.7), V(20.6, 0, -9), V(-20.6, 0, 9)],
      bounds: { x: 26, z: 19 },
      killY: -16,
      center: V(-9.4, 0, -1.4),
      banners: [
        [-10.68, 3.0, -10, 0.9, 2, Math.PI / 2],
        [10.68, 3.0, 10, 0.9, 2, -Math.PI / 2]
      ]
    };
  }
};
