// Terminal: a railway hall. Long lanes on the platforms, trains to fight through, an upper walk across bridges, shop roofs and train roofs.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** platform level, upper walk */
const P = 1.1,
  U = 4.9;
export default {
  id: 'terminal',
  name: 'Terminal',
  desc: 'Railway hall with long platforms. Fight through the trains or over them.',
  players: [4, 10],
  view: [
    [-25.6, 9, -15.2],
    [0, 1.5, 0]
  ],
  detail: 1.85,
  theme: {
    sun: [-0.42, 0.6, 0.5],
    sunCol: [3.3, 2.5, 1.6],
    sky: {
      horizon: [0.84, 0.8, 0.64],
      mid: [0.32, 0.58, 0.66],
      zenith: [0.07, 0.26, 0.42],
      ground: [0.42, 0.42, 0.38],
      glow: [1.1, 0.95, 0.62],
      halo: [1.0, 0.8, 0.45],
      cloudLo: [0.56, 0.68, 0.68],
      cloudHi: [1.45, 1.35, 1.12],
      planet: 0,
      stars: 0,
      puffs: 0.5
    },
    sea: { lo: [0.4, 0.52, 0.52], hi: [1.05, 1.0, 0.86] },
    fog: { col: [0.6, 0.6, 0.5], density: 0.0026, haze: 0.004, shafts: 0.008 },
    grade: { lo: [0.94, 1.0, 1.05], hi: [1.04, 1.0, 0.94] },
    glowCol: [3.6, 3.0, 2.0],
    land: 'city',
    far: [0.36, 0.42, 0.42],
    drift: [['dust', [1.6, 1.35, 0.95], 2]],
    tex: {
      stone: 'brick',
      floor: 'pavers',
      copper: 'copper',
      dark: 'cast',
      rock: 'asphalt',
      paint: 'plate',
      paint2: 'smooth',
      trim: 'smooth',
      accent: 'smooth'
    },
    sound: { accent: 'glass' }, // the panes of the big windows
    metal: { copper: 0.35, paint: 0.2, paint2: 0.15, trim: 0.3 },
    pal: {
      stone: [
        [0.47, 0.22, 0.165],
        [0.36, 0.185, 0.15]
      ],
      floor: [
        [0.6, 0.56, 0.48],
        [0.46, 0.44, 0.4]
      ],
      copper: [
        [0.07, 0.32, 0.3],
        [0.05, 0.24, 0.23]
      ],
      dark: [
        [0.14, 0.15, 0.15],
        [0.11, 0.11, 0.11]
      ],
      trim: [
        [0.95, 0.76, 0.14],
        [0.8, 0.62, 0.12]
      ],
      paint: [
        [0.04, 0.3, 0.34],
        [0.04, 0.24, 0.27]
      ],
      paint2: [
        [0.84, 0.8, 0.68],
        [0.74, 0.7, 0.6]
      ],
      accent: [
        [0.5, 0.62, 0.58],
        [0.42, 0.54, 0.52]
      ],
      wood: [
        [0.5, 0.33, 0.19],
        [0.38, 0.25, 0.15]
      ],
      rock: [
        [0.34, 0.32, 0.3],
        [0.25, 0.24, 0.23]
      ]
    },
    albedo: {
      stone: [1.15, 0.72, 0.58],
      floor: [1.05, 1.0, 0.88],
      copper: [0.4, 0.75, 0.7],
      paint: [0.35, 0.8, 0.85],
      paint2: [1.2, 1.15, 1.0],
      rock: [0.6, 0.57, 0.54],
      wood: [0.8, 0.56, 0.36],
      accent: [1.3, 1.45, 1.35]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit,
      { mass, cover, wall, railing, pillar } = parts(kit, { slab: { b: 0.04, seg: 1.2 } }),
      C = { sym: false },
      deco = { solid: false };
    // ---------- track bed, platforms, rails
    box(0, -1.5, 0, 56, 1.5, 35, 'rock', { ...C, seg: 1.4 });
    mass(-27.5, 27.5, -3.5, 3.5, 0, P, 'floor', C);
    mass(-27.5, 27.5, -16.6, -7.5, 0, P, 'floor');
    box(0, P - 0.03, -7.75, 55, 0.05, 0.28, 'trim', { ...deco, b: 0.01, seg: 6 });
    box(0, P - 0.03, -3.25, 55, 0.05, 0.28, 'trim', { ...deco, b: 0.01, seg: 6 });
    for (const z of [-6.25, -4.75]) box(0, 0.1, z, 55, 0.12, 0.09, 'dark', { ...deco, b: 0.01, seg: 8 });
    for (let x = -26.6; x < -3; x += 1.3) box(x, -0.02, -5.5, 0.3, 0.12, 2.5, 'wood', { ...deco, b: 0.02, seg: 3 });
    // short stairs from the open track to both platforms
    ramp(-23.4, -6.6, 0, -25.4, -6.6, P, 1.7, 'floor', { filled: true });
    mass(-27.5, -25.4, -7.5, -3.5, 0, P, 'floor');
    ramp(-12.6, -4.3, 0, -14.6, -4.3, P, 1.5, 'floor', { filled: true });
    // ---------- train: three carriages with open doors on both sides and windows to shoot through
    const car = (x, last) => {
      const L = 9,
        z = -5.5,
        W = 3.44,
        o = { b: 0.03, seg: 1.2 };
      box(x + L / 2, 0.35, z, L, P - 0.35, W, 'paint', o);
      box(x + L / 2, 3.82, z, L, 0.28, W, 'paint2', o);
      box(x + L / 2, 4.08, z, L - 0.5, 0.1, W - 0.7, 'dark', { ...deco, b: 0.02, seg: 3 });
      for (const s of [-1, 1]) {
        const at = z + s * (W / 2 - 0.08),
          side = (a, b, y0, y1, m) => box(x + (a + b) / 2, y0, at, b - a, y1 - y0, 0.16, m, { b: 0.02, seg: 1.2 });
        for (const [a, b] of [
          [0, 1.1],
          [3.3, 5.7],
          [7.9, 9]
        ]) {
          side(a, b, P, 2.1, 'paint');
          side(a, b, 3.1, 3.82, 'paint2');
          for (const e of [a + 0.09, b - 0.09]) side(e - 0.09, e + 0.09, 2.1, 3.1, 'paint2');
        }
        side(1.1, 3.3, 3.5, 3.82, 'paint2');
        side(5.7, 7.9, 3.5, 3.82, 'paint2');
        box(x + L / 2, 3.62, at + s * 0.09, L, 0.1, 0.03, 'trim', { ...deco, b: 0.005, seg: 5 });
      }
      for (const [e, closed] of [
        [0.08, false],
        [L - 0.08, last]
      ]) {
        const at = x + e;
        if (closed) box(at, P, z, 0.16, 2.72, W - 0.32, 'paint', { b: 0.02 });
        else {
          for (const s of [-1, 1]) box(at, P, z + s * 1.16, 0.16, 2.72, 0.8, 'paint', { b: 0.02 });
          box(at, 3.4, z, 0.16, 0.42, 1.6, 'paint2', { b: 0.02 });
        }
      }
      glow(x + L / 2, 3.74, z, L * 0.7, 0.06, 0.16);
      for (const s of [-1, 1]) {
        box(x + 4.5, P, z + s * 1.18, 2, 0.5, 0.6, 'wood', { b: 0.04, seg: 1.4 });
        for (const w of [1.4, 7.6]) cyl(x + w, 0.45, z + s * 0.8, 0.45, 0.45, 0.16, 16, 'dark', { ...deco, rx: Math.PI / 2 });
      }
    };
    car(-3.6);
    car(6.6);
    car(16.8, true);
    for (const x of [6, 16.2]) mass(x - 0.65, x + 0.65, -6.2, -4.8, P - 0.2, P - 0.01, 'dark', { b: 0.02 });
    // ---------- bridge over the open track, stairs on both platforms
    mass(-8.4, -5.6, -12.4, 0.1, U - 0.35, U, 'copper');
    ramp(-16, -11.2, P, -8.4, -11.2, U, 2.1, 'floor');
    ramp(-16, -1, P, -8.4, -1, U, 2.1, 'floor');
    railing('z', -8.3, -10, -2.2, U);
    railing('z', -5.7, -3, 0, U);
    railing('z', -5.7, -12.3, -8.4, U);
    railing('x', 0, -8.3, -5.7, U);
    // ---------- shops behind the platform, their roof is the upper walk
    wall('x', -12.6, -8, 19, P, 3.5, 0.4, [
      [-6.4, -4, 2.6],
      [2.4, 5, 2.6],
      [12, 14.6, 2.6]
    ]);
    wall('z', 19, -16.5, -12.8, P, 3.5, 0.4, [[-15.6, -13.4, 2.6]]);
    wall('z', -8, -16.5, -12.8, P, 3.5, 0.4, [[-15.6, -13.4, 2.6]]);
    wall('z', 8.4, -16.5, -12.8, P, 3.5, 0.4, [[-16, -13.8, 2.6]]);
    mass(-8.4, 19.4, -16.6, -12.2, U - 0.4, U, 'copper');
    for (const x of [-1, 12]) glow(x, U - 0.46, -14.6, 6, 0.08, 0.14);
    // one counter between the two doors of the large shop, one on either side of the door of the small one; a sign over every door
    cover(-0.75, -14.4, 3.4, 0.9, 1.1, P, { mat: 'wood' });
    for (const s of [-1, 1]) cover(13.3 + s * 2.7, -14.6, 0.9, 2, 1.1, P, { mat: 'wood' });
    for (const x of [-5.2, 3.7, 13.3]) {
      box(x, P + 2.84, -12.3, 2.6, 0.56, 0.12, 'dark', { ...deco, b: 0.02, seg: 3 });
      glow(x, P + 3.04, -12.22, 1.8, 0.16, 0.05);
    }
    // on their roof: parapets to both sides of the ventilation
    for (const s of [-1, 1]) cover(8 + s * 6, -12.5, 5, 0.45, 0.95, U);
    cover(8, -14.8, 1.8, 1.2, 1.9, U);
    ramp(25.6, -14.6, P, 25.6, -9.4, U - 1.2, 2, 'floor', { filled: true });
    mass(24.6, 27.4, -9.4, -7.6, P, U - 1.2, 'stone');
    // ---------- platform furniture on the column axis
    for (const x of [6, 18]) {
      pillar(x, 0, P, 7.6, 0.7, {});
      box(x, P + 2.9, 0, 0.16, 0.7, 3, 'dark', { ...deco, b: 0.02, seg: 3 });
      for (const s of [-1, 1]) glow(x + s * 0.09, P + 3.15, 0, 0.03, 0.2, 2.2);
      box(x, P, 0, x < 10 ? 3.2 : 2, 0.5, 1.6, 'wood', { b: 0.04, seg: 1.2 });
    }
    cover(21.6, 0, 0.9, 2.6, 1.1, P);
    // on the outer platforms one in front of the middle of each carriage, and one in front of the kiosk
    for (const x of [-20, 0.9, 11.1, 21.3]) cover(x, -9.6, 2.4, 0.9, 1.1, P);
    box(-20, P, -14.6, 3, 2.8, 2.4, 'paint', { b: 0.05 });
    box(-20, P + 2.8, -14.6, 3.4, 0.18, 2.8, 'dark', { b: 0.03, seg: 2 });
    glow(-20, P + 2.2, -13.36, 2.2, 0.3, 0.05);
    // ---------- hall: brick walls with blind arches, steel ribs overhead
    const H = 13.4;
    mass(-28.4, 28.4, -17.8, -16.5, -1, H, 'stone', { seg: 1.7 });
    mass(27.4, 28.6, -16.6, 16.6, -1, H, 'stone', { seg: 1.7 });
    box(0, H, -17.1, 57.7, 0.4, 1.7, 'copper', { b: 0.06, seg: 4 });
    box(28, H, 0, 1.7, 0.4, 32.5, 'copper', { b: 0.06, seg: 4 });
    const window = (axis, at, c, y, w, h) => {
      const f = (u, v, ww, hh, off, m) =>
        axis === 'x'
          ? box(c + u, v, at + off, ww, hh, 0.12, m, { ...deco, b: 0.01, seg: 3 })
          : box(at - off, v, c + u, 0.12, hh, ww, m, { ...deco, b: 0.01, seg: 3 });
      f(0, y + 0.02, w - 0.04, h, 0.02, 'accent');
      for (const u of [-w / 2, -w / 6, w / 6, w / 2]) f(u, y, 0.14, h, 0.07, 'copper');
      for (const v of [0, h * 0.36, h * 0.72]) f(0, y + v, w, 0.14, 0.09, 'copper');
      const g = new THREE.TorusGeometry(w / 2, 0.16, 6, 20, Math.PI);
      // the arch stands on two blocks, which close its ends
      for (const s of [-1, 1])
        axis === 'x'
          ? box(c + (s * w) / 2, y + h - 0.2, at + 0.06, 0.4, 0.22, 0.4, 'copper', { ...deco, b: 0.03, seg: 3 })
          : box(at - 0.06, y + h - 0.2, c + (s * w) / 2, 0.4, 0.22, 0.4, 'copper', { ...deco, b: 0.03, seg: 3 });
      add(axis === 'x' ? xf(g, c, y + h, at + 0.06) : xf(g, at - 0.06, y + h, c, Math.PI / 2), 'copper', deco);
      const d = new THREE.CircleGeometry(w / 2, 20, 0, Math.PI);
      d.deleteAttribute('uv');
      add(axis === 'x' ? xf(d, c, y + h, at + 0.05) : xf(d, at - 0.05, y + h, c, -Math.PI / 2), 'accent', deco);
    };
    for (const x of [-22, -13.2, -4.4, 4.4, 13.2, 22]) window('x', -16.5, x, 6.8, 4, 3.4);
    for (const z of [-11, 0, 11]) window('z', 27.4, z, 5.4, 4.6, 4.4);
    for (const x of [0, 8.8, 17.6, 27.5]) {
      const g = new THREE.TorusGeometry(17, 0.3, 5, 26, Math.PI);
      g.scale(1, 0.5, 1);
      add(xf(g, x, H - 0.4, 0, Math.PI / 2), 'copper', { ...deco, sym: x > 0 });
    }
    for (const x of [8.8, 17.6, 26.4]) box(x, 0, -16.45, 0.7, H, 0.5, 'copper', { ...deco, b: 0.05, seg: 2 });
    for (const [z, y] of [
      [-12, 19.0],
      [-6, 20.9]
    ])
      box(0, y, z, 55, 0.24, 0.24, 'copper', { ...deco, b: 0.02, seg: 6 });
    box(0, 21.4, 0, 55, 0.3, 0.3, 'copper', { ...C, ...deco, b: 0.02, seg: 6 });
    // panes between the ribs: thin bars, so that the sun draws their pattern on the platforms
    for (const [z, y] of [
      [-14.6, 17.3],
      [-9.1, 20.15],
      [-3, 21.35]
    ])
      box(0, y, z, 55, 0.1, 0.1, 'copper', { ...deco, b: 0, seg: 6 });
    // the big clock over the bridge, held by the roof, with a face to both ends of the hall
    {
      const [y, o] = [15.4, { ...C, ...deco }],
        disc = (r, t, m) => {
          const g = new THREE.CylinderGeometry(r, r, t, 40).rotateZ(Math.PI / 2);
          g.deleteAttribute('uv');
          add(xf(g, 0, y, 0), m, o);
        };
      disc(2.5, 0.5, 'copper');
      disc(2.36, 0.58, 'trim');
      disc(2.16, 0.64, 'paint2');
      for (const s of [-1, 1]) {
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          box(s * 0.34, y - 0.17 + Math.cos(a) * 1.82, Math.sin(a) * 1.82, 0.04, 0.34, i % 3 ? 0.07 : 0.15, 'dark', { ...o, b: 0, seg: 3, rx: a });
        }
        for (const [a, l, w] of [
          [-0.95, 1.15, 0.17],
          [0.35, 1.7, 0.1]
        ])
          box(s * 0.36, y - l / 2 + (Math.cos(a) * l) / 2, s * Math.sin(a) * (l / 2), 0.04, l, w, 'dark', { ...o, b: 0, seg: 3, rx: s * a });
      }
      for (const z of [-1.3, 1.3]) cyl(0, y + 2, z, 0.07, 0.07, 4, 8, 'copper', o);
    }
    // round lamps on long rods, pennants on the walls, a board with the next trains
    for (const x of [8.8, 17.6])
      for (const z of [-9.6, 0]) {
        cyl(x, 11.6, z, 0.03, 0.03, z ? 8.4 : 9.85, 6, 'dark', deco);
        cyl(x, 11.2, z, 0.72, 0.14, 0.5, 18, 'copper', deco);
        cyl(x, 11.06, z, 0.5, 0.5, 0.14, 18, 'lamp', deco);
      }
    for (const x of [-17.6, -8.8, 0, 8.8, 17.6]) {
      if (x <= 0) box(x, 0, -16.45, 0.7, H, 0.5, 'copper', { ...deco, b: 0.05, seg: 2 });
      box(x, 7.9, -16.08, 1.15, 3.6, 0.05, 'paint', { ...deco, b: 0, seg: 2 });
      for (const y of [8.1, 8.45]) box(x, y, -16.05, 1.15, 0.14, 0.05, 'trim', { ...deco, b: 0, seg: 2 });
      box(x, 11.45, -16.06, 1.4, 0.1, 0.14, 'trim', { ...deco, b: 0.02, seg: 3 });
    }
    box(27.2, 11.5, 0, 0.3, 2.6, 9, 'dark', { ...deco, b: 0.04, seg: 2 });
    box(27.2, 14.05, 0, 0.44, 0.16, 9.3, 'copper', { ...deco, b: 0.03, seg: 2 });
    for (let i = 0; i < 5; i++) {
      const w = [2.6, 1.9, 3.1, 2.3, 1.6][i];
      box(27.03, 11.72 + i * 0.46, -3.9 + w / 2, 0.02, 0.2, w, 'lamp', deco);
      box(27.03, 11.72 + i * 0.46, 1.3, 0.02, 0.2, 0.9, 'lamp', deco);
      box(27.03, 11.72 + i * 0.46, 3.4, 0.02, 0.2, [1.2, 0.8, 1.2, 1.2, 0.5][i], i % 2 ? 'lamp' : 'glow', deco);
    }
    const pads = [kit.pad(V(24, P, 1.9), V(17, 4.12, -5.5), 2), kit.pad(V(-24, P, -1.9), V(-17, 4.12, 5.5), 2)];
    return {
      spawns: spawns(
        [
          [22.4, P, -15, Math.PI / 2, 0],
          [21, P, -12, Math.PI / 2, 0],
          [6, P, -14.6, face(6, -14.6, 0, -14), 0],
          [14, P, -15.2, face(14, -15.2, 13, -10), 0],
          [25.6, P, 2, Math.PI / 2, 0],
          [-24, P, -12.4, -Math.PI / 2, 1],
          [-25.4, P, -15, -Math.PI / 2, 1],
          [-21, 0, -5, -Math.PI / 2, 1],
          [23.4, P, -5.5, Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, P + 0.02, 0),
      zones: [V(16, P, 14), V(0, P, 0), V(-16, P, -14)],
      ammo: [V(-0.75, P, -15.6), V(0.75, P, 15.6), V(11, P, -5.5), V(-11, P, 5.5)],
      bounds: { x: 27, z: 16 },
      killY: -14,
      center: V(3, P, 1.6),
      banners: []
    };
  }
};
