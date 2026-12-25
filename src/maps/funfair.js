// Funfair: a fairground in the evening sun, for 4 to 12 players. Carousel in the middle, bumper cars and a haunted house on either side,
// stalls and wagons between them. Ferris wheel and circus tent stand behind the fence and tell north from south.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from '../util.js';
import { parts, spawns, face, shell } from './parts.js';
/** upper floor: haunted house, boardwalk and the roof of the bumper cars are on one level */
const U = 3.6;
export default {
  id: 'funfair',
  name: 'Funfair',
  desc: 'Fairground in the evening sun. Stalls, wagons, a haunted house and a carousel.',
  players: [4, 12],
  view: [
    [19.5, 9.5, 21],
    [-4, 4.5, -8]
  ],
  sounds: 'bazaar', // the background of that map, until this one has its own in sound/
  detail: 1.7,
  twin: { paint: 'paint2' },
  theme: {
    sun: [-0.66, 0.5, 0.5],
    sunCol: [3.1, 1.95, 1.1],
    sky: {
      horizon: [1.0, 0.62, 0.46],
      mid: [0.5, 0.4, 0.66],
      zenith: [0.1, 0.15, 0.44],
      ground: [0.42, 0.32, 0.36],
      glow: [1.2, 0.75, 0.45],
      halo: [1.1, 0.62, 0.3],
      cloudLo: [0.6, 0.42, 0.56],
      cloudHi: [1.6, 1.05, 0.8],
      planet: 0,
      stars: 0.25,
      puffs: 0.6
    },
    sea: { lo: [0.5, 0.36, 0.44], hi: [1.15, 0.8, 0.68] },
    fog: { col: [0.72, 0.5, 0.5], density: 0.002, haze: 0.0026 },
    grade: { lo: [0.97, 0.97, 1.08], hi: [1.04, 1.0, 0.94] },
    glowCol: [3.6, 0.75, 2.2],
    lampCol: [5, 3.4, 1.5],
    lamps: 2.2,
    bannerCol: [0.62, 0.08, 0.1],
    land: 'town',
    far: [0.36, 0.26, 0.34],
    drift: [
      ['confetti', [0.9, 0.16, 0.12], 1],
      ['confetti', [0.95, 0.66, 0.14], 1],
      ['confetti', [0.12, 0.55, 0.62], 1],
      ['dust', [1.4, 1.0, 0.7], 0.8]
    ],
    tex: {
      stone: 'plaster',
      floor: 'pavers',
      copper: 'smooth',
      dark: 'smooth',
      trim: 'matte',
      paint: 'siding',
      paint2: 'siding',
      paint3: 'siding',
      facade: 'shingle',
      accent: 'matte'
    },
    sound: { trim: 'wood', accent: 'wood', copper: 'metal' },
    metal: { copper: 0.3, dark: 0.1, trim: 0, paint: 0, paint2: 0, facade: 0 },
    pal: {
      stone: [
        [0.74, 0.66, 0.52],
        [0.6, 0.52, 0.4]
      ],
      floor: [
        [0.5, 0.43, 0.38],
        [0.4, 0.35, 0.33]
      ],
      copper: [
        [0.2, 0.3, 0.36],
        [0.15, 0.24, 0.3]
      ],
      dark: [
        [0.16, 0.13, 0.17],
        [0.12, 0.1, 0.13]
      ],
      cloth: [
        [0.7, 0.09, 0.08],
        [0.58, 0.07, 0.07]
      ],
      trim: [
        [0.84, 0.77, 0.64],
        [0.78, 0.7, 0.57]
      ],
      paint: [
        [0.68, 0.2, 0.13],
        [0.54, 0.16, 0.12]
      ],
      paint2: [
        [0.1, 0.42, 0.45],
        [0.08, 0.33, 0.38]
      ],
      paint3: [
        [0.33, 0.2, 0.4],
        [0.25, 0.15, 0.32]
      ],
      facade: [
        [0.27, 0.17, 0.32],
        [0.2, 0.13, 0.25]
      ],
      accent: [
        [0.92, 0.6, 0.12],
        [0.82, 0.5, 0.1]
      ],
      wood: [
        [0.5, 0.33, 0.2],
        [0.38, 0.25, 0.15]
      ],
      leaf: [
        [0.14, 0.32, 0.09],
        [0.28, 0.42, 0.12]
      ]
    },
    albedo: {
      stone: [1.25, 1.12, 0.92],
      floor: [0.95, 0.84, 0.76],
      cloth: [1.0, 0.25, 0.22],
      trim: [1.3, 1.2, 1.0],
      paint: [1.1, 0.45, 0.34],
      paint2: [0.35, 0.85, 0.9],
      paint3: [0.95, 0.7, 1.05],
      facade: [0.5, 0.36, 0.56],
      accent: [1.2, 0.85, 0.3],
      wood: [1.05, 0.78, 0.54]
    }
  },
  build(kit) {
    // what is thin does without the chamfer, nobody sees it and it takes a quarter of the light data
    const box = (x, y, z, w, h, d, m, o = {}) => kit.box(x, y, z, w, h, d, m, { ...(Math.min(w, h, d) < 0.24 ? { b: 0 } : {}), ...o }),
      { cyl, ramp, add, xf } = kit,
      { flat, mass, cover, crate, facade, railing, bunting, rope, bush, blob } = parts({ ...kit, box }, { slab: { b: 0.05, seg: 1.2, th: 0.3 } }),
      deco = { solid: false },
      TAU = Math.PI * 2;
    /** ring of `n` things around a point: f(x, z, angle, i) */
    const ring = (x, z, r, n, f, from = 0) => {
      for (let i = 0; i < n; i++) {
        const a = from + (i / n) * TAU;
        f(x + Math.cos(a) * r, z + Math.sin(a) * r, a, i);
      }
    };
    const BULB = new THREE.OctahedronGeometry(0.085, 0);
    BULB.deleteAttribute('uv');
    BULB.deleteAttribute('normal');
    const drop = mergeVertices(BULB);
    drop.computeVertexNormals();
    /** light bulb: six vertices, there are hundreds of them */
    const bulb = (x, y, z, o) => add(xf(drop.clone(), x, y + 0.06, z), 'lamp', { ...o, ...deco });
    /** row of bulbs from a to b, both ends included */
    const bulbs = (a, b, gap = 0.75, o) => {
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / gap));
      for (let i = 0; i <= n; i++) bulb(...a.map((v, k) => v + ((b[k] - v) * i) / n), o);
    };
    /** part of a cone or cylinder in stripes of the materials in turn, seen from outside, or `both` from inside as well */
    const striped = (x, z, y0, r0, y1, r1, n, mats, o = {}) => {
      const list = mats.map(() => []),
        rows = Math.max(1, Math.round(Math.hypot(r1 - r0, y1 - y0) / 2));
      for (let i = 0; i < n; i++)
        for (let k = 0; k < rows; k++) {
          const at = (t, u) => {
              const a = (u / n) * TAU,
                r = r0 + (r1 - r0) * t;
              return [x + Math.cos(a) * r, y0 + (y1 - y0) * t, z + Math.sin(a) * r];
            },
            [a, b, c, d] = [at(k / rows, i), at(k / rows, i + 1), at((k + 1) / rows, i + 1), at((k + 1) / rows, i)];
          list[i % mats.length].push(...a, ...d, ...b, ...b, ...d, ...c);
        }
      list.forEach((p, i) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        add(shell(g, 0, !!o.both), mats[i], o);
      });
    };
    /** awning in stripes. axis: along which it runs, at and out: its high edge and where it slopes to */
    const awning = (axis, at, a, b, y, out, drop = 0.45, mats = ['cloth', 'trim'], o = {}) => {
      const n = Math.max(2, Math.round((b - a) / 0.62)),
        w = (b - a) / n,
        L = Math.hypot(out, drop),
        t = Math.atan2(drop, Math.abs(out)) * Math.sign(out);
      for (let i = 0; i < n; i++) {
        const u = a + (i + 0.5) * w,
          m = mats[i % mats.length],
          c = at + out / 2,
          h = y - drop / 2;
        if (axis === 'x') box(u, h, c, w, 0.07, L, m, { seg: 2, ...o, rx: t });
        else box(c, h, u, L, 0.07, w, m, { seg: 2, ...o, rz: -t });
        // the valance hangs down in front
        if (axis === 'x') box(u, y - drop - 0.2, at + out, w, 0.26, 0.04, m, { seg: 2, ...o, ...deco });
        else box(at + out, y - drop - 0.2, u, 0.04, 0.26, w, m, { seg: 2, ...o, ...deco });
      }
    };
    /** half a disc on top of a front, with bulbs along its rim */
    const crest = (axis, x, y, z, r, m, side, o = {}) => {
      const g = new THREE.CylinderGeometry(r, r, 0.22, 18, 1, false, 0, Math.PI);
      g.rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
      g.deleteAttribute('uv');
      add(xf(g, x, y, z, axis === 'x' ? 0 : Math.PI / 2), m, { ...o, ...deco });
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI,
          u = Math.cos(a) * (r - 0.22),
          h = y + Math.sin(a) * (r - 0.22);
        axis === 'x' ? bulb(x + u, h, z + side * 0.15, o) : bulb(x + side * 0.15, h, z + u, o);
      }
    };

    // ---------- ground and the fence of fronts all around
    box(0, -2, 0, 66, 2, 48, 'floor', { sym: false, b: 0.1, seg: 1.1 });
    const front = (axis, at, a, b, h, m, side, top, o = {}) => {
      const [c, L] = [(a + b) / 2, b - a],
        f = (u, d, y, l, hh, t, mm, e) =>
          axis === 'x'
            ? box(c + u, y, at - side * d, l, hh, t, mm, { seg: 1.5, ...o, ...e })
            : box(at - side * d, y, c + u, t, hh, l, mm, { seg: 1.5, ...o, ...e });
      f(0, 1, -0.5, L, h + 0.5, 2, m);
      f(0, 0.96, 0, L, 0.7, 2.06, 'wood', { b: 0.02 });
      f(0, 0.94, h, L + 0.1, 0.3, 2.2, 'trim', { b: 0.03 });
      for (const s of [-1, 1]) f(s * (L / 2 - 0.16), -0.04, 0, 0.3, h, 0.14, 'trim', deco);
      const y = h - 0.35,
        d = at + side * 0.1;
      axis === 'x' ? bulbs([a + 0.6, y, d], [b - 0.6, y, d], 0.9, o) : bulbs([d, y, a + 0.6], [d, y, b - 0.6], 0.9, o);
      if (top)
        axis === 'x'
          ? crest('x', c, h + 0.28, at - side * 0.2, top, 'accent', side, o)
          : crest('z', at - side * 0.2, h + 0.28, c, top, 'accent', side, o);
    };
    // the long sides are lower, so that wheel and tent look over them
    for (const [a, b, h, m, top] of [
      [-32, -22, 8.6, 'paint2', 2],
      [-22, -13, 8.4, 'stone', 0],
      [-13, -4, 8.4, 'paint', 1.8],
      [-4, 5, 8.4, 'stone', 0],
      [5, 14, 9.9, 'paint3', 1.8],
      [14, 23, 9.9, 'stone', 0],
      [23, 32, 9.9, 'paint', 2]
    ])
      front('x', -23, a, b, h, m, 1, top);
    for (const [a, b, h, m, top] of [
      [-23, -13, 9.9, 'stone', 0],
      [-13, -4, 9.6, 'paint3', 2],
      [-4, 4, 9.7, 'stone', 0],
      [4, 13.5, 8.6, 'paint', 2],
      [13.5, 23, 8.8, 'stone', 0]
    ])
      front('z', 32, a, b, h, m, -1, top);

    // ---------- carousel: a round stage with eight horses, a pavilion of mirrors in its middle
    const N = { sym: false };
    cyl(0, 0, 0, 6.4, 5.7, 0.26, 32, 'wood', N);
    cyl(0, 0.24, 0, 5.74, 5.74, 0.05, 32, 'accent', { ...N, ...deco });
    cyl(0, 0.26, 0, 5.6, 5.6, 0.05, 32, 'wood', N);
    for (const a of [Math.PI / 4, (Math.PI * 3) / 4]) {
      const [x, z] = [Math.cos(a) * 1.95, Math.sin(a) * 1.95];
      box(x, 0.3, z, 1.75, 3.9, 0.34, 'trim', { ry: Math.PI / 2 - a, b: 0.04 });
      box(x * 1.09, 0.8, z * 1.09, 1.25, 2.5, 0.06, 'copper', { ry: Math.PI / 2 - a, ...deco });
      for (const h of [0.62, 3.36]) box(x * 1.1, h, z * 1.1, 1.5, 0.12, 0.08, 'accent', { ry: Math.PI / 2 - a, ...deco });
    }
    ring(0, 0, 5.2, 8, (x, z) => {
      if (z < -0.01 || (Math.abs(z) < 0.01 && x < 0)) return;
      cyl(x, 0.3, z, 0.1, 0.1, 3.9, 8, 'accent');
    });
    cyl(0, 4.15, 0, 6.1, 6.1, 0.2, 32, 'wood', N);
    striped(0, 0, 4.0, 6.25, 4.75, 6.25, 32, ['cloth', 'trim'], { ...N, both: true });
    striped(0, 0, 4.75, 6.5, 7.7, 0.7, 32, ['cloth', 'trim'], N);
    cyl(0, 4.7, 0, 6.5, 6.5, 0.1, 32, 'accent', { ...N, ...deco });
    cyl(0, 7.6, 0, 0.75, 0.55, 0.9, 12, 'accent', N);
    blob(0, 9, 0, 0.6, 0.6, 0.6, 'accent', 0, { ...N, fine: 2 });
    ring(0, 0, 6.33, 32, (x, z) => bulb(x, 4.3, z, N));
    ring(0, 0, 4.3, 16, (x, z) => bulb(x, 4.04, z, N));
    /** wooden horse on its pole; ry 0 looks along +x */
    const horse = (x, z, ry, lift, m) => {
      const y = 0.75 + lift,
        [c, s] = [Math.cos(ry), Math.sin(ry)],
        at = u => [x + u * c, z - u * s];
      cyl(x, 0.3, z, 0.05, 0.05, 3.9, 6, 'accent');
      box(x, y, z, 1.25, 0.52, 0.42, 'trim', { ry, b: 0.14, seg: 0.8 });
      box(x, y + 0.46, z, 0.52, 0.12, 0.46, m, { ry, b: 0.03, ...deco });
      box(x, y + 0.1, z, 0.12, 0.36, 0.46, m, { ry, ...deco });
      const [nx, nz] = at(0.62),
        [hx, hz] = at(0.92),
        [tx, tz] = at(-0.72);
      box(nx, y + 0.22, nz, 0.36, 0.78, 0.28, 'trim', { ry, rz: -0.5, b: 0.08, seg: 1 });
      box(hx, y + 0.8, hz, 0.56, 0.27, 0.24, 'trim', { ry, rz: -0.35, b: 0.07, seg: 1, ...deco });
      box(...[at(0.5)[0], y + 0.4, at(0.5)[1]], 0.16, 0.72, 0.1, 'accent', { ry, rz: -0.5, ...deco });
      box(tx, y - 0.12, tz, 0.14, 0.6, 0.14, 'accent', { ry, rz: -0.35, ...deco });
      for (const [u, w, r] of [
        [0.45, 0.13, 0.5],
        [0.4, -0.13, -0.25],
        [-0.45, 0.13, -0.5],
        [-0.42, -0.13, 0.2]
      ])
        box(x + u * c + w * s, y - 0.42, z - u * s + w * c, 0.13, 0.52, 0.12, 'trim', { ry, rz: r, ...deco });
    };
    ring(0, 0, 3.95, 8, (x, z, a, i) => i < 4 && horse(x, z, -a - Math.PI / 2, (i % 2) * 0.28, i % 2 ? 'cloth' : 'paint2'), Math.PI / 8);

    // ---------- bumper cars: a hall open to three sides, zone inside, terrace on its roof
    box(19, -0.06, 12, 12.4, 0.1, 12.4, 'copper', { b: 0, seg: 1.4 });
    facade(
      'z',
      24.9,
      6,
      18,
      0,
      U - 0.3,
      0.3,
      [
        [7, 9.6, 1.1, 2.6],
        [11, 13.4, 0, 2.7]
      ],
      { mat: 'paint' }
    );
    facade(
      'x',
      17.85,
      13.2,
      24.75,
      0,
      U - 0.3,
      0.3,
      [
        [14.4, 16.8, 0, 2.7],
        [18.4, 21.6, 1.1, 2.6]
      ],
      { mat: 'paint' }
    );
    facade('x', 6.15, 18.4, 24.75, 0, U - 0.3, 0.3, [[20.4, 22.8, 0, 2.7]], { mat: 'paint' });
    for (const [x, z] of [
      [13.4, 6.4],
      [13.4, 12],
      [13.4, 17.6],
      [18.4, 6.2],
      [19, 12]
    ]) {
      box(x, 0, z, 0.44, U - 0.3, 0.44, 'trim', { b: 0.04, seg: 1 });
      box(x, 0, z, 0.6, 0.5, 0.6, 'accent', { b: 0.04, seg: 1 });
    }
    flat(12.8, 25.3, 5.8, 18.2, U, 0.3, 'wood', { seg: 1.3 });
    for (const [a, b, z] of [[12.8, 25.3, 5.74]]) {
      mass(a, b, z - 0.08, z + 0.02, U - 0.62, U + 0.02, 'cloth', { ...deco });
      bulbs([a + 0.3, U - 0.36, z - 0.12], [b - 0.3, U - 0.36, z - 0.12], 0.7);
    }
    mass(12.66, 12.76, 5.7, 18.2, U - 0.62, U + 0.02, 'cloth', deco);
    bulbs([12.62, U - 0.36, 6], [12.62, U - 0.36, 17.9], 0.7);
    // rubber edge with gaps to walk through, and the cars
    for (const [x0, x1, z0, z1] of [
      [13.2, 13.6, 7.6, 10.4],
      [13.2, 13.6, 13.6, 16.4],
      [14.4, 17.4, 6, 6.4]
    ])
      mass(x0, x1, z0, z1, 0, 0.95, 'dark', { b: 0.08, seg: 1 });
    const bumper = (x, z, ry, m) => {
      const [c, s] = [Math.cos(ry), Math.sin(ry)],
        at = (u, w) => [x + u * c + w * s, z - u * s + w * c];
      box(x, 0.1, z, 2.1, 0.34, 1.35, 'dark', { ry, b: 0.12, seg: 1 });
      const [bx, bz] = at(0.45, 0);
      box(bx, 0.4, bz, 1.0, 0.5, 1.12, m, { ry, b: 0.14, seg: 0.8 });
      const [sx, sz] = at(-0.62, 0);
      box(sx, 0.4, sz, 0.42, 0.95, 1.12, m, { ry, b: 0.1, seg: 0.8 });
      const [px, pz] = at(-0.86, 0);
      cyl(px, 0.4, pz, 0.035, 0.03, U - 0.68, 6, 'accent', deco);
      const [lx, lz] = at(0.96, 0);
      box(lx, 0.6, lz, 0.05, 0.14, 0.5, 'lamp', { ry, ...deco });
    };
    // they drive in a circle around the pillar in the middle
    ring(19, 12, 4.1, 5, (x, z, a, i) => bumper(x, z, -a - Math.PI / 2, ['cloth', 'accent', 'copper'][i % 3]), -Math.PI * 0.3);
    for (const z of [9, 15]) box(19, U - 0.42, z, 8, 0.1, 0.24, 'lamp', { ...deco, seg: 2 });
    // stairs up to the terrace from the south lane, cover on top
    ramp(6.6, 19.35, 0, 14.4, 19.35, U, 2, 'wood', { cheek: 'trim' });
    flat(14.35, 17.6, 18.15, 20.4, U, 0.3, 'wood');
    box(17.2, 0, 20, 0.3, U - 0.3, 0.3, 'trim');
    railing('x', 20.32, 14.5, 17.6, U, { cap: 'accent' });
    for (const x of [15.6, 22.4]) cover(x, 12, 0.8, 2.8, 1.15, U, { mat: 'paint', cap: 'trim' });
    box(19, U, 12, 2.4, 1.75, 0.3, 'accent', { b: 0.05 });
    for (const [x, z, w, d] of [
      [12.98, 9.6, 0.3, 3.2],
      [12.98, 15.2, 0.3, 3.2],
      [19.6, 5.98, 4, 0.3]
    ])
      cover(x, z, w, d, 0.95, U, { mat: 'trim', cap: 'accent' });

    // ---------- haunted house: crooked rooms below, one large room above, a roof nobody can stand on
    const H = { mat: 'paint3', frame: 'facade', seg: 1.3 },
      [hx0, hx1, hz0, hz1] = [12, 25, -18.5, -9];
    facade('z', hx0 + 0.15, hz0, hz1, 0, U, 0.3, [[-15.4, -13, 0, 2.7]], H);
    facade(
      'z',
      hx1 - 0.15,
      hz0,
      hz1,
      0,
      U,
      0.3,
      [
        [-12.6, -10.2, 0, 2.7],
        [-16.6, -14.6, 1.1, 2.5]
      ],
      H
    );
    facade(
      'x',
      hz1 - 0.15,
      hx0 + 0.3,
      hx1 - 0.3,
      0,
      U,
      0.3,
      [
        [14, 16.6, 0, 2.7],
        [19.4, 21.2, 1.1, 2.3]
      ],
      H
    );
    facade('x', hz0 + 0.15, hx0 + 0.3, hx1 - 0.3, 0, U, 0.3, [[12.7, 14.9, 0, 2.7]], H);
    // two walls inside, so that nobody looks from door to door
    facade('z', 17.6, -15.9, -9.3, 0, U - 0.3, 0.24, [[-11.9, -9.7, 0, 2.6]], { ...H, mat: 'stone' });
    facade('x', -13.4, 17.72, 24.7, 0, U - 0.3, 0.24, [[21.2, 23.6, 0, 2.6]], { ...H, mat: 'stone' });
    flat(hx0 + 0.02, hx1 - 0.02, -16, hz1 - 0.02, U, 0.3, 'wood');
    flat(hx0 + 0.02, 14.85, hz0 + 0.02, -16, U - 0.004, 0.3, 'wood');
    ramp(22.7, -17.15, 0, 14.8, -17.15, U, 1.6, 'wood', { cheek: 'facade' });
    railing('x', -15.94, 15.8, 24.7, U, { cap: 'facade' });
    const E = 3.1;
    facade(
      'z',
      hx0 + 0.15,
      hz0,
      hz1,
      U,
      E,
      0.3,
      [
        [-17, -15.2, 0.95, 2.4],
        [-12.6, -10.8, 0.95, 2.4]
      ],
      H
    );
    facade(
      'z',
      hx1 - 0.15,
      hz0,
      hz1,
      U,
      E,
      0.3,
      [
        [-14.8, -12.4, 0, 2.6],
        [-11.4, -10, 0.95, 2.4]
      ],
      H
    );
    facade(
      'x',
      hz1 - 0.15,
      hx0 + 0.3,
      hx1 - 0.3,
      U,
      E,
      0.3,
      [
        [13.4, 15.8, 0, 2.6],
        [19, 21.4, 0.95, 2.4]
      ],
      H
    );
    facade(
      'x',
      hz0 + 0.15,
      hx0 + 0.3,
      hx1 - 0.3,
      U,
      E,
      0.3,
      [
        [13.4, 15.2, 0.95, 2.4],
        [20.4, 22.2, 0.95, 2.4]
      ],
      H
    );
    box(18.5, U, -12.5, 0.3, 2.4, 3.4, 'stone', { b: 0.05 });
    box(21.7, U, -12.5, 2.6, 1.1, 1.0, 'wood', { b: 0.06 });
    crate(15.2, U, -12.5, 1.1, 1.2, 1.1, { plain: true });
    flat(hx0 + 0.02, hx1 - 0.02, hz0 + 0.02, hz1 - 0.02, U + E + 0.2, 0.2, 'wood');
    parts({ ...kit, box }).gable(hx0, hx1, hz0, hz1, U + E + 0.18, 7.4, { over: 0.55, end: 'paint3', cap: 'accent' });
    // round window in both gables, chimney, a lamp in every room
    for (const s of [-1, 1]) {
      const x = s < 0 ? hx0 - 0.03 : hx1 + 0.03;
      cyl(x, 8.6, -13.75, 0.95, 0.95, 0.16, 20, 'facade', { ...deco, rz: Math.PI / 2 });
      cyl(x + s * 0.05, 8.6, -13.75, 0.76, 0.76, 0.14, 20, 'glow', { ...deco, rz: Math.PI / 2 });
      box(x + s * 0.13, 8.0, -13.75, 0.05, 1.5, 0.1, 'facade', deco);
      box(x + s * 0.13, 8.62, -13.75, 0.05, 0.1, 1.5, 'facade', deco);
    }
    box(21.8, 9.4, -16.4, 1.1, 4.4, 1.1, 'stone', { b: 0.06, rz: 0.07 });
    box(21.64, 13.7, -16.4, 1.35, 0.3, 1.35, 'facade', { b: 0.05, rz: 0.07 });
    for (const [x, y, z, w, d] of [
      [14.8, U - 0.36, -12.6, 2.6, 0.2],
      [21, U - 0.36, -11.2, 2.6, 0.2],
      [21.4, U - 0.36, -14.6, 2.6, 0.2],
      [15.2, U + E - 0.07, -12.5, 0.2, 3],
      [21.7, U + E - 0.07, -12.5, 0.2, 3]
    ])
      box(x, y, z, w, 0.07, d, 'lamp', deco);
    // shutters that hang askew
    for (const [x, y, r] of [
      [18.75, 0.95, 0.12],
      [21.65, 0.95, -0.1],
      [18.6, U + 0.85, -0.12],
      [21.8, U + 0.85, 0.14]
    ])
      box(x, y, hz1 + 0.05, 0.5, 1.6, 0.08, 'facade', { ...deco, rz: r });
    // porch with a balcony, stairs to it along the front
    flat(12, 17.6, -9.02, -6.5, U, 0.3, 'wood');
    for (const x of [12.3, 17.3]) box(x, 0, -6.8, 0.34, U - 0.3, 0.34, 'facade', { b: 0.03 });
    railing('x', -6.58, 12.1, 17.5, U, { cap: 'facade' });
    railing('z', 12.08, -9, -6.6, U, { cap: 'facade' });
    ramp(25.3, -7.7, 0, 17.55, -7.7, U, 2, 'wood', { cheek: 'facade' });
    box(14.8, U + 0.05, -6.5, 3.6, 0.8, 0.1, 'facade', { ...deco });
    for (const x of [13.8, 15.8]) cyl(x, U + 0.45, -6.42, 0.24, 0.24, 0.06, 14, 'glow', { ...deco, rx: Math.PI / 2 });

    // ---------- boardwalk between the two houses, wagons below it hide the yard where people start
    flat(25.02, 27.5, -15, 6.6, U, 0.28, 'wood', { seg: 1.4 });
    flat(25.02, 27.5, 6.6, 15, U - 0.004, 0.28, 'wood', { seg: 1.4 });
    for (const z of [-14.6, -9.2, -3.6, 2.4, 6.9, 14.6]) box(27.2, 0, z, 0.3, U - 0.28, 0.3, 'trim', { b: 0.03 });
    for (const z of [-3.6, 2.4]) box(25.3, 0, z, 0.3, U - 0.28, 0.3, 'trim', { b: 0.03 });
    for (const [a, b] of [
      [-15, -10],
      [-7.4, -2.6],
      [1, 6.2],
      [9, 15]
    ])
      railing('z', 27.42, a, b, U, { cap: 'accent' });
    railing('z', 25.1, -5.6, 0, U, { cap: 'accent' });
    ramp(28.6, 19.4, 0, 28.6, 12, U, 1.9, 'wood', { cheek: 'trim' });
    flat(27.45, 29.6, 9.4, 12.05, U - 0.008, 0.28, 'wood');
    box(29.3, 0, 9.7, 0.3, U - 0.28, 0.3, 'trim');
    /** showman's wagon on wheels */
    const wagon = (x, z, len, m, o = {}) => {
      box(x, 0.62, z, 2.2, 2.2, len, m, { b: 0.06, seg: 1.1, ...o });
      box(x, 0.2, z, 1.8, 0.5, len - 0.5, 'dark', { b: 0.05, seg: 1.5, ...o });
      box(x, 2.8, z, 2.36, 0.16, len + 0.2, 'trim', { ...o });
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) {
          cyl(x + s * 1.02, 0.45, z + e * (len / 2 - 0.9), 0.46, 0.46, 0.16, 16, 'accent', { ...deco, rz: Math.PI / 2, ...o });
          cyl(x + s * 1.06, 0.45, z + e * (len / 2 - 0.9), 0.3, 0.3, 0.16, 12, 'dark', { ...deco, rz: Math.PI / 2, ...o });
        }
        for (const u of [-0.28, 0.24]) {
          box(x + s * 1.12, 1.4, z + u * len, 0.06, 0.9, 0.9, 'dark', { ...deco, ...o });
          box(x + s * 1.13, 1.3, z + u * len, 0.12, 0.1, 1.1, 'trim', { ...deco, ...o });
        }
      }
    };
    wagon(26.3, -0.6, 5.4, 'accent');
    wagon(26.3, -12.2, 4.4, 'copper');
    wagon(29.6, 3.6, 4.6, 'cloth');
    wagon(26.3, 9.4, 3.6, 'copper');
    // ticket box in line with the wagons, crates in rows along the fence
    box(29.6, 0, -7.4, 1.8, 2.5, 1.8, 'paint', { b: 0.05 });
    box(29.6, 2.5, -7.4, 2.2, 0.16, 2.2, 'trim');
    for (const [x, z] of [
      [31.2, -18.8],
      [31.2, -17.4],
      [31.2, 9.7],
      [21.3, 22.2],
      [22.7, 22.2]
    ])
      crate(x, 0, z, 1.3, 1.3, 1.3, { plain: true });

    // ---------- the lane between bumper cars and haunted house: a small round tent to go through, stalls
    // it stands on the axis of the carousel, one opening looks at it through the gap between the stalls, the other one away from it
    ring(19.4, 0, 2.9, 8, (x, z) => box(x, 0, z, 0.2, 2.9, 0.2, 'accent'), Math.PI / 8);
    const TR = 2.95;
    for (let i = 0; i < 8; i++) {
      // two of the eight sides are open
      if (i % 4 === 0) continue;
      const a = (i / 8) * TAU,
        d = TR * Math.cos(Math.PI / 8);
      box(19.4 + Math.cos(a) * d, 0, Math.sin(a) * d, 2.15, 2.8, 0.12, i % 2 ? 'trim' : 'cloth', { ry: Math.PI / 2 - a, seg: 1 });
    }
    striped(19.4, 0, 2.75, 3.4, 5.6, 0.12, 16, ['cloth', 'trim']);
    striped(19.4, 0, 2.5, 3.4, 2.78, 3.4, 16, ['trim', 'cloth'], { ...deco, both: true });
    cyl(19.4, 2.7, 0, 3.3, 3.3, 0.1, 16, 'trim');
    cyl(19.4, 5.4, 0, 0.04, 0.04, 1.4, 6, 'accent', deco);
    box(19.75, 6.4, 0, 0.7, 0.36, 0.03, 'accent', deco);
    cyl(19.4, 0, 0, 0.6, 0.6, 0.95, 14, 'wood');
    box(19.4, 2.6, 0, 1.4, 0.08, 1.4, 'lamp', deco);
    /** stall: counter, back wall, awning. side: where the customers stand */
    const stall = (axis, x, z, w, side, m = 'paint', mats) => {
      const f = (u, d, y, l, h, t, mm, o) =>
        axis === 'x' ? box(x + u, y, z + side * d, l, h, t, mm, { seg: 1, ...o }) : box(x + side * d, y, z + u, t, h, l, mm, { seg: 1, ...o });
      f(0, 0.75, 0, w, 1.0, 0.5, m, { b: 0.04 });
      f(0, 0.78, 1.0, w + 0.12, 0.09, 0.72, 'trim');
      f(0, -1.0, 0, w, 2.7, 0.2, m, { b: 0.02 });
      for (const s of [-1, 1]) {
        f(s * (w / 2 - 0.08), 0.75, 1.09, 0.14, 1.63, 0.14, 'trim');
        f(s * (w / 2 - 0.08), -0.35, 0, 0.14, 2.7, 1.2, m);
      }
      awning(
        axis,
        (axis === 'x' ? z : x) - side * 1.15,
        (axis === 'x' ? x : z) - w / 2 - 0.15,
        (axis === 'x' ? x : z) + w / 2 + 0.15,
        3.0,
        side * 2.6,
        0.42,
        mats
      );
      // prizes on the shelf behind
      f(0, -0.76, 1.55, w - 0.3, 0.06, 0.3, 'trim', deco);
      for (let i = 0, n = Math.round(w / 0.55); i < n; i++) {
        const u = -w / 2 + ((i + 0.5) * w) / n,
          at = axis === 'x' ? [x + u, 1.78, z - side * 0.76] : [x - side * 0.76, 1.78, z + u];
        blob(...at, 0.17, 0.21, 0.17, ['cloth', 'accent', 'paint2', 'glow'][i % 4 === 3 ? 0 : i % 3], 0.12, { fine: 1 });
      }
      f(0, 0.4, 2.65, w * 0.6, 0.1, 0.16, 'lamp', deco);
    };
    // the stalls stand in a square around the carousel and look at it, with a gap in the middle of every side
    stall('z', 10, -4.4, 4.4, -1, 'paint3', ['accent', 'trim']);
    stall('z', 10, 4.4, 4.4, -1, 'paint');
    stall('x', 4.4, 12.2, 3.6, -1, 'paint3', ['accent', 'trim']);
    stall('x', -4.4, 12.2, 3.6, -1, 'paint');
    stall('x', 0, 21.3, 3.6, -1);
    // popcorn carts on the four corners of the square, barrels in pairs, planters beside the entrance of the tent: low cover
    const cart = (x, z, ry) => {
      box(x, 0.45, z, 1.7, 0.7, 1.0, 'cloth', { ry, b: 0.05 });
      box(x, 1.15, z, 1.5, 0.8, 0.85, 'trim', { ry, b: 0.03 });
      box(x, 1.95, z, 1.9, 0.12, 1.2, 'accent', { ry });
      box(x, 0, z, 1.2, 0.5, 0.6, 'dark', { ry });
      for (const s of [-1, 1])
        cyl(x + Math.sin(ry) * s * 0.56, 0.42, z + Math.cos(ry) * s * 0.56, 0.42, 0.42, 0.08, 16, 'accent', { ...deco, ry, rx: Math.PI / 2 });
    };
    for (const s of [-1, 1]) cart(8.8, s * 8.8, (s * Math.PI) / 4);
    for (const [x, z] of [
      [23.3, -5.9],
      [24.3, -5.9],
      [18.95, 5.3],
      [19.95, 5.3],
      [-2.7, 21.4],
      [2.7, 21.4]
    ]) {
      cyl(x, 0, z, 0.42, 0.42, 1.05, 12, 'wood');
      for (const y of [0.2, 0.75]) cyl(x, y, z, 0.45, 0.45, 0.08, 12, 'copper', deco);
    }
    for (const [x, z, w, d] of [
      [9.6, 14.4, 3, 0.7],
      [14.8, -2.9, 0.8, 2.6],
      [14.8, 2.9, 0.8, 2.6]
    ]) {
      cover(x, z, w, d, 1.1, 0, { mat: 'stone', cap: 'trim' });
      const along = w > d;
      for (const s of [-0.32, 0, 0.32]) bush(x + (along ? s * w : 0), 1.02, z + (along ? 0 : s * d), 0.42, { fine: 1 });
    }

    // ---------- tea cups in the south: a turning stage with cups to hide behind
    cyl(-8.6, 0, 17.6, 4.6, 4.1, 0.22, 26, 'accent');
    cyl(-8.6, 0.2, 17.6, 4, 4, 0.05, 26, 'trim');
    const cup = (x, z, m) => {
      cyl(x, 0.24, z, 1.0, 1.05, 0.12, 16, 'trim');
      cyl(x, 0.34, z, 0.62, 0.95, 0.85, 16, m);
      cyl(x, 1.17, z, 0.99, 0.99, 0.07, 16, 'accent', deco);
      const g = new THREE.TorusGeometry(0.26, 0.07, 6, 10);
      g.deleteAttribute('uv');
      add(xf(g, x + 0.95, 0.8, z), m, deco);
    };
    ring(-8.6, 17.6, 2.35, 3, (x, z, a, i) => cup(x, z, i ? 'paint2' : 'cloth'), Math.PI / 2);
    cyl(-8.6, 0.24, 17.6, 0.5, 0.4, 1.5, 12, 'cloth');
    blob(-8.6, 2.05, 17.6, 0.5, 0.42, 0.5, 'trim', 0, { fine: 2 });
    // high striker, taller than the stalls, at the end of the gap between them
    box(0, 0, 14.6, 1.5, 0.75, 1.3, 'paint', { b: 0.06 });
    box(0, 0.7, 15, 0.7, 6.3, 0.26, 'trim', { b: 0.03 });
    box(0, 1.0, 14.84, 0.12, 5.6, 0.08, 'cloth', deco);
    cyl(0, 7.45, 14.84, 0.5, 0.5, 0.2, 18, 'accent', { ...deco, rx: Math.PI / 2 });
    for (const s of [-1, 1]) bulbs([s * 0.28, 1.3, 14.84], [s * 0.28, 6.7, 14.84], 0.6);

    // ---------- lights and flags over the lanes, all of them higher than anybody can stand
    const flags = ['cloth', 'trim', 'accent', 'paint2'];
    /** cable with bulbs that hang from it */
    const lights = (a, b, sag, n) => rope(a, b, sag, { n, hang: (x, y, z) => bulb(x, y - 0.15, z) });
    for (const [a, b] of [
      [
        [0, 8.3, 0],
        [12.6, 8.1, 22.9]
      ],
      [
        [0, 8.3, 0],
        [-5, 8.1, 22.9]
      ],
      [
        [0, 8.3, 0],
        [31.9, 9, 1]
      ]
    ])
      lights(a, b, 0.5, 20);
    bunting([12, 7.6, -9.5], [4, 8, -22.9], 0.4, 16, flags);
    bunting([25.2, 8.6, -10], [31.9, 8.8, -5], 0.3, 10, flags);
    bunting([25.5, 8.6, -12], [31.9, 8.9, 14], 0.5, 26, flags);

    // ---------- behind the fence: ferris wheel in the north, circus tent in the south
    const only = { sym: false, solid: false },
      [wx, wy, wz, wr] = [-6, 14.2, -30, 11.5];
    for (const z of [-1.1, 1.1]) {
      for (const [r, t] of [
        [wr, 0.16],
        [wr * 0.62, 0.09]
      ]) {
        const g = new THREE.TorusGeometry(r, t, 5, 48);
        g.deleteAttribute('uv');
        add(xf(g, wx, wy, wz + z), 'trim', only);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        box(wx + (Math.cos(a) * wr) / 2, wy + (Math.sin(a) * wr) / 2 - 0.06, wz + z, wr, 0.12, 0.1, 'trim', { ...only, rz: a, seg: 3 });
      }
      ring(0, 0, wr, 48, (u, v) => bulb(wx + u, wy + v, wz + z * 1.18, only));
      for (const s of [-1, 1]) box(wx + s * 3.6, -4, wz + z * 2.2, 0.55, 18.6, 0.5, 'paint', { ...only, rz: s * 0.4, seg: 3 });
    }
    cyl(wx, wy - 1.9, wz, 0.7, 0.7, 3.8, 16, 'accent', { ...only, rx: Math.PI / 2 });
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * TAU,
        [x, y] = [wx + Math.cos(a) * wr, wy + Math.sin(a) * wr],
        m = ['cloth', 'accent', 'paint2'][i % 3];
      cyl(x, y - 1.95, wz, 0.75, 0.95, 0.9, 10, m, only);
      cyl(x, y - 0.5, wz, 1.05, 0.12, 0.6, 10, 'trim', only);
      for (const s of [-0.8, 0.8]) box(x + s, y - 1.1, wz, 0.07, 0.7, 0.07, 'trim', only);
    }
    const [tx, tz] = [5, 38];
    striped(tx, tz, -4, 13, 6.5, 13, 28, ['trim', 'cloth'], only);
    striped(tx, tz, 6.5, 13.8, 13.6, 4.2, 28, ['cloth', 'trim'], only);
    striped(tx, tz, 13.6, 4.2, 19, 0.3, 28, ['cloth', 'trim'], only);
    striped(tx, tz, 5.7, 13.8, 6.5, 13.8, 28, ['accent', 'cloth'], only);
    cyl(tx, 18.6, tz, 0.08, 0.06, 4, 6, 'accent', only);
    box(tx + 1.1, 21.4, tz, 2.1, 1.0, 0.05, 'accent', only);

    const pads = [kit.pad(V(30.8, 0, -1.8), V(17, U, 10.4), 4.4), kit.pad(V(-30.8, 0, 1.8), V(-17, U, -10.4), 4.4)];
    return {
      spawns: spawns(
        [
          [30.6, 0, -21.2],
          [30.4, 0, -14.8],
          [30.6, 0, -10],
          [30.6, 0, -4],
          [30.6, 0, 7],
          [30.4, 0, 12.6],
          [30.6, 0, 21],
          [25.6, 0, 21.2],
          [22.6, 0, -20.8],
          [15.4, 0, -20.8],
          [22.8, 0, -14.8]
        ].map(([x, y, z]) => [x, y, z, face(x, z, 12, 0), 0]),
        true
      ),
      pads,
      heavy: V(0, 0.33, 0),
      zones: [V(19, 0.05, 11), V(0, 0.32, 0), V(-19, 0.05, -11)],
      ammo: [V(14.6, 0, -11), V(-14.6, 0, 11), V(26.3, U, 3), V(-26.3, U, -3), V(8, 0, 16.4), V(-8, 0, -16.4)],
      bounds: { x: 32, z: 23 },
      killY: -14,
      center: V(0, 0, 8),
      banners: []
    };
  }
};
