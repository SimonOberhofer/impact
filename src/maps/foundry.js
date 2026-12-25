// Foundry: a steelworks on a hazy morning, for 4 to 12 players. In the middle hangs the ladle over a sunken casting pit, control house and
// furnace stand on either side, catwalks connect them above the rolling lines. The loading bays at both ends are walled off, there people start.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns, face } from './parts.js';
/** the catwalks, the depth of the pit, the walls around the hall */
const U = 3.8,
  PIT = 1.4,
  TOP = 10.4;
export default {
  id: 'foundry',
  name: 'Foundry',
  desc: 'Steelworks with a casting pit, catwalks and glowing steel.',
  players: [4, 12],
  view: [
    [20.5, 8.6, 11],
    [-3, 2.2, -2.5]
  ],
  sounds: 'depot', // the background of that map, until this one has its own in sound/
  detail: 1.8,
  twin: { paint: 'paint2' },
  theme: {
    sun: [0.44, 0.62, 0.52],
    sunCol: [3.0, 2.3, 1.55],
    sky: {
      horizon: [0.92, 0.8, 0.66],
      mid: [0.46, 0.58, 0.7],
      zenith: [0.14, 0.27, 0.46],
      ground: [0.44, 0.4, 0.36],
      glow: [1.1, 0.9, 0.62],
      halo: [1.0, 0.7, 0.36],
      cloudLo: [0.62, 0.6, 0.6],
      cloudHi: [1.45, 1.25, 1.05],
      planet: 0,
      stars: 0,
      puffs: 0.5
    },
    sea: { lo: [0.52, 0.48, 0.46], hi: [1.05, 0.96, 0.86] },
    fog: { col: [0.7, 0.6, 0.5], density: 0.0024, haze: 0.004 },
    grade: { lo: [0.95, 0.99, 1.07], hi: [1.04, 1.0, 0.94] },
    glowCol: [6, 1.9, 0.34],
    lampCol: [4.4, 3.6, 2.4],
    lamps: 1.7,
    bannerCol: [0.62, 0.3, 0.05],
    land: 'harbour',
    far: [0.4, 0.36, 0.36],
    drift: [
      ['spark', [3.4, 1.3, 0.3], 1.4],
      ['dust', [1.5, 1.15, 0.75], 1.3]
    ],
    tex: {
      stone: 'brick',
      floor: 'concrete',
      copper: 'plate',
      dark: 'cast',
      rock: 'smooth',
      cloth: 'smooth',
      trim: 'smooth',
      paint: 'smooth',
      paint2: 'smooth',
      paint3: 'ribbed',
      facade: 'ribbed',
      accent: 'matte'
    },
    sound: { trim: 'metal', paint: 'metal', paint2: 'metal', cloth: 'metal', rock: 'metal', accent: 'metal' },
    metal: { copper: 0.35, dark: 0.3, trim: 0.2, paint: 0.1, paint2: 0.1, paint3: 0.1, facade: 0.1 },
    pal: {
      stone: [
        [0.56, 0.32, 0.22],
        [0.44, 0.24, 0.17]
      ],
      floor: [
        [0.56, 0.47, 0.37],
        [0.46, 0.39, 0.31]
      ],
      copper: [
        [0.48, 0.44, 0.39],
        [0.37, 0.34, 0.31]
      ],
      dark: [
        [0.24, 0.21, 0.2],
        [0.18, 0.16, 0.15]
      ],
      rock: [
        [0.4, 0.27, 0.2],
        [0.3, 0.2, 0.16]
      ],
      cloth: [
        [0.5, 0.46, 0.42],
        [0.4, 0.37, 0.35]
      ],
      trim: [
        [0.72, 0.68, 0.6],
        [0.6, 0.56, 0.5]
      ],
      paint: [
        [0.16, 0.42, 0.38],
        [0.13, 0.33, 0.31]
      ],
      paint2: [
        [0.17, 0.34, 0.54],
        [0.14, 0.27, 0.43]
      ],
      paint3: [
        [0.66, 0.6, 0.5],
        [0.52, 0.47, 0.4]
      ],
      facade: [
        [0.42, 0.44, 0.44],
        [0.34, 0.35, 0.36]
      ],
      accent: [
        [0.95, 0.62, 0.08],
        [0.85, 0.52, 0.06]
      ],
      wood: [
        [0.5, 0.35, 0.22],
        [0.38, 0.26, 0.17]
      ]
    },
    albedo: {
      stone: [1.05, 0.72, 0.56],
      floor: [0.95, 0.88, 0.8],
      copper: [0.8, 0.8, 0.8],
      dark: [0.45, 0.4, 0.38],
      rock: [0.7, 0.5, 0.4],
      cloth: [0.9, 0.84, 0.78],
      trim: [1.1, 1.05, 0.95],
      paint: [0.4, 0.85, 0.78],
      paint2: [0.42, 0.7, 1.0],
      paint3: [1.15, 1.05, 0.9],
      facade: [0.8, 0.82, 0.82],
      accent: [1.2, 0.8, 0.2],
      wood: [0.8, 0.6, 0.42]
    }
  },
  build(kit) {
    // what is thin does without the chamfer, nobody sees it and it takes a quarter of the light data
    const box = (x, y, z, w, h, d, m, o = {}) => kit.box(x, y, z, w, h, d, m, { ...(Math.min(w, h, d) < 0.26 ? { b: 0 } : {}), ...o }),
      { cyl, ramp, add, xf } = kit,
      { flat, mass, cover, facade, bars, railing, paint, sconce, rope } = parts({ ...kit, box }, { slab: { b: 0.05, seg: 1.25, th: 0.3 } }),
      deco = { solid: false },
      RAIL = { cap: 'accent' };
    /** steel girder: web and two flanges. axis: along which it runs, y its lower edge */
    const girder = (axis, at, a, b, y, h, w, m, o = {}) => {
      const [c, L] = [(a + b) / 2, b - a],
        f = (yy, hh, t) => (axis === 'x' ? box(c, yy, at, L, hh, t, m, { seg: 2, ...o }) : box(at, yy, c, t, hh, L, m, { seg: 2, ...o }));
      f(y, 0.12, w);
      f(y + 0.12, h - 0.24, w * 0.3);
      f(y + h - 0.12, 0.12, w);
    };
    /** upright girder with a painted foot */
    const column = (x, z, h, y = 0, m = 'paint', o = {}) => {
      box(x, y, z, 0.5, h, 0.18, m, { seg: 1.4, ...o });
      for (const s of [-1, 1]) box(x + s * 0.25, y, z, 0.12, h, 0.5, m, { seg: 1.4, ...o });
      box(x, y, z, 0.74, 0.55, 0.62, 'accent', { b: 0.03, seg: 1.5, ...o });
    };
    /** black and yellow edge on the floor */
    const hazard = (x0, x1, z0, z1, y = 0) => {
      const along = x1 - x0 > z1 - z0,
        L = along ? x1 - x0 : z1 - z0,
        n = Math.round(L / 0.5);
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * L, ((i + 1) / n) * L],
          m = i % 2 ? 'dark' : 'accent';
        along ? paint(x0 + a, x0 + b, y, y + 0.02, z0, z1, m) : paint(x0, x1, y, y + 0.02, z0 + a, z0 + b, m);
      }
    };

    // ---------- floor with the pit cut out of it, walls with high windows
    const F = { b: 0, seg: 1.2 };
    mass(6.5, 31, -22, 22, -1, 0, 'floor', F);
    mass(-6.5, 6.5, 6.5, 22, -1, 0, 'floor', F);
    box(0, -PIT - 1, 0, 13, 1, 13, 'floor', { sym: false, b: 0, seg: 1 });
    mass(6.5, 6.8, -6.5, 6.5, -PIT - 0.5, -1, 'floor', F);
    mass(-6.5, 6.5, 6.5, 6.8, -PIT - 0.5, -1, 'floor', F);
    const W = { mat: 'stone', frame: 'trim', seg: 1.7, b: 0 },
      high = list => list.map(u => [u - 1.9, u + 1.9, 5, 9]);
    facade('x', 21.5, -30.5, 30.5, 0, TOP, 1, high([-26, -17.5, -9, -0.5, 8, 16.5, 26]), W);
    for (const u of [-26, -17.5, -9, -0.5, 8, 16.5, 26]) bars('x', 21.5, u, 5, 3.8, 4, 'paint');
    facade('z', 30.5, -21, 21, 0, TOP, 1, high([-15.5, -5, 5, 15.5]), W);
    for (const u of [-15.5, -5, 5, 15.5]) bars('z', 30.5, u, 5, 3.8, 4, 'paint');
    mass(-31.1, 31.1, 20.85, 22.15, TOP, TOP + 0.35, 'trim', { b: 0.05, seg: 2 });
    mass(29.85, 31.15, -20.85, 20.85, TOP, TOP + 0.35, 'trim', { b: 0.05, seg: 2 });
    mass(-30, 30, 20.92, 21.02, 0, 1.1, 'rock', { ...deco, seg: 1.4 });
    mass(29.92, 30.02, -21, 21, 0, 1.1, 'rock', { ...deco, seg: 1.4 });
    for (const x of [-21.7, -4.7, 3.8, 12.3]) box(x, 0, 20.8, 0.8, TOP, 0.5, 'stone', { b: 0.04, seg: 1.6 });
    // the big gates people came through, shut
    for (const z of [-11, 0.5, 10.5]) {
      box(29.95, 0, z, 0.2, 4.2, 4.6, 'facade', { seg: 1.2 });
      for (const s of [-1, 1]) box(29.9, 0, z + s * 2.45, 0.34, 4.5, 0.32, 'accent', deco);
      box(29.9, 4.2, z, 0.34, 0.36, 5.2, 'accent', deco);
    }

    // ---------- roof: closed over the aisles, only its girders over the nave, so that the sun falls into the middle
    flat(-31, 31, 12.4, 21.2, TOP + 0.02, 0.28, 'facade', { seg: 2 });
    for (const x of [-24, -16, -8, 0, 8, 16, 24]) {
      if (x < 0 || Object.is(x, 0)) continue;
      for (const s of [-1]) girder('z', x, -12.6, 12.6, TOP - 0.7, 0.62, 0.42, 'paint', s && {});
      for (let i = -3; i <= 3; i++) box(x, TOP - 0.1, i * 4, 0.1, 1.55 - Math.abs(i) * 0.35, 0.1, 'paint', { ...deco, seg: 9 });
      for (const s of [-1, 1]) box(x, TOP + 0.75, s * 6.2, 0.2, 0.2, 12.6, 'paint', { ...deco, seg: 3, rx: s * 0.11 });
    }
    girder('x', 12.4, -30.2, 30.2, TOP - 0.75, 0.75, 0.5, 'paint');
    for (const [x, z] of [
      [8, 12.4],
      [23.7, 12.4],
      [8, -12.4],
      [23.7, -12.4]
    ])
      column(x, z, TOP - 0.75);

    // ---------- casting pit: moulds with steel in them, stairs in every corner, the ladle above
    const P = -PIT;
    ramp(3, 5.4, P, 6.6, 5.4, 0, 2, 'copper', { cheek: 'paint' });
    ramp(-5.4, 3, P, -5.4, 6.6, 0, 2, 'copper', { cheek: 'paint' });
    for (const [a, b] of [
      [-4.1, -0.9],
      [1.3, 6.4]
    ])
      cover((a + b) / 2, 6.85, b - a, 0.4, 1, 0, { mat: 'accent', cap: 'trim' });
    for (const [a, b] of [
      [-6.4, -2.6],
      [-0.4, 4]
    ])
      cover(6.85, (a + b) / 2, 0.4, b - a, 1, 0, { mat: 'accent', cap: 'trim' });
    /** mould with glowing steel in it; its rim is as wide as a foot, so people stand on iron */
    const mould = (x, z, w, d, h, y = 0, o = {}) => {
      box(x, y, z, w, h, d, 'dark', { b: 0.07, seg: 0.9, ...o });
      box(x, y + h - 0.02, z, w - 0.5, 0.04, d - 0.5, 'glow', { ...o, ...deco, seg: 1 });
      const n = Math.max(1, Math.round(w / 0.8));
      for (let i = 1; i < n; i++) box(x - w / 2 + (i * w) / n, y + h - 0.02, z, 0.12, 0.08, d - 0.2, 'dark', { ...o, ...deco, seg: 3 });
      for (const s of [-1, 1]) box(x + s * (w / 2 + 0.05), y + h * 0.35, z, 0.16, 0.2, d * 0.6, 'dark', { ...o, ...deco, seg: 3 });
    };
    // one on each side of the place where the ladle pours, two high and two low; the stairs come down between them
    mould(4, 0, 1.3, 2.6, 1.9, P);
    mould(0, 4.1, 2.6, 1.3, 1.15, P);
    const N = { sym: false };
    cyl(0, P, 0, 1.7, 1.6, 0.1, 28, 'copper', N);
    cyl(0, P + 0.08, 0, 1.25, 1.25, 0.04, 28, 'trim', { ...N, ...deco });
    // the ladle on its crane: landmark, visible from every door
    const LY = 6.9;
    cyl(0, LY, 0, 1.55, 2.05, 3.1, 22, 'rock', N);
    for (const [y, r] of [
      [LY + 0.35, 1.68],
      [LY + 1.5, 1.88],
      [LY + 2.85, 2.16]
    ])
      cyl(0, y, 0, r, r + 0.02, 0.24, 22, 'dark', { ...N, ...deco });
    cyl(0, LY + 3.02, 0, 1.86, 1.86, 0.14, 22, 'glow', { ...N, ...deco });
    cyl(0, LY - 0.3, 0, 0.32, 0.5, 0.4, 14, 'glow', { ...N, ...deco });
    for (const s of [-1]) {
      box(s * 2.35, LY + 1.7, 0, 0.36, 2.9, 0.6, 'accent', { b: 0.04, seg: 1.5 });
      cyl(s * 2.2, LY + 1.95, 0, 0.34, 0.34, 0.7, 14, 'dark', { ...deco, rz: Math.PI / 2 });
    }
    box(0, LY + 4.4, 0, 5.4, 0.5, 0.8, 'accent', { ...N, b: 0.05, seg: 1.5 });
    girder('z', 1.5, -12.6, 12.6, 11.7, 0.8, 0.5, 'accent');
    box(0, 12.5, 0, 4, 0.8, 2.6, 'accent', { ...N, b: 0.06, seg: 1.5 });
    for (const [x, z] of [
      [0.8, 0.5],
      [0.8, -0.5]
    ])
      cyl(x, 11.7, z, 0.06, 0.06, 1, 6, 'dark', deco);
    for (const s of [1]) box(0, TOP + 0.02, s * 12.5, 5, 1.3, 0.7, 'dark', { b: 0.04, seg: 1.5 });

    // ---------- walls between hall and loading bay, three gates each
    const wallX = 23.7;
    facade(
      'z',
      wallX,
      -21,
      21,
      0,
      5.4,
      0.5,
      [
        [-18.2, -15.4, 0, 3],
        [-7.6, -5, 0, 3],
        [-3.6, -1.4, 1.2, 2.7],
        [0.4, 3.2, 0, 3],
        [16.2, 18.8, 0, 3]
      ],
      { mat: 'stone', frame: 'accent', seg: 1.3 }
    );
    mass(wallX - 0.35, wallX + 0.35, -21, 21, 5.4, 5.65, 'trim', { b: 0.04, seg: 1.6 });
    for (const z of [-16.8, -6.3, 1.8, 17.5]) {
      sconce('z', wallX + 0.25, z, 3.35, 1, 1.4);
      sconce('z', wallX - 0.25, z, 3.35, -1, 1.4);
    }
    // the bay
    /** coil of sheet steel on its wedge, lies along `axis` */
    const coil = (x, z, axis, r = 1, w = 1.5, m = 'cloth') => {
      const rot = axis === 'x' ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 };
      cyl(x, r + 0.1 - w / 2, z, r, r, w, 20, m, rot);
      cyl(x, r + 0.1 - (w + 0.04) / 2, z, r * 0.42, r * 0.42, w + 0.04, 14, 'dark', { ...rot, ...deco });
      for (const k of [0.62, 0.82]) {
        const g = new THREE.TorusGeometry(r * k, 0.02, 4, 24);
        g.deleteAttribute('uv');
        for (const s of [-1, 1])
          add(
            xf(g.clone(), x + (axis === 'x' ? (s * w) / 2 : 0), r + 0.1, z + (axis === 'x' ? 0 : (s * w) / 2), axis === 'x' ? Math.PI / 2 : 0),
            'dark',
            deco
          );
      }
      axis === 'x' ? box(x, 0, z, w * 0.8, 0.26, r * 1.7, 'wood') : box(x, 0, z, r * 1.7, 0.26, w * 0.8, 'wood');
    };
    // one kind of load in front of each gate, along the middle of the bay: coils, the lorry, pallets
    for (const z of [-13.2, -11, -8.8]) coil(26.9, z, 'x', 1.05);
    // lorry with a flat bed
    box(26.9, 0.75, 1.2, 2.3, 0.3, 6, 'dark', { b: 0.05 });
    box(26.9, 0.5, -3.1, 2.3, 2.3, 1.9, 'paint', { b: 0.14, seg: 1 });
    box(26.9, 1.75, -4.07, 1.9, 0.75, 0.05, 'dark', deco);
    for (const s of [-1, 1]) box(26.9 + s * 1.16, 1.75, -3.3, 0.05, 0.7, 0.9, 'dark', deco);
    box(26.9, 1.05, 2.6, 2.1, 1.2, 2.6, 'cloth', { b: 0.06, seg: 1 });
    for (const y of [1.4, 1.8]) box(26.9, y, 2.6, 2.14, 0.06, 2.64, 'dark', deco);
    for (const s of [-1, 1])
      for (const z of [-2.9, 1.8, 3.2]) cyl(26.9 + s * 0.98, 0.35, z, 0.48, 0.48, 0.3, 16, 'dark', { ...deco, rz: Math.PI / 2 });
    const pallet = (x, z, n, m, ry = 0, y = 0) => {
      box(x, y, z, 1.5, 0.16, 1.2, 'wood', { ry });
      box(x, y + 0.16, z, 1.4, n * 0.4, 1.1, m, { ry, b: 0.05, seg: 0.8 });
      for (const s of [-0.4, 0.4])
        box(x + Math.cos(ry) * s, y + 0.16, z - Math.sin(ry) * s, 0.05, n * 0.4 + 0.02, 1.13, 'dark', { ...deco, ry, seg: 3 });
    };
    for (const [i, z] of [8.4, 10.5, 12.6].entries()) pallet(26.9, z, i === 1 ? 2 : 3, i === 1 ? 'trim' : 'copper');
    // and one on every pier between the gates
    for (const z of [-16.4, -5.3, 5.5, 16]) pallet(29.15, z, 3, 'trim', Math.PI / 2);

    // ---------- control house in the north aisle: machines below, control room above, both open to the hall
    const [cx0, cx1, cz0, cz1] = [9.4, 22, -21, -12.6],
      C = { mat: 'paint3', frame: 'paint', seg: 1.3 };
    facade(
      'x',
      cz1,
      cx0,
      cx1,
      0,
      U,
      0.3,
      [
        [10.8, 13.4, 0, 2.8],
        [15.4, 18, 1.1, 2.6],
        [19, 21.4, 0, 2.8]
      ],
      C
    );
    facade('z', cx0 + 0.15, cz0, cz1 - 0.15, 0, U, 0.3, [[-19.4, -16.8, 0, 2.8]], C);
    facade('z', cx1 - 0.15, cz0, cz1 - 0.15, 0, U, 0.3, [[-17.2, -14.8, 0, 2.8]], C);
    flat(cx0 + 0.02, cx1 - 0.02, -18.7, cz1 + 0.13, U, 0.3, 'copper');
    flat(19.7, cx1 - 0.02, cz0, -18.7, U - 0.004, 0.3, 'copper');
    ramp(11.4, -19.85, 0, 19.7, -19.85, U, 1.7, 'copper', { cheek: 'paint' });
    railing('x', -18.64, 10, 18.8, U, RAIL);
    const E = 3;
    facade(
      'x',
      cz1,
      cx0,
      cx1,
      U,
      E,
      0.3,
      [
        [10.2, 12.8, 1, 2.5],
        [14, 16.4, 0, 2.6],
        [17.6, 21.2, 1, 2.5]
      ],
      C
    );
    facade('z', cx0 + 0.15, cz0, cz1 - 0.15, U, E, 0.3, [[-17.4, -14.4, 1, 2.5]], C);
    facade('z', cx1 - 0.15, cz0, cz1 - 0.15, U, E, 0.3, [[-17.4, -14.4, 1, 2.5]], C);
    flat(cx0, cx1, cz0, cz1 + 0.15, U + E + 0.25, 0.25, 'copper');
    // closed up to the roof of the aisle, or people would lie on top of it
    mass(cx0, cx1, cz1 - 0.15, cz1 + 0.15, U + E + 0.25, TOP - 0.76, 'paint3', { seg: 1.6 });
    for (const x of [cx0 + 0.15, cx1 - 0.15]) mass(x - 0.15, x + 0.15, cz0, cz1 - 0.15, U + E + 0.25, TOP - 0.27, 'paint3', { seg: 1.6 });
    mass(cx0 - 0.1, cx1 + 0.1, cz1 - 0.02, cz1 + 0.24, U + E + 0.02, U + E + 0.3, 'accent', deco);
    // desks with lit dials, switch cabinets as cover
    /** desk of the control room, faces the windows */
    const desk = (x, z, w) => {
      box(x, U, z, w, 0.85, 0.9, 'paint', { b: 0.04, seg: 1 });
      box(x, U + 0.8, z + 0.1, w, 0.1, 0.9, 'trim', { rx: 0.22 });
      for (let i = 0, n = Math.round(w / 0.5); i < n; i++)
        cyl(x - w / 2 + ((i + 0.5) * w) / n, U + 0.92, z - 0.02 + 0.1, 0.13, 0.13, 0.05, 12, i % 3 ? 'lamp' : 'glow', deco);
    };
    desk(11.6, -14.2, 2.4);
    desk(19.4, -14.2, 2.6);
    box(15.2, U, -16.6, 2.6, 2.1, 0.8, 'facade', { b: 0.05, seg: 1 });
    // below, one machine in the middle of each room
    box(13.1, 0, -15.8, 1.6, 1.9, 2.4, 'paint', { b: 0.08, seg: 1 });
    cyl(13.1, 1.9, -15.8, 0.6, 0.45, 0.5, 16, 'accent');
    box(16.6, 0, -15.6, 0.3, U - 0.3, 5.2, 'paint3', { seg: 1.2 });
    box(19.3, 0, -15.8, 1.6, 1.2, 2.4, 'paint', { b: 0.08, seg: 1 });
    cyl(19.3, 1.2, -15.8, 0.4, 0.4, 0.5, 14, 'accent');
    for (const [x, z] of [
      [13.1, -14.2],
      [19.3, -14.2]
    ])
      for (const y of [U - 0.37, U + E - 0.07]) box(x, y, z, 2.8, 0.08, 0.24, 'lamp', deco);

    // ---------- furnace in the south aisle: two hearths with glowing doors, a gallery in front of them
    /** hearth: a lined kettle on a base, its door towards -z */
    const hearth = (x, z, r, h) => {
      cyl(x, 0, z, r + 0.25, r + 0.25, 0.7, 24, 'floor');
      cyl(x, 0.7, z, r, r * 0.94, h - 0.7, 24, 'rock');
      cyl(x, h, z, r * 0.94, r * 0.5, 1.1, 24, 'rock');
      cyl(x, h + 1.1, z, r * 0.36, r * 0.36, TOP - h - 1.2, 16, 'facade');
      for (const y of [1.5, 3, h - 0.5]) cyl(x, y, z, r + 0.1, r + 0.1, 0.2, 24, 'dark', deco);
      box(x, 0.85, z - r + 0.02, 1.5, 1.5, 0.5, 'dark', { b: 0.06 });
      box(x, 1.05, z - r - 0.22, 1.05, 1.05, 0.06, 'glow', deco);
      for (let i = -1; i <= 1; i++) box(x + i * 0.32, 1.05, z - r - 0.26, 0.08, 1.05, 0.06, 'dark', deco);
    };
    hearth(20.4, 18.4, 1.9, 5.4);
    hearth(12.2, 18.4, 1.9, 5.4);
    flat(9.4, 22.6, 11.6, 14, U, 0.24, 'copper');
    for (const [x, z] of [
      [9.7, 11.9],
      [16, 13.7],
      [22.3, 13.7]
    ])
      box(x, 0, z, 0.3, U - 0.24, 0.3, 'paint', { seg: 1.2 });
    railing('x', 13.92, 9.5, 18, U, RAIL);
    railing('x', 11.68, 9.5, 14, U, RAIL);
    railing('x', 11.68, 16.6, 21.1, U, RAIL);
    railing('z', 9.48, 11.7, 13.9, U, RAIL);
    ramp(22.3, 3.8, 0, 22.3, 11.65, U, 1.7, 'copper', { cheek: 'paint' });
    // bars of steel in racks, slabs that still glow
    const rack = (x, z, axis, len = 3.4) => {
      const f = (u, d, y, l, h, t, m, o) => (axis === 'x' ? box(x + u, y, z + d, l, h, t, m, o) : box(x + d, y, z + u, t, h, l, m, o));
      for (const s of [-1, 1]) for (const d of [-0.5, 0.5]) f(s * (len / 2 - 0.3), d, 0, 0.16, 2.4, 0.16, 'accent');
      for (const y of [0.35, 1.15, 1.95]) {
        f(0, 0, y, len - 0.4, 0.1, 1.1, 'paint');
        f(0, 0, y + 0.1, len, 0.34, 0.86, y > 1.5 ? 'cloth' : 'copper', { b: 0.06, seg: 1.2 });
      }
    };
    rack(16.3, 15.9, 'z', 3.2);
    // store: racks side by side at even distances, in their middle a mould that cools down, coils towards the pit
    for (const x of [-6.6, -3.3, 3.3, 6.6]) rack(x, 16.6, 'z', 3.2);
    mould(0, 16.6, 3.2, 1.5, 1.2);
    for (const s of [-1, 1]) {
      pallet(s * 0.9, 19.7, 3, 'copper');
      coil(s * 0.8, 12.8, 'x', 1, 1.5, s > 0 ? 'cloth' : 'copper');
    }

    // ---------- rolling lines on both sides of the pit: tables of rollers with hot steel on them, stands to roll it
    const line = 12.6;
    for (const [a, b] of [
      [-9.4, -3.4],
      [0.6, 6.6]
    ]) {
      mass(line - 0.95, line + 0.95, a, b, 0.05, 0.8, 'paint', { b: 0.05, seg: 1.2 });
      for (const s of [-1, 1]) mass(line + s * 1.05 - 0.12, line + s * 1.05 + 0.12, a, b, 0, 1.05, 'accent', { b: 0.03, seg: 1.4 });
      for (let i = 0, n = Math.round((b - a) / 0.5); i < n; i++)
        cyl(line, 0.88 - 0.93, a + ((i + 0.5) * (b - a)) / n, 0.13, 0.13, 1.86, 8, 'copper', { ...deco, rz: Math.PI / 2 });
    }
    box(line, 0.98, -6.4, 1.2, 0.26, 4.2, 'glow', { b: 0, seg: 1, solid: true });
    box(line, 0.98, 4.2, 1.2, 0.26, 2.8, 'glow', { b: 0, seg: 1, solid: true });
    /** rolling stand over the table */
    const stand = z => {
      for (const s of [-1, 1]) box(line + s * 1.45, 0, z, 0.55, 2.7, 1.3, 'paint', { b: 0.06, seg: 1.1 });
      box(line, 2.35, z, 3.5, 0.5, 1.4, 'paint', { b: 0.06, seg: 1.1 });
      cyl(line, 1.62 - 1.2, z, 0.34, 0.34, 2.4, 16, 'trim', { rz: Math.PI / 2 });
      for (const s of [-1, 1]) cyl(line + s * 0.7, 2.85, z, 0.24, 0.24, 0.4, 14, 'accent', deco);
    };
    stand(-3.0);
    stand(1.4);

    // ---------- catwalks: along the rolling line from the control house to the furnace, and across the pit
    flat(14.1, 16.5, -12.44, 11.62, U - 0.004, 0.24, 'copper');
    for (const z of [-8.6, -4.2, 4.2, 8.4]) {
      box(16.3, 0, z, 0.3, U - 0.24, 0.3, 'paint', { seg: 1.2 });
      box(15.2, U - 0.5, z, 2.4, 0.26, 0.26, 'paint', deco);
    }
    for (const [a, b] of [
      [-12.3, -6.4],
      [-3.8, 1.2],
      [6, 11.6]
    ])
      railing('z', 16.42, a, b, U, RAIL);
    for (const [a, b] of [
      [-12.3, -5],
      [3, 11.6]
    ])
      railing('z', 14.18, a, b, U, RAIL);
    flat(-14.12, 14.12, -1.1, 1.1, U - 0.008, 0.24, 'copper', N);
    for (const x of [8.4]) for (const s of [-1, 1]) box(x, 0, s * 0.95, 0.3, U - 0.24, 0.3, 'paint', { seg: 1.2 });
    for (const [a, b] of [
      [-12.6, -6.5],
      [-3, 2],
      [6, 11]
    ])
      railing('x', 1.03, a, b, U, RAIL);
    cover(9.6, -0.35, 0.5, 1.3, 1.15, U, { mat: 'paint', cap: 'accent' });
    cover(15.9, 2.6, 1.1, 0.5, 1.15, U, { mat: 'paint', cap: 'accent' });

    // cover between pit and line, on the way to the houses
    for (const s of [-1, 1]) cover(9.2, s * 8.6, 0.8, 2.6, 1.15, 0, { mat: 'stone', cap: 'trim' });
    // what waits for the lorry, in one row that leaves the ways to the gates free
    pallet(19.8, -9.2, 3, 'copper');
    pallet(19.8, -3.2, 3, 'trim');
    pallet(19.8, -1.7, 2, 'copper');
    for (const z of [5.4, 7.6]) coil(19.8, z, 'x', 1.05, 1.6, z > 6 ? 'copper' : 'cloth');

    // ---------- marks on the floor, pipes on the walls, lamps under the aisles
    hazard(7.1, 7.4, -6.9, 6.9);
    hazard(-6.9, 6.9, 7.1, 7.4);
    for (const z of [-10.6, 9.9]) hazard(10.6, 14.6, z - 0.15, z + 0.15);
    for (const [y, r, m] of [
      [4.05, 0.17, 'accent'],
      [3.55, 0.12, 'cloth']
    ])
      cyl(0.3, y - 9.5, 20.35, r, r, 19, 8, m, { ...deco, rz: Math.PI / 2 });
    for (const x of [-26, -18, -10, 0, 8.4, 16, 26]) {
      rope([x, TOP - 0.3, 16.4], [x, 7.9, 16.4], 0, { r: 0.03 });
      cyl(x, 7.55, 16.4, 0.62, 0.16, 0.4, 14, 'paint', deco);
      cyl(x, 7.5, 16.4, 0.5, 0.5, 0.08, 14, 'lamp', deco);
    }

    // ---------- outside: blast furnace in the north, chimneys and a cooling tower in the south
    const only = { sym: false, solid: false };
    const [bx, bz] = [-7, -36];
    cyl(bx, -6, bz, 5.2, 4.4, 14, 20, 'rock', only);
    cyl(bx, 8, bz, 4.4, 5.4, 4, 20, 'rock', only);
    cyl(bx, 12, bz, 5.4, 3, 8, 20, 'rock', only);
    cyl(bx, 20.05, bz, 1.6, 1.6, 3.4, 14, 'dark', only);
    for (const y of [2, 8, 12, 16, 20]) cyl(bx, y, bz, y === 16 ? 5.4 : 6.3, y === 16 ? 5.4 : 6.3, 0.3, 20, 'accent', only);
    for (const s of [-1, 1]) {
      box(bx + s * 6.4, -4, bz, 0.7, 30, 0.7, 'paint', { ...only, seg: 3 });
      box(bx + s * 3.4, 24.4, bz, 7, 0.6, 0.6, 'paint', { ...only, seg: 3 });
    }
    box(bx + 12.6, 9, bz, 1.8, 34, 1.4, 'paint', { ...only, seg: 3, rz: 0.52 });
    for (let i = 0; i < 3; i++) {
      cyl(bx - 11 - i * 6.4, -6, bz - 1, 2.5, 2.5, 21, 16, 'cloth', only);
      cyl(bx - 11 - i * 6.4, 15, bz - 1, 2.5, 0.5, 2, 16, 'cloth', only);
    }
    cyl(bx - 17.4, 11.4 - 9, bz + 1.8, 0.7, 0.7, 18, 12, 'accent', { ...only, rz: Math.PI / 2 });
    for (const [x, z, h] of [
      [9, 38, 34],
      [16, 41, 39],
      [23, 38, 34]
    ]) {
      cyl(x, -6, z, 1.9, 1.2, h, 16, 'stone', only);
      for (const y of [h - 8.4, h - 12]) cyl(x, y, z, 1.42 + (h - 6 - y) * 0.021, 1.36 + (h - 7.4 - y) * 0.021, 1.4, 16, 'trim', only);
    }

    return {
      spawns: spawns(
        [
          [28.4, 0, -19.2],
          [28.6, 0, -14.6],
          [28.6, 0, -7.6],
          [28.6, 0, -2],
          [29, 0, 4.4],
          [25.4, 0, 8.4],
          [28.6, 0, 10],
          [28.2, 0, 14.2],
          [25.4, 0, 19.4],
          [25.2, 0, -15],
          [22.9, 0, 19.8]
        ].map(([x, y, z]) => [x, y, z, face(x, z, ...(x > 24 ? [24.6, z > 0 ? -4 : 4] : [12, 0])), 0]),
        true
      ),
      pads: [kit.pad(V(17.6, 0, -7), V(15.3, U, 7.4), 2.6), kit.pad(V(-17.6, 0, 7), V(-15.3, U, -7.4), 2.6)],
      heavy: V(0, P + 0.12, 0),
      zones: [V(16.3, 0, 18.8), V(0, P + 0.1, 0), V(-16.3, 0, -18.8)],
      ammo: [V(15.4, 0, -15.8), V(-15.4, 0, 15.8), V(18, U, 12.8), V(-18, U, -12.8), V(5, 0, 10), V(-5, 0, -10)],
      bounds: { x: 30, z: 21 },
      killY: -14,
      low: -PIT - 0.1,
      center: V(0, 0, 9),
      banners: []
    };
  }
};
