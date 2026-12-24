// Quarry: an open marble pit. Terraces step down to the middle, pillared halls are cut under them, a block with two bridges stands in the centre.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** terrace heights */
const T1 = 3.2,
  T2 = 6.4;
export default {
  id: 'quarry',
  name: 'Quarry',
  desc: 'Marble terraces around a deep pit. High ground is outside.',
  players: [3, 8],
  view: [
    [12, 10, 10],
    [-6, 0, -4]
  ],
  detail: 1.3,
  theme: {
    sun: [-0.4, 0.78, 0.34],
    sunCol: [1.95, 1.75, 1.45],
    sky: {
      horizon: [0.62, 0.82, 0.92],
      mid: [0.18, 0.5, 0.82],
      zenith: [0.03, 0.2, 0.52],
      ground: [0.5, 0.54, 0.54],
      glow: [0.9, 0.9, 0.82],
      halo: [0.8, 0.72, 0.5],
      cloudLo: [0.62, 0.74, 0.84],
      cloudHi: [1.45, 1.42, 1.36],
      planet: 0,
      stars: 0
    },
    sea: { lo: [0.4, 0.58, 0.68], hi: [1.05, 1.1, 1.12] },
    fog: { col: [0.6, 0.72, 0.78], density: 0.0026 },
    glowCol: [3.4, 3.0, 2.2],
    far: [0.62, 0.66, 0.68],
    ember: [0.9, 0.95, 1],
    tex: { stone: 'marble', floor: 'asphalt', copper: 'plate', dark: 'cast', trim: 'plate', paint: 'smooth' },
    metal: { copper: 0.4, trim: 0.5 },
    pal: {
      stone: [
        [0.74, 0.7, 0.63],
        [0.56, 0.53, 0.5]
      ],
      floor: [
        [0.5, 0.47, 0.4],
        [0.4, 0.38, 0.34]
      ],
      copper: [
        [0.3, 0.33, 0.35],
        [0.22, 0.24, 0.26]
      ],
      dark: [
        [0.16, 0.17, 0.18],
        [0.12, 0.13, 0.14]
      ],
      trim: [
        [0.9, 0.56, 0.05],
        [0.62, 0.36, 0.06]
      ],
      paint: [
        [0.04, 0.4, 0.42],
        [0.05, 0.3, 0.33]
      ],
      wood: [
        [0.56, 0.4, 0.24],
        [0.42, 0.3, 0.18]
      ],
      rock: [
        [0.66, 0.66, 0.64],
        [0.48, 0.5, 0.5]
      ],
      water: [
        [0.03, 0.44, 0.46],
        [0.05, 0.56, 0.54]
      ]
    },
    albedo: { stone: [0.82, 0.81, 0.79], floor: [0.85, 0.83, 0.78], water: [0.2, 0.7, 0.7], trim: [0.8, 0.5, 0.1], wood: [0.6, 0.42, 0.26] }
  },
  build(kit) {
    const { box, ramp, glow, add, xf } = kit,
      { rock, railing, pool } = parts(kit),
      C = { sym: false },
      deco = { solid: false };
    /** solid block from x0..x1, z0..z1, y0..y1 */
    const mass = (x0, x1, z0, z1, y0, y1, m = 'stone', o = {}) =>
      box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, { b: 0.07, seg: 1.3, ...o });
    for (const [x0, x1, z0, z1, o] of [
      [-26, 26, -21, -8.8],
      [-26, 3.8, -8.8, -3],
      [11.6, 26, -8.8, -3],
      [-26, 26, -3, 3, C]
    ])
      mass(x0, x1, z0, z1, -2, 0, 'floor', { seg: 1.3, b: 0.005, ...o });
    // ---------- upper terrace. The north side has a hall cut into it, open to the lower terrace.
    mass(-25, -5, -19, -14, 0, T2);
    mass(-5, 17, -19, -14, 0, T1);
    mass(-5, 17, -19, -14, T2 - 0.6, T2);
    mass(17, 25, -19, -14, 0, T2);
    mass(18, 25, -14, 14, 0, T2);
    for (const x of [-0.6, 3.8, 8.2, 12.6]) box(x, T1, -14.9, 1.3, T2 - T1 - 0.6, 1.3, 'stone', { b: 0.06, seg: 0.9 });
    for (const x of [1.6, 10.4]) glow(x, T2 - 0.7, -17, 3, 0.1, 0.14);
    // ---------- lower terrace. The east side stands on pillars over a hall at pit level, a cut with stairs links both halls.
    mass(-18, 12, -14, -9, 0, T1);
    mass(15, 18, -14, -9, 0, T1);
    mass(12, 18, -9, 9, T1 - 0.6, T1);
    ramp(13.5, -8.6, 0, 13.5, -14, T1, 2.55, 'stone', { filled: true });
    for (const z of [-5.4, -1.8, 1.8, 5.4]) box(12.75, 0, z, 1.3, T1 - 0.6, 1.3, 'stone', { b: 0.06, seg: 0.9 });
    for (const z of [-5.4, 0, 5.4]) glow(15.6, T1 - 0.7, z, 0.14, 0.1, 3);
    box(16, 0, 3.6, 1.5, 1.2, 2.6, 'stone', { b: 0.05 });
    box(16, 0, -3.6, 1.5, 1.2, 2.6, 'stone', { b: 0.05 });
    // ---------- stairs between the levels
    ramp(-7, -2.4, 0, -7, -9, T1, 2.8, 'stone', { filled: true });
    ramp(-16.4, -12.65, T1, -10, -12.65, T2, 2.4, 'stone', { filled: true });
    mass(-10, -7.4, -14, -11.4, T1, T2);
    ramp(16.75, 4.2, T1, 16.75, -2.2, T2, 2.2, 'stone', { filled: true });
    mass(15.6, 18, -4.6, -2.2, T1, T2);
    // ---------- centre block with a passage below and a bridge on each side
    mass(1.3, 3.4, -2.6, 2.6, 0, T1 - 0.5);
    mass(-3.4, 3.4, -2.6, 2.6, T1 - 0.5, T1, 'stone', C);
    glow(0, T1 - 0.58, 0, 0.14, 0.06, 3, C);
    mass(3.3, 12.1, -1.1, 1.1, T1 - 0.2, T1 + 0.02, 'wood', { b: 0.03, seg: 0.9 });
    for (const s of [-1, 1]) box(7.7, T1 - 0.45, s * 0.9, 8.7, 0.26, 0.16, 'trim', { ...deco, b: 0.02, seg: 3 });
    box(2.4, T1, 1.6, 1.4, 1.1, 1.4, 'stone', { b: 0.05 });
    // ---------- cut blocks, all on the saw grid
    for (const [x, z, y, w, h, d] of [
      // pit
      [8, -5, -0.6, 2.4, 3, 2.4], // stands in the water
      [8, -3.2, -0.6, 1.2, 1.8, 1.2],
      [2.4, -6.8, 0, 2.4, 1.2, 1.2],
      [-10.2, -4.4, 0, 1.2, 1.2, 2.4],
      [4.8, 5, 0, 1.2, 1.2, 2.4],
      // lower terrace
      [-3, -11.4, T1, 2.4, 1.2, 1.2],
      [5, -11, T1, 1.2, 2.4, 2.4],
      [8.4, -12.2, T1, 2.4, 1.2, 1.2],
      [16.9, -11.6, T1, 1.2, 1.2, 2.4],
      [14, 6.4, T1, 2.4, 1.2, 1.2],
      [13.2, -4.8, T1, 1.2, 1.2, 2.4],
      // upper terrace
      [-19.4, -15.4, T2, 1.2, 1.2, 2.4],
      [-3, -15.2, T2, 2.4, 1.2, 1.2],
      [6, -15.6, T2, 1.2, 2.4, 2.4],
      [14.4, -15.2, T2, 2.4, 1.2, 1.2],
      [21.4, -8.4, T2, 2.4, 2.4, 1.2],
      [19.8, 1.4, T2, 1.2, 1.2, 2.4],
      [22, 8.4, T2, 2.4, 1.2, 1.2]
    ])
      box(x, y, z, w, h, d, 'stone', { b: 0.05, seg: 1 });
    // ---------- water in the deep corners
    pool(-11.6, -3.8, 3, 8.8, { mat: 'floor' });
    // ---------- quarry faces: tall cuts of different height and depth
    [-25, -17, -8, 1, 9, 18, 26.4].forEach((x, i, a) => {
      if (i) mass(a[i - 1], x, -21.4 - (i % 2) * 0.5, -19 + (i % 3) * -0.3, -2, 14.9 + ((i * 7) % 4) * 1.1, 'stone', { seg: 1.8 });
    });
    [-19, -10, 0, 8, 19].forEach((z, i, a) => {
      if (i) mass(25 + (i % 3) * 0.3, 27.4 + (i % 2) * 0.5, a[i - 1], z, -2, 15 + ((i * 5) % 4) * 1.1, 'stone', { seg: 1.8 });
    });
    // saw lines
    for (const y of [9, 11.4]) {
      box(0, y, -19.02, 50, 0.07, 0.9, 'dark', { ...deco, b: 0.01, seg: 4 });
      box(25.05, y, 0, 0.9, 0.07, 38, 'dark', { ...deco, b: 0.01, seg: 4 });
    }
    // ---------- derrick on the upper terrace, its boom carries a block over the pit
    box(22.6, T2 - 0.03, -16.6, 1.6, 0.63, 1.6, 'dark', { b: 0.05, seg: 2 });
    box(22.6, T2, -16.6, 0.7, 13, 0.7, 'trim', { b: 0.04, seg: 2 });
    {
      const a = V(22.6, T2 + 4.5, -16.6),
        b = V(8, 21, -6),
        L = a.distanceTo(b),
        d = b.clone().sub(a),
        c = a.clone().add(b).multiplyScalar(0.5);
      box(c.x, c.y - 0.25, c.z, 0.5, 0.5, L, 'trim', { ...deco, b: 0.03, seg: 3, ry: Math.atan2(-d.x, -d.z), rx: Math.asin(d.y / L) });
      box(8, 15.4, -6, 0.06, 5.4, 0.06, 'dark', { ...deco, b: 0.01, seg: 6 });
      box(8, 13.4, -6, 2.4, 1.8, 1.8, 'stone', { ...deco, b: 0.05 });
      for (const s of [-0.7, 0.7]) box(8 + s, 13.36, -6, 0.1, 1.9, 1.9, 'dark', { ...deco, b: 0.02, seg: 3 });
      const g = new THREE.CylinderGeometry(0.03, 0.03, V(22.6, 19.3, -16.6).distanceTo(b), 5);
      g.deleteAttribute('uv');
      const e = V(22.6, 19.3, -16.6).sub(b);
      add(xf(g, (22.6 + 8) / 2, (19.3 + 21) / 2, (-16.6 - 6) / 2, Math.atan2(e.x, e.z), Math.acos(e.y / e.length())), 'dark', deco);
    }
    // turquoise tool shed as a landmark
    box(-22.2, T2 - 0.03, -8, 3.2, 2.73, 4, 'paint', { b: 0.05, seg: 1 });
    box(-22.2, T2 + 2.7, -8, 3.6, 0.2, 4.4, 'copper', { b: 0.03, seg: 2 });
    box(-20.56, T2, -8, 0.1, 2.1, 1.3, 'dark', { ...deco, b: 0.02, seg: 3 });
    railing('z', 18.1, -13.6, -5, T2);
    railing('x', -14.1, 2, 8, T2);
    rock(0, -14, 0, 38, 30, 32);
    const pads = [kit.pad(V(10.3, 0, 7.4), V(20.4, T2, 5), 2.5), kit.pad(V(-10.3, 0, -7.4), V(-20.4, T2, -5), 2.5)];
    return {
      spawns: spawns(
        [
          [23, T2, -11.4, Math.PI / 2, 0],
          [23, T2, 3.4, Math.PI / 2, 0],
          [23, T2, 12.4, Math.PI / 2, 0],
          [14.6, T1, -17.6, Math.PI / 2, 0],
          [1.6, T1, -17.6, Math.PI, 0],
          [16.6, 0, 7.4, 0, 0],
          [-23, T2, -16.6, -Math.PI / 2, 1],
          [0.6, T2, -17.4, Math.PI, 0],
          [-16.8, T1, -10.2, face(-16.8, -10.2, 0, -10), 1]
        ],
        true
      ),
      pads,
      heavy: V(0, T1 + 0.02, 0),
      zones: [V(10, T1, -16), V(0, T1, 0), V(-10, T1, 16)],
      ammo: [V(16, 0, 0), V(-16, 0, 0), V(6, T1, -17), V(-6, T1, 17)],
      bounds: { x: 25, z: 19 },
      killY: -14,
      center: V(5.4, 0, -6.6),
      banners: []
    };
  }
};
