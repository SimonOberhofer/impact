// Quarry: an open marble pit. Terraces step down to the middle, pillared halls are cut under them, a block with two bridges stands in the centre.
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
    [-14, 12, 12],
    [4, 1, -6]
  ],
  detail: 1.3,
  steps: { body: 'rock', top: 'stone' },
  theme: {
    sun: [-0.4, 0.78, 0.34],
    sunCol: [1.95, 1.65, 1.24],
    sky: {
      horizon: [0.56, 0.78, 0.9],
      mid: [0.13, 0.44, 0.8],
      zenith: [0.02, 0.16, 0.5],
      ground: [0.5, 0.54, 0.54],
      glow: [0.9, 0.9, 0.82],
      halo: [0.8, 0.72, 0.5],
      cloudLo: [0.62, 0.74, 0.84],
      cloudHi: [1.45, 1.42, 1.36],
      planet: 0,
      stars: 0,
      puffs: 0.55
    },
    sea: { lo: [0.4, 0.58, 0.68], hi: [1.05, 1.1, 1.12] },
    fog: { col: [0.56, 0.7, 0.78], density: 0.0024, haze: 0.0016 },
    grade: { lo: [0.95, 0.99, 1.06], hi: [1.03, 1.0, 0.96] },
    glowCol: [3.4, 3.0, 2.2],
    land: 'mountains',
    far: [0.62, 0.66, 0.68],
    drift: [
      ['dust', [1.1, 1.1, 1.1], 1.5],
      ['sand', [0.8, 0.8, 0.8], 0.5]
    ],
    tex: { stone: 'marble', floor: 'asphalt', copper: 'enamel', dark: 'cast', trim: 'enamel', paint: 'enamel', water: 'pool' },
    metal: { copper: 0.4, trim: 0.3, paint: 0.15 },
    pal: {
      stone: [
        [0.62, 0.595, 0.555],
        [0.34, 0.33, 0.32]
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
        [0.035, 0.24, 0.27],
        [0.03, 0.19, 0.22]
      ],
      accent: [
        [0.04, 0.26, 0.29],
        [0.035, 0.21, 0.24]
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
        [0.02, 0.4, 0.43],
        [0.3, 0.95, 0.9]
      ]
    },
    albedo: { stone: [0.82, 0.81, 0.79], floor: [0.85, 0.83, 0.78], water: [0.2, 0.7, 0.7], trim: [0.8, 0.5, 0.1], wood: [0.6, 0.42, 0.26] }
  },
  build(kit) {
    const { box, ramp, glow } = kit,
      { mass, rock, railing, pool, paint, slash, sconce } = parts(kit, { slab: { b: 0.07, seg: 1.3 } }),
      C = { sym: false },
      deco = { solid: false },
      steps = { filled: true, cheek: 'paint' };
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
    for (const x of [-0.6, 3.4, 7.4, 11.2]) box(x, T1, -14.9, 1.3, T2 - T1 - 0.6, 1.3, 'stone', { b: 0.06, seg: 0.9 });
    for (const x of [1.6, 10.4]) glow(x, T2 - 0.7, -17, 3, 0.1, 0.14);
    // ---------- lower terrace. The east side stands on pillars over a hall at pit level, a cut with stairs links both halls.
    mass(-18, 12, -14, -9, 0, T1);
    mass(15, 18, -14, -9, 0, T1);
    mass(12, 18, -9, 9, T1 - 0.6, T1);
    ramp(13.5, -8.6, 0, 13.5, -14, T1, 2.55, 'stone', steps);
    for (const z of [-5.4, -1.8, 1.8, 5.4]) box(12.75, 0, z, 1.3, T1 - 0.6, 1.3, 'stone', { b: 0.06, seg: 0.9 });
    for (const z of [-5.4, 0, 5.4]) glow(15.6, T1 - 0.7, z, 0.14, 0.1, 3);
    box(16, 0, 3.6, 1.5, 1.2, 2.6, 'stone', { b: 0.05 });
    box(16, 0, -3.6, 1.5, 1.2, 2.6, 'stone', { b: 0.05 });
    // ---------- stairs between the levels
    ramp(-7, -2.4, 0, -7, -9, T1, 2.8, 'stone', steps);
    ramp(-16.4, -12.65, T1, -10, -12.65, T2, 2.4, 'stone', steps);
    mass(-10, -7.4, -14, -11.4, T1, T2);
    ramp(16.75, 4.2, T1, 16.75, -2.2, T2, 2.2, 'stone', steps);
    mass(15.6, 18, -4.6, -2.2, T1, T2);
    // ---------- centre block with a passage below and a bridge on each side
    mass(1.3, 3.4, -2.6, 2.6, 0, T1 - 0.5);
    mass(-3.4, 3.4, -2.6, 2.6, T1 - 0.5, T1, 'stone', C);
    glow(0, T1 - 0.58, 0, 0.14, 0.06, 3, C);
    mass(3.3, 12.1, -1.1, 1.1, T1 - 0.2, T1 + 0.02, 'wood', { b: 0.03, seg: 0.9 });
    for (const s of [-1, 1]) box(7.7, T1 - 0.45, s * 0.9, 8.7, 0.26, 0.16, 'trim', { ...deco, b: 0.02, seg: 3 });
    box(2.4, T1, 1.6, 1.4, 1.1, 1.4, 'stone', { b: 0.05 });
    // ---------- cut blocks, all on the saw grid. They wait in rows for the crane: on every terrace on its middle line and with the same
    // distance, 4 m below, in the openings of the hall, and 8.4 m above. Down in the pit they stand to the left and right of the stairs
    for (const [x, z, y, w, h, d] of [
      // pit
      [7.7, -5.8, -0.6, 2.4, 3, 2.4], // stands in the water
      [7.7, -4, -0.6, 1.2, 1.8, 1.2],
      [0, -6.2, 0, 2.4, 1.2, 1.2],
      [-9.8, -4.4, 0, 1.2, 1.2, 2.4],
      [4.2, 4.4, 0, 1.2, 1.2, 2.4],
      // lower terrace
      [-2.6, -11.5, T1, 2.4, 1.2, 1.2],
      [1.4, -11.5, T1, 2.4, 1.2, 1.2],
      [5.4, -11.5, T1, 1.2, 2.4, 2.4],
      [9.4, -11.5, T1, 2.4, 1.2, 1.2],
      [16.5, -11.5, T1, 1.2, 1.2, 2.4],
      [13.6, 5.4, T1, 1.2, 1.2, 2.4],
      [13.6, -5.4, T1, 1.2, 1.2, 2.4],
      // upper terrace
      [-19.2, -15.6, T2, 2.4, 1.2, 1.2],
      [-2.4, -15.6, T2, 2.4, 1.2, 1.2],
      [6, -15.6, T2, 1.2, 2.4, 2.4],
      [14.4, -15.6, T2, 2.4, 1.2, 1.2],
      [21.5, -8.2, T2, 2.4, 2.4, 1.2],
      [21.5, 0, T2, 1.2, 1.2, 2.4]
    ]) {
      box(x, y, z, w, h, d, 'stone', { b: 0.05, seg: 1 });
      box(x, y + h - 0.36, z, w + 0.05, 0.13, d + 0.05, 'accent', { ...deco, b: 0.01, seg: 3 });
    }
    // turquoise edge below every terrace
    for (const [top, x0, x1, z0, z1] of [
      [T2, -25, 18, -14.05, -13.95],
      [T2, 17.95, 18.05, -14, 14],
      [T2, -10, -7.4, -11.45, -11.35],
      [T2, -7.45, -7.35, -14, -11.4],
      [T1, -12, 12, -9.05, -8.95],
      [T1, 15, 18, -9.05, -8.95],
      [T1, 11.95, 12.05, -9, 9],
      [T1, -3.4, 3.4, -2.65, -2.55],
      [T1, 3.35, 3.45, -2.6, 2.6]
    ])
      paint(x0, x1, top - 0.3, top - 0.1, z0, z1);
    // ---------- water in the deep corners
    pool(-11.6, -3.8, 3, 8.8, { mat: 'floor' });
    // ---------- quarry faces: tall cuts of different height and depth
    [-25, -17, -8, 1, 9, 18, 26.4].forEach((x, i, a) => {
      // lower behind the crane, so that it stands against the sky
      if (i)
        mass(a[i - 1], x, -21.4 - (i % 2) * 0.5, -19 + (i % 3) * -0.3, -2, i === 4 || i === 5 ? 13.4 : 14.9 + ((i * 7) % 4) * 1.1, 'stone', {
          seg: 1.8
        });
    });
    [-19, -10, 0, 8, 19].forEach((z, i, a) => {
      if (i) mass(25 + (i % 3) * 0.3, 27.4 + (i % 2) * 0.5, a[i - 1], z, -2, 15 + ((i * 5) % 4) * 1.1, 'stone', { seg: 1.8 });
    });
    // a saw line and a turquoise ledge with lamps run around the whole pit, slanted stripes mark the way up
    for (const [y, h, mat] of [
      [9, 0.07, 'dark'],
      [11.4, 0.32, 'accent']
    ]) {
      box(0, y, -19.02, 50, h, 0.9, mat, { ...deco, b: 0.01, seg: 4 });
      box(25.05, y, 0, 0.9, h, 38, mat, { ...deco, b: 0.01, seg: 4 });
    }
    for (const x of [-20, -12.5, -3.5, 5, 13.5, 21]) sconce('x', -18.8, x, 11.2, 1);
    for (const z of [-14, -5, 4, 13]) sconce('z', 24.83, z, 11.2, -1);
    for (const [u, w] of [
      [-14.6, 1.7],
      [-12.8, 0.6]
    ]) {
      slash('x', -19.6, u, w, 3.2, T2, 17.1);
      slash('z', 25.6, u + 6.6, w, 3.2, T2, 17.1);
    }
    // ---------- gantry crane over the upper terrace with a block on the hook. One pair of legs stands on a footing, the other on a cut block
    {
      const Y = 17,
        Z = -16.1,
        beam = (x, y, w, h, d, mat, o) => box(x, y, Z, w, h, d, mat, { ...deco, b: 0.04, seg: 2, ...o });
      box(22.6, T2 - 0.03, -16.6, 1.6, 0.63, 1.6, 'dark', { b: 0.05, seg: 2 });
      for (const [x, y, z, half] of [
        [22.6, T2 + 0.6, -16.6, 0.55],
        [6, T2 + 2.4, -15.6, 0.9]
      ]) {
        for (const s of [-1, 1]) {
          const a = V(x, y - 0.06, z + s * half),
            b = V(x, Y + 0.1, Z + s * 0.4),
            L = a.distanceTo(b);
          box(x, (a.y + b.y - L) / 2, (a.z + b.z) / 2, 0.6, L, 0.42, 'paint', { b: 0.03, seg: 1.6, rx: Math.atan2(b.z - a.z, b.y - a.y) });
        }
        beam(x, Y - 0.5, 0.9, 0.6, 1.9, 'paint');
        box(x, y, z, 0.8, 0.3, half * 2 + 0.5, 'paint', { ...deco, b: 0.04, seg: 2 });
      }
      for (const s of [-0.62, 0.62]) {
        box(14.3, Y, Z + s, 20.4, 1.3, 0.4, 'paint', { ...deco, b: 0.04, seg: 1.6 });
        for (const y of [0, 1.22]) box(14.3, Y + y - 0.03, Z + s, 20.5, 0.14, 0.62, 'paint', { ...deco, b: 0.03, seg: 2.4 });
        box(14.3, Y + 2.2, Z + s * 1.3, 20.2, 0.07, 0.07, 'trim', { ...deco, b: 0.01, seg: 4 });
        for (let i = 0; i < 9; i++) box(4.3 + i * 2.5, Y + 1.2, Z + s * 1.3, 0.07, 1.05, 0.07, 'trim', { ...deco, b: 0.01, seg: 4 });
      }
      // trolley, hook and load
      beam(14, Y + 1.1, 2, 1, 2.1, 'paint');
      beam(14, Y - 0.75, 1.5, 0.8, 0.8, 'trim');
      for (const s of [-0.5, 0.5]) beam(14 + s, 15.6, 0.06, 0.9, 0.06, 'dark', { b: 0.01, seg: 6 });
      beam(14, 15.4, 1.9, 0.3, 0.4, 'trim');
      beam(14, 13.4, 2.6, 1.8, 1.8, 'stone', { b: 0.05 });
      for (const s of [-0.75, 0.75]) beam(14 + s, 13.36, 0.12, 1.9, 1.9, 'dark', { b: 0.02, seg: 3 });
    }
    // turquoise tool shed as a landmark
    box(-22.2, T2 - 0.03, -8, 3.2, 2.73, 4, 'paint', { b: 0.05, seg: 1 });
    box(-22.2, T2 + 2.7, -8, 3.6, 0.2, 4.4, 'paint', { b: 0.03, seg: 2 });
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
