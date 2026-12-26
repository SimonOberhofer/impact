// Moonwell: tight two-storey ring around an open shaft. Made for 1v1.
import * as THREE from 'three';
import { V } from '../util.js';
import { launchVel } from '../physics.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'moonwell',
  name: 'Moonwell',
  desc: 'Tight two-storey ring around a bottomless shaft. Built for duels.',
  players: [2, 4],
  view: [
    [9, 6.5, 7],
    [-3, 1.5, -3]
  ],
  steps: { body: 'stone', top: 'copper' },
  theme: {
    sun: [0.34, 0.84, 0.42],
    sunCol: [1.6, 1.95, 2.7],
    sky: {
      horizon: [0.2, 0.17, 0.36],
      mid: [0.075, 0.1, 0.24],
      zenith: [0.018, 0.03, 0.085],
      ground: [0.09, 0.08, 0.19],
      glow: [0.32, 0.34, 0.62],
      halo: [0.35, 0.45, 0.85],
      cloudLo: [0.1, 0.1, 0.22],
      cloudHi: [0.42, 0.46, 0.78],
      planet: 0.8,
      stars: 1,
      puffs: 0.2
    },
    sea: { lo: [0.05, 0.05, 0.13], hi: [0.26, 0.28, 0.52] },
    drift: [
      ['spark', [2.2, 1.1, 3.6], 1],
      ['dust', [0.8, 0.6, 1.1], 1]
    ],
    fog: { col: [0.1, 0.13, 0.29], density: 0.005, haze: 0.0025, shafts: 0.008 },
    grade: { lo: [0.93, 0.98, 1.1], hi: [1.02, 1.0, 0.98] },
    pal: {
      stone: [
        [0.44, 0.46, 0.51],
        [0.28, 0.33, 0.41]
      ],
      floor: [
        [0.27, 0.3, 0.37],
        [0.18, 0.22, 0.3]
      ],
      copper: [[0.36, 0.28, 0.48], [0.27, 0.24, 0.42], 0.7],
      dark: [[0.13, 0.125, 0.19], [0.1, 0.11, 0.17], 0.1],
      rock: [
        [0.27, 0.26, 0.37],
        [0.18, 0.2, 0.3]
      ],
      trim: [[0.78, 0.74, 0.92], [0.58, 0.56, 0.8], 0.95],
      leaf: [
        [0.06, 0.24, 0.24],
        [0.12, 0.34, 0.28]
      ],
      water: [
        [0.05, 0.12, 0.3],
        [0.1, 0.24, 0.44]
      ],
      cloth: [
        [0.45, 0.1, 0.48],
        [0.3, 0.07, 0.4]
      ]
    },
    // above 1 on purpose: lifts the bounce light so nobody hides in black corners
    albedo: {
      stone: [1.2, 1.2, 1.5],
      floor: [1.1, 1.12, 1.4],
      leaf: [0.4, 0.8, 0.8],
      copper: [1.3, 1.1, 1.8],
      dark: [0.7, 0.65, 1.0],
      rock: [0.5, 0.5, 0.7],
      cloth: [1.2, 0.5, 1.3],
      trim: [1.4, 1.3, 1.8]
    },
    lamps: 0.7,
    glowCol: [3.6, 0.9, 4.6],
    bannerCol: [0.42, 0.09, 0.52],
    far: [0.24, 0.23, 0.38]
  },
  build(kit) {
    const { box, ramp, cyl, glow, fall } = kit,
      { cover, pillar, wall, rock, arch, sconce, creeper } = parts(kit),
      C = { sym: false },
      H = 3.4;
    // floor around the shaft
    box(9.75, -2, 0, 10.5, 2, 27, 'floor', { b: 0.1, seg: 0.8 });
    box(0, -2, -9, 9, 2, 9, 'floor', { b: 0.1, seg: 0.8 });
    box(4.42, -0.42, 0, 0.3, 0.5, 9.3, 'copper', { b: 0.05 });
    box(0, -0.42, -4.42, 8.9, 0.5, 0.3, 'copper', { b: 0.05 });
    glow(4.24, -0.3, 0, 0.06, 0.09, 7.6);
    glow(-2.9, -0.3, -4.24, 2.6, 0.09, 0.06);
    glow(2.9, -0.3, -4.24, 2.6, 0.09, 0.06);
    // island and narrow bridges across the shaft
    cyl(0, -1.4, 0, 1.3, 2.35, 1.45, 8, 'dark', { ...C, ry: Math.PI / 8 });
    cyl(0, 0.05, 0, 1.2, 1.2, 0.04, 32, 'trim', { ...C, solid: false });
    box(0, -0.55, -3.25, 2.5, 0.55, 3.0, 'stone', { b: 0.06, seg: 0.5 });
    for (const s of [-1, 1]) glow(s * 1.27, -0.3, -3.3, 0.05, 0.08, 2.2);
    // outer walls: solid base, slit windows above the gallery
    box(15, -2, 0, 2, 6.7, 28, 'stone', { b: 0.1, seg: 1 });
    box(0, -2, -13, 28, 6.7, 2, 'stone', { b: 0.1, seg: 1 });
    {
      const slits = (n, L, f) => {
        const w = (L - (n - 1) * 0.56) / n;
        for (let i = 0; i < n; i++) f(-L / 2 + w / 2 + i * (w + 0.56), w);
      };
      slits(6, 28, (p, w) => box(15, 4.7, p, 1.7, 4.7, w, 'stone', { b: 0.12, seg: 1 }));
      slits(6, 28.4, (p, w) => box(p, 4.7, -13, w, 4.7, 1.7, 'stone', { b: 0.12, seg: 1 }));
    }
    box(15, 9.4, 0, 2.1, 1.1, 28.2, 'stone', { b: 0.1, seg: 1 });
    box(0, 9.4, -13, 28, 1.1, 2.1, 'stone', { b: 0.1, seg: 1 });
    box(13.93, 9.2, 0, 0.3, 0.4, 24, 'copper', { b: 0.05, solid: false });
    box(0, 9.2, -11.93, 27.6, 0.4, 0.3, 'copper', { b: 0.05, solid: false });
    glow(13.96, 4.35, 0, 0.06, 0.08, 22);
    glow(0, 4.35, -11.96, 26, 0.08, 0.06);
    // gallery ring: long east deck, north arm, and a ramp that closes the loop
    box(11.75, H - 0.45, 0, 4.5, 0.45, 24, 'stone', { b: 0.06, seg: 0.7 });
    box(3.5, H - 0.45, -10.5, 12, 0.45, 3, 'stone', { b: 0.06, seg: 0.7 });
    box(9.46, H - 0.5, 0.2, 0.24, 0.42, 17, 'copper', { b: 0.05, solid: false });
    box(3.4, H - 0.5, -8.97, 11.7, 0.42, 0.24, 'copper', { b: 0.05, solid: false });
    glow(9.32, H - 0.3, 0, 0.05, 0.07, 15);
    glow(3.4, H - 0.3, -8.83, 10, 0.07, 0.05);
    ramp(3.2, 10.5, 0, 9.55, 10.5, H, 2.7);
    // ground floor: broken wall between outer corridor and shaft
    // the opening in the middle of each side looks at a column
    wall('z', 9.6, -5.4, -1.8, 0, H - 0.35, 0.7);
    wall('z', 9.6, 1.8, 5.4, 0, H - 0.35, 0.7);
    wall('x', -9.1, 1.8, 5.4, 0, H - 0.35, 0.7);
    for (const [x, z] of [
      [9.6, -8.9],
      [9.6, 8.75]
    ])
      pillar(x, z, 0, H - 0.45, 0.85);
    glow(9.22, 1.5, -3.6, 0.05, 0.09, 2.6);
    glow(9.22, 1.5, 3.6, 0.05, 0.09, 2.6);
    glow(3.6, 1.5, -8.73, 2.6, 0.09, 0.05);
    // cover beside the columns, turned from side to side around the shaft
    cover(7.1, 3.7, 1.1, 2.4, 1.2);
    cover(3.7, -7.1, 2.4, 1.1, 1.2);
    box(12.95, 0, -5.4, 2.1, H - 0.45, 0.7, 'stone', { b: 0.06, seg: 0.7 });
    box(10.75, 0, 5.4, 1.7, H - 0.45, 0.7, 'stone', { b: 0.06, seg: 0.7 });
    cover(12.9, 0, 1.3, 1.3, 1.2);
    box(0, 0, -11.2, 0.7, H - 0.45, 1.6, 'stone', { b: 0.06, seg: 0.7 });
    for (const [z, d] of [
      [-9, 4],
      [-1.6, 5],
      [8.5, 5]
    ]) {
      glow(13.95, 2.3, z, 0.06, 0.1, d);
      glow(13.95, 0.35, z, 0.06, 0.06, d);
    }
    glow(5, 2.3, -11.95, 7, 0.1, 0.06);
    // four columns carry the cross beams and split the view across the shaft
    for (const [x, z] of [
      [7.2, 0],
      [0, -7.3]
    ]) {
      box(x, 0, z, 1.5, 9.05, 1.5, 'stone', { b: 0.12, seg: 0.8 });
      box(x, 0, z, 1.85, 0.35, 1.85, 'dark', { b: 0.05, ...{ solid: false } });
      box(x, 8.6, z, 1.9, 0.4, 1.9, 'copper', { b: 0.06, solid: false });
    }
    glow(6.42, 2.2, 0, 0.05, 2.6, 0.1);
    glow(0, 2.2, -6.52, 0.1, 2.6, 0.05);
    // gallery cover and the pier that cuts the long sight line
    box(12.95, H, 0, 2.1, 6, 1.3, 'stone', { b: 0.1, seg: 0.8 });
    box(12.95, H, 0, 2.3, 0.35, 1.55, 'dark', { b: 0.05, solid: false });
    glow(11.86, H + 1.2, 0, 0.05, 2.2, 0.12);
    for (const z of [-4.2, 4.2]) cover(9.85, z, 0.5, 3.6, 1.05, H);
    cover(3.6, -9.3, 3.2, 0.5, 1.05, H);
    cover(12.9, -6.6, 1.2, 1.2, 1.3, H);
    cover(12.9, 6.6, 1.2, 1.2, 1.3, H);
    // hanging moon clock above the island
    cyl(0, 3.3, 0, 1.0, 1.3, 5.8, 8, 'dark', { ...C, ry: Math.PI / 8 });
    for (const y of [3.65, 5.4, 7.2, 8.6]) cyl(0, y, 0, 1.42, 1.42, 0.16, 8, 'copper', { ...C, solid: false, ry: Math.PI / 8 });
    // it gets wider towards the top, and the lights lie on it
    for (const [y, r] of [
      [4.1, 1],
      [5.8, 1.08]
    ]) {
      glow(r, y, 0, 0.16, 1.1, 0.1);
      glow(0, y, r, 0.1, 1.1, 0.16);
    }
    box(0, 9.0, 0, 28.4, 0.7, 0.8, 'copper', { ...C, b: 0.08 });
    box(0, 9.02, -6.3, 0.76, 0.66, 12, 'copper', { b: 0.08 });
    {
      const g = new THREE.TorusGeometry(3.3, 0.16, 8, 48);
      kit.add(kit.xf(g, 0, 9.35, 0, 0, Math.PI / 2), 'trim', C);
    }
    // a second ring with little moons around the clock
    {
      const g = new THREE.TorusGeometry(2.3, 0.09, 8, 44);
      kit.add(kit.xf(g, 0, 7.9, 0, 0.6, Math.PI / 2 - 0.42), 'trim', { ...C, solid: false });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257,
          b = new THREE.SphereGeometry(i ? 0.2 : 0.42, 14, 10);
        b.deleteAttribute('uv');
        kit.add(kit.xf(b, Math.cos(a) * 3.3, 9.35, Math.sin(a) * 3.3), i ? 'trim' : 'glow', { ...C, solid: false });
      }
    }
    // the well: water runs down all four walls of the shaft into the dark, crystals grow between it
    fall(4.38, -13, 2.7, 0.08, 12.5, 2.4);
    fall(4.38, -13, -3, 0.08, 12.5, 1.5);
    fall(3.1, -13, -4.38, 1.9, 12.5, 0.08);
    fall(-3.1, -13, -4.38, 1.9, 12.5, 0.08);
    const crystal = (x, y, z, s, nx, nz) => {
      for (const [u, v, h, r] of [
        [0, 0, 1.5, 0.16],
        [0.26, 0.1, 1, 0.12],
        [-0.24, 0.16, 1.1, 0.13],
        [0.06, -0.24, 0.8, 0.1],
        [-0.3, -0.2, 0.6, 0.08]
      ])
        cyl(x + u * s, y, z + v * s, r * s, 0.02, h * s, 6, 'glow', { solid: false, rx: 0.5 * nz - v, rz: -0.5 * nx - u * 0.6 });
    };
    crystal(4.4, -2.3, -0.6, 0.9, -1, 0);
    crystal(4.4, -4.6, 0.9, 1.3, -1, 0);
    crystal(-1.6, -3, -4.4, 1.1, 0, 1);
    // warm lamps in the corridors against all the blue, creepers from the galleries and the walls
    for (const z of [-9.6, 1.6, 9.6]) sconce('z', 14, z, 2.55, -1, 0.9);
    sconce('x', -12, 6.5, 2.55, 1, 0.9);
    for (const [x, y, z, nx, nz, d] of [
      [9.45, H, -6.6, -1, 0, 1.7],
      [9.45, H, 8.4, -1, 0, 1.3],
      [6.8, H, -8.95, 0, 1, 1.6],
      [-1.4, H, -8.95, 0, 1, 1.2],
      [13.95, 9.4, 4.6, -1, 0, 3.4],
      [13.95, 9.4, -10.4, -1, 0, 2.6],
      [4.6, 9.4, -11.95, 0, 1, 3],
      [-6.4, 9.4, -11.95, 0, 1, 2.2]
    ])
      creeper(x, y, z, nx, nz, d);
    // outside: silhouettes seen through the slits and above the rim
    cyl(20, -8, -9, 1.7, 1.0, 27, 6, 'stone');
    cyl(20, 19, -9, 1.3, 0.05, 4, 6, 'copper');
    arch(18.6, 5, 4.6, Math.PI / 2, 3, 8.5, 0.5);
    rock(0, -9, -11, 17, 22, 8);
    rock(0, -9, 11, 17, 22, 8);
    rock(13, -8, 0, 7, 19, 13);
    rock(-13, -8, 0, 7, 19, 13);
    const pads = [];
    for (const s of [1, -1]) {
      const a = V(7.3 * s, 0, -6.4 * s),
        b = V(-10.8 * s, H, 0);
      pads.push({ a, b, v: launchVel(a, b, 1.9), r: 1.05 });
    }
    return {
      spawns: spawns(
        [
          [12.4, 0, -10.6, Math.PI, 0],
          [12.3, 0, 10.5, 0, 0],
          [6.6, 0, -10.7, Math.PI / 2, 0],
          [12.7, H, -10.4, Math.PI, 0],
          [12.7, H, 10.2, 0, 0],
          [12.6, 0, 2.6, Math.PI / 2, 0],
          [2.6, H, -10.9, -Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.1, 0),
      zones: [V(8, 0, -8), V(0, 0.1, 0), V(-8, 0, 8)],
      ammo: [V(12.2, 0, -2.6), V(-12.2, 0, 2.6), V(12.2, H, -4.6), V(-12.2, H, 4.6)],
      bounds: { x: 15, z: 13 },
      killY: -14,
      center: V(0, 0, 0),
      banners: [
        [11.75, 9.1, -11.85, 1.3, 3.6, 0],
        [-11.75, 9.1, 11.85, 1.3, 3.6, Math.PI],
        [13.88, 9.1, -6, 1.2, 3.4, -Math.PI / 2],
        [-13.88, 9.1, 6, 1.2, 3.4, Math.PI / 2]
      ]
    };
  }
};
