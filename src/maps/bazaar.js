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
  steps: { body: 'stone', top: 'wood' },
  theme: {
    sun: [-0.46, 0.8, 0.4],
    sunCol: [3.0, 2.3, 1.45],
    sky: {
      horizon: [0.68, 0.7, 0.66],
      mid: [0.2, 0.46, 0.72],
      zenith: [0.035, 0.16, 0.44],
      ground: [0.48, 0.44, 0.36],
      glow: [0.95, 0.85, 0.66],
      halo: [0.9, 0.7, 0.4],
      cloudLo: [0.62, 0.7, 0.76],
      cloudHi: [1.5, 1.42, 1.28],
      planet: 0.35,
      stars: 0,
      puffs: 0.35
    },
    sea: { lo: [0.5, 0.62, 0.7], hi: [1.15, 1.1, 1.02] },
    drift: [
      ['sand', [1.0, 0.78, 0.5], 1.2],
      ['dust', [1.3, 1.1, 0.8], 1]
    ],
    fog: { col: [0.66, 0.6, 0.5], density: 0.0026, haze: 0.0035 },
    grade: { lo: [0.95, 0.99, 1.07], hi: [1.035, 1.0, 0.95] },
    tex: { stone: 'plaster', floor: 'pavers', dark: 'planks', paint: 'plaster', paint2: 'plaster', accent: 'shingle' },
    metal: { dark: 0, paint: 0, paint2: 0, accent: 0.1 },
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
        [0.3, 0.2, 0.13]
      ],
      // lime and rose clay on some of the houses around, glazed turquoise tiles on every dome
      paint: [
        [0.7, 0.4, 0.27],
        [0.56, 0.33, 0.24]
      ],
      paint2: [
        [0.8, 0.7, 0.55],
        [0.64, 0.5, 0.36]
      ],
      accent: [
        [0.03, 0.4, 0.44],
        [0.02, 0.27, 0.34]
      ],
      leaf: [
        [0.16, 0.3, 0.08],
        [0.3, 0.38, 0.12]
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
      copper: [0.7, 0.55, 0.42],
      paint: [1.4, 0.95, 0.7],
      paint2: [1.5, 1.35, 1.1],
      accent: [0.2, 0.7, 0.75],
      dark: [0.8, 0.6, 0.45],
      rock: [0.5, 0.4, 0.3],
      cloth: [0.8, 0.22, 0.12],
      trim: [0.7, 0.5, 0.2]
    },
    glowCol: [3.6, 2.6, 1.5],
    bannerCol: [0.06, 0.36, 0.42],
    land: 'mesas',
    far: [0.62, 0.42, 0.28]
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
    const { flat, cover, crate, pillar, wall, arch, dome, rock, palm, rope, bunting, creeper } = parts(
        { ...raw, box, cyl, glow, add },
        { slab: { b: 0.05, seg: 0.9 } }
      ),
      deco = { solid: false };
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
    for (const [a, b, h0, dep, m] of [
      [-26, -15, 9.4, 4, 'stone'],
      [-15, -6, 11.2, 5, 'paint'],
      [-6, 2, 9.2, 4, 'paint2'],
      [2, 9, 12.4, 5, 'stone'],
      [9, 19, 10, 4, 'paint'],
      [19, 26, 13, 5, 'paint2']
    ]) {
      const h = h0 + 2.4,
        c = (a + b) / 2;
      box(c, -2, -18 - dep / 2, b - a, h + 2, dep, m, { b: 0.12, seg: 1.5 });
      box(c, h - 0.3, -18 - dep / 2, b - a + 0.3, 0.35, dep + 0.4, 'trim', { b: 0.06, seg: 1.4 });
      for (const y of [5.2, 8.7]) windows('x', -17.96, 1, y, b - a > 8.5 ? [c - 2.6, c, c + 2.6] : [c - 1.5, c + 1.5]);
    }
    for (const [a, b, h0, dep, m] of [
      [-18, -8, 10.4, 4, 'paint2'],
      [-8, 3, 9.2, 4, 'paint2'],
      [3, 12, 12, 5, 'paint'],
      [12, 19, 9.6, 4, 'stone']
    ]) {
      const h = h0 + 2.4,
        c = (a + b) / 2;
      box(-22 - dep / 2, -2, c, dep, h + 2, b - a, m, { b: 0.12, seg: 1.5 });
      box(-22 - dep / 2, h - 0.3, c, dep + 0.4, 0.35, b - a + 0.3, 'trim', { b: 0.06, seg: 1.4 });
      for (const y of [5.2, 8.7]) windows('z', -21.96, 1, y, [c - 2, c + 2]);
    }
    for (const [a, b, h0, dep, m] of [
      [-18, -9, 9.6, 4, 'stone'],
      [-9, 2, 12.2, 5, 'paint2'],
      [2, 11, 9.3, 4, 'paint'],
      [11, 19, 11, 5, 'stone']
    ]) {
      const h = h0 + 2.4,
        c = (a + b) / 2;
      box(22 + dep / 2, -2, c, dep, h + 2, b - a, m, { b: 0.12, seg: 1.5 });
      box(22 + dep / 2, h - 0.3, c, dep + 0.4, 0.35, b - a + 0.3, 'trim', { b: 0.06, seg: 1.4 });
      for (const y of [5.2, 8.7]) windows('z', 21.96, -1, y, [c - 2, c + 2]);
    }
    dome(-10.5, 13.6, -20.6, 2.6, 'accent');
    dome(5.5, 14.8, -20.6, 2.2, 'accent');
    dome(24.6, 14.6, -3.5, 2.7, 'accent');
    dome(-24.6, 14.4, 7.5, 2.4, 'accent');
    dome(24.5, 13.4, 15, 1.9, 'accent');
    // a golden ring below every dome, rugs hung out of the windows, palms on the roofs
    for (const [x, y, z, r] of [
      [-10.5, 13.6, -20.6, 2.6],
      [5.5, 14.8, -20.6, 2.2],
      [24.6, 14.6, -3.5, 2.7],
      [-24.6, 14.4, 7.5, 2.4],
      [24.5, 13.4, 15, 1.9],
      [13.3, 12.9, -12.3, 1.3],
      [0, 5.8, 0, 2.5]
    ])
      cyl(x, y - 0.06, z, r + 0.09, r + 0.09, 0.16, 24, 'trim', deco);
    const rug = (axis, at, u, y, m, k = 1) => {
      const f = (d, w, h, off, mm) =>
        axis === 'x'
          ? box(u, y + d, at, w, h, 0.05 + off, mm, { ...deco, b: 0, seg: 2 })
          : box(at, y + d, u, 0.05 + off, h, w, mm, { ...deco, b: 0, seg: 2 });
      f(0, 1.2 * k, 2.1, 0, m);
      for (const d of [0.16, 0.95, 1.75]) f(d, 1.2 * k + 0.02, 0.16, 0.02, 'trim');
    };
    for (const [x, m] of [
      [-23.4, 'cloth'],
      [-2, 'accent'],
      [14, 'cloth']
    ])
      rug('x', -17.93, x, 6.2, m);
    for (const [z, m] of [
      [-13, 'accent'],
      [5.5, 'cloth'],
      [15.5, 'accent']
    ])
      rug('z', -21.93, z, 6.2, m);
    for (const [z, m] of [
      [-13.5, 'cloth'],
      [15, 'accent']
    ])
      rug('z', 21.93, z, 6.2, m);
    for (const [x, y, z, h] of [
      [-20.5, 11.8, -20.4, 4.6],
      [-1.4, 11.6, -20.2, 5.2],
      [13.6, 12.4, -20.2, 4.4],
      [-24.2, 11.6, -3, 4.8],
      [24.2, 11.7, 6, 5]
    ])
      palm(x, y, z, h);
    // flags across the town for the market days, higher than anybody jumps from the roofs
    const flags = ['cloth', 'trim', 'accent', 'paint2'];
    bunting([-21.9, 11.4, 5], [12.2, 11.9, -12], 1.6, 34, flags);
    bunting([21.9, 11.6, 9], [13.8, 11.9, -11.2], 1, 20, flags);
    bunting([-21.9, 11.4, 9], [21.9, 11.6, 12], 2.2, 40, flags);
    bunting([-21.9, 11.2, -7], [3, 11.4, -17.9], 1.4, 24, flags);
    for (const [x, y, z, nx, nz, d] of [
      [-16.95, 3.7, -7, -1, 0, 1.6],
      [8, 4.3, -8.4, -1, 0, 1.5],
      [16.95, 4.3, 5, 1, 0, 1.6],
      [-7, 3.7, 11, 1, 0, 1.3]
    ])
      creeper(x, y, z, nx, nz, d, N);
    // ---------- tea house (north west): hollow, three doors, roof deck
    wall('z', -8.25, -13, -5, 0, 3.3, 0.5, [[-10.4, -8, 2.5]]);
    wall('z', -16.75, -13, -5, 0, 3.3, 0.5);
    wall('x', -5.25, -16.52, -8.48, 0, 3.3, 0.5, [[-14.6, -12.2, 2.5]]);
    wall('x', -12.75, -16.52, -8.48, 0, 3.3, 0.5, [[-12, -9.6, 2.5]]);
    flat(-17.1, -7.9, -13.1, -4.9, 3.6, 0.42);
    box(-7.86, 3.1, -9, 0.2, 0.34, 8.4, 'trim', { b: 0.04, ...deco });
    box(-12.5, 3.1, -4.86, 9.4, 0.34, 0.2, 'trim', { b: 0.04, ...deco });
    // the counter stands in the middle of the room
    box(-12.5, 0, -9, 2.6, 1.0, 1.2, 'dark', { b: 0.06 });
    glow(-16.45, 2.2, -9, 0.06, 0.09, 5);
    glow(-10, 2.5, -5.55, 2.4, 0.08, 0.06);
    rim('z', -8.15, 3.6, [
      [-12.6, -9.6],
      [-7.4, -5.2]
    ]);
    rim('x', -5.15, 3.6, [[-12.6, -9.4]]);
    cover(-12.5, -9, 1.5, 1.5, 1.25, 3.6);
    box(-15.4, 3.6, -9, 0.5, 2.3, 3, 'stone', { b: 0.06 });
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
    dome(13.3, 12.9, -12.3, 1.3, 'accent');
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
    dome(0, 5.8, 0, 2.5, 'accent');
    cyl(0, 1, 0, 1.2, 1.1, 0.12, 28, 'trim');
    cover(-2.9, -1.35, 0.55, 1.7, 1.0, 1);
    cover(2.9, 1.35, 0.55, 1.7, 1.0, 1);
    for (const s of [-1, 1]) {
      glow(0, 4.42, s * 3.72, 4.6, 0.07, 0.05);
      glow(s * 3.72, 4.42, 0, 0.05, 0.07, 4.6);
    }
    // ---------- dyers' arcade (south west): open below, roof with cloth screens
    flat(-16.2, -7, 6, 13, 3.6, 0.45);
    box(-11.6, 3.12, 5.97, 9.4, 0.3, 0.2, 'trim', { b: 0.04, ...deco });
    box(-6.97, 3.12, 9.5, 0.2, 0.3, 7.2, 'trim', { b: 0.04, ...deco });
    for (const x of [-15.6, -11.6, -7.6]) for (const z of [6.6, 12.4]) pillar(x, z, 0, 3.15, 0.8);
    // one vat at either end of the wall, both in line with it and with the middle pillars
    wall('x', 9.6, -13.7, -9.5, 0, 3.25, 0.5);
    for (const [x, z] of [
      [-14.9, 9.6],
      [-8.3, 9.6]
    ]) {
      cyl(x, 0, z, 0.75, 0.85, 0.95, 16, 'copper');
      cyl(x, 0.93, z, 0.68, 0.68, 0.05, 16, 'cloth', deco);
    }
    rim('x', 6.2, 3.6, [[-13, -10.2]]);
    rim('z', -7.2, 3.6, [[7.4, 9.8]]);
    box(-11.6, 3.6, 9.6, 3.6, 2.3, 0.16, 'cloth', { b: 0.03, seg: 0.7 });
    for (const x of [-13.5, -9.7]) box(x, 3.6, 9.6, 0.16, 2.7, 0.16, 'dark', { b: 0.03, seg: 2 });
    ramp(0.6, 11.7, 0, -7.05, 11.7, 3.6, 2.2);
    flat(-15.6, -13.4, -5, 6.05, 3.6, 0.3, 'wood', { b: 0.04 });
    for (const x of [-15.6, -13.4]) box(x, 3.5, 0.5, 0.14, 0.16, 10.9, 'trim', { b: 0.03, seg: 2, ...deco });
    arch(-14.5, 1.1, 1.5, Math.PI / 2, 0, 1.35, 0.3); // holds the roof bridge, the lane of the market goes through it
    // ---------- warehouse (south east): hollow, three doors, roof deck
    wall('z', 7.25, 4, 12, 0, 3.9, 0.5, [[7.2, 9.8, 2.6]]);
    wall('z', 16.75, 4, 12, 0, 3.9, 0.5, [[5.4, 7.8, 2.6]]);
    wall('x', 4.25, 7.48, 16.52, 0, 3.9, 0.5, [[10.4, 13, 2.6]]);
    wall('x', 11.75, 7.48, 16.52, 0, 3.9, 0.5, [[12.6, 15.2, 2.6]]);
    flat(6.9, 17.1, 3.9, 12.1, 4.2, 0.42);
    box(12, 3.7, 3.86, 10.4, 0.32, 0.2, 'trim', { b: 0.04, ...deco });
    box(6.86, 3.7, 8, 0.2, 0.32, 8.4, 'trim', { b: 0.04, ...deco });
    // goods in the middle of the hall, more of them in a row along the wall beside the doors
    crate(11.28, 0, 8, 1.4);
    crate(12.72, 0, 8, 1.4);
    crate(12, 1.4, 8, 1.1);
    for (const z of [9.55, 10.85]) crate(15.9, 0, z, 1.2);
    glow(12, 2.9, 11.46, 6, 0.09, 0.06);
    glow(7.55, 2.9, 5.6, 0.06, 0.09, 2.2);
    rim('x', 4.15, 4.2, [
      [7.6, 10.2],
      [14, 16.4]
    ]);
    rim('z', 7.15, 4.2, [[8.6, 11]]);
    cover(12, 8, 1.7, 1.4, 1.3, 4.2);
    box(15.2, 4.2, 8, 0.5, 2.2, 3.4, 'stone', { b: 0.06 });
    ramp(7.2, 13.35, 0, 15, 13.35, 4.2, 1.9);
    flat(14.9, 17.1, 12, 14.4, 4.2, 0.45);
    pillar(16.5, 13.8, 0, 3.8, 0.8);
    // ---------- cloth roofs across the eastern street: stepping stones between the two roofs
    for (const [x, y, z] of [
      [11.6, 3.5, -4.55],
      [11.6, 3.0, -1.5],
      [11.6, 3.5, 1.55]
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
    // market: the lane between two rows of stalls leads to the ramps of the pavilion, one stall closes it in the west. In the east
    // the stalls stand below the cloth roofs. Every counter faces the lane its customers walk on
    stall(-10.4, -1.6);
    stall(-10.4, 3.8, Math.PI);
    stall(-20.4, 1.1, Math.PI / 2, 2.6);
    stall(11.6, -4.55, 0, 2);
    stall(11.6, 1.55, Math.PI, 2);
    stall(6.7, -10.5, -Math.PI / 2);
    stall(-2.4, 9.35, Math.PI, 2.6);
    stall(-11.6, 14.3);
    // a palm in a round bed is the middle of the two small squares
    for (const [x, z] of [
      [2.2, -11.6],
      [-1.9, 15.2]
    ]) {
      cyl(x, 0, z, 1.25, 1.15, 0.85, 20, 'stone', { b: 0.05 });
      cyl(x, 0.82, z, 1.22, 1.22, 0.12, 20, 'trim');
      cyl(x, 0.9, z, 1, 1, 0.06, 20, 'dark', deco);
      palm(x, 0.9, z, 5.4);
    }
    // deliveries: crates in rows against the walls, beside the doors they go through
    for (const [x, a, b] of [
      [17.72, 9.6, 10.95],
      [21.3, -17.2, -15.85],
      [-21.3, 8.9, 10.25]
    ]) {
      crate(x, 0, a, 1.3);
      crate(x, 0, b, 1.3);
      crate(x, 1.3, b, 1.0);
    }
    cover(12.8, 16.3, 3, 0.9, 1.2);
    // south terrace: low balustrade with gaps above the clouds
    // each stretch between two gates has its opening in the middle, with a lamp at either side
    for (const [a, b] of [
      [-22, -16.2],
      [-13.2, -3.4],
      [-0.4, 11.3],
      [14.3, 22]
    ]) {
      cover((a + b) / 2, 18.1, b - a, 0.45, 1.0);
    }
    for (const x of [-16, -13.4, -3.2, -0.6, 11.5, 14.1]) {
      box(x, 0, 18.1, 0.6, 1.5, 0.6, 'stone', { b: 0.06 });
      glow(x, 1.5, 18.1, 0.3, 0.3, 0.3);
    }
    // rock below, palms of brass on the terrace corners
    rock(0, -8, 0, 25, 22, 20);
    rock(-15, -7, 9, 13, 18, 11);
    rock(15, -7, 9, 13, 18, 11);
    rock(-14, -7, -14, 14, 18, 11);
    rock(14, -7, -14, 14, 18, 11);
    for (const [x, z, h] of [
      [-19, 20.6, 9.5],
      [-12.8, 21.2, 10.5],
      [11.4, 20.8, 10],
      [18.2, 20.4, 9]
    ])
      palm(x, -4, z, h);
    arch(1.5, 22.5, 7, 0, -7, 9, 0.6);
    cyl(1.5 - 7, -16, 22.5, 1.6, 0.9, 10, 6, 'rock');
    cyl(1.5 + 7, -16, 22.5, 1.6, 0.9, 10, 6, 'rock');
    const S = [
      [-20.4, 0, -16.2],
      [-12.6, 0, -15.8],
      [-10.4, 0, -11.2],
      [4.6, 0, -14.4],
      [19.8, 0, -16.2],
      [20.4, 0, -2.6],
      [20.2, 0, 15.8],
      [14.2, 0, 6.2],
      [8, 0, 16],
      [-5.6, 0, 15],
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
      zones: [V(11.6, 0, -1.5), V(0, 1.1, 0), V(-10.4, 0, 1.1)],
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
