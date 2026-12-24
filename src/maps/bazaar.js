// Bazaar: sunlit old town with alleys, walkable roofs and a domed plaza. Asymmetric, for 2 to 6 players.
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
export default {
  id: 'bazaar',
  name: 'Bazaar',
  desc: 'Narrow alleys, open rooftops, one plaza in the middle.',
  players: [2, 6],
  view: [
    [0, 8, 20.7],
    [0, 1.5, 0]
  ],
  detail: 1.3,
  theme: {
    sun: [-0.46, 0.8, 0.4],
    sunCol: [2.55, 2.1, 1.5],
    sky: {
      horizon: [0.62, 0.72, 0.74],
      mid: [0.27, 0.52, 0.74],
      zenith: [0.055, 0.2, 0.44],
      ground: [0.48, 0.44, 0.36],
      glow: [0.95, 0.85, 0.66],
      halo: [0.9, 0.7, 0.4],
      cloudLo: [0.62, 0.7, 0.76],
      cloudHi: [1.5, 1.42, 1.28],
      planet: 0.35,
      stars: 0
    },
    sea: { lo: [0.5, 0.62, 0.7], hi: [1.15, 1.1, 1.02] },
    ember: [1.1, 0.9, 0.5],
    fog: { col: [0.58, 0.65, 0.66], density: 0.0028 },
    tex: { stone: 'plaster', floor: 'pavers', dark: 'planks' },
    metal: { dark: 0 },
    pal: {
      stone: [
        [0.74, 0.55, 0.36],
        [0.6, 0.44, 0.3]
      ],
      floor: [
        [0.54, 0.41, 0.29],
        [0.4, 0.34, 0.27]
      ],
      copper: [
        [0.42, 0.25, 0.14],
        [0.1, 0.42, 0.45]
      ],
      dark: [
        [0.32, 0.21, 0.13],
        [0.24, 0.16, 0.11]
      ],
      wood: [
        [0.44, 0.29, 0.17],
        [0.33, 0.22, 0.14]
      ],
      rock: [
        [0.6, 0.46, 0.33],
        [0.42, 0.36, 0.3]
      ],
      trim: [
        [0.95, 0.5, 0.24],
        [0.8, 0.36, 0.18]
      ],
      cloth: [
        [0.78, 0.2, 0.1],
        [0.6, 0.14, 0.1]
      ]
    },
    // slightly raised on purpose: keeps interiors readable
    albedo: {
      stone: [1.5, 1.2, 0.88],
      floor: [1.3, 1.05, 0.78],
      copper: [0.6, 0.7, 0.7],
      dark: [0.8, 0.6, 0.45],
      rock: [0.5, 0.4, 0.3],
      cloth: [0.8, 0.22, 0.12],
      trim: [0.7, 0.5, 0.2]
    },
    glowCol: [3.6, 2.6, 1.5],
    bannerCol: [0.06, 0.36, 0.42],
    far: [0.52, 0.47, 0.4]
  },
  build(kit) {
    const N = { sym: false },
      raw = kit;
    // every piece is unique here: wrap the kit so nothing gets mirrored
    const box = (x, y, z, w, h, d, m, o) => raw.box(x, y, z, w, h, d, m, { ...o, ...N }),
      cyl = (x, y, z, a, b, h, n, m, o) => raw.cyl(x, y, z, a, b, h, n, m, { ...o, ...N }),
      glow = (x, y, z, w, h, d, o) => raw.glow(x, y, z, w, h, d, { ...o, ...N }),
      ramp = (a, b, c, d, e, f, w, m = 'stone', o) => raw.ramp(a, b, c, d, e, f, w, m, { ...o, ...N }),
      add = (g, m, o) => raw.add(g, m, { ...o, ...N });
    const { cover, pillar, wall, arch, dome, rock } = parts({ ...raw, box, cyl, glow, add }),
      deco = { solid: false };
    const flat = (x0, x1, z0, z1, top, th = 0.4, m = 'stone', o = {}) =>
      box((x0 + x1) / 2, top - th, (z0 + z1) / 2, x1 - x0, th, z1 - z0, m, { b: 0.05, seg: 0.9, ...o });
    /** roof rim made of low blocks with gaps, so roofs give cover but stay easy to enter */
    const rim = (axis, at, y, list, h = 0.95) => {
      for (const [a, b] of list)
        axis === 'x' ? cover((a + b) / 2, at, b - a, 0.42, h, y, { cap: 'dark' }) : cover(at, (a + b) / 2, 0.42, b - a, h, y, { cap: 'dark' });
    };
    /** market stall: counter, four posts, sloped cloth you can hop on */
    const stall = (x, z, ry = 0, w = 3) => {
      const c = Math.cos(ry),
        s = Math.sin(ry),
        P = (a, b) => [x + a * c + b * s, z - a * s + b * c];
      box(x, 0, z, w, 1.05, 0.9, 'wood', { ry, b: 0.05, seg: 0.6 });
      box(x, 1.03, z, w + 0.15, 0.1, 1.05, 'trim', { ry, b: 0.02, seg: 1 });
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const [px, pz] = P(a * w * 0.47, b * 0.85);
          box(px, 0, pz, 0.12, b > 0 ? 2.35 : 2.75, 0.12, 'wood', { ry, b: 0.02, seg: 2 });
        }
      box(x, 2.5, z, w + 0.5, 0.09, 2.3, 'cloth', { ry, rx: 0.2, b: 0.02, seg: 0.6 });
      for (let i = 0; i < 3; i++) {
        const [px, pz] = P((i - 1) * w * 0.28, -0.05);
        cyl(px, 1.12, pz, 0.2, 0.26, 0.24, 14, i % 2 ? 'cloth' : 'copper', deco);
      }
    };
    const crate = (x, y, z, s, ry = 0) => {
      box(x, y, z, s, s, s, 'wood', { ry, b: 0.04, seg: 0.7 });
      for (const h of [0.12, 0.8]) box(x, y + s * h, z, s + 0.05, s * 0.09, s + 0.05, 'trim', { ry, b: 0.015, seg: 2, ...deco });
    };
    const windows = (axis, at, dir, y, list) => {
      for (const p of list) {
        if (axis === 'x') {
          box(p, y, at, 1.0, 1.7, 0.16, 'dark', { b: 0.03, seg: 2, ...deco });
          box(p, y - 0.16, at + dir * 0.1, 1.4, 0.16, 0.4, 'trim', { b: 0.03, seg: 2, ...deco });
          box(p, y + 1.65, at + dir * 0.06, 1.3, 0.2, 0.26, 'copper', { b: 0.03, seg: 2, ...deco });
        } else {
          box(at, y, p, 0.16, 1.7, 1.0, 'dark', { b: 0.03, seg: 2, ...deco });
          box(at + dir * 0.1, y - 0.16, p, 0.4, 0.16, 1.4, 'trim', { b: 0.03, seg: 2, ...deco });
          box(at + dir * 0.06, y + 1.65, p, 0.26, 0.2, 1.3, 'copper', { b: 0.03, seg: 2, ...deco });
        }
      }
    };

    // ---------- ground
    box(0, -2, 0, 46, 2, 37, 'floor', { b: 0.12, seg: 0.9 });
    box(0, -0.5, 18.45, 46.2, 0.7, 0.3, 'copper', { b: 0.05 });
    // ---------- town front around the map, too high to climb even from the roofs (+2.4 m)
    for (const [a, b, h0, dep] of [
      [-26, -15, 9.4, 4],
      [-15, -6, 11.2, 5],
      [-6, 2, 9.2, 4],
      [2, 9, 12.4, 5],
      [9, 19, 10, 4],
      [19, 26, 13, 5]
    ]) {
      const h = h0 + 2.4,
        c = (a + b) / 2;
      box(c, -2, -18 - dep / 2, b - a, h + 2, dep, 'stone', { b: 0.12, seg: 1.5 });
      box(c, h - 0.3, -18 - dep / 2, b - a + 0.3, 0.35, dep + 0.4, 'trim', { b: 0.06, seg: 1.4 });
      for (const y of [5.2, 8.7]) windows('x', -17.96, 1, y, b - a > 8.5 ? [c - 2.6, c, c + 2.6] : [c - 1.5, c + 1.5]);
    }
    for (const [a, b, h0, dep] of [
      [-18, -8, 10.4, 4],
      [-8, 3, 9.2, 4],
      [3, 12, 12, 5],
      [12, 19, 9.6, 4]
    ]) {
      const h = h0 + 2.4,
        c = (a + b) / 2;
      box(-22 - dep / 2, -2, c, dep, h + 2, b - a, 'stone', { b: 0.12, seg: 1.5 });
      box(-22 - dep / 2, h - 0.3, c, dep + 0.4, 0.35, b - a + 0.3, 'trim', { b: 0.06, seg: 1.4 });
      for (const y of [5.2, 8.7]) windows('z', -21.96, 1, y, [c - 2, c + 2]);
    }
    for (const [a, b, h0, dep] of [
      [-18, -9, 9.6, 4],
      [-9, 2, 12.2, 5],
      [2, 11, 9.3, 4],
      [11, 19, 11, 5]
    ]) {
      const h = h0 + 2.4,
        c = (a + b) / 2;
      box(22 + dep / 2, -2, c, dep, h + 2, b - a, 'stone', { b: 0.12, seg: 1.5 });
      box(22 + dep / 2, h - 0.3, c, dep + 0.4, 0.35, b - a + 0.3, 'trim', { b: 0.06, seg: 1.4 });
      for (const y of [5.2, 8.7]) windows('z', 21.96, -1, y, [c - 2, c + 2]);
    }
    dome(-10.5, 13.6, -20.6, 2.6);
    dome(5.5, 14.8, -20.6, 2.2);
    dome(24.6, 14.6, -3.5, 2.7);
    dome(-24.6, 14.4, 7.5, 2.4);
    dome(24.5, 13.4, 15, 1.9);
    // ---------- tea house (north west): hollow, three doors, roof deck
    wall('z', -8.25, -13, -5, 0, 3.3, 0.5, [[-10.4, -8, 2.5]]);
    wall('z', -16.75, -13, -5, 0, 3.3, 0.5);
    wall('x', -5.25, -16.52, -8.48, 0, 3.3, 0.5, [[-14.6, -12.2, 2.5]]);
    wall('x', -12.75, -16.52, -8.48, 0, 3.3, 0.5, [[-12, -9.6, 2.5]]);
    flat(-17.1, -7.9, -13.1, -4.9, 3.6, 0.42);
    box(-7.86, 3.1, -9, 0.2, 0.34, 8.4, 'trim', { b: 0.04, ...deco });
    box(-12.5, 3.1, -4.86, 9.4, 0.34, 0.2, 'trim', { b: 0.04, ...deco });
    box(-12.6, 0, -9.4, 2.6, 1.0, 1.2, 'dark', { b: 0.06 });
    glow(-16.45, 2.2, -9, 0.06, 0.09, 5);
    glow(-10, 2.5, -5.55, 2.4, 0.08, 0.06);
    rim('z', -8.15, 3.6, [
      [-12.6, -9.6],
      [-7.4, -5.2]
    ]);
    rim('x', -5.15, 3.6, [[-12.6, -9.4]]);
    cover(-12.2, -10.6, 1.5, 1.5, 1.25, 3.6);
    box(-15.4, 3.6, -8.4, 0.5, 2.3, 3, 'stone', { b: 0.06 });
    ramp(-18.2, -3.6, 0, -18.2, -11.4, 3.6, 1.9);
    flat(-19.3, -17, -13.1, -11.3, 3.6, 0.45);
    // ---------- block with the minaret (north east)
    box(11.5, 0, -10.5, 7, 4.2, 7, 'stone', { b: 0.1 });
    box(11.5, 3.72, -10.5, 7.16, 0.3, 7.16, 'trim', { b: 0.05, seg: 1.4, ...deco });
    windows('x', -6.97, 1, 1.5, [9.8, 13.2]);
    windows('z', 7.97, -1, 1.5, [-10.5]);
    cyl(13.3, 4.2, -12.3, 1.35, 1.15, 8.6, 8, 'stone');
    cyl(13.3, 9.4, -12.3, 1.75, 1.75, 0.4, 8, 'trim');
    cyl(13.3, 12.6, -12.3, 1.5, 1.5, 0.35, 8, 'trim');
    dome(13.3, 12.9, -12.3, 1.3);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.39;
      glow(13.3 + Math.cos(a) * 1.17, 10.2, -12.3 + Math.sin(a) * 1.17, 0.12, 1.6, 0.12);
    }
    rim('x', -7.2, 4.2, [
      [8.4, 11],
      [13, 14.8]
    ]);
    rim('z', 8.2, 4.2, [[-13.8, -11.6]]);
    ramp(6.2, -15.05, 0, 14.2, -15.05, 4.2, 1.9);
    flat(14.1, 16.6, -16, -12.6, 4.194, 0.45);
    pillar(16, -15.4, 0, 3.8, 0.8);
    // ---------- plaza with a domed pavilion, heavy weapon inside
    box(0, 0, 0, 7.4, 1.0, 7.4, 'stone', { b: 0.08 });
    box(0, 0.84, 0, 7.6, 0.14, 7.6, 'copper', { b: 0.04, seg: 1.3 });
    ramp(-6.3, 1.1, 0, -3.7, 1.1, 1.0, 2.6);
    ramp(6.3, -1.1, 0, 3.7, -1.1, 1.0, 2.6);
    ramp(1.1, 6.3, 0, 1.1, 3.7, 1.0, 2.6);
    ramp(-1.1, -6.3, 0, -1.1, -3.7, 1.0, 2.6);
    for (const x of [-2.9, 2.9]) for (const z of [-2.9, 2.9]) pillar(x, z, 1, 3.7, 0.8);
    flat(-3.7, 3.7, -3.7, 3.7, 5.1, 0.5);
    box(0, 4.55, 0, 7.6, 0.16, 7.6, 'trim', { b: 0.04, seg: 1.3, ...deco });
    cyl(0, 5.1, 0, 2.7, 2.7, 0.7, 8, 'stone');
    dome(0, 5.8, 0, 2.5);
    cyl(0, 1, 0, 1.2, 1.1, 0.12, 28, 'trim');
    cover(-2.9, 0.1, 0.55, 2.6, 1.0, 1);
    cover(2.9, -0.1, 0.55, 2.6, 1.0, 1);
    for (const s of [-1, 1]) {
      glow(0, 4.42, s * 3.72, 4.6, 0.07, 0.05);
      glow(s * 3.72, 4.42, 0, 0.05, 0.07, 4.6);
    }
    // ---------- dyers' arcade (south west): open below, roof with cloth screens
    flat(-16.2, -7, 6, 13, 3.6, 0.45);
    box(-11.6, 3.12, 5.97, 9.4, 0.3, 0.2, 'trim', { b: 0.04, ...deco });
    box(-6.97, 3.12, 9.5, 0.2, 0.3, 7.2, 'trim', { b: 0.04, ...deco });
    for (const x of [-15.6, -11.6, -7.6]) for (const z of [6.6, 12.4]) pillar(x, z, 0, 3.15, 0.8);
    wall('x', 9.6, -13.8, -9.6, 0, 3.25, 0.5);
    for (const [x, z] of [
      [-14.2, 9.6],
      [-8.6, 10.2]
    ]) {
      cyl(x, 0, z, 0.75, 0.85, 0.95, 16, 'copper');
      cyl(x, 0.93, z, 0.68, 0.68, 0.05, 16, 'cloth', deco);
    }
    rim('x', 6.2, 3.6, [[-12.4, -9.6]]);
    rim('z', -7.2, 3.6, [[7.4, 9.8]]);
    box(-11, 3.6, 10.2, 3.6, 2.3, 0.16, 'cloth', { b: 0.03, seg: 0.7 });
    for (const x of [-12.9, -9.1]) box(x, 3.6, 10.2, 0.16, 2.7, 0.16, 'dark', { b: 0.03, seg: 2 });
    ramp(0.6, 11.7, 0, -7.05, 11.7, 3.6, 2.2);
    flat(-15.6, -13.4, -5, 6.05, 3.6, 0.3, 'wood', { b: 0.04 });
    for (const x of [-15.6, -13.4]) box(x, 3.5, 0.5, 0.14, 0.16, 10.9, 'trim', { b: 0.03, seg: 2, ...deco });
    arch(-14.5, 0.5, 1.5, 0, 0, 1.35, 0.3); // roof bridge
    // ---------- warehouse (south east): hollow, three doors, roof deck
    wall('z', 7.25, 4, 12, 0, 3.9, 0.5, [[7.2, 9.8, 2.6]]);
    wall('z', 16.75, 4, 12, 0, 3.9, 0.5, [[5.4, 7.8, 2.6]]);
    wall('x', 4.25, 7.48, 16.52, 0, 3.9, 0.5, [[10.4, 13, 2.6]]);
    wall('x', 11.75, 7.48, 16.52, 0, 3.9, 0.5, [[12.6, 15.2, 2.6]]);
    flat(6.9, 17.1, 3.9, 12.1, 4.2, 0.42);
    box(12, 3.7, 3.86, 10.4, 0.32, 0.2, 'trim', { b: 0.04, ...deco });
    box(6.86, 3.7, 8, 0.2, 0.32, 8.4, 'trim', { b: 0.04, ...deco });
    crate(11.6, 0, 8.4, 1.4);
    crate(13.05, 0, 8.4, 1.4);
    crate(11.6, 1.4, 8.4, 1.1);
    crate(15.7, 0, 10.6, 1.2);
    glow(12, 2.9, 11.46, 6, 0.09, 0.06);
    glow(7.55, 2.9, 5.6, 0.06, 0.09, 2.2);
    rim('x', 4.15, 4.2, [
      [7.6, 10.2],
      [14, 16.4]
    ]);
    rim('z', 7.15, 4.2, [[8.6, 11]]);
    cover(12.4, 8.8, 1.7, 1.4, 1.3, 4.2);
    box(15.2, 4.2, 9.6, 0.5, 2.2, 3.4, 'stone', { b: 0.06 });
    ramp(7.2, 13.35, 0, 15, 13.35, 4.2, 1.9);
    flat(14.9, 17.1, 12, 14.4, 4.2, 0.45);
    pillar(16.5, 13.8, 0, 3.8, 0.8);
    // ---------- cloth roofs across the eastern street: stepping stones between the two roofs
    for (const [x, y, z] of [
      [10.4, 3.5, -4.6],
      [12.4, 3.0, -1.4],
      [10.6, 3.5, 1.7]
    ]) {
      box(x, y - 0.12, z, 3, 0.12, 2.5, 'cloth', { b: 0.03, seg: 0.5 });
      for (const a of [-1.4, 1.4]) for (const b of [-1.15, 1.15]) box(x + a, 0, z + b, 0.13, y - 0.1, 0.13, 'wood', { b: 0.02, seg: 2 });
    }
    // ---------- street furniture that breaks the outer ring
    // gates close every long alley: each one spans from house to house and has one doorway off the centre line
    const gate = (axis, at, a, b, door) => {
      wall(axis, at, a, b, 0, 3.8, 0.6, [[...door, 2.7]]);
      axis === 'x'
        ? box((a + b) / 2, 3.68, at, b - a + 0.06, 0.22, 0.85, 'trim', { b: 0.04, seg: 2 })
        : box(at, 3.68, (a + b) / 2, 0.85, 0.22, b - a + 0.06, 'trim', { b: 0.04, seg: 2 });
    };
    gate('x', 5.7, -22.1, -16.1, [-19.6, -17.2]);
    gate('z', -3.4, -18.1, -9.6, [-16.6, -14.2]);
    gate('x', -6.6, 14.9, 22.1, [16.4, 18.8]);
    gate('x', 4.0, 17.1, 22.1, [19.2, 21.6]);
    gate('z', 3.6, 7.6, 18, [14.4, 16.8]);
    gate('z', -7.4, 13, 18, [14.2, 16.6]);
    // market rows: three stalls face the plaza, two stand against the house walls
    stall(-10.4, 1.4);
    stall(-10.4, -2.4);
    stall(9.8, -4.4, 0, 2.6);
    stall(-20.4, 0.8, Math.PI / 2);
    stall(-14, 16, 0);
    stall(-1.6, 9.3, 0, 2.6);
    // deliveries: crates stacked at the warehouse doors, the mill yard and the stairs
    crate(18.6, 0, 9.6, 1.3);
    crate(18.6, 0, 10.95, 1.3);
    crate(18.6, 1.3, 10.95, 1.0);
    crate(20.9, 0, -16.9, 1.3);
    crate(20.9, 0, -15.5, 1.3);
    crate(4.6, 0, -8.4, 1.3);
    crate(4.6, 0, -9.75, 1.3);
    crate(4.6, 1.3, -9.75, 1.0);
    crate(-21.2, 0, 10.4, 1.3);
    crate(-21.2, 0, 9, 1.0);
    cover(12, 16.4, 3, 0.9, 1.2);
    // south terrace: low balustrade with gaps above the clouds
    for (const [a, b] of [
      [-22, -14.5],
      [-11.5, -4],
      [-1, 7],
      [10, 16],
      [18.5, 22]
    ]) {
      cover((a + b) / 2, 18.1, b - a, 0.45, 1.0);
    }
    for (const x of [-14.3, -11.7, 9.8, 16.2]) {
      box(x, 0, 18.1, 0.6, 1.5, 0.6, 'stone', { b: 0.06 });
      glow(x, 1.5, 18.1, 0.3, 0.3, 0.3);
    }
    // rock below, palms of brass on the terrace corners
    rock(0, -8, 0, 25, 22, 20);
    rock(-15, -7, 9, 13, 18, 11);
    rock(15, -7, 9, 13, 18, 11);
    rock(-14, -7, -14, 14, 18, 11);
    rock(14, -7, -14, 14, 18, 11);
    arch(1.5, 22.5, 7, 0, -7, 9, 0.6);
    cyl(1.5 - 7, -16, 22.5, 1.6, 0.9, 10, 6, 'rock');
    cyl(1.5 + 7, -16, 22.5, 1.6, 0.9, 10, 6, 'rock');
    const S = [
      [-20.4, 0, -16.2],
      [-12.6, 0, -15.8],
      [-10.4, 0, -11.2],
      [3.2, 0, -13.6],
      [19.8, 0, -16.2],
      [20.4, 0, -2.6],
      [20.2, 0, 15.8],
      [14.2, 0, 6.2],
      [8, 0, 16],
      [-2.4, 0, 14.6],
      [-19.8, 0, 16],
      [-11.6, 0, 11.2],
      [-20.4, 0, 7],
      [-15.8, 3.6, -11.6],
      [16.2, 4.2, 8.6],
      [-14.8, 3.6, 11.6]
    ];
    return {
      spawns: spawns(S.map(([x, y, z]) => [x, y, z, face(x, z), x > 0 ? 0 : 1])),
      pads: [kit.pad(V(19.6, 0, -11.2), V(10.4, 4.2, 7), 2.4), kit.pad(V(-19.2, 0, 3.7), V(-13.4, 3.6, -7), 2.4)],
      heavy: V(0, 1.12, 0),
      zones: [V(12, 0, -2), V(0, 1.1, 0), V(-12, 0, 4)],
      ammo: [V(-14.4, 0, -7), V(9.2, 0, 10.4), V(3.6, 0, -16), V(-17.8, 0, 14.6)],
      bounds: { x: 22, z: 18 },
      killY: -14,
      center: V(-5.6, 0, 4.6),
      banners: [
        [-10.5, 8.8, -17.9, 1.5, 4, 0],
        [5.5, 9, -17.9, 1.5, 4, 0],
        [-21.9, 8.8, -2.5, 1.5, 3.6, Math.PI / 2],
        [21.9, 9, -3.5, 1.5, 4, -Math.PI / 2],
        [21.9, 8.6, 6.5, 1.4, 3.2, -Math.PI / 2],
        [-2.9, 4.5, 3.76, 1, 1.9, 0],
        [2.9, 4.5, -3.76, 1, 1.9, Math.PI],
        [11.6, 3.6, 12.06, 1.4, 1, 0]
      ]
    };
  }
};
