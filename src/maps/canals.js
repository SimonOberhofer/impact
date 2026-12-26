// Canals: painted houses on two quays. The water between them is knee-deep and leads under every bridge.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** quay level, roof terrace level and surface of the water, the bed of the canal lies at 0 */
const Q = 2.4,
  R = 6,
  W = 0.6;
export default {
  id: 'canals',
  name: 'Canals',
  desc: 'Painted houses, low bridges and water you can wade through.',
  players: [3, 8],
  view: [
    [14, 8.5, 7],
    [-6, 1, -4]
  ],
  podium: [
    [0, 7, 10],
    [0, 0, 0]
  ],
  detail: 1.95,
  steps: { body: 'stone', top: 'copper' },
  theme: {
    sun: [0.5, 0.66, 0.46],
    sunCol: [2.9, 2.0, 1.4],
    sky: {
      horizon: [0.98, 0.7, 0.62],
      mid: [0.38, 0.5, 0.8],
      zenith: [0.08, 0.19, 0.54],
      ground: [0.46, 0.44, 0.5],
      glow: [1.05, 0.8, 0.72],
      halo: [0.7, 0.46, 0.36],
      cloudLo: [0.66, 0.6, 0.74],
      cloudHi: [1.45, 1.2, 1.15],
      planet: 0,
      stars: 0,
      puffs: 0.55
    },
    sea: { lo: [0.48, 0.5, 0.66], hi: [1.1, 0.94, 0.94] },
    fog: { col: [0.72, 0.58, 0.62], density: 0.0022, haze: 0.0034 },
    grade: { lo: [0.95, 0.98, 1.08], hi: [1.035, 1.0, 0.95] },
    glowCol: [3.6, 2.7, 1.7],
    bannerCol: [0.06, 0.36, 0.4],
    land: 'town',
    far: [0.5, 0.45, 0.55],
    drift: [
      ['dust', [1.3, 1.1, 0.8], 1.2],
      ['petal', [0.85, 0.25, 0.12], 0.25]
    ],
    tex: {
      stone: 'plaster',
      floor: 'pavers',
      copper: 'render',
      dark: 'enamel',
      rock: 'brick',
      paint: 'plaster',
      paint2: 'plaster',
      leaf: 'plaster',
      trim: 'pavers',
      cloth: 'planks',
      accent: 'leaves',
      paint3: 'render'
    },
    metal: { trim: 0, copper: 0, dark: 0.2, paint: 0, paint2: 0 },
    pal: {
      stone: [
        [0.8, 0.7, 0.56],
        [0.62, 0.42, 0.32]
      ],
      floor: [
        [0.56, 0.5, 0.48],
        [0.42, 0.4, 0.42]
      ],
      copper: [
        [0.6, 0.57, 0.52],
        [0.5, 0.47, 0.43]
      ],
      dark: [
        [0.13, 0.15, 0.17],
        [0.1, 0.11, 0.13]
      ],
      paint: [
        [0.8, 0.3, 0.26],
        [0.6, 0.34, 0.26]
      ],
      paint2: [
        [0.24, 0.46, 0.7],
        [0.5, 0.36, 0.3]
      ],
      leaf: [
        [0.9, 0.64, 0.24],
        [0.62, 0.4, 0.28]
      ],
      trim: [
        [0.56, 0.27, 0.18],
        [0.44, 0.22, 0.16]
      ],
      cloth: [
        [0.08, 0.38, 0.34],
        [0.06, 0.28, 0.26]
      ],
      accent: [
        [0.14, 0.3, 0.08],
        [0.26, 0.4, 0.12]
      ],
      paint3: [
        [0.78, 0.55, 0.16],
        [0.66, 0.45, 0.12]
      ],
      wood: [
        [0.44, 0.27, 0.16],
        [0.32, 0.2, 0.13]
      ],
      rock: [
        [0.5, 0.45, 0.42],
        [0.34, 0.36, 0.33]
      ],
      water: [
        [0.03, 0.22, 0.24],
        [0.04, 0.3, 0.29]
      ]
    },
    albedo: {
      stone: [1.3, 1.12, 0.92],
      floor: [1.0, 0.92, 0.88],
      trim: [1.0, 0.6, 0.45],
      copper: [0.9, 0.86, 0.8],
      rock: [0.8, 0.74, 0.7],
      paint: [1.3, 0.62, 0.55],
      paint2: [0.6, 0.85, 1.2],
      leaf: [1.35, 1.02, 0.55],
      cloth: [0.3, 0.7, 0.6],
      accent: [0.35, 0.5, 0.2],
      wood: [0.6, 0.42, 0.3],
      water: [0.25, 0.6, 0.6]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, water, add, xf } = kit,
      { mass, cover, crate, wall, railing, bush, creeper, rope } = parts(kit, { slab: { b: 0.05, seg: 1.1 } }),
      C = { sym: false },
      deco = { solid: false };
    // ---------- canal bed and water: a main canal along x, a side canal on each bank
    box(0, -1.5, 0, 52, 1.5, 34, 'rock', { ...C, seg: 1.4 });
    water(-25, 25, -3.51, 3.51, W, C);
    water(10, 14, -16, -3.51, W);
    // ---------- quays
    const quay = (x0, x1) => {
      mass(x0, x1, -16.5, -3.5, 0, Q - 0.25, 'rock', { seg: 1.2 });
      mass(x0, x1, -16.5, -3.5, Q - 0.25, Q, 'floor', { seg: 1.1 });
    };
    quay(-25.5, 10);
    quay(14, 25.5);
    // bright kerb along the water
    for (const [a, b] of [
      [-25, -2.1],
      [2.1, 10],
      [14, 25]
    ])
      mass(a, b, -3.62, -3.38, Q - 0.16, Q + 0.03, 'copper', { ...deco, b: 0.02, seg: 3 });
    // ---------- bridges: a stone bridge in the middle, wooden ones at the ends and over the side canals
    const top = Q + 0.72;
    ramp(0, -5, Q, 0, -2, top, 4, 'floor', { smooth: true, under: true });
    box(0, top - 0.36, 0, 4, 0.36, 4.06, 'floor', { ...C, b: 0.03 });
    for (const [x, z, w, d] of [
      [2, 0, 0.35, 4.4],
      [-2, 0, 0.35, 4.4]
    ])
      box(x, top - 0.4, z, w, 1.25, d, 'copper', { ...C, b: 0.05, seg: 1.4 });
    box(2, Q - 0.1, -3.4, 0.35, 1.1, 2.6, 'copper', { b: 0.05, seg: 1.4 });
    box(-2, Q - 0.1, -3.4, 0.35, 1.1, 2.6, 'copper', { b: 0.05, seg: 1.4 });
    mass(17.4, 20, -3.9, 3.9, Q - 0.2, Q + 0.04, 'wood', { b: 0.03 });
    railing('z', 17.5, -3.4, 3.4, Q + 0.04);
    railing('z', 19.9, -3.4, 3.4, Q + 0.04);
    mass(9.5, 14.5, -9.4, -6.8, Q - 0.2, Q + 0.04, 'wood', { b: 0.03 });
    railing('x', -9.3, 9.9, 14.1, Q + 0.04);
    railing('x', -6.9, 9.9, 14.1, Q + 0.04);
    // ---------- steps into the water
    ramp(9.2, -2.54, 0, 4, -2.54, Q, 1.8, 'rock', { filled: true });
    mass(2.6, 4, -3.45, -1.64, 0, Q - 0.01, 'rock');
    ramp(12, -10.2, 0, 12, -14.6, Q, 3.9, 'rock', { filled: true });
    mass(10, 14, -16.5, -14.6, 0, Q, 'rock');
    // ---------- houses: open ground floor, roof terrace on top
    const G = 3.2,
      house = (x0, x1, z0, z1, m, doors) => {
        const o = { mat: m };
        wall('x', z0, x0, x1, Q, G + 0.1, 0.4, doors.n, o);
        wall('x', z1, x0, x1, Q, G + 0.1, 0.4, doors.s, o);
        wall('z', x0, z0 + 0.2, z1 - 0.2, Q, G + 0.1, 0.4, doors.w, o);
        wall('z', x1, z0 + 0.2, z1 - 0.2, Q, G + 0.1, 0.4, doors.e, o);
        mass(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, Q + G, R, 'trim', { seg: 1.2 });
        glow((x0 + x1) / 2, Q + G - 0.1, (z0 + z1) / 2, (x1 - x0) * 0.4, 0.08, 0.14);
      };
    house(-7, 5, -12.4, -6.8, 'paint', { s: [[-1.3, 1.3, 2.5]], n: [[1.6, 4, 2.5]], e: [[-10.6, -8.4, 2.5]] });
    house(-25, -13, -16, -9, 'paint2', { s: [[-20.6, -18, 2.5]], e: [[-13.4, -11, 2.5]] });
    house(17.4, 25, -16, -9.4, 'leaf', { w: [[-13.8, -11.4, 2.5]], s: [[19.4, 21.8, 2.5]] });
    // café by the bridge: the bar along the wall, round tables in a row in front of it
    box(-5.4, Q, -9.6, 0.8, 1.04, 3.6, 'wood', { b: 0.04, seg: 1.2 });
    box(-5.4, Q + 1.04, -9.6, 1, 0.08, 3.8, 'copper', { b: 0.02, seg: 1.6 });
    box(-6.7, Q, -9.6, 0.36, 2.2, 3.2, 'wood', { b: 0.03, seg: 1.4 });
    /** round table with two stools */
    const table = (x, z) => {
      cyl(x, Q, z, 0.3, 0.26, 0.05, 16, 'dark', deco);
      cyl(x, Q + 0.05, z, 0.05, 0.05, 0.74, 8, 'dark');
      cyl(x, Q + 0.78, z, 0.56, 0.56, 0.06, 20, 'wood');
      for (const s of [-1, 1]) {
        cyl(x, Q, z + s * 0.85, 0.18, 0.16, 0.04, 14, 'dark', deco);
        cyl(x, Q + 0.04, z + s * 0.85, 0.04, 0.04, 0.42, 8, 'dark');
        cyl(x, Q + 0.46, z + s * 0.85, 0.21, 0.2, 0.07, 16, 'cloth');
      }
    };
    for (const z of [-8.1, -11.1]) table(-2.6, z);
    // boat builder: a hull on trestles in the middle of the workshop, the bench with its drawers against the wall
    for (const x of [-20.5, -17.5]) for (const s of [-1, 1]) box(x, Q, -12.4 + s * 0.45, 0.12, 0.5, 0.12, 'wood', { b: 0.02, seg: 2 });
    for (const x of [-20.5, -17.5]) box(x, Q + 0.44, -12.4, 0.16, 0.12, 1.3, 'wood', { b: 0.02, seg: 2 });
    box(-19, Q + 0.55, -12.4, 4, 0.62, 1.3, 'paint', { b: 0.1, seg: 1.2 });
    for (const s of [-1, 1]) box(-19 + s * 2.2, Q + 0.66, -12.4, 0.8, 0.5, 0.95, 'paint', { b: 0.1, seg: 2, rz: s * 0.5 });
    box(-19, Q + 1.14, -12.4, 3.7, 0.06, 1.1, 'wood', { b: 0.02, seg: 1.6 });
    box(-19, Q, -15.4, 4, 0.82, 0.7, 'wood', { b: 0.03, seg: 1.4 });
    box(-19, Q + 0.82, -15.4, 4.2, 0.08, 0.85, 'dark', { b: 0.02, seg: 1.8 });
    // grocer: the counter opposite the door, shelves behind it
    cover(22.4, -12.6, 0.9, 3, 1.1, Q, { mat: 'wood' });
    for (const z of [-14.1, -11.1]) box(24.55, Q, z, 0.5, 2.1, 0.08, 'wood', { b: 0.02, seg: 2 });
    for (const y of [0.1, 0.7, 1.3, 1.9]) box(24.55, Q + y, -12.6, 0.48, 0.06, 2.92, 'wood', { b: 0.01, seg: 2 });
    for (const y of [0.16, 0.76, 1.36])
      for (const z of [-13.6, -12.6, -11.6])
        box(24.55, Q + y, z, 0.36, 0.3, 0.62, y > 0.5 && y < 1 ? 'copper' : 'cloth', { ...deco, b: 0.03, seg: 2 });
    // stairs up to the roofs, planks from roof to roof
    ramp(-8.55, -14, Q, -8.55, -8.2, R, 2, 'stone');
    mass(-9.6, -7.3, -8.2, -6, R - 0.4, R, 'stone');
    mass(-13, -9.8, -11.6, -10, R - 0.12, R + 0.06, 'wood', { b: 0.03 });
    // roof parapets and chimneys
    cover(-1, -6.8, 6, 0.4, 0.95, R, { mat: 'paint' });
    for (const x of [-4.4, 2.4]) cover(x, -9.6, 1.3, 1.3, 1.9, R, { mat: 'rock', cap: 'dark' });
    cover(-19, -9, 5, 0.4, 0.95, R, { mat: 'paint2' });
    for (const x of [-22, -16]) cover(x, -12.6, 1.3, 1.3, 1.9, R, { mat: 'rock', cap: 'dark' });
    cover(17.4, -12.7, 0.4, 4, 0.95, R, { mat: 'leaf' });
    cover(21.2, -14.6, 1.3, 1.3, 1.9, R, { mat: 'rock', cap: 'dark' });
    // striped awnings above the front doors
    for (const [x, z, w] of [
      [0, -6, 3.4],
      [-19.3, -8.2, 3.4],
      [20.6, -8.6, 3.2]
    ])
      for (let i = 0; i < 6; i++)
        box(x - w / 2 + (w / 6) * (i + 0.5), Q + 2.72, z, w / 6, 0.06, 1.5, i % 2 ? 'copper' : 'cloth', { ...deco, b: 0.01, seg: 3, rx: 0.32 });
    // ---------- quay furniture
    // goods that came by boat: rows of crates, square to the kerb, in the middle between the houses and the side canal
    const load = (x, z) => {
      for (const s of [-1, 1]) crate(x, Q, z + s * 0.58, 1.12, 1.12, 1.12);
    };
    for (const x of [-10.2, 7.5, 15.7, 21.4]) load(x, -5.1);
    // the well in the middle of the little square
    cyl(7.5, Q, -12.6, 1.25, 1.25, 0.14, 20, 'rock');
    cyl(7.5, Q + 0.14, -12.6, 0.82, 0.92, 0.84, 20, 'stone', { b: 0.04 });
    cyl(7.5, Q + 0.96, -12.6, 1, 1, 0.12, 20, 'rock');
    cyl(7.5, Q + 1.06, -12.6, 0.74, 0.74, 0.06, 20, 'dark', deco);
    // lamps along the kerb, the same on both banks
    for (const x of [-22.5, -15, -5.4, 5.4, 15, 22.5]) {
      cyl(x, Q, -4.1, 0.09, 0.06, 3.1, 8, 'dark', deco);
      cyl(x, Q + 3.1, -4.1, 0.12, 0.2, 0.42, 6, 'glow', deco);
      cyl(x, Q + 3.5, -4.1, 0.26, 0.05, 0.2, 6, 'dark', deco);
    }
    // boats: solid cover in the canal, each one on the line between its two posts
    const boat = (x, z, L, m) => {
      box(x, 0.02, z, L, W + 0.5, 1.5, m, { b: 0.12, seg: 1.2 });
      for (const s of [-1, 1]) box(x + s * (L / 2 + 0.25), W + 0.02, z, 0.9, 0.7, 1.1, m, { b: 0.12, seg: 2, rz: s * 0.5 });
      box(x, W + 0.52, z, L - 0.4, 0.06, 1.2, 'wood', { b: 0.02, seg: 1.4 });
      box(x - L * 0.12, W + 0.55, z, L * 0.42, 1, 1.2, 'copper', { b: 0.08, seg: 1.2 });
    };
    boat(-8.5, 0, 5, 'cloth');
    boat(-18.7, -2.3, 4.4, 'paint');
    // striped mooring posts
    for (const [x, z] of [
      [-12.1, 0],
      [-4.9, 0],
      [-22, -2.3],
      [-15.4, -2.3]
    ])
      for (let i = 0; i < 6; i++) cyl(x, i * 0.6, z, 0.12, 0.12, 0.6, 8, i % 2 ? 'copper' : 'paint2', i < 5 ? {} : deco);
    // ---------- town front around the map, far too high to climb
    const front = (x0, x1, h, m) => {
      const c = (x0 + x1) / 2,
        w = x1 - x0;
      mass(x0, x1, -17.6, -16.4, 0, Q + h, m, { seg: 1.7 });
      box(c, Q + h, -17, w + 0.1, 0.35, 1.7, 'copper', { b: 0.06, seg: 3 });
      const n = Math.round(w / 2.9);
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 3; k++) {
          const x = x0 + (w * (i + 0.5)) / n,
            y = R + 0.9 + k * 2.6;
          if (y + 1.6 > Q + h) continue;
          box(x, y, -16.38, 0.95, 1.45, 0.08, 'dark', { ...deco, b: 0.01, seg: 3 });
          for (const s of [-1, 1]) box(x + s * 0.74, y - 0.03, -16.35, 0.48, 1.52, 0.09, 'cloth', { ...deco, b: 0.01, seg: 3 });
          box(x, y - 0.14, -16.3, 1.2, 0.12, 0.25, 'copper', { ...deco, b: 0.01, seg: 3 });
        }
    };
    front(-25.6, -17, 11.2, 'stone');
    front(-17, -9, 10.4, 'leaf');
    front(-9, 0, 11.6, 'paint2');
    front(0, 9.4, 10.5, 'stone');
    front(9.4, 17, 11.4, 'paint');
    front(17, 25.6, 10.6, 'paint2');
    const side = (z0, z1, h, m) => {
      const w = z1 - z0;
      mass(25.4, 26.6, z0, z1, 0, Q + h, m, { seg: 1.7 });
      box(26, Q + h, (z0 + z1) / 2, 1.7, 0.35, w + 0.1, 'copper', { b: 0.06, seg: 3 });
      const n = Math.round(w / 3);
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 3; k++) {
          const z = z0 + (w * (i + 0.5)) / n,
            y = R + 0.9 + k * 2.6;
          if (y + 1.6 > Q + h) continue;
          box(25.38, y, z, 0.08, 1.45, 0.95, 'dark', { ...deco, b: 0.01, seg: 3 });
          for (const s of [-1, 1]) box(25.35, y - 0.03, z + s * 0.74, 0.09, 1.52, 0.48, 'cloth', { ...deco, b: 0.01, seg: 3 });
        }
    };
    side(-16.4, -4, 11.4, 'stone');
    side(-4, 4, 10.5, 'paint');
    side(4, 16.4, 11.2, 'leaf');
    // dark arch where the canal leaves the town
    box(25.36, 0, 0, 0.1, 2.6, 4.6, 'dark', { ...deco, b: 0.02, seg: 3 });
    {
      const g = new THREE.TorusGeometry(2.45, 0.22, 6, 22, Math.PI);
      g.scale(1, 0.75, 1);
      add(xf(g, 25.34, 1.6, 0, Math.PI / 2), 'copper', deco);
    }
    // ---------- the bell tower, seen from almost everywhere
    {
      const [x, z, H] = [-6, -22.4, 25],
        o = { ...C, ...deco };
      box(x, 0, z, 5, H, 5, 'rock', { ...o, b: 0.08, seg: 2.4 });
      for (const u of [-2.35, 2.35]) for (const v of [-2.35, 2.35]) box(x + u, 0, z + v, 0.6, H, 0.6, 'copper', { ...o, b: 0.05, seg: 3 });
      for (const y of [16.4, H]) box(x, y, z, 5.7, 0.5, 5.7, 'copper', { ...o, b: 0.08, seg: 3 });
      for (const u of [-1, 1]) for (const v of [-1, 1]) box(x + u * 2, H + 0.5, z + v * 2, 0.9, 3.4, 0.9, 'copper', { ...o, b: 0.05, seg: 3 });
      cyl(x, H + 1.3, z, 1, 0.55, 1.5, 16, 'paint3', o);
      box(x, H + 3.9, z, 5.7, 0.6, 5.7, 'copper', { ...o, b: 0.08, seg: 3 });
      cyl(x, H + 4.5, z, 3.7, 0.12, 6.4, 4, 'cloth', { ...o, ry: Math.PI / 4 });
      cyl(x, H + 10.7, z, 0.28, 0.28, 0.56, 10, 'paint3', o);
      // a clock on every side
      for (let i = 0; i < 4; i++) {
        const [u, v] = [Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)],
          face = (r, d, h, m, turn = 0, up = 0) => {
            const g = r
              ? new THREE.CylinderGeometry(r, r, 0.12, 28).rotateX(Math.PI / 2)
              : new THREE.BoxGeometry(0.14, h, 0.06).translate(0, h / 2, 0).rotateZ(turn);
            g.deleteAttribute('uv');
            add(xf(g, x + u * d, 20.4 + up, z + v * d, (i * Math.PI) / 2), m, o);
          };
        face(1.75, 2.52, 0, 'paint3');
        face(1.5, 2.56, 0, 'copper');
        face(0, 2.64, 1.2, 'dark', -0.5);
        face(0, 2.64, 0.8, 'dark', 2.1);
      }
    }
    // lights on ropes from house to house, washing in front of the windows, green on the walls
    const bulbs = (a, b, sag, n) =>
      rope(a, b, sag, {
        n,
        hang: (x, y, z) => {
          cyl(x, y - 0.12, z, 0.05, 0.05, 0.12, 6, 'dark', deco);
          cyl(x, y - 0.3, z, 0.07, 0.1, 0.18, 8, 'lamp', deco);
        }
      });
    bulbs([-12.4, 11.6, -16.3], [-3, 11.6, 16.3], 1.7, 16);
    bulbs([5, 11.4, -16.3], [25.3, 11.4, 2], 1.4, 13);
    const washing = (x0, x1, y, list) => {
      for (const x of [x0, x1]) box(x, y, -15.95, 0.05, 0.05, 0.95, 'dark', { ...deco, b: 0, seg: 4 });
      rope([x0, y + 0.03, -15.55], [x1, y + 0.03, -15.55], 0.12, {
        r: 0.012,
        n: list.length,
        hang: (x, y, z, i) =>
          box(x, y - [0.75, 1.05, 0.6][i % 3], z, [0.62, 0.8, 0.5][i % 3], [0.75, 1.05, 0.6][i % 3], 0.025, list[i], { ...deco, b: 0, seg: 2 })
      });
    };
    washing(-15.9, -10.4, 9.5, ['copper', 'paint', 'copper', 'paint2', 'paint3']);
    washing(1, 6.6, 9.4, ['paint2', 'copper', 'cloth', 'copper', 'paint']);
    washing(18.4, 24, 9.6, ['copper', 'paint3', 'paint', 'copper', 'cloth']);
    for (const x of [-24, -20.9, -7.6, -4.5, -1.5, 10.6, 13.1, 15.7]) {
      box(x, R + 0.42, -16.16, 1.15, 0.24, 0.34, 'trim', { ...deco, b: 0.02, seg: 3 });
      for (const u of [-0.36, 0, 0.36]) bush(x + u, R + 0.64, -16.12, 0.2, { mat: 'accent' });
    }
    for (const [x, y, z, nx, nz, d] of [
      [-16.9, Q + 10.6, -16.4, 0, 1, 5.5],
      [9.4, Q + 10.7, -16.4, 0, 1, 6],
      [4.6, R, -6.3, 0, 1, 1.5],
      [-24.4, R, -8.5, 0, 1, 1.7],
      [17, R, -10.2, -1, 0, 1.6],
      [25.35, Q + 10.5, -4, -1, 0, 6]
    ])
      creeper(x, y, z, nx, nz, d, { mat: 'accent' });
    const pads = [kit.pad(V(23.6, Q, -5.2), V(21, R, -11.4), 2.2), kit.pad(V(-23.6, Q, 5.2), V(-21, R, 11.4), 2.2)];
    return {
      spawns: spawns(
        [
          [23.6, Q, -14.6, Math.PI / 2, 0],
          [23.6, Q, -7.6, Math.PI / 2, 0],
          [15.6, Q, -15.2, Math.PI, 0],
          [8, Q, -15, Math.PI, 0],
          [-1, Q, -14.6, face(-1, -14.6, 4, -14.6), 0],
          [-23.4, Q, -14.4, face(-23.4, -14.4, -14, -12), 1],
          [-23.4, Q, -6, -Math.PI / 2, 1],
          [-23, 0, -1, -Math.PI / 2, 1],
          [-11.4, Q, -14.6, -Math.PI / 2, 1]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      zones: [V(14, Q, 6), V(0, 0, 0), V(-14, Q, -6)],
      ammo: [V(1.6, Q, -9.6), V(-1.6, Q, 9.6), V(12, 0, -5), V(-12, 0, 5)],
      bounds: { x: 25, z: 16 },
      killY: -14,
      center: V(6, 0, 1.6),
      banners: []
    };
  }
};
