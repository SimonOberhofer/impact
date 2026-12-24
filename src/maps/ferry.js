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
  detail: 1.8,
  theme: {
    sun: [0.38, 0.6, 0.62],
    sunCol: [2.6, 2.35, 1.95],
    sky: {
      horizon: [0.66, 0.82, 0.92],
      mid: [0.2, 0.5, 0.84],
      zenith: [0.04, 0.2, 0.54],
      ground: [0.06, 0.24, 0.36],
      glow: [1.0, 0.92, 0.78],
      halo: [0.8, 0.68, 0.46],
      cloudLo: [0.68, 0.78, 0.88],
      cloudHi: [1.5, 1.46, 1.38],
      planet: 0,
      stars: 0
    },
    sea: { lo: [0.05, 0.2, 0.32], hi: [0.3, 0.52, 0.64] },
    fog: { col: [0.56, 0.72, 0.82], density: 0.0032 },
    lamps: 1.6,
    glowCol: [3.5, 3.2, 2.6],
    islands: false,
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
        [0.4, 0.38, 0.34],
        [0.24, 0.32, 0.2]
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
      { cover, facade, car, prism, blob } = parts(kit, { seed: 8 }),
      C = { sym: false },
      deco = { solid: false };
    const flat = (x0, x1, z0, z1, top, th, m, o = {}) =>
      box((x0 + x1) / 2, top - th, (z0 + z1) / 2, x1 - x0, th, z1 - z0, m, { b: 0.03, seg: 1.1, ...o });
    // ---------- sea with a wake
    water(-210, 210, -210, 210, -4.9, { sym: false, seg: 14 });
    for (const s of [-1, 1]) box(4, -4.9, s * 9.4, 56, 0.03, 0.9, 'copper', { ...C, ...deco, b: 0.01, seg: 6 });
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
    for (const z of [-4.9, -1.9, 1.9, 4.9]) box(20.6, -0.02, z, 10, 0.03, 0.12, 'trim', { ...deco, b: 0.005, seg: 4 });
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
    for (const [x, z, m] of [
      [10.4, 3.4, 'cloth'],
      [4, 6.2, 'paint'],
      [-3.6, 3.5, 'copper'],
      [-9.8, 6.1, 'trim'],
      [19.4, 3.3, 'paint'],
      [18.4, -3.2, 'cloth']
    ])
      car(x, z, 'x', m);
    // a van to block the long view
    box(24, 0.3, 0, 5, 2.3, 2, 'copper', { b: 0.1, seg: 1.3 });
    box(26.45, 1.4, 0, 0.12, 0.9, 1.7, 'dark', { ...deco, b: 0.03, seg: 3 });
    for (const s of [-1, 1]) for (const w of [-1.6, 1.6]) cyl(24 + w, 0.26, s * 0.92, 0.36, 0.36, 0.24, 14, 'dark', { ...deco, rx: Math.PI / 2 });
    // ---------- stairs from the open deck to the promenade
    ramp(20.4, -7.1, 0, 14.2, -7.1, D2, 2, 'floor');
    // ---------- promenade deck with the saloon
    flat(-14.3, 14.3, -8.5, 8.5, D2, 0.3, 'wood', C);
    flat(-14.1, 14.1, -8.15, 8.15, D2 - 0.3, 0.03, 'stone', { ...C, ...deco, b: 0.005 });
    box(14.35, D2 - 0.34, 0, 0.16, 0.4, 17.2, 'copper', { b: 0.03, seg: 3 });
    for (const s of [-1, 1]) box(0, D2 - 0.34, s * 8.55, 28.8, 0.4, 0.16, 'copper', { ...C, b: 0.03, seg: 3 });
    const reling = (axis, at, a, b, y) => {
      const c = (a + b) / 2,
        L = b - a,
        f = (p, y0, l, h, t, m, e) =>
          axis === 'x' ? box(p, y0, at, l, h, t, m, { b: 0.02, seg: 3, ...e }) : box(at, y0, p, t, h, l, m, { b: 0.02, seg: 3, ...e });
      f(c, y + 1, L, 0.08, 0.14, 'wood', {});
      f(c, y + 0.12, L, 0.66, 0.04, 'copper', {});
      for (let i = 0, n = Math.round(L / 2.2); i <= n; i++) f(a + (L * i) / n, y, 0.08, 1, 0.08, 'copper', deco);
    };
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
    // saloon: bar and benches
    box(4.6, D2, 0.9, 0.9, 1.1, 3.2, 'wood', { b: 0.05, seg: 1.2 });
    box(5.4, D2, -3.3, 3.2, 0.75, 0.9, 'cloth', { b: 0.08, seg: 1.4 });
    glow(4, D3 - 0.36, 0, 4, 0.06, 0.3);
    // benches and life rafts on the promenade
    box(11.2, D2, 3.2, 1, 0.8, 3.4, 'cloth', { b: 0.06, seg: 1.4 });
    box(11.2, D2, -3, 1, 0.8, 3.4, 'cloth', { b: 0.06, seg: 1.4 });
    box(1.6, D2, 7.6, 2.8, 1.15, 1, 'trim', { b: 0.16, seg: 1.4 });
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
    cover(5.8, 2.6, 2.4, 1, 1, D3, { mat: 'cloth', cap: 'wood' });
    cover(5.8, -2.8, 1, 2, 1, D3, { mat: 'trim', cap: 'copper' });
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
    // ---------- coast and sails on the horizon
    const r = rng(12);
    for (let i = 0; i < 9; i++) {
      const a = 0.3 + i * 0.68,
        d = 95 + r() * 45;
      blob(Math.cos(a) * d, -7, Math.sin(a) * d, 16 + r() * 16, 7 + r() * 8, 12 + r() * 10, 'rock', 0.3, C);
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
      ammo: [V(8.6, 0, 6.6), V(-8.6, 0, -6.6), V(6.6, D2, 3), V(-6.6, D2, -3)],
      zones: [V(17.6, 0, 0), V(0, D2, 0), V(-17.6, 0, 0)],
      bounds: { x: 30, z: 8 },
      killY: -6.4, // overboard: into the water first
      center: V(0, 0, 4),
      banners: []
    };
  }
};
