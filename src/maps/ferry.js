// Ferry: a car ferry on the open sea. Long and narrow: car deck, promenade around the saloon, sun deck with funnel. Overboard is dead.
import * as THREE from 'three';
import { V, rng } from '../util.js';
import { parts, spawns } from './parts.js';
/** promenade deck, sun deck */
const D2 = 3.6,
  D3 = 6.9;
export default {
  id: 'ferry',
  name: 'Ferry',
  desc: 'Three decks, rows of cars and the open sea on every side.',
  players: [2, 6],
  view: [
    [28.5, 9, -7.6],
    [0, 1.5, 0]
  ],
  podium: [
    [24, 1.5, -3],
    [0, 0, 0]
  ],
  detail: 1.8,
  theme: {
    drift: [['spray', [1.0, 1.05, 1.1], 1.2]],
    sun: [0.38, 0.6, 0.62],
    sunCol: [2.65, 2.28, 1.75],
    sky: {
      horizon: [0.6, 0.8, 0.92],
      mid: [0.14, 0.44, 0.82],
      zenith: [0.025, 0.16, 0.52],
      ground: [0.06, 0.24, 0.36],
      glow: [1.0, 0.92, 0.78],
      halo: [0.8, 0.68, 0.46],
      cloudLo: [0.68, 0.78, 0.88],
      cloudHi: [1.5, 1.46, 1.38],
      planet: 0,
      stars: 0,
      puffs: 0.7
    },
    sea: { lo: [0.05, 0.2, 0.32], hi: [0.3, 0.52, 0.64] },
    fog: { col: [0.54, 0.72, 0.84], density: 0.003, haze: 0.001 },
    grade: { lo: [0.95, 0.99, 1.07], hi: [1.03, 1.005, 0.96] },
    lamps: 1.6,
    glowCol: [3.5, 3.2, 2.6],
    land: null,
    tex: {
      stone: 'smooth',
      floor: 'plate',
      copper: 'smooth',
      dark: 'smooth',
      trim: 'smooth',
      paint: 'smooth',
      paint2: 'smooth',
      rock: 'rock',
      cloth: 'matte'
    },
    sound: { stone: 'metal', copper: 'metal', dark: 'metal', trim: 'metal', paint: 'metal', paint2: 'metal' }, // a ship and its cars
    metal: { copper: 0.1, floor: 0.2, dark: 0.1, trim: 0.05, paint: 0.1, paint2: 0.1 },
    pal: {
      stone: [
        [0.84, 0.84, 0.82],
        [0.78, 0.78, 0.77]
      ],
      floor: [
        [0.16, 0.36, 0.3],
        [0.13, 0.28, 0.25]
      ],
      copper: [
        [0.86, 0.86, 0.84],
        [0.8, 0.8, 0.79]
      ],
      dark: [
        [0.1, 0.12, 0.15],
        [0.08, 0.09, 0.11]
      ],
      trim: [
        [0.95, 0.7, 0.1],
        [0.85, 0.6, 0.08]
      ],
      paint: [
        [0.76, 0.13, 0.08],
        [0.64, 0.1, 0.07]
      ],
      paint2: [
        [0.04, 0.14, 0.32],
        [0.03, 0.1, 0.25]
      ],
      wood: [
        [0.62, 0.42, 0.24],
        [0.5, 0.33, 0.19]
      ],
      cloth: [
        [0.2, 0.42, 0.62],
        [0.17, 0.36, 0.54]
      ],
      rock: [
        [0.44, 0.4, 0.34],
        [0.2, 0.32, 0.14]
      ],
      leaf: [
        [0.1, 0.24, 0.07],
        [0.18, 0.34, 0.1]
      ],
      water: [
        [0.01, 0.12, 0.2],
        [0.02, 0.18, 0.26]
      ]
    },
    albedo: {
      stone: [1.25, 1.25, 1.22],
      copper: [1.2, 1.2, 1.18],
      floor: [0.45, 0.75, 0.66],
      wood: [1.0, 0.72, 0.46],
      paint: [1.0, 0.35, 0.28],
      paint2: [0.25, 0.4, 0.7],
      cloth: [0.5, 0.75, 1.0],
      water: [0.1, 0.25, 0.35]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, water, add, xf } = kit,
      { flat, cover, facade, car, hull, prism, blob, railing, rope, bunting } = parts(kit, { seed: 8, slab: { b: 0.03, seg: 1.1 } }),
      C = { sym: false },
      deco = { solid: false };
    // ---------- sea, foam around the hull
    water(-210, 210, -210, 210, -4.9, { sym: false, seg: 14 });
    // ---------- hull: the same at both ends, as ferries are
    const outline = g => {
      const h = [
        [22, 8.6 + g],
        [26, 7.6 + g],
        [29, 5.4 + g],
        [30.4 + g, 3 + g]
      ];
      return [...h, ...h.map(([x, z]) => [x, -z]).reverse(), ...h.map(([x, z]) => [-x, -z]), ...h.map(([x, z]) => [-x, z]).reverse()];
    };
    prism(outline(0), -5.2, -0.1, 'paint2', C);
    prism(outline(0.5), -4.92, -4.88, 'copper', { ...C, ...deco });
    prism(outline(0.14), -1.1, -0.75, 'copper', { ...C, ...deco });
    prism(outline(0.02), -5.2, -4.2, 'paint', { ...C, ...deco });
    prism(outline(-0.02), -0.3, -0.012, 'floor', { ...C, ...deco });
    flat(-22, 22, -8.4, 8.4, 0, 0.3, 'floor', { ...C, seg: 1.2 });
    flat(22, 26, -7.5, 7.5, 0, 0.3, 'floor', { seg: 1.2 });
    flat(26, 28.8, -5.4, 5.4, 0, 0.3, 'floor', { seg: 1.2 });
    flat(28.8, 30.2, -3, 3, 0, 0.3, 'floor', { seg: 1.2 });
    // bulwark around the open ends and the raised bow ramp
    const rail = (x0, z0, x1, z1, h = 1.2) => {
      const L = Math.hypot(x1 - x0, z1 - z0);
      box((x0 + x1) / 2, -0.1, (z0 + z1) / 2, L + 0.1, h + 0.1, 0.22, 'stone', { b: 0.05, seg: 1.4, ry: -Math.atan2(z1 - z0, x1 - x0) });
      box((x0 + x1) / 2, h, (z0 + z1) / 2, L + 0.2, 0.1, 0.36, 'wood', { b: 0.03, seg: 2, ry: -Math.atan2(z1 - z0, x1 - x0) });
    };
    for (const s of [-1, 1]) {
      rail(14.2, s * 8.45, 22, s * 8.45);
      rail(22, s * 8.45, 26, s * 7.45);
      rail(26, s * 7.45, 29, s * 5.25);
      rail(29, s * 5.25, 30.3, s * 2.9);
    }
    box(30.5, -0.2, 0, 0.3, 3.6, 6, 'copper', { b: 0.06, seg: 1.4, rz: -0.16 });
    for (const z of [-2, 0, 2]) box(30.32, 0.3, z, 0.1, 2.8, 0.2, 'trim', { ...deco, b: 0.02, seg: 3, rz: -0.16 });
    // lane markings on the car deck
    for (const z of [-4.9, -1.9, 1.9, 4.9]) box(12.8, -0.02, z, 25.6, 0.03, 0.12, 'trim', { ...deco, b: 0.005, seg: 4 });
    // ---------- superstructure around the car deck, large openings to both sides
    for (const s of [-1, 1])
      facade(
        'x',
        s * 8.3,
        -14,
        14,
        0,
        D2 - 0.15,
        0.3,
        [
          [-11.6, -8, 1.15, 2.6],
          [-5.8, -2.2, 1.15, 2.6],
          [2.2, 5.8, 1.15, 2.6],
          [8, 11.6, 1.15, 2.6]
        ],
        { mat: 'stone', frame: 'dark', ...C }
      );
    for (const z of [-8, -1.6, 1.6, 8]) box(13.9, 0, z, 0.5, D2 - 0.3, 0.6, 'stone', { b: 0.05, seg: 1.4 });
    box(13.95, D2 - 0.75, 0, 0.36, 0.5, 16.4, 'paint2', { b: 0.03, seg: 2 });
    // engine casing with a passage across, the heavy weapon lies in it
    facade('x', -1.7, -7, 7, 0, D2 - 0.15, 0.3, [[-1.4, 1.4, 0, 2.6]], { mat: 'stone', frame: 'trim' });
    box(4.4, 0, 0, 5.6, D2 - 0.3, 3.1, 'stone', { b: 0.04, seg: 1.3 });
    for (const x of [-10.6, 10.6]) for (const z of [-4.9, 4.9]) glow(x, D2 - 0.39, z, 2.4, 0.06, 0.2, C);
    for (const z of [-4.9, 4.9]) glow(0, D2 - 0.39, z, 2.4, 0.06, 0.2, C);
    glow(0, D2 - 0.39, 0, 0.9, 0.06, 1.4, C);
    // the cars stand in the middle of their lanes, 14 m apart, every lane half of that behind the one beside it: that leaves ways across
    // the deck and no view along it
    for (const [x, z, m] of [
      [24.5, 3.4, 'paint'],
      [10.5, 3.4, 'cloth'],
      [-3.5, 3.4, 'copper'],
      [-17.5, 3.4, 'trim'],
      [3.5, 6.45, 'paint'],
      [-10.5, 6.45, 'cloth']
    ])
      car(x, z, 'x', m);
    // a van to block the long view
    box(24, 0.3, 0, 5, 2.3, 2, 'copper', { show: false });
    hull(
      24,
      0,
      0,
      'x',
      2,
      [-1.55, 1.6],
      0.36,
      [
        [2.4, 0.38],
        [2.45, 0.6],
        [2.42, 1.25],
        [2.3, 1.38],
        [1.95, 2.42],
        [1.8, 2.52],
        [-2.36, 2.52],
        [-2.45, 2.42],
        [-2.45, 0.6],
        [-2.42, 0.38]
      ],
      'copper'
    );
    const van = (u, y, v, l, h, w, m, o) => box(24 + u, y, v, l, h, w, m, { ...deco, b: 0.02, seg: 9, ...o });
    van(0, 0.3, 0, 4.6, 0.5, 1.5, 'dark', { b: 0 });
    van(2.19, 1.44, 0, 0.05, 0.94, 1.66, 'dark', { rz: 0.325 });
    for (const s of [-1, 1]) {
      van(1.5, 1.42, s, 0.86, 0.72, 0.03, 'dark');
      // seams of the doors, the rail the sliding door runs on, handles, mirrors
      for (const u of [1.02, -0.5]) van(u, 0.5, s * 1.002, 0.016, 1.85, 0.012, 'dark', { b: 0 });
      van(-1.4, 1.36, s * 1.005, 1.8, 0.04, 0.02, 'dark', { b: 0 });
      for (const u of [0.86, 1.16]) van(u, 1.22, s * 1.01, 0.16, 0.04, 0.03, 'dark', { b: 0 });
      van(2, 1.4, s * 1.1, 0.12, 0.34, 0.18, 'dark', { b: 0.03 });
      van(s * 2.45, 0.36, 0, 0.14, 0.2, 1.96, 'dark', { b: 0.04 });
      van(2.48, 0.78, s * 0.72, 0.05, 0.2, 0.34, 'trim');
      van(-2.49, 0.8, s * 0.86, 0.04, 0.42, 0.13, 'paint');
      van(-2.5, 1.5, s * 0.46, 0.02, 0.62, 0.72, 'dark');
    }
    van(2.48, 0.8, 0, 0.04, 0.16, 0.9, 'dark');
    van(-2.5, 0.6, 0, 0.012, 1.8, 0.016, 'dark', { b: 0 });
    // ---------- stairs from the open deck to the promenade
    ramp(20.4, -7.1, 0, 14.2, -7.1, D2, 2, 'floor');
    // ---------- promenade deck with the saloon
    flat(-14.3, 14.3, -8.5, 8.5, D2, 0.3, 'wood', C);
    flat(-14.1, 14.1, -8.15, 8.15, D2 - 0.3, 0.03, 'stone', { ...C, ...deco, b: 0.005 });
    box(14.35, D2 - 0.34, 1.36, 0.16, 0.4, 14.48, 'copper', { b: 0.03, seg: 3 });
    for (const s of [-1, 1]) box(0, D2 - 0.34, s * 8.55, 28.8, 0.4, 0.16, 'copper', { ...C, b: 0.03, seg: 3 });
    const reling = (...a) => railing(...a, { cap: 'wood' });
    reling('x', -8.4, -14.2, 14.2, D2);
    reling('z', 14.2, -5.9, 8.3, D2);
    facade(
      'x',
      -4.2,
      -8,
      8,
      D2,
      D3 - D2 - 0.15,
      0.26,
      [
        [-6.6, -3.8, 0.95, 2.3],
        [-1.3, 1.3, 0, 2.5],
        [3.8, 6.6, 0.95, 2.3]
      ],
      { mat: 'stone', frame: 'paint2' }
    );
    facade(
      'z',
      8,
      -4.2,
      4.2,
      D2,
      D3 - D2 - 0.15,
      0.26,
      [
        [-3.2, -1.4, 0.95, 2.3],
        [-0.6, 2, 0, 2.5]
      ],
      { mat: 'stone', frame: 'paint2' }
    );
    /** bench on both sides of a back, runs along `axis`; `one`: only the side towards the room, 1 or -1, because it stands at a wall */
    const bench = (axis, x, z, len, one = 0, o = {}) => {
      const f = (u, v, y, l, w, h, m, e) =>
        box(...(axis === 'x' ? [x + u, D2 + y, z + v, l, h, w] : [x + v, D2 + y, z + u, w, h, l]), m, { ...o, ...e });
      f(0, 0, 0, len, 0.12, one ? 0.88 : 1, 'trim', { b: 0.02, seg: 1.6 });
      for (const s of one ? [one] : [-1, 1]) {
        f(0, s * 0.32, 0.36, len - 0.16, 0.5, 0.12, 'cloth', { b: 0.04, seg: 1.6 });
        f(0, s * 0.11, 0.5, len - 0.16, 0.1, 0.36, 'cloth', { ...deco, b: 0.03, seg: 2 });
        for (const e of [-1, 1]) f(e * (len / 2 - 0.05), s * 0.32, 0, 0.1, 0.56, 0.6, 'trim', { b: 0.02, seg: 2 });
      }
      f(0, 0, one ? 0.88 : 1, len + 0.06, 0.18, 0.06, 'wood', { ...deco, b: 0.02, seg: 3 });
    };
    // saloon: a bar with stools behind either door, a bench below every window
    box(4.6, D2, 0.7, 0.8, 1.04, 3.2, 'wood', { b: 0.04, seg: 1.2 });
    box(4.6, D2 + 1.04, 0.7, 1, 0.08, 3.4, 'copper', { b: 0.02, seg: 1.6 });
    for (const z of [-0.4, 0.7, 1.8]) {
      cyl(3.7, D2, z, 0.17, 0.17, 0.04, 14, 'dark', deco);
      cyl(3.7, D2 + 0.04, z, 0.035, 0.035, 0.64, 8, 'copper', deco);
      cyl(3.7, D2 + 0.68, z, 0.19, 0.19, 0.09, 14, 'cloth', deco);
    }
    for (const x of [-5.2, 5.2]) bench('x', x, -3.95, 2.6, 1);
    glow(4, D3 - 0.36, 0, 4, 0.06, 0.3);
    // rows of benches towards bow and stern, a life raft in its canister below each lifeboat
    for (const z of [-3.1, 3.1]) bench('z', 11.2, z, 3.6);
    box(-9, D2, 7.6, 2.8, 1.15, 1, 'trim', { b: 0.16, seg: 1.4 });
    // ---------- sun deck, reached from the promenade
    flat(-9.4, 9.4, -5.4, 5.4, D3, 0.3, 'wood', C);
    ramp(-3.4, -6.45, D2, 2.4, -6.45, D3, 1.7, 'copper');
    flat(2.4, 5, -7.4, -5.4, D3, 0.3, 'wood');
    reling('x', -7.3, 2.5, 5, D3);
    reling('z', 5, -7.3, -5.4, D3);
    reling('z', 9.3, -5.3, 5.3, D3);
    reling('x', -5.3, -9.3, -3.6, D3);
    reling('x', -5.3, 5.1, 9.3, D3);
    // funnel
    box(0, D3, 0, 3.4, 4.6, 2, 'paint', { ...C, b: 0.3, seg: 1.2 });
    box(0, D3 + 3.1, 0, 3.46, 0.6, 2.06, 'stone', { ...C, ...deco, b: 0.27, seg: 2 });
    box(0, D3 + 4.5, 0, 3, 0.4, 1.6, 'dark', { ...C, b: 0.1, seg: 2 });
    // lockers for the life jackets, two on each side of the funnel
    for (const z of [-2.9, 2.9]) cover(5.8, z, 2.4, 1, 1, D3, { mat: 'trim', cap: 'copper' });
    // mast with lights and radar
    cyl(3, D3, 0, 0.12, 0.07, 7, 8, 'copper', deco);
    box(3, D3 + 5, 0, 0.1, 0.1, 2.8, 'copper', { ...deco, b: 0.02 });
    glow(3, D3 + 7, 0, 0.2, 0.2, 0.2);
    // lifeboats outside the promenade
    for (const x of [-9, 9]) {
      // white hull, yellow roof
      for (const [m, from] of [
        ['trim', 0],
        ['copper', Math.PI / 2]
      ]) {
        const g = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, from, Math.PI / 2);
        g.deleteAttribute('uv');
        g.scale(2.4, 0.75, 0.85);
        add(xf(g, x, D2 + 2.2, -9.8), m, deco);
      }
      for (const s of [-1.6, 1.6]) {
        box(x + s, D2, -8.75, 0.16, 3.4, 0.16, 'copper', { ...deco, b: 0.02, seg: 3 });
        cyl(x + s, D2 + 2.6, -9.8, 0.03, 0.03, 0.75, 6, 'dark', deco);
        box(x + s, D2 + 3.3, -9.3, 0.14, 0.14, 1.3, 'copper', { ...deco, b: 0.02, seg: 3 });
      }
    }
    // signal flags from the bow over the mast to the stern, for the holidays
    const flags = ['paint', 'copper', 'cloth', 'trim', 'paint2'];
    cyl(29.6, 1.2, 0, 0.07, 0.05, 5.6, 8, 'copper', deco);
    cyl(0, D3 + 4.6, 0, 0.1, 0.06, 3.6, 8, 'copper', { ...C, ...deco });
    bunting([29.6, 6.7, 0], [3, D3 + 6.9, 0], 0.9, 30, flags);
    rope([3, D3 + 6.9, 0], [0, D3 + 8, 0], 0.1);
    // portholes, life belts, a yellow line along the hull
    for (let x = -19; x < 20; x += 3.8) {
      cyl(x, -2.6, -8.62, 0.44, 0.44, 0.1, 18, 'copper', { ...deco, rx: Math.PI / 2 });
      cyl(x, -2.6, -8.66, 0.32, 0.32, 0.1, 18, 'dark', { ...deco, rx: Math.PI / 2 });
    }
    prism(outline(0.1), -1.45, -1.3, 'trim', { ...C, ...deco });
    const belt = (x, y, z, ry) => {
      for (let i = 0; i < 8; i++) {
        const g = new THREE.TorusGeometry(0.3, 0.075, 8, 5, Math.PI / 4).rotateZ((i * Math.PI) / 4);
        g.deleteAttribute('uv');
        add(xf(g, x, y, z, ry), i % 2 ? 'copper' : 'paint', deco);
      }
    };
    for (const x of [-12.8, -6.9, 0, 6.9, 12.8]) belt(x, 1.9, 8.5, 0);
    for (const x of [-7.3, 2.6]) belt(x, D2 + 1.7, -4.4, 0);
    belt(14.2, 1.9, -8.2, Math.PI / 2);
    // ---------- coast with woods, a lighthouse and sails on the horizon
    const r = rng(12);
    for (let i = 0; i < 9; i++) {
      const a = 0.3 + i * 0.68,
        d = 95 + r() * 45,
        [x, z] = [Math.cos(a) * d, Math.sin(a) * d],
        [w, h, l] = [16 + r() * 16, 7 + r() * 8, 12 + r() * 10];
      blob(x, -7, z, w, h, l, 'rock', 0.3, C);
      for (let k = 0; k < 7; k++) {
        const t = r() * 6.28,
          q = 0.25 + r() * 0.4,
          s = 1.8 + r() * 1.8;
        blob(x + Math.cos(t) * q * w, -7 + h * Math.sqrt(1 - q * q) * 0.98, z + Math.sin(t) * q * l, s * 1.3, s, s * 1.3, 'leaf', 0.3, {
          ...C,
          seg: 0.3
        });
      }
    }
    {
      const [x, z] = [-66, -52],
        o = { ...C, ...deco, seg: 1 };
      blob(x, -6, z, 13, 7, 11, 'rock', 0.3, C);
      for (let i = 0; i < 5; i++) cyl(x, 0 + i * 3.4, z, 2.3 - i * 0.24, 2.06 - i * 0.24, 3.4, 16, i % 2 ? 'copper' : 'paint', o);
      cyl(x, 17, z, 1.9, 1.9, 0.3, 16, 'dark', o);
      cyl(x, 17.3, z, 0.85, 0.85, 1.7, 12, 'glow', o);
      cyl(x, 19, z, 1.35, 0.1, 1.4, 16, 'paint', o);
      box(x + 5, -0.6, z + 1.5, 5, 2.8, 3.6, 'copper', { ...o, b: 0.05 });
      cyl(x + 5, 2.2, z + 1.5, 3.4, 0.4, 1.9, 4, 'paint', { ...o, ry: Math.PI / 4 });
    }
    for (const [x, z] of [
      [46, 30],
      [-38, 52]
    ]) {
      box(x, -5, z, 5, 0.9, 1.4, 'stone', { ...C, ...deco, b: 0.2, seg: 3 });
      const s = new THREE.Shape([new THREE.Vector2(-1.6, 0), new THREE.Vector2(1.6, 0), new THREE.Vector2(0.3, 7)]),
        g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
      add(xf(g, x, -3.6, z), 'copper', { ...C, ...deco });
    }
    const pads = [kit.pad(V(20, 0, 6.6), V(10.2, D2, 6.4), 2.2), kit.pad(V(-20, 0, -6.6), V(-10.2, D2, -6.4), 2.2)];
    return {
      spawns: spawns(
        [
          [28.4, 0, -1.8, Math.PI / 2, 0],
          [27.4, 0, 3, Math.PI / 2, 0],
          [23, 0, -5.6, Math.PI / 2, 0],
          [22.6, 0, 5.8, Math.PI / 2, 0],
          [12.8, 0, -3.4, Math.PI / 2, 0],
          [12.8, D2, 0, Math.PI / 2, 0],
          [7.8, D3, 0.4, Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      ammo: [V(8.6, 0, 6.6), V(-8.6, 0, -6.6), V(2.4, D2, 2.6), V(-2.4, D2, -2.6)],
      zones: [V(17.6, 0, 0), V(0, D2, 0), V(-17.6, 0, 0)],
      bounds: { x: 30, z: 8 },
      killY: -6.4, // overboard: into the water first
      center: V(0, 0, 4),
      banners: []
    };
  }
};
