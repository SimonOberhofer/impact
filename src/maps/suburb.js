// Suburb: two flat-roofed houses face each other across a street with two school buses. Every house can be crossed on both floors.
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** upper floor, roof */
const U = 3.5,
  R = 6.8;
export default {
  id: 'suburb',
  name: 'Suburb',
  desc: 'Two houses, one street, two school buses. Windows on every side.',
  players: [2, 6],
  view: [
    [-6, 7.5, -12],
    [5, 1.5, 3]
  ],
  detail: 1.9,
  theme: {
    drift: [
      ['leaf', [0.3, 0.42, 0.1], 0.6],
      ['pollen', [1.2, 1.1, 0.7], 0.9]
    ],
    sun: [0.46, 0.7, -0.4],
    sunCol: [2.7, 2.2, 1.58],
    sky: {
      horizon: [0.56, 0.78, 0.94],
      mid: [0.17, 0.48, 0.86],
      zenith: [0.04, 0.22, 0.58],
      ground: [0.46, 0.5, 0.46],
      glow: [1.0, 0.94, 0.8],
      halo: [0.8, 0.68, 0.44],
      cloudLo: [0.7, 0.8, 0.88],
      cloudHi: [1.5, 1.46, 1.36],
      planet: 0,
      stars: 0,
      puffs: 0.75
    },
    sea: { lo: [0.5, 0.66, 0.7], hi: [1.1, 1.12, 1.08] },
    fog: { col: [0.56, 0.72, 0.86], density: 0.0022, haze: 0.0012 },
    grade: { lo: [0.96, 0.99, 1.06], hi: [1.03, 1.005, 0.95] },
    lamps: 2,
    glowCol: [3.4, 2.9, 2.1],
    land: 'mountains',
    tex: {
      stone: 'siding',
      floor: 'pavers',
      copper: 'smooth',
      dark: 'smooth',
      rock: 'grass',
      cloth: 'asphalt',
      trim: 'matte',
      paint: 'siding',
      paint2: 'siding',
      facade: 'shingle',
      accent: 'bark',
      paint3: 'matte'
    },
    sound: { paint3: 'metal', paint4: 'metal' }, // the bus and a car
    metal: { copper: 0.3, dark: 0.1, trim: 0, paint: 0, paint2: 0, facade: 0 },
    pal: {
      stone: [
        [0.86, 0.72, 0.4],
        [0.78, 0.64, 0.34]
      ],
      floor: [
        [0.62, 0.6, 0.56],
        [0.5, 0.49, 0.47]
      ],
      copper: [
        [0.5, 0.53, 0.56],
        [0.42, 0.44, 0.47]
      ],
      dark: [
        [0.12, 0.14, 0.16],
        [0.09, 0.1, 0.12]
      ],
      rock: [
        [0.16, 0.34, 0.08],
        [0.3, 0.44, 0.12]
      ],
      cloth: [
        [0.27, 0.28, 0.3],
        [0.2, 0.21, 0.23]
      ],
      trim: [
        [0.88, 0.87, 0.83],
        [0.84, 0.83, 0.79]
      ],
      paint: [
        [0.32, 0.62, 0.62],
        [0.26, 0.53, 0.54]
      ],
      paint2: [
        [0.82, 0.42, 0.34],
        [0.73, 0.35, 0.28]
      ],
      facade: [
        [0.25, 0.2, 0.2],
        [0.21, 0.17, 0.175]
      ],
      accent: [
        [0.34, 0.24, 0.16],
        [0.25, 0.19, 0.13]
      ],
      wood: [
        [0.54, 0.36, 0.21],
        [0.42, 0.27, 0.16]
      ],
      leaf: [
        [0.12, 0.3, 0.07],
        [0.24, 0.42, 0.1]
      ],
      paint3: [
        [0.95, 0.6, 0.04],
        [0.88, 0.53, 0.03]
      ],
      paint4: [
        [0.1, 0.34, 0.42],
        [0.08, 0.29, 0.36]
      ]
    },
    albedo: {
      stone: [1.2, 1.05, 0.7],
      floor: [0.9, 0.88, 0.84],
      copper: [0.7, 0.72, 0.75],
      rock: [0.35, 0.5, 0.2],
      cloth: [0.4, 0.41, 0.43],
      trim: [1.35, 1.32, 1.25],
      paint: [0.6, 1.1, 1.1],
      paint2: [1.2, 0.72, 0.62],
      facade: [0.35, 0.32, 0.32],
      wood: [0.9, 0.65, 0.42],
      paint3: [1.1, 0.75, 0.15],
      paint4: [0.3, 0.6, 0.7]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow } = kit,
      { flat, cover, facade, car, wheel, tree, bush, rope } = parts(kit, { seed: 4, slab: { b: 0.03, seg: 1 } }),
      deco = { solid: false },
      C = { sym: false };
    // ---------- ground: street with pavements, lawns, a path around the houses
    flat(-5, 5, -16, 16, 0, 1.5, 'cloth', C);
    flat(5, 7.2, -16, 16, 0.07, 1.5, 'floor');
    flat(7.2, 25, -16, 16, 0, 1.5, 'rock');
    for (const z of [-13, -7.8, -2.6, 2.6, 7.8, 13]) flat(-0.09, 0.09, z - 1.1, z + 1.1, 0.012, 0.02, 'trim', { ...C, ...deco, b: 0.004, seg: 3 });
    flat(7.2, 9, -1.1, 1.1, 0.07, 0.3, 'floor');
    flat(7.2, 17.4, 5.7, 11, 0.07, 0.3, 'floor');
    flat(18.2, 20.8, -6, 5.8, 0.06, 0.3, 'floor');
    // ---------- the house (its twin stands across the street)
    // outside wooden siding, inside plaster
    const wall = (axis, at, a, b, y, h, holes, side) => facade(axis, at, a, b, y, h, 0.3, holes, { mat: 'stone', lining: ['trim', side] });
    flat(8.9, 18.1, -5.6, 5.6, 0.08, 0.5, 'wood');
    const G = U - 0.1, // the walls below end inside the upper floor
      window = [1, 2.4],
      door = [0, 2.5];
    // ground floor: living room at the front, kitchen and stairs at the back, one wide opening between them
    wall(
      'z',
      9,
      -5.65,
      5.65,
      0,
      G,
      [
        [-4.6, -2.4, ...window],
        [-1.15, 1.15, ...door],
        [2.5, 4.7, ...window]
      ],
      1
    );
    wall('z', 18, -5.65, 5.65, 0, G, [[-5, -2.7, ...door]], -1);
    wall('x', -5.5, 9.15, 17.85, 0, G, [[10.3, 12.7, ...window]], 1);
    wall('x', 5.5, 9.15, 17.85, 0, G, [[10.4, 12.8, ...door]], -1);
    facade('z', 13.7, -5.35, 5.35, 0.08, U - 0.28, 0.2, [[-1.7, 1.7, 0, 2.6]], { mat: 'trim', frame: 'wood' });
    ramp(16.9, 4.3, 0.08, 16.9, -2, U, 1.44, 'wood', { cheek: 'trim' });
    // upper floor: one room around the stairwell
    flat(8.7, 15.95, -5.8, 5.8, U, 0.3, 'wood');
    flat(15.95, 18.3, -5.8, -2, U, 0.3, 'wood');
    flat(15.95, 18.3, 4.5, 5.8, U, 0.3, 'wood');
    box(18.22, U - 0.3, 1.25, 0.16, 0.3, 6.5, 'wood', { b: 0.03, seg: 2 });
    box(15.9, U, 1.25, 0.1, 0.95, 6.5, 'trim', { b: 0.02, seg: 2 });
    box(15.9, U + 0.95, 1.25, 0.18, 0.07, 6.6, 'wood', { b: 0.02, seg: 3 });
    const H = R - 0.25 - U, // the walls reach into the roof, so no sun gets in between
      wide = [0.95, 2.3],
      gate = [0, 2.4];
    wall(
      'z',
      9,
      -5.65,
      5.65,
      U,
      H,
      [
        [-4.6, -1.5, ...wide],
        [1.5, 4.6, ...wide]
      ],
      1
    );
    wall(
      'z',
      18,
      -5.65,
      5.65,
      U,
      H,
      [
        [-5, -2.7, ...gate],
        [0.2, 2.6, ...wide]
      ],
      -1
    );
    wall('x', -5.5, 9.15, 17.85, U, H, [[11.6, 14.2, ...wide]], 1);
    wall('x', 5.5, 9.15, 17.85, U, H, [[11, 13.4, ...gate]], -1);
    // flat roof with a wide edge, plaster below it
    flat(8.1, 19, -6.4, 6.4, R - 0.12, 0.3, 'dark', { seg: 1.4 });
    flat(9.1, 17.9, -5.4, 5.4, R - 0.4, 0.03, 'trim', { ...deco, b: 0.005, seg: 1.4 });
    flat(9.1, 15.95, -5.4, 5.4, U - 0.3, 0.03, 'trim', { ...deco, b: 0.005, seg: 1.4 });
    for (const x of [8.05, 19.05]) box(x, 6.36, 0, 0.12, 0.5, 13, 'trim', { b: 0.02, seg: 2 });
    for (const z of [-6.45, 6.45]) box(13.55, 6.36, z, 11.1, 0.5, 0.12, 'trim', { b: 0.02, seg: 2 });
    cover(15.6, -2.6, 1.6, 1.6, 1.3, R - 0.12, { mat: 'paint2', cap: 'dark' });
    for (const [x, y, z] of [
      [11.3, U, 0],
      [15, U, -3.8],
      [11.6, R - 0.1, 2.8],
      [11.6, R - 0.1, -2.8]
    ])
      glow(x, y - 0.39, z, 0.9, 0.06, 0.5);
    // sofa against the partition, kitchen counter along the wall, above a bed between the windows and drawers along the stairs
    box(13.06, 0, -3.5, 1.1, 0.5, 2.8, 'dark', { b: 0.05, seg: 1.2 });
    box(13.43, 0.4, -3.5, 0.36, 0.6, 2.8, 'dark', { b: 0.08, seg: 1.2 });
    for (const z of [-4.8, -2.2]) box(13, 0.4, z, 1.1, 0.32, 0.24, 'dark', { b: 0.06, seg: 2 });
    // the television opposite, below the window
    box(9.42, 0.08, -3.5, 0.5, 0.42, 2, 'wood', { b: 0.03, seg: 1.4 });
    box(9.4, 0.49, -3.5, 0.07, 0.62, 1.1, 'dark', { b: 0.02, seg: 2 });
    box(14.23, 0, 3.96, 0.9, 1, 2.8, 'trim', { b: 0.02, seg: 1.2 });
    box(14.28, 1, 3.9, 1, 0.07, 2.9, 'wood', { b: 0.02, seg: 2 });
    box(10.4, U, 0, 2.2, 0.34, 1.9, 'wood', { b: 0.03, seg: 1.2 });
    box(10.4, U + 0.3, 0, 2.1, 0.24, 1.8, 'trim', { b: 0.08, seg: 1.2 });
    box(9.23, U, 0, 0.16, 1, 1.9, 'wood', { b: 0.02, seg: 1.4 });
    box(15.46, U, 1.25, 0.8, 1.1, 2.2, 'wood', { b: 0.03, seg: 1.2 });
    // balcony with stairs into the back garden
    flat(18.3, 20.9, -5.8, -0.9, U, 0.24, 'wood');
    ramp(19.6, 5.2, 0.06, 19.6, -0.9, U, 2, 'wood');
    for (const [x, z] of [
      [20.75, -5.6],
      [20.75, -1.2]
    ])
      box(x, 0, z, 0.2, U - 0.2, 0.2, 'trim', { b: 0.02, seg: 2 });
    box(20.8, U, -3.35, 0.08, 0.95, 4.9, 'trim', { b: 0.02, seg: 2 });
    box(19.6, U, -5.75, 2.5, 0.95, 0.08, 'trim', { b: 0.02, seg: 2 });
    // ---------- garage: open at both ends, its roof belongs to the upper floor
    facade('z', 9.8, 5.65, 11.2, 0, 3.25, 0.3, [[6.5, 10.3, 0, 2.6]], { mat: 'paint2', lining: ['trim', 1] });
    facade('z', 17.2, 5.65, 11.2, 0, 3.25, 0.3, [[7.2, 9.7, 0, 2.5]], { mat: 'paint2', lining: ['trim', -1] });
    facade('x', 11.05, 9.95, 17.05, 0, 3.25, 0.3, [[12, 14.6, 1.1, 2.3]], { mat: 'paint2', lining: ['trim', -1] });
    flat(9.4, 17.6, 5.8, 11.5, U - 0.08, 0.32, 'dark', { seg: 1.4 });
    flat(9.95, 17.05, 5.65, 10.9, U - 0.4, 0.03, 'trim', { ...deco, b: 0.005, seg: 1.4 });
    box(9.5, U - 0.08, 8.6, 0.25, 0.9, 5.4, 'trim', { b: 0.03, seg: 1.6 });
    glow(13.5, 3.01, 8.4, 2, 0.06, 0.2);
    box(15.3, 0, 6.14, 2.6, 1, 0.9, 'wood', { b: 0.04, seg: 1.2 });
    // ---------- buses in the middle of the street, open inside
    const bus = (x, z) => {
      const L = 8.6,
        W = 2.7,
        f = (u, v, y, w, h, l, m, e) => box(x + u, y, z + v, w, h, l, m, { b: 0.05, seg: 1.4, ...e });
      f(0, 0, 0.35, W, 0.45, L, 'paint3');
      f(0, 0, 2.95, W, 0.2, L, 'paint3', { b: 0.09 });
      f(0, 0, 3.12, W - 0.5, 0.08, L - 0.6, 'trim', deco);
      for (const s of [-1, 1]) {
        const u = s * (W / 2 - 0.06);
        for (const [a, b] of s > 0
          ? [
              [-4.3, 1.6],
              [3.7, 4.3]
            ]
          : [
              [-4.3, -3.7],
              [-1.6, 4.3]
            ]) {
          f(u, (a + b) / 2, 0.8, 0.12, 0.85, b - a, 'paint3', { b: 0.02 });
          for (let q = a + 0.06; q <= b; q += (b - a - 0.12) / Math.max(1, Math.round((b - a) / 1.5)))
            f(u, q, 1.65, 0.12, 1.3, 0.12, 'paint3', { b: 0.01, seg: 3 });
        }
        f(s * (W / 2 + 0.01), 0, 1.3, 0.03, 0.09, L - 1, 'dark', { ...deco, b: 0.005, seg: 4 });
        f(0, s * (L / 2 - 0.06), 0.8, W - 0.2, 0.85, 0.12, 'paint3', { b: 0.02 });
        for (const v of [-0.5, 0.5]) f(v * 1.6, s * (L / 2 + 0.01), 0.95, 0.3, 0.2, 0.06, 'glow', { ...deco, b: 0.01, seg: 3 });
        for (const v of [-2.7, 2.7]) {
          // a dark arch around every wheel
          cyl(x + s * 1.24, 0.3, z + v, 0.58, 0.58, 0.24, 20, 'dark', { ...deco, rz: Math.PI / 2 });
          wheel(x + s * 1.28, 0.48, z + v, 'z', -s, 0.48, 0.22);
        }
        // bumper, grille and the rings of the lamps, the windscreen in its frame
        f(0, s * (L / 2 + 0.05), 0.42, W + 0.04, 0.22, 0.16, 'dark', { ...deco, b: 0.04, seg: 2 });
        f(0, s * (L / 2 + 0.01), 0.9, 0.8, 0.34, 0.05, 'dark', { ...deco, b: 0.015, seg: 9 });
        for (const v of [-0.5, 0.5]) f(v * 1.6, s * (L / 2 + 0.005), 0.89, 0.42, 0.32, 0.05, 'copper', { ...deco, b: 0.015, seg: 9 });
        for (const h of [1.6, 2.88]) f(0, s * (L / 2 - 0.06), h, W - 0.3, 0.09, 0.13, 'dark', { ...deco, b: 0.02, seg: 4 });
        for (const v of [-0.38, 0, 0.38]) f(v * W, s * (L / 2 + 0.01), 3, 0.1, 0.06, 0.05, 'glow', { ...deco, b: 0.01, seg: 9 });
      }
      f(-0.8, 2.2, 0.8, 0.9, 0.55, 0.9, 'dark');
      f(0.8, -2.4, 0.8, 0.9, 0.55, 0.9, 'dark');
    };
    bus(2.4, -6);
    // ---------- front gardens and pavement
    // the front of a plot, all in one line: hedge, fence, gate, fence, drive, hedge
    for (const s of [-1, 1]) cover(7.9, s * 3.55, 0.24, 3.5, 1, 0, { mat: 'trim', cap: 'trim' });
    for (const z of [-9.4, 13.1]) box(7.9, 0, z, 1, 1.4, 3.6, 'leaf', { b: 0.16, seg: 0.8 });
    // parked at the kerb, one behind the other
    car(3.95, 4, 'z', 'paint4');
    car(3.95, 11.4, 'z', 'copper');
    cyl(6.3, 0, -9.6, 0.24, 0.2, 0.85, 10, 'paint2');
    cyl(6.3, 0.85, -9.6, 0.26, 0.1, 0.18, 10, 'paint2', deco);
    for (const z of [-12.4, 6.4]) {
      cyl(5.5, 0, z, 0.09, 0.06, 5.2, 8, 'copper', deco);
      box(4.8, 5.1, z, 1.6, 0.1, 0.16, 'copper', { ...deco, b: 0.03 });
      box(4.2, 5.0, z, 0.6, 0.1, 0.26, 'glow', { ...deco, b: 0.02 });
    }
    // ---------- side garden: a lawn between two hedges, vegetable beds in a row at its end, the tool shed in the corner
    for (const s of [-1, 1]) box(14.6 + s * 3.7, 0, -9.4, 1, 1.5, 3.8, 'leaf', { b: 0.16, seg: 0.8 });
    for (const s of [-1, 1]) {
      box(14.6 + s * 1.9, 0, -13.5, 3, 0.5, 1.2, 'wood', { b: 0.04, seg: 1.2 });
      for (const u of [-0.8, 0, 0.8]) bush(14.6 + s * 1.9 + u, 0.45, -13.5, 0.42);
    }
    box(21.9, 0, -13.2, 3.2, 2.5, 2.6, 'paint', { b: 0.04, seg: 1.2 });
    box(21.9, 2.5, -13.2, 3.6, 0.18, 3, 'dark', { b: 0.03, seg: 2 });
    box(20.28, 0.05, -13.2, 0.08, 2, 1.1, 'trim', { ...deco, b: 0.02, seg: 3 });
    // back garden: planters along the fence, a hedge in front of the back door of the garage
    for (const s of [-1, 1]) box(23.5, 0, s * 2, 1, 0.75, 2.6, 'wood', { b: 0.04, seg: 1.2 });
    box(20.8, 0, 8.45, 1, 1.5, 3.6, 'leaf', { b: 0.16, seg: 0.8 });
    tree(22.4, -8, 6.4, 0.42, 2.7, { trunk: 'accent' });
    tree(13.5, 13.4, 6, 0.4, 2.5, { trunk: 'accent' });
    // ---------- the neighbours: a closed row of houses around the block
    const row = (axis, at, a, b, h, m) => {
      const w = b - a,
        c = (a + b) / 2,
        f = (u, off, y, ww, hh, t, mm, e) =>
          axis === 'x' ? box(c + u, y, at + off, ww, hh, t, mm, { seg: 2, ...e }) : box(at - off, y, c + u, t, hh, ww, mm, { seg: 2, ...e });
      f(0, -0.6, 0, w, h, 1.2, m, { b: 0.04 });
      f(0, 0.02, 0, w, 0.5, 0.12, 'floor', { ...deco, b: 0.01, seg: 4 });
      for (const s of [-1, 1]) f(s * (w / 2 - 0.12), 0.03, 0.4, 0.24, h - 0.4, 0.1, 'trim', { ...deco, b: 0.01, seg: 6 });
      // pitched roof seen from the front
      f(0, -0.9, h - 0.1, w + 0.3, 0.25, 2.2, 'trim', { ...deco, b: 0.04, seg: 4 });
      f(0, -1.75, h - 0.45, w + 0.1, 2.6, 0.3, 'facade', { ...deco, b: 0.03, seg: 3, ...(axis === 'x' ? { rx: -1.08 } : { rz: -1.08 }) });
      const n = Math.max(1, Math.round(w / 3.1));
      for (let i = 0; i < n; i++)
        for (const y of [4.2, 8.2]) {
          const u = -w / 2 + (w * (i + 0.5)) / n;
          f(u, 0.03, y, 1.27, 1.6, 0.08, 'dark', { ...deco, b: 0.01, seg: 4 });
          for (const s of [-1, 1]) f(u + s * 0.7, 0.05, y - 0.1, 0.14, 1.8, 0.12, 'trim', { ...deco, b: 0.01, seg: 4 });
          f(u, 0.06, y + 0.75, 1.3, 0.08, 0.1, 'trim', { ...deco, b: 0.01, seg: 4 });
          for (const v of [-0.16, 1.62]) f(u, 0.07, y + v, 1.6, 0.14, 0.16, 'trim', { ...deco, b: 0.01, seg: 4 });
        }
    };
    row('x', -15.4, -25, -16.4, 13.1, 'paint');
    row('x', -15.4, -16.4, -7, 13.5, 'stone');
    row('x', -15.4, -7, 5.4, 13.2, 'paint2');
    row('x', -15.4, 5.4, 15, 13.7, 'paint');
    row('x', -15.4, 15, 25, 13.1, 'stone');
    row('z', 24.4, -15.4, -5, 13.6, 'paint2');
    row('z', 24.4, -5, 5, 13.1, 'trim');
    row('z', 24.4, 5, 15.4, 13.4, 'paint');
    // wooden garden fence in front of the neighbours
    for (const [a, b] of [
      [-14.9, -5],
      [-5, 5],
      [5, 14.9]
    ])
      box(24.3, 0, (a + b) / 2, 0.2, 2, b - a, 'wood', { b: 0.03, seg: 1.4 });
    box(16, 0, -15.34, 16, 2, 0.16, 'wood', { b: 0.03, seg: 1.4 });
    box(-16, 0, -15.34, 16, 2, 0.12, 'wood', { b: 0.03, seg: 1.4 });
    // the tower with the water for the whole block, far behind the roofs and out of reach
    {
      const [x, z, y] = [-15, 27, 17],
        o = { ...C, ...deco };
      for (const [u, v] of [
        [-2.6, -2.6],
        [2.6, -2.6],
        [2.6, 2.6],
        [-2.6, 2.6]
      ])
        cyl(x + u, 0, z + v, 0.3, 0.22, y + 0.5, 8, 'trim', o);
      for (const h of [9, 13])
        for (const s of [-2.6, 2.6])
          (box(x, h, z + s, 5.2, 0.16, 0.16, 'trim', { ...o, seg: 6 }), box(x + s, h, z, 0.16, 0.16, 5.2, 'trim', { ...o, seg: 6 }));
      cyl(x, y - 1.6, z, 0.8, 4, 1.8, 24, 'paint', o);
      cyl(x, y + 0.2, z, 4, 4, 3.6, 24, 'paint', o);
      cyl(x, y + 1.5, z, 4.04, 4.04, 0.9, 24, 'paint3', o);
      cyl(x, y + 3.8, z, 4.3, 0.3, 1.9, 24, 'trim', o);
      cyl(x, y + 0.02, z, 4.7, 4.7, 0.18, 24, 'copper', o);
      cyl(x, y + 5.7, z, 0.08, 0.05, 2, 6, 'copper', o);
      box(x, y + 7.6, z, 0.24, 0.24, 0.24, 'glow', o);
    }
    // wires from mast to mast along the street, higher than anybody gets from the roofs
    for (const z of [-14.9, -5, 5, 14.9]) {
      cyl(7, 0.05, z, 0.14, 0.1, 10.9, 8, 'accent');
      box(7, 10.4, z, 1.9, 0.12, 0.12, 'accent', { ...deco, b: 0.02, seg: 3 });
    }
    for (const [z0, z1] of [
      [-14.9, -5],
      [-5, 5],
      [5, 14.9]
    ])
      for (const u of [6.2, 7, 7.8]) rope([u, 10.55, z0], [u, 10.55, z1], 0.55, { r: 0.014 });
    // flower boxes below the front windows, yellow kerbs and a number on the garage
    for (const z of [-3.5, 3.6]) {
      box(8.72, 0.62, z, 0.3, 0.26, 2, 'wood', { ...deco, b: 0.03, seg: 2 });
      for (const v of [-0.7, -0.2, 0.3, 0.75]) bush(8.7, 0.86, z + v, 0.2);
    }
    for (const [a, b] of [
      [-12, -9],
      [6.4, 9.4]
    ])
      box(5.02, -0.02, (a + b) / 2, 0.1, 0.1, b - a, 'paint3', { ...deco, b: 0.01, seg: 3 });
    // street end: a barrier with lights
    for (const x of [-2.6, 0, 2.6]) {
      box(x, 0.5, -14.6, 2.2, 0.35, 0.12, x ? 'trim' : 'paint2', { b: 0.03, seg: 2 });
      for (const s of [-0.8, 0.8]) box(x + s, 0, -14.6, 0.1, 1, 0.3, 'copper', { b: 0.02, seg: 3 });
      glow(x, 0.86, -14.6, 0.2, 0.2, 0.14);
    }
    const pads = [kit.pad(V(22.6, 0, 6.6), V(16.4, R - 0.12, 3), 1.8), kit.pad(V(-22.6, 0, -6.6), V(-16.4, R - 0.12, -3), 1.8)];
    return {
      spawns: spawns(
        [
          [22.6, 0, -4, Math.PI / 2, 0],
          [22.4, 0, 12.8, Math.PI / 2, 0],
          [15.8, 0.08, -4.2, Math.PI / 2, 0],
          [10.4, U, 4.2, Math.PI / 2, 0],
          [20.6, 0, -9, Math.PI / 2, 0],
          [10.2, 0, -13.4, face(10.2, -13.4, 4, -8), 0],
          [15.4, 0.07, 9.6, Math.PI / 2, 0],
          [18.6, 0, 13.2, Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      ammo: [V(11, 0.08, 2.6), V(-11, 0.08, -2.6), V(22, 0, -10.4), V(-22, 0, 10.4)],
      zones: [V(14.6, 0, -9.4), V(0, 0, 0), V(-14.6, 0, 9.4)],
      bounds: { x: 24, z: 15 },
      killY: -14,
      center: V(0, 0, 0),
      banners: []
    };
  }
};
