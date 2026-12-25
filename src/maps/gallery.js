// Gallery: a museum of nine rooms. Every room has its own wall colour, half of them have a second floor, skylights everywhere.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
/** wall colour of a room -> colour of the room on the opposite side */
const OTHER = { paint: 'paint2', leaf: 'cloth', rock: 'paint3' };
const UP = 3.8,
  TOP = 9.1;
export default {
  id: 'gallery',
  name: 'Gallery',
  desc: 'A museum with a colour for every room. Corners, balconies, close fights.',
  players: [2, 6],
  view: [
    [9, 5.6, 4],
    [-9, 2.5, -3]
  ],
  detail: 1.45,
  theme: {
    drift: [['dust', [1.6, 1.5, 1.35], 1.8]],
    sun: [0.36, 0.84, 0.3],
    sunCol: [3.3, 2.85, 2.25],
    sky: {
      horizon: [0.74, 0.88, 1.0],
      mid: [0.4, 0.64, 0.96],
      zenith: [0.2, 0.42, 0.82],
      ground: [0.5, 0.52, 0.54],
      glow: [0.95, 0.95, 0.9],
      halo: [0.7, 0.68, 0.6],
      cloudLo: [0.66, 0.74, 0.84],
      cloudHi: [1.35, 1.35, 1.35],
      planet: 0,
      stars: 0,
      puffs: 0.6
    },
    land: 'city',
    fog: { col: [0.6, 0.62, 0.64], density: 0.0015, haze: 0.002, shafts: 0.006 },
    grade: { lo: [0.96, 0.99, 1.05], hi: [1.025, 1.0, 0.965] },
    glowCol: [3.6, 3.4, 3.1],
    tex: {
      stone: 'matte',
      floor: 'marble',
      copper: 'smooth',
      dark: 'smooth',
      paint: 'matte',
      paint2: 'matte',
      leaf: 'matte',
      cloth: 'matte',
      rock: 'matte',
      paint3: 'matte',
      trim: 'smooth'
    },
    sound: { cloth: 'stone', leaf: 'stone' }, // painted walls
    metal: { copper: 0.4, paint: 0, paint2: 0, paint3: 0, trim: 0.8 },
    pal: {
      stone: [
        [0.84, 0.82, 0.78],
        [0.84, 0.82, 0.78]
      ],
      floor: [
        [0.6, 0.56, 0.51],
        [0.42, 0.39, 0.36]
      ],
      copper: [
        [0.16, 0.17, 0.18],
        [0.12, 0.12, 0.13]
      ],
      dark: [
        [0.12, 0.12, 0.13],
        [0.09, 0.09, 0.1]
      ],
      trim: [
        [0.85, 0.66, 0.32],
        [0.7, 0.5, 0.22]
      ],
      wood: [
        [0.58, 0.4, 0.24],
        [0.46, 0.31, 0.18]
      ],
      paint: [
        [0.72, 0.1, 0.08],
        [0.6, 0.08, 0.07]
      ],
      paint2: [
        [0.06, 0.22, 0.62],
        [0.05, 0.17, 0.5]
      ],
      leaf: [
        [0.92, 0.6, 0.08],
        [0.82, 0.5, 0.06]
      ],
      cloth: [
        [0.08, 0.42, 0.26],
        [0.06, 0.34, 0.21]
      ],
      rock: [
        [0.36, 0.16, 0.5],
        [0.3, 0.13, 0.42]
      ],
      paint3: [
        [0.05, 0.46, 0.5],
        [0.04, 0.38, 0.42]
      ]
    },
    // raised on purpose: indoor map
    albedo: {
      stone: [1.8, 1.72, 1.6],
      floor: [1.6, 1.5, 1.4],
      wood: [1.7, 1.25, 0.85],
      paint: [1.3, 0.4, 0.34],
      paint2: [0.36, 0.62, 1.4],
      leaf: [1.35, 1.0, 0.36],
      cloth: [0.4, 1.0, 0.7],
      rock: [0.85, 0.55, 1.15],
      paint3: [0.35, 1.0, 1.05]
    }
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit,
      { flat, cover, panel, railing } = parts(kit, { slab: { b: 0.03, seg: 1.1 } }),
      C = { sym: false },
      deco = { solid: false };
    /** piece of wall between p and q on the running axis, offset across it */
    const slab = (axis, at, p, q, y, h, t, m, o = {}) => {
      if (q - p < 0.02 || h < 0.02) return;
      const c = (p + q) / 2;
      axis === 'x' ? box(c, y, at, q - p, h, t, m, { b: 0.015, ...o }) : box(at, y, c, t, h, q - p, m, { b: 0.015, ...o });
    };
    /** wall with a different colour on each side: A faces the negative direction, B the positive one. Also builds the opposite wall in the opposite colours. */
    const wall = (axis, at, a, b, y, h, doors, A, B) => {
      const one = (at, a, b, doors, A, B) => {
        panel(
          axis,
          at,
          a,
          b,
          y,
          h,
          0.4,
          doors.map(([p, q, top]) => [p, q, 0, top]),
          { mat: A, lining: [B, 1], ...C }
        );
        for (const [d0, d1, dh] of doors) {
          for (const e of [d0 + 0.03, d1 - 0.03]) slab(axis, at, e - 0.06, e + 0.06, y, dh, 0.5, 'copper', { ...C, ...deco, seg: 3 });
          slab(axis, at, d0 - 0.03, d1 + 0.03, y + dh - 0.07, 0.14, 0.52, 'copper', { ...C, ...deco, seg: 3 });
        }
      };
      one(at, a, b, doors, A, B);
      one(-at, -b, -a, doors.map(([p, q, dh]) => [-q, -p, dh]).reverse(), OTHER[B] || B, OTHER[A] || A);
    };
    /** framed abstract picture on a wall; s = side of the wall it hangs on */
    const picture = (axis, at, s, c, y, w, h, [m0, m1, m2]) => {
      const f = (u, v, ww, hh, off, m) =>
        axis === 'x'
          ? box(c + u, y + v, at + s * off, ww, hh, 0.05, m, { ...deco, b: 0.01, seg: 3 })
          : box(at + s * off, y + v, c + u, 0.05, hh, ww, m, { ...deco, b: 0.01, seg: 3 });
      f(0, 0, w + 0.2, h + 0.2, 0.23, 'dark');
      f(0, 0.1, w, h, 0.25, m0);
      // two shapes, a circle and a few bars, arranged a little differently on every picture
      const k = Math.abs(Math.round(c * 7 + y * 3 + s)) % 4,
        side = k & 1 ? -1 : 1,
        ring = (u, v, r, off, m) => {
          const g = new THREE.CylinderGeometry(r, r, 0.05, 40).rotateX(Math.PI / 2);
          g.deleteAttribute('uv');
          add(axis === 'x' ? xf(g, c + u, y + v, at + s * off) : xf(g, at + s * off, y + v, c + u, Math.PI / 2), m, deco);
        };
      f(-side * w * 0.2, 0.1 + h * 0.3, w * 0.36, h * (k > 1 ? 0.7 : 0.5), 0.265, m1);
      ring(side * w * 0.2, 0.1 + h * (k > 1 ? 0.38 : 0.6), h * 0.26, 0.275, m2);
      ring(side * w * 0.2, 0.1 + h * (k > 1 ? 0.38 : 0.6), h * 0.12, 0.29, m0);
      for (let i = 0; i < 3; i++) f(-side * w * (0.36 - i * 0.07), 0.1 + h * 0.08, w * 0.025, h * (0.62 - i * 0.12), 0.285, k > 1 ? m1 : m2);
      // its own lamp
      f(0, h + 0.36, w * 0.45, 0.05, 0.42, 'dark');
      f(0, h + 0.33, w * 0.42, 0.03, 0.42, 'lamp');
      for (const u of [-w * 0.15, w * 0.15])
        box(
          axis === 'x' ? c + u : at + s * 0.31,
          y + h + 0.37,
          axis === 'x' ? at + s * 0.31 : c + u,
          axis === 'x' ? 0.03 : 0.22,
          0.03,
          axis === 'x' ? 0.22 : 0.03,
          'dark',
          { ...deco, b: 0, seg: 3 }
        );
    };
    // ---------- floors: concrete below, wood above
    box(0, -1, 0, 48.2, 1, 34.2, 'floor', { ...C, b: 0.01, seg: 1.2 }); // ends below the walls, so no daylight from outside bleeds in
    flat(-8.8, 24, -17, -5.8, UP, 0.4, 'wood', { seg: 1.1 });
    flat(-1.3, 1.3, -5.8, 5.8, UP, 0.3, 'copper', C);
    // ---------- outer walls
    const outer = (x0, x1, z, m, y, h) => slab('x', z, x0, x1, y, h, 0.4, m, { ...C });
    outer(-24, -9, -17.2, 'leaf', 0, TOP);
    outer(-9, 9, -17.2, 'paint', 0, TOP);
    outer(9, 24, -17.2, 'rock', 0, TOP);
    outer(-24, -9, 17.2, 'paint3', 0, TOP);
    outer(-9, 9, 17.2, 'paint2', 0, TOP);
    outer(9, 24, 17.2, 'cloth', 0, TOP);
    for (const [x, z0, z1, m] of [
      [24.2, -17, -6, 'rock'],
      [24.2, -6, 6, 'stone'],
      [24.2, 6, 17, 'cloth'],
      [-24.2, -17, -6, 'leaf'],
      [-24.2, -6, 6, 'stone'],
      [-24.2, 6, 17, 'paint3']
    ])
      slab('z', x, z0, z1, 0, TOP, 0.4, m, C);
    // ---------- inner walls, lower floor
    wall('x', -6, -9, 9, 0, 3.4, [[2, 6, 2.7]], 'paint', 'stone');
    wall('x', -6, 9, 24, 0, 3.4, [[11.4, 15, 2.7]], 'rock', 'stone');
    wall('z', 9, -17, -6, 0, 3.4, [[-15.6, -12.6, 2.7]], 'paint', 'rock');
    wall('z', -9, -17, -6, 0, UP, [[-10.4, -7.4, 2.7]], 'leaf', 'paint');
    wall('x', -6, -24, -9, 0, TOP, [[-20, -16.4, 2.9]], 'leaf', 'stone');
    wall('z', 9, -6, 6, 0, TOP, [[-4, 0.4, 3]], 'stone', 'stone');
    // upper floor
    wall('z', 9, -17, -6, UP, TOP - UP, [[-10.6, -7.4, 2.8]], 'paint', 'rock');
    wall('z', -9, -17, -6, UP, TOP - UP, [[-14.6, -8.4, 4.1]], 'leaf', 'paint');
    // white columns hide the wall junctions
    for (const x of [-9, 9]) box(x, 0, -6, 0.75, TOP, 0.75, 'stone', { b: 0.03, seg: 1.2 });
    // ---------- balconies
    railing('x', -5.9, -8.6, -1.3, UP);
    railing('x', -5.9, 1.3, 8.6, UP);
    railing('x', -5.9, 9.4, 21.1, UP);
    for (const [a, b] of [
      [-5.8, 3.4],
      [5.7, 5.8]
    ])
      if (b - a > 1) railing('z', 1.2, a, b, UP);
    // ---------- stairs: atrium to bridge, side room to the upper floor
    ramp(7.2, 4.6, 0, 1.3, 4.6, UP, 2.1, 'stone');
    ramp(22.6, 2.2, 0, 22.6, -5.8, UP, 2.4, 'stone');
    // ---------- roof: open but for the bars, so that airstrikes and supply drops find their way in
    for (const [x0, x1] of [
      [-24.4, -9],
      [-9, 9],
      [9, 24.4]
    ])
      for (const [z0, z1] of [
        [-17.4, -6],
        [-6, 6],
        [6, 17.4]
      ]) {
        const e = 1.3,
          o = { ...C, seg: 1.6 };
        flat(x0, x1, z0, z0 + e, TOP + 0.5, 0.5, 'stone', o);
        flat(x0, x1, z1 - e, z1, TOP + 0.5, 0.5, 'stone', o);
        flat(x0, x0 + e, z0 + e, z1 - e, TOP + 0.5, 0.5, 'stone', o);
        flat(x1 - e, x1, z0 + e, z1 - e, TOP + 0.5, 0.5, 'stone', o);
        const n = Math.ceil((x1 - x0 - 2 * e) / 0.7);
        for (let i = 1; i < n; i++)
          box(x0 + e + ((x1 - x0 - 2 * e) * i) / n, TOP + 0.12, (z0 + z1) / 2, 0.1, 0.3, z1 - z0 - 2 * e, 'copper', {
            ...C,
            open: true,
            b: 0.01,
            seg: 8
          });
        for (const z of [(2 * z0 + z1) / 3, (z0 + 2 * z1) / 3])
          box((x0 + x1) / 2, TOP + 0.05, z, x1 - x0 - 2 * e, 0.4, 0.16, 'copper', { ...C, open: true, b: 0.01, seg: 8 });
      }
    // light strips under the low ceilings
    for (const x of [-5, 5, 12.6, 20.4]) glow(x, 3.32, -11.5, 0.14, 0.08, 7);
    // ---------- exhibits
    /** what stands on a plinth: 0 a ball in a dish, 1 slices around a rod, 2 a ring, 3 a bent column */
    const exhibit = (x, z, y, kind, m) => {
      cover(x, z, 1.3, 1.3, 1.1, y);
      const at = y + 1.1,
        turned = (h, ry = 0, rx = 0) => {
          const own = g => (g.deleteAttribute('uv'), add(xf(g, x, at + h, z, ry, rx), m));
          return own;
        };
      cyl(x, at, z, 0.34, 0.3, 0.1, 24, 'dark');
      if (kind === 0) turned(0.48)(new THREE.SphereGeometry(0.4, 24, 16));
      if (kind === 1) cyl(x, at, z, 0.06, 0.06, 0.95, 10, 'dark');
      if (kind === 1)
        for (let i = 0; i < 5; i++)
          cyl(x, at + 0.1 + i * 0.18, z, 0.4 - Math.abs(i - 2) * 0.09, 0.4 - Math.abs(i - 2) * 0.09, 0.11, 24, i % 2 ? 'dark' : m);
      if (kind === 2) turned(0.54, 0.6)(new THREE.TorusGeometry(0.35, 0.1, 10, 32));
      if (kind === 3) for (let i = 0; i < 4; i++) box(x, at + 0.1 + i * 0.22, z, 0.42 - i * 0.05, 0.22, 0.42 - i * 0.05, m, { b: 0.02, ry: i * 0.4 });
    };
    /** bench to look at a picture from, `axis` is the one it runs along */
    const bench = (axis, x, z, len = 3.2, y = 0) =>
      axis === 'x' ? cover(x, z, len, 1, 0.95, y, { cap: 'wood' }) : cover(x, z, 1, len, 0.95, y, { cap: 'wood' });
    // Every room has one thing in its middle, the rest stands on the two lines through it: a bench in front of each large picture,
    // plinths in pairs. Atrium: benches either side of the bridge, a sculpture in the corners without stairs
    bench('z', 4.6, 0, 3.8);
    exhibit(7.5, -4.6, 0, 1, 'trim');
    // red and blue room: hanging partition in the middle, plinths on its axis under the strips of light
    const partition = (x, z, w, y, m, h = 2.5) => {
      box(x, y, z, w, h, 0.4, m, { b: 0.02, seg: 1 });
      box(x, y, z, w + 0.1, 0.12, 0.5, 'copper', { ...deco, b: 0.02, seg: 3 });
    };
    partition(0, -11.5, 6, 0, 'stone');
    partition(0, -12.4, 6, UP, 'stone');
    for (const s of [-1, 1]) {
      picture('x', -11.5, s, 0, 0.75, 3.4, 1.4, s > 0 ? ['stone', 'paint', 'dark'] : ['dark', 'leaf', 'paint']);
      picture('x', -12.4, s, 0, UP + 0.75, 3.4, 1.4, s > 0 ? ['paint2', 'stone', 'leaf'] : ['stone', 'paint3', 'dark']);
    }
    bench('x', 0, -14.4);
    exhibit(-5, -11.5, 0, 0, 'trim');
    exhibit(5, -11.5, 0, 3, 'leaf');
    exhibit(-5, -9, UP, 2, 'trim');
    exhibit(5, -9, UP, 1, 'paint3');
    // purple and teal corner: cabinet row, upstairs a round bench with a ring sculpture
    partition(16.6, -9.4, 4.6, 0, 'stone');
    partition(16.6, -13.6, 4.6, 0, 'stone');
    cover(21.2, -11.5, 1.2, 3, 1.1);
    picture('x', -9.4, 1, 16.6, 0.75, 2.6, 1.4, ['rock', 'leaf', 'stone']);
    picture('x', -13.6, -1, 16.6, 0.75, 2.6, 1.4, ['leaf', 'paint', 'dark']);
    cyl(16.6, UP, -11.6, 2, 2, 0.75, 28, 'stone');
    cyl(16.6, UP + 0.75, -11.6, 2.08, 2.08, 0.08, 28, 'trim');
    {
      const g = new THREE.TorusGeometry(1.15, 0.24, 10, 40);
      g.deleteAttribute('uv');
      add(xf(g, 16.6, UP + 2.1, -11.6, 0.6), 'trim');
    }
    partition(12.4, -14.4, 3.4, UP, 'stone');
    partition(20.8, -14.4, 3.4, UP, 'stone');
    // yellow and green corner: big stacked cubes in a double-height room
    box(-16.5, 0, -11.5, 3.6, 0.5, 3.6, 'stone', { b: 0.03 });
    box(-16.5, 0.5, -11.5, 2.3, 2.3, 2.3, 'paint', { b: 0.03, ry: 0.3 });
    box(-16.5, 2.8, -11.5, 1.7, 1.7, 1.7, 'paint2', { b: 0.03, ry: 0.9 });
    box(-16.5, 4.5, -11.5, 1.1, 1.1, 1.1, 'stone', { b: 0.03, ry: 0.2 });
    bench('x', -16.5, -14.9);
    bench('z', -21.7, -11.5);
    // white side rooms: a tall sphere sculpture between two benches
    cyl(16.4, 0, 0, 1.5, 1.5, 0.8, 28, 'dark');
    {
      const g = new THREE.SphereGeometry(1.45, 28, 18);
      g.deleteAttribute('uv');
      add(xf(g, 16.4, 2.1, 0), 'trim');
    }
    for (const s of [-1, 1]) bench('x', 16.4, s * 3.6);
    // ---------- pictures on the long walls
    picture('x', -17, 1, 0, 1, 4.4, 1.9, ['stone', 'dark', 'leaf']);
    picture('x', -17, 1, -4.6, UP + 1, 2.4, 2, ['leaf', 'stone', 'paint2']);
    picture('x', -17, 1, 4.6, UP + 1, 2.4, 2, ['stone', 'paint3', 'dark']);
    picture('x', -17, 1, -16.5, 2, 6, 3.4, ['paint2', 'stone', 'paint']);
    picture('z', -24, 1, -11.5, 2, 4.4, 3.4, ['stone', 'paint', 'dark']);
    picture('z', 24, -1, -11.5, 1, 3.6, 1.8, ['stone', 'rock', 'leaf']);
    picture('z', 24, -1, -11.5, UP + 1, 3.6, 2.4, ['trim', 'dark', 'stone']);
    picture('z', 24, -1, 3.4, 2.4, 3.4, 3.4, ['paint2', 'leaf', 'paint']);
    picture('x', 6, -1, 16.5, 2.8, 5, 2.8, ['paint', 'stone', 'dark']);
    // ---------- the mobile over the bridge: arms that balance each other with coloured shapes, too high to jump at
    {
      const o = { ...C, ...deco },
        bar = (a, b) => {
          const v = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
            g = new THREE.CylinderGeometry(0.018, 0.018, v.length(), 5);
          g.deleteAttribute('uv');
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()));
          add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), 'dark', o);
        },
        drop = (x, y, z, l, r, m, flat = 0.06, ry = 0.5) => {
          bar([x, y, z], [x, y - l, z]);
          const g = flat ? new THREE.CylinderGeometry(r, r, flat, 32).rotateX(Math.PI / 2) : new THREE.SphereGeometry(r, 24, 16);
          g.deleteAttribute('uv');
          add(xf(g, x, y - l - r * 0.96, z, ry), m, o);
        };
      bar([0, TOP + 0.3, 0], [0, 8.75, 0]);
      bar([-3.6, 8.6, -1.4], [4.4, 8.9, 1.7]);
      bar([-5.3, 8.1, -0.6], [-1.6, 8.35, -2.3]);
      bar([3, 8.35, 3.6], [5.9, 8.15, -0.4]);
      bar([-3.6, 8.6, -1.4], [-3.45, 8.2, -1.45]);
      bar([4.4, 8.9, 1.7], [4.4, 8.25, 1.7]);
      drop(-5.3, 8.1, -0.6, 0.12, 0.42, 'paint', 0.06, 0.9);
      drop(-1.6, 8.35, -2.3, 0.25, 0.3, 'leaf', 0);
      drop(3, 8.35, 3.6, 0.2, 0.36, 'paint2', 0.06, -0.4);
      drop(5.9, 8.15, -0.4, 0.1, 0.5, 'trim', 0.06, 0.3);
      drop(1.8, 8.8, 0.7, 0.35, 0.24, 'cloth', 0);
      drop(-1.7, 8.67, -0.65, 0.5, 0.26, 'rock', 0.06, -0.8);
    }
    const pads = [kit.pad(V(-12.2, 0, -10.6), V(-6, UP, -11), 1.5), kit.pad(V(12.2, 0, 10.6), V(6, UP, 11), 1.5)];
    return {
      spawns: spawns(
        [
          [22, 0, -15.4, Math.PI / 2, 0],
          [11, 0, -7.8, -Math.PI / 2, 0],
          [22, UP, -11.6, Math.PI / 2, 0],
          [10.6, UP, -15.8, -Math.PI / 2, 0],
          [-22, 0, -15.4, -Math.PI / 2, 1],
          [-22.4, 0, -8.2, Math.PI, 1],
          [-7, 0, -16, -Math.PI / 2, 1],
          [22.6, 0, 4.6, Math.PI / 2, 0],
          [10.6, 0, -5, -Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      zones: [V(10, 0, -12), V(0, 0, 0), V(-10, 0, 12)],
      ammo: [V(16.6, 0, -11.5), V(-16.6, 0, 11.5), V(0, UP, -15), V(0, UP, 15)],
      bounds: { x: 24, z: 17 },
      killY: -14,
      center: V(3, 0, 2.6),
      banners: []
    };
  }
};
