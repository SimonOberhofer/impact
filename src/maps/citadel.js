// Citadel: two bases, a raised sundial in the middle and a gallery over the side lane.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'citadel',
  name: 'Citadel',
  desc: 'Marble fortress in the clouds. Hold the high middle.',
  players: [4, 10],
  view: [
    [31.4, 9, 23.8],
    [0, 1.5, 0]
  ],
  detail: 1.12,
  steps: { body: 'stone', top: 'copper' },
  theme: {
    sun: [0.62, 0.52, 0.36],
    sunCol: [2.7, 2.2, 1.65],
    sky: {
      horizon: [0.52, 0.68, 0.88],
      mid: [0.17, 0.38, 0.72],
      zenith: [0.03, 0.12, 0.38],
      ground: [0.44, 0.48, 0.56],
      glow: [0.95, 0.88, 0.8],
      halo: [0.9, 0.75, 0.55],
      cloudLo: [0.42, 0.5, 0.64],
      cloudHi: [1.35, 1.3, 1.25],
      planet: 1,
      stars: 0.3,
      puffs: 0.45
    },
    sea: { lo: [0.26, 0.36, 0.54], hi: [0.98, 0.95, 0.94] },
    fog: { col: [0.5, 0.62, 0.8], density: 0.0013, haze: 0.003 },
    grade: { lo: [0.95, 0.99, 1.08], hi: [1.03, 1, 0.96] },
    glowCol: [3.4, 3.0, 2.3],
    bannerCol: [0.5, 0.04, 0.06],
    land: 'gardens',
    far: [0.3, 0.32, 0.33],
    drift: [
      ['petal', [0.75, 0.06, 0.09], 0.7],
      ['dust', [1.2, 1.15, 1.05], 1]
    ],
    tex: { stone: 'marble', floor: 'pavers', copper: 'enamel', trim: 'enamel' },
    metal: { copper: 0.75, trim: 0.75 },
    pal: {
      stone: [
        [0.5, 0.465, 0.415],
        [0.28, 0.25, 0.225]
      ],
      floor: [
        [0.44, 0.435, 0.43],
        [0.3, 0.32, 0.36]
      ],
      copper: [
        [0.86, 0.45, 0.11],
        [0.66, 0.32, 0.07]
      ],
      dark: [
        [0.2, 0.21, 0.24],
        [0.15, 0.16, 0.19]
      ],
      rock: [
        [0.42, 0.43, 0.46],
        [0.28, 0.3, 0.34]
      ],
      trim: [
        [0.88, 0.48, 0.13],
        [0.7, 0.36, 0.09]
      ],
      leaf: [
        [0.62, 0.05, 0.07],
        [0.4, 0.02, 0.05]
      ],
      accent: [
        [0.4, 0.03, 0.05],
        [0.3, 0.02, 0.04]
      ]
    },
    albedo: { stone: [1.1, 0.98, 0.8], floor: [0.85, 0.86, 0.9], copper: [0.75, 0.55, 0.28], leaf: [0.45, 0.08, 0.08], dark: [0.4, 0.42, 0.46] }
  },
  build(kit) {
    const { add, xf, box, ramp, cyl, glow } = kit,
      { cover, wall, rock, paint, creeper } = parts(kit, { seed: 7, facets: true }),
      C = { sym: false };
    // ---------- floor plates
    box(0, -2, 0, 64, 2, 32, 'floor', { ...C, b: 0.12, seg: 0.8 });
    box(-14, -2, -20.04, 20, 2, 8.1, 'floor', { b: 0.12, seg: 0.8 });
    box(14, -2, -20.04, 20, 2, 8.1, 'floor', { b: 0.12, seg: 0.8 });
    box(0, -0.7, -17, 8.2, 0.7, 2.1, 'stone', { b: 0.06 }); // narrow bridge over the gap
    // edge trims
    box(-14, -0.55, -24.2, 20.4, 0.75, 0.35, 'copper', { b: 0.06 });
    box(14, -0.55, -24.2, 20.4, 0.75, 0.35, 'copper', { b: 0.06 });
    box(-32.15, -0.55, 0, 0.35, 0.75, 32.4, 'copper', { b: 0.06 });
    glow(-14, -0.9, -24.13, 19, 0.08, 0.1);
    glow(14, -0.9, -24.13, 19, 0.08, 0.1);
    glow(-32.05, -0.9, 0, 0.1, 0.08, 31);
    // red enamel in the golden edges
    for (let i = 0; i < 9; i++) for (const x of [-14, 14]) paint(x - 9.9 + i * 2.2, x - 8 + i * 2.2, -0.42, 0.22, -24.4, -24);
    for (let i = 0; i < 14; i++) paint(-32.35, -31.95, -0.42, 0.22, -15.2 + i * 2.2, -13.3 + i * 2.2);
    // ---------- gold: lines and circles in the floor, pointed frames on pillars and walls
    paint(-23.4, 23.4, 0, 0.014, 15.3, 15.4, 'trim');
    paint(-23.4, 23.4, 0, 0.014, 6.2, 6.3, 'trim', { seg: 1.2 });
    for (const [x, z, r] of [
      [0, 11, 2.6],
      [21.4, 7.7, 2.1],
      [8.8, -20, 2.6]
    ])
      for (const q of [r, r - 0.5]) add(xf(new THREE.RingGeometry(q - 0.1, q, 48), x, 0.015, z, 0, -Math.PI / 2), 'trim', { solid: false });
    const lancet = (x, y, z, w, h, ry) => {
      const line = k => [
          [-w / 2 + k, k],
          [w / 2 - k, k],
          [w / 2 - k, h * 0.62],
          [0, h - k * 1.6],
          [-w / 2 + k, h * 0.62]
        ],
        path = k => line(k).map(q => new THREE.Vector2(...q)),
        s = new THREE.Shape(path(0));
      s.holes.push(new THREE.Path(path(0.07)));
      add(xf(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), x, y, z, ry), 'trim', { solid: false });
    };
    for (const e of [0, Math.PI]) lancet(16.5, 0.8, 9.5 + Math.cos(e) * 0.83, 0.9, 2.9, e);
    lancet(16.5, 0.8, -10.33, 0.9, 4.4, Math.PI);
    for (const s of [-1, 1]) lancet(s * 5.6, 0.5, 4.23, 0.8, 1.5, 0);
    for (const z of [-4, -0.4]) for (const s of [-1, 1]) lancet(18.6 + s * 0.43, 0.35, z, 1.2, 2.2, (s * Math.PI) / 2);
    for (const z of [-5.97, 5.97]) lancet(24.92, 3, z, 0.6, 3.4, -Math.PI / 2);
    for (const z of [-7.2, -4.2, 4.2, 7.2]) lancet(24.22, 0.3, z, 1, 1.3, -Math.PI / 2);
    // ---------- red creepers, out of the way on heads and faces of the masonry
    creeper(16.5, 4.75, 10.5, 0, 1, 1.9);
    creeper(17.5, 6.55, -9.4, 1, 0, 3);
    creeper(31.05, 7.8, 7.2, -1, 0, 2.6);
    creeper(31.05, 7.8, -7.2, -1, 0, 1.8);
    creeper(9.8, 5.6, -24.75, 0, 1, 2.6);
    creeper(12.7, 4.5, 16.9, 0, -1, 1.6);
    creeper(32.45, 8, -12.5, -1, 0, 4.4);
    creeper(32.3, 5.6, 13, -1, 0, 3.6);
    // ---------- centre: raised sundial
    box(0, 2.55, 0, 14, 0.65, 9.4, 'stone', { ...C, b: 0.08, seg: 0.7 });
    box(0, 2.35, 4.45, 14.2, 0.35, 0.5, 'copper', { b: 0.05 });
    box(6.8, 2.35, 0, 0.5, 0.35, 8.6, 'copper', { b: 0.05 });
    glow(0, 2.42, 4.74, 11, 0.07, 0.06);
    for (const s of [-1, 1]) {
      box(s * 5.6, 0, 3.5, 1.5, 2.6, 1.5, 'stone', { b: 0.12, seg: 0.6 });
      box(s * 5.6, 0, 3.5, 1.9, 0.35, 1.9, 'dark', { b: 0.06 });
      box(s * 5.6, 2.15, 3.5, 1.9, 0.25, 1.9, 'copper', { b: 0.05 });
    }
    box(0, 0, 0, 2.4, 2.6, 1.3, 'dark', { ...C, b: 0.15, seg: 0.6 }); // core under the platform blocks the straight shot
    glow(0, 1.2, 0.66, 1.6, 0.1, 0.05);
    glow(1.21, 1.2, 0, 0.05, 0.1, 0.8);
    ramp(14.2, 2.9, 0, 7, 2.9, 3.2, 3.2);
    // cover on the platform
    box(4.2, 3.2, -3.3, 3.2, 1.05, 0.7, 'stone', { b: 0.08, seg: 0.5 });
    box(4.2, 4.2, -3.3, 3.3, 0.12, 0.8, 'copper', { b: 0.03 });
    for (const x of [-1.2, 1.2]) box(x, 3.2, 3.9, 0.7, 1.05, 1.2, 'stone', { b: 0.08, seg: 0.5 });
    // dial plinth with the heavy weapon
    cyl(0, 3.2, 0, 1.5, 1.35, 0.32, 32, 'dark', C);
    cyl(0, 3.5, 0, 1.12, 1.12, 0.05, 32, 'trim', { ...C, solid: false });
    // sun ring
    {
      const g = new THREE.TorusGeometry(5.6, 0.34, 8, 56);
      g.scale(1, 1, 1.5);
      add(xf(g, 0, 11.6, 0, Math.PI / 2), 'copper', C);
      const i = new THREE.TorusGeometry(5.2, 0.14, 6, 64);
      add(xf(i, 0, 11.6, 0, Math.PI / 2), 'glow', { ...C, solid: false });
      for (let a = 0; a < 12; a++) {
        if (a === 9) continue;
        const t = (a / 12) * Math.PI * 2,
          r = 6.1;
        box(0, 11.6 + Math.sin(t) * r - 0.3, Math.cos(t) * r, 0.5, 0.6, 0.35, 'trim', { ...C, solid: false, rx: -t, b: 0.04 });
      }
    }
    for (const s of [1]) {
      box(0, 3.2, 4.35 * s, 0.9, 5.0, 0.7, 'copper', { b: 0.1, solid: true });
    }
    // ---------- mid cover
    // screens join the big pillars, each with one doorway; a balustrade marks the bridge head
    for (const z of [-9.5, 9.5]) wall('x', z, 8.4, 15.8, 0, 3.1, 0.7, [[10.6, 13, 2.5]]);
    cover(3.4, -13.6, 2.6, 0.8, 1.2);
    cover(-3.4, -13.6, 2.6, 0.8, 1.2);
    for (const [x, z, h] of [
      [16.5, -9.5, 6.2],
      [16.5, 9.5, 4.4]
    ]) {
      box(x, 0, z, 1.7, h, 1.7, 'stone', { b: 0.14, seg: 0.6 });
      box(x, 0, z, 2.2, 0.45, 2.2, 'dark', { b: 0.08 });
      box(x, h, z, 2.1, 0.35, 2.1, 'copper', { b: 0.07 });
      glow(x - 0.87, 1.4, z, 0.05, 1.9, 0.12);
      glow(x + 0.87, 1.4, z, 0.05, 1.9, 0.12);
    }
    box(18.6, 0, -2.2, 0.9, 2.9, 6.2, 'stone', { b: 0.1, seg: 0.6 });
    box(18.6, 2.86, -2.2, 1.1, 0.16, 6.4, 'copper', { b: 0.04 });
    // ---------- base (x+ side; the other half is rotated)
    box(28.1, 0, 0, 7.8, 2.4, 18, 'stone', { b: 0.1, seg: 0.8 });
    box(24.15, 2.02, 0, 0.25, 0.36, 18.2, 'copper', { b: 0.04 });
    glow(24.17, 1.7, 7.0, 0.06, 0.07, 3.4);
    glow(24.17, 1.7, -5.9, 0.06, 0.07, 5.5);
    ramp(18.7, 3.3, 0, 24.2, 3.3, 2.4, 3.3);
    ramp(29.6, -15.2, 0, 29.6, -9, 2.4, 3.2);
    box(31.5, 2.4, 0, 0.9, 5.4, 16, 'stone', { b: 0.1 }); // back wall
    box(28.4, 7.6, 0, 7.2, 0.5, 13, 'stone', { b: 0.1 });
    box(24.9, 7.45, 0, 0.5, 0.8, 13.4, 'copper', { b: 0.08 });
    for (const z of [-5.8, 5.8]) {
      box(25.4, 2.4, z * 1.03, 1.0, 5.2, 1.0, 'stone', { b: 0.1, seg: 0.6 });
      box(25.4, 2.37, z * 1.03, 1.4, 0.41, 1.4, 'dark', { b: 0.06 });
      box(25.4, 6.9, z * 1.03, 1.4, 0.3, 1.4, 'copper', { b: 0.05 });
    }
    box(24.65, 2.4, -1.4, 0.5, 1.0, 5.2, 'stone', { b: 0.07, seg: 0.5 });
    box(24.65, 3.38, -1.4, 0.62, 0.1, 5.3, 'copper', { b: 0.03 });
    glow(31.03, 4.2, 0, 0.05, 0.1, 9);
    glow(31.03, 5.6, 0, 0.05, 0.1, 9);
    {
      const g = new THREE.TorusGeometry(1.25, 0.12, 8, 40);
      add(xf(g, 31.0, 4.95, 0, Math.PI / 2), 'trim', { solid: false });
    }
    // ---------- gallery over the lane (x+ team's left: z+ side)
    box(19.5, 4.0, 19.6, 15, 0.5, 5, 'stone', { b: 0.08, seg: 0.7 });
    box(19.5, 3.86, 17.05, 15.1, 0.4, 0.3, 'copper', { b: 0.05 });
    box(19.5, 3.86, 22.15, 15.1, 0.4, 0.3, 'copper', { b: 0.05 });
    glow(19.5, 3.92, 16.88, 13, 0.07, 0.05);
    for (const x of [13, 20])
      for (const z of [17.7, 21.5]) {
        box(x, 0, z, 0.9, 4.05, 0.9, 'stone', { b: 0.09, seg: 0.6 });
        box(x, 0, z, 1.25, 0.3, 1.25, 'dark', { b: 0.05 });
      }
    ramp(28.3, 9.0, 2.4, 28.3, 17.3, 4.5, 2.6, 'stone'); // from base deck up to the gallery
    box(28.3, 4.0, 19.6, 2.8, 0.5, 5, 'stone', { b: 0.08 });
    box(28.3, 0, 19.6, 1.6, 4.0, 1.6, 'stone', { b: 0.12 });
    box(28.5, -2, 19.2, 7, 2, 6.4, 'floor', { b: 0.12, seg: 0.8 });
    ramp(4.6, 18.6, 0, 12, 18.6, 4.5, 2.4);
    for (const x of [14.8, 19.5, 24.2]) box(x, 4.5, 17.45, 2.4, 1.0, 0.45, 'stone', { b: 0.06, seg: 0.5 });
    box(19.5, 4.5, 21.6, 1.4, 1.35, 1.0, 'stone', { b: 0.07, seg: 0.5 });
    // lanes: one gate across each, plus a line of low walls
    wall('z', 16.4, 17.0, 22.2, 0, 4.1, 0.6, [[18.6, 21, 2.7]]);
    cover(8.8, 23.4, 3, 0.8, 1.15);
    // this one halves the terrace below the arch, a low wall stands in the middle of either half
    wall('z', 14, -24, -16, 0, 3.3, 0.7, [[-20.6, -18.2, 2.6]]);
    for (const x of [8.8, 19]) cover(x, -23.4, 3, 0.8, 1.15);
    box(23.8, 0, -18, 0.4, 0.9, 7, 'stone', { b: 0.06, seg: 0.6 });
    // ---------- outer arches (landmarks) and spires
    const arch = (x, z, r, ry, y = 0) => {
      const g = new THREE.TorusGeometry(r, 0.42, 6, 22, Math.PI);
      g.scale(1, 1, 1.5);
      add(xf(g, x, y + 5.5, z, ry), 'stone', {});
      for (const s of [-1, 1]) box(x + Math.cos(ry) * r * s, y - 2.4, z - Math.sin(ry) * r * s, 1.0, 8, 1.3, 'stone', { ry, b: 0.1 });
      const k = new THREE.TorusGeometry(r - 0.5, 0.06, 5, 30, Math.PI);
      add(xf(k, x, y + 5.5, z, ry), 'glow', { solid: false });
    };
    arch(14, -25.2, 4.2, 0);
    arch(5.6, -25.4, 2.7, 0);
    cyl(33.6, -9, 13, 1.6, 0.9, 21, 6, 'stone');
    cyl(33.6, 12, 13, 1.25, 0.05, 3.2, 6, 'copper');
    cyl(34.2, -9, -12.5, 1.9, 1.1, 28, 6, 'stone');
    cyl(34.2, 19, -12.5, 1.45, 0.05, 4.2, 6, 'copper');
    // ---------- rock underneath
    rock(0, -7.9, 0, 32, 24, 17);
    rock(-22, -6.2, 15, 15, 17, 10);
    rock(22, -6.2, -15, 12, 17, 10);
    rock(-14, -5.5, -17, 12, 14, 9);
    rock(14, -5.5, 17, 12, 14, 9);
    rock(22, -6.2, 15, 15, 17, 10);
    rock(-22, -6.2, -15, 12, 17, 10);
    rock(-14, -5.5, 17, 12, 14, 9);
    rock(14, -5.5, -17, 12, 14, 9);
    const pads = [1, -1].flatMap(s => [
      kit.pad(V(19 * s, 0, -21 * s), V(3.8 * s, 3.2, -1.2 * s), 3.2),
      kit.pad(V(21.8 * s, 0, 12.6 * s), V(22 * s, 4.5, 19.8 * s), 1.8)
    ]);
    const banners = [],
      P = (x, y, z, w, h, ry) => banners.push([x, y, z, w, h, ry], [-x, y, -z, w, h, ry + Math.PI]);
    P(24.6, 7.5, 2.6, 1.2, 2.0, -Math.PI / 2);
    P(24.6, 7.5, -2.6, 1.2, 2.0, -Math.PI / 2);
    P(16.5, 6.1, -8.68, 1.0, 3.6, 0);
    P(16, 3.95, 16.82, 1.6, 2.1, 0);
    P(23, 3.95, 16.82, 1.6, 2.1, 0);
    P(3.4, 2.6, 4.78, 1.2, 1.7, 0);
    P(-3.4, 2.6, 4.78, 1.2, 1.7, 0);
    P(14, -0.6, -24.42, 2.2, 6, Math.PI);
    P(-14, -0.6, -24.42, 2.2, 6, Math.PI);
    return {
      spawns: spawns(
        [
          [28, 2.4, -6, Math.PI / 2, 0],
          [28.5, 2.4, 0, Math.PI / 2, 0],
          [27.5, 2.4, 7.2, Math.PI / 2, 0],
          [29.5, 0, -14.6 - 0.8, Math.PI / 2 - 0.3, 0],
          [22.6, 0, -20 + 0.6, Math.PI / 2 + 0.2, 0],
          [22, 0, 20, Math.PI / 2, 0],
          [24, 4.5, 20, Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 3.55, 0),
      zones: [V(12, 0, 12), V(0, 3.53, 0), V(-12, 0, -12)],
      ammo: [V(8.8, 0, -20), V(-8.8, 0, 20), V(-21.5, 0, 0), V(21.5, 0, 0)],
      bounds: { x: 33, z: 25 },
      killY: -14,
      center: V(8, 0, 8),
      banners
    };
  }
};
