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
  theme: {
    sun: [-0.7, 0.34, 0.46],
    sunCol: [2.9, 1.35, 1.35],
    sky: {
      horizon: [0.95, 0.34, 0.42],
      mid: [0.34, 0.2, 0.46],
      zenith: [0.05, 0.06, 0.2],
      ground: [0.22, 0.13, 0.28],
      glow: [1.0, 0.28, 0.42],
      halo: [1.2, 0.42, 0.5],
      cloudLo: [0.3, 0.16, 0.36],
      cloudHi: [1.2, 0.5, 0.62],
      planet: 0,
      stars: 0.9
    },
    sea: { lo: [0.13, 0.09, 0.24], hi: [0.72, 0.3, 0.46] },
    fog: { col: [0.46, 0.2, 0.36], density: 0.0042 },
    lamps: 0.6,
    glowCol: [0.35, 2.6, 4.2],
    bannerCol: [0.08, 0.3, 0.62],
    far: [0.2, 0.12, 0.24],
    ember: [0.4, 0.9, 1.4],
    windowCol: [2.6, 1.7, 0.85],
    islands: false,
    tex: { stone: 'concrete', floor: 'asphalt', copper: 'plate', dark: 'cast', trim: 'smooth' },
    metal: { copper: 0.5 },
    pal: {
      stone: [
        [0.5, 0.49, 0.54],
        [0.38, 0.37, 0.43]
      ],
      floor: [
        [0.31, 0.31, 0.36],
        [0.23, 0.23, 0.28]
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
      { cover, wall, railing } = parts(kit),
      C = { sym: false },
      deco = { solid: false };
    const flat = (x0, x1, z0, z1, top, th, m, o = {}) =>
      box((x0 + x1) / 2, top - th, (z0 + z1) / 2, x1 - x0, th, z1 - z0, m, { b: 0.06, seg: 1, ...o });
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
    cover(-13.2, -4.6, 2.2, 0.8, 1.1);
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
    for (const z of [-15.2, -11.2, -7.2]) unit(-7.4, z, 1.7, 2.6);
    unit(-7.4, -1.6, 1.7, 2.6);
    cyl(-23.6, 1.9, -15.4, 1.7, 1.7, 3.4, 14, 'paint');
    cyl(-23.6, 5.3, -15.4, 1.8, 0.1, 0.9, 14, 'dark');
    for (const a of [0, 1, 2, 3]) box(-23.6 + (a & 1 ? 1.05 : -1.05), 0, -15.4 + (a & 2 ? 1.05 : -1.05), 0.2, 2, 0.2, 'dark', { b: 0.02, seg: 3 });
    for (const x of [-18.6, -15, -11.4]) box(x, 0, -17.4, 0.22, 3.2, 0.22, 'dark', { b: 0.02, seg: 3 });
    box(-15, 2.9, -17.4, 9, 4.6, 0.35, 'dark', { b: 0.05, seg: 1.5 });
    box(-15, 3.2, -17.2, 8.4, 4, 0.1, 'paint', { ...deco, b: 0.02, seg: 1.5 });
    glow(-15, 7.62, -17.3, 9, 0.1, 0.12);
    glow(-15, 2.8, -17.3, 9, 0.1, 0.12);
    {
      const g = new THREE.TorusGeometry(1.25, 0.14, 8, 36);
      add(xf(g, -16.6, 5.2, -17.08), 'glow', deco);
    }
    glow(-12.9, 5.55, -17.1, 3, 0.22, 0.08);
    glow(-13.3, 4.75, -17.1, 2.2, 0.22, 0.08);
    // parapets with gaps where the crossings start
    for (const [a, b] of [
      [-25.7, -21.5],
      [-9.5, -4.5]
    ])
      cover((a + b) / 2, -17.7, b - a, 0.5, 0.95);
    cover(-25.7, -8, 0.5, 19, 0.95);
    wall('z', -4.3, -10.4, -4.6, 0, 2.8, 0.4);
    glow(-4.07, 2.5, -7.5, 0.05, 0.1, 4.6);
    cover(-8.8, 1.7, 5, 0.5, 0.95);
    cover(-23, 1.7, 5, 0.5, 0.95);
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
    }
    const pads = [kit.pad(V(9.8, 0, -8.6), V(-12.4, 3.7, -4.6), 2.4), kit.pad(V(-9.8, 0, 8.6), V(12.4, 3.7, 4.6), 2.4)];
    return {
      spawns: spawns(
        [
          [-24, 0, -11, -Math.PI / 2, 1],
          [-17.8, 0, -8, Math.PI, 1],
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
      ammo: [V(-13, 0, -8.6), V(13, 0, 8.6), V(20.6, 0, -9), V(-20.6, 0, 9)],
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
