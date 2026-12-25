// Building blocks shared by the maps. Everything is made from the kit, so light bake and collision work as usual.
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rng } from '../util.js';
/** a ball whose faces share their corners. Joining them takes long, and a wood has a hundred of these, so it is done once */
const balls = [],
  ball = fine => {
    if (!balls[fine]) {
      const g = new THREE.IcosahedronGeometry(1, fine);
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      balls[fine] = mergeVertices(g);
    }
    return balls[fine].clone();
  };
/**
 * Gives an open surface a back, which would not be drawn otherwise: `t` metres of thickness behind it and a rim around its open edges.
 * Without thickness it is cloth with two sides. back: false for a rim only, where something else closes it
 */
export const shell = (g, t = 0, back = true) => {
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  const P = g.attributes.position,
    N = g.attributes.normal,
    I = [...g.index.array],
    pos = [...P.array],
    nor = [...N.array],
    idx = [...I],
    at = (i, d) => V().fromBufferAttribute(P, i).addScaledVector(V().fromBufferAttribute(N, i), -d), // prettier-ignore
    put = (p, n) => (pos.push(p.x, p.y, p.z), nor.push(n.x, n.y, n.z), pos.length / 3 - 1),
    edges = new Map();
  if (back) {
    for (let i = 0; i < P.count; i++) put(at(i, t), V().fromBufferAttribute(N, i).negate());
    for (let i = 0; i < I.length; i += 3) idx.push(I[i] + P.count, I[i + 2] + P.count, I[i + 1] + P.count);
  }
  for (let i = 0; i < I.length; i++) {
    const a = I[i],
      b = I[i % 3 === 2 ? i - 2 : i + 1];
    if (!edges.delete(`${b},${a}`)) edges.set(`${a},${b}`, [a, b]);
  }
  if (t)
    for (const [a, b] of edges.values()) {
      const q = [at(a, 0), at(a, t), at(b, t), at(b, 0)],
        n = V().subVectors(q[1], q[0]).cross(V().subVectors(q[2], q[0])).normalize(),
        [i, j, k, l] = q.map(p => put(p, n));
      idx.push(i, j, k, i, k, l);
    }
  const s = new THREE.BufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  s.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return s.setIndex(idx);
};
/** seed and facets only change the shape of rocks and leaves; slab: bevel, light grid and thickness of `flat` and `mass` on this map */
export const parts = (kit, { seed = 11, facets = false, slab } = {}) => {
  const { box, ramp, cyl, water, add, xf } = kit,
    deco = { solid: false };
  const { th: THICK, ...SLAB } = { b: 0.05, seg: 1.1, th: 0.4, ...slab };
  /** solid block between two corners */
  const mass = (x0, x1, z0, z1, y0, y1, mat = 'stone', o = {}) =>
    box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, mat, { ...SLAB, ...o });
  /** floor, deck or roof whose upper side is at `top` */
  const flat = (x0, x1, z0, z1, top, th = THICK, mat = 'stone', o = {}) =>
    box((x0 + x1) / 2, top - th, (z0 + z1) / 2, x1 - x0, th, z1 - z0, mat, { ...SLAB, ...o });
  /** waist-high cover with a metal cap, h is the total height. It reaches a little into the floor, which hides the bevel at its foot */
  const cover = (x, z, w, d, h = 1.15, y = 0, o = {}) => {
    box(x, y - 0.08, z, w, h - 0.02, d, o.mat || 'stone', { b: 0.07, seg: 0.6, ...o });
    box(x, y + h - 0.12, z, w + 0.1, 0.12, d + 0.1, o.cap || 'copper', { b: 0.03, seg: 0.8, ...o });
  };
  /** square pillar with foot and head */
  const pillar = (x, z, y, h, w = 0.9, o = {}) => {
    box(x, y, z, w, h, w, o.mat || 'stone', { b: 0.09, seg: 0.7, ...o });
    box(x, y - 0.06, z, w + 0.35, 0.36, w + 0.35, 'dark', { b: 0.05, seg: 1, ...o, ...deco });
    box(x, y + h - 0.34, z, w + 0.3, 0.26, w + 0.3, 'copper', { b: 0.05, seg: 1, ...o, ...deco });
  };
  /**
   * Flat wall in one piece: a grid with cuts at every edge of every hole, so that light runs across it without a seam.
   * holes = [[from, to, bottom, top]], heights above y. lining = [material, side] covers the face towards that side (1 or -1).
   */
  const panel = (axis, at, a, b, y, h, t, holes, { mat = 'stone', lining, seg = 1.1, ...o }) => {
    const cuts = (from, to, edges) => {
        const E = [...new Set([from, to, ...edges.filter(e => e > from + 0.02 && e < to - 0.02)])].sort((p, q) => p - q);
        return E.flatMap((e, i) => {
          if (!i) return [e];
          const L = e - E[i - 1],
            n = Math.max(1, Math.round(L / (seg * kit.detail)));
          return [...Array(n).keys()].map(k => E[i - 1] + (L * (k + 1)) / n);
        });
      },
      U = cuts(
        a,
        b,
        holes.flatMap(q => [q[0], q[1]])
      ),
      W = cuts(
        0,
        h,
        holes.flatMap(q => [q[2], q[3]])
      ),
      open = (i, j) => {
        if (i < 0 || j < 0 || i > U.length - 2 || j > W.length - 2) return true;
        const u = (U[i] + U[i + 1]) / 2,
          w = (W[j] + W[j + 1]) / 2;
        return holes.some(q => u > q[0] && u < q[1] && w > q[2] && w < q[3]);
      },
      faces = { shell: [], cover: [] },
      p = (u, v, w) => (axis === 'x' ? V(u, y + v, at + w) : V(at + w, y + v, u)),
      quad = (into, n, ...q) => {
        const turned = V().subVectors(q[1], q[0]).cross(V().subVectors(q[2], q[0])).dot(n) < 0,
          [c, d, e, f] = turned ? q.reverse() : q;
        for (const k of [c, d, e, c, e, f]) into.push(k.x, k.y, k.z);
      },
      way = (u, v, w) => (axis === 'x' ? V(u, v, w) : V(w, v, u));
    for (let i = 0; i < U.length - 1; i++)
      for (let j = 0; j < W.length - 1; j++) {
        if (open(i, j)) continue;
        const [u0, u1, v0, v1, r] = [U[i], U[i + 1], W[j], W[j + 1], t / 2];
        for (const s of [-1, 1]) {
          const into = lining?.[1] === s ? faces.cover : faces.shell;
          quad(into, way(0, 0, s), p(u0, v0, s * r), p(u1, v0, s * r), p(u1, v1, s * r), p(u0, v1, s * r));
        }
        for (const [di, dj, u, v] of [
          [-1, 0, u0],
          [1, 0, u1],
          [0, -1, 0, v0],
          [0, 1, 0, v1]
        ])
          if (open(i + di, j + dj))
            di
              ? quad(faces.shell, way(di, 0, 0), p(u, v0, -r), p(u, v1, -r), p(u, v1, r), p(u, v0, r))
              : quad(faces.shell, way(0, dj, 0), p(u0, v, -r), p(u1, v, -r), p(u1, v, r), p(u0, v, r));
      }
    const shape = list => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      return g;
    };
    for (const [list, m, e] of [
      [faces.shell, mat, { collide: shape([...faces.shell, ...faces.cover]) }],
      [faces.cover, lining?.[0], deco]
    ]) {
      if (!list.length) continue;
      const g = shape(list);
      g.computeVertexNormals();
      add(mergeVertices(g), m, { ...o, ...e });
    }
  };
  /** straight wall along x or z with openings: doors = [[from, to, height]] in world coordinates of the running axis */
  const wall = (axis, at, a, b, y, h, t, doors = [], o = {}) => {
    panel(
      axis,
      at,
      a,
      b,
      y,
      h,
      t,
      doors.map(([p, q, top]) => [p, q, 0, top]),
      o
    );
    const trim = (c, y0, l, hh, th) =>
      axis === 'x'
        ? box(c, y0, at, l, hh, th, 'copper', { b: 0.03, seg: 1, ...o, ...deco })
        : box(at, y0, c, th, hh, l, 'copper', { b: 0.03, seg: 1, ...o, ...deco });
    for (const [d0, d1, dh] of doors) {
      for (const e of [d0 - 0.07, d1 + 0.07]) trim(e, y, 0.22, dh + 0.12, t + 0.14);
      trim((d0 + d1) / 2, y + dh - 0.05, d1 - d0 + 0.44, 0.24, t + 0.18);
    }
  };
  /** wall with doors and windows, see `panel`. Frames in the `frame` material. */
  const facade = (axis, at, a, b, y, h, t, holes = [], { frame = 'trim', ...o } = {}) => {
    panel(axis, at, a, b, y, h, t, holes, o);
    const { lining, mat, ...rest } = o,
      put = (p, q, y0, y1, th) =>
        axis === 'x'
          ? box((p + q) / 2, y + y0, at, q - p, y1 - y0, th, frame, { ...rest, ...deco, b: 0.01, seg: 3 })
          : box(at, y + y0, (p + q) / 2, th, y1 - y0, q - p, frame, { ...rest, ...deco, b: 0.01, seg: 3 });
    for (const [l, r, lo, hi] of holes) {
      for (const s of [l + 0.03, r - 0.03]) put(s - 0.07, s + 0.07, lo, hi, t + 0.1);
      put(l - 0.08, r + 0.08, hi - 0.05, hi + 0.1, t + 0.14);
      if (lo) put(l - 0.08, r + 0.08, lo - 0.08, lo + 0.04, t + 0.2);
    }
  };
  /** bars of a window with its middle at u and its sill at y: light, shots and grenades go through between them, people do not */
  const bars = (axis, at, u, y, w, h, mat, o = {}) => {
    const n = Math.round(w / 0.5),
      f = (p, yy, l, hh, t, e) =>
        axis === 'x' ? box(p, yy, at, l, hh, t, mat, { b: 0, ...o, ...e }) : box(at, yy, p, t, hh, l, mat, { b: 0, ...o, ...e });
    for (let i = 1; i < n; i++) f(u - w / 2 + (i * w) / n, y, 0.09, h, 0.12, { open: true, seg: 9 });
    for (let k = 1; k < 4; k++) f(u, y + (k * h) / 4, w, 0.09, 0.1, { ...deco, seg: 9 });
  };
  /** wooden crate on its underside at y: boards in a frame that stands proud of them, with a brace across every side. Solid as one plain block. `plain`: posts without a bevel, for a map that is short of points */
  const crate = (x, y, z, w, h = w, d = w, { ry = 0, mat = 'wood', plain = false, ...o } = {}) => {
    const POST = 0.13,
      OUT = 0.045, // how far the frame stands out, not more than bake.mjs looks for the way out of the solid block
      f = (u, v, y0, l, hh, t, e) =>
        box(x + u * Math.cos(ry) + v * Math.sin(ry), y + y0, z - u * Math.sin(ry) + v * Math.cos(ry), l, hh, t, mat, {
          b: 0,
          seg: 9,
          ...o,
          ...deco,
          ry,
          ...e
        });
    box(x, y, z, w, h, d, mat, { ...o, ry, b: 0, seg: 9, show: false });
    f(0, 0, 0.02, w - OUT * 2, h - 0.035, d - OUT * 2, { seg: 1 });
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) f((s * (w - POST)) / 2, (e * (d - POST)) / 2, 0, POST, h, POST, { b: plain ? 0 : 0.015 });
      for (const y0 of [0.006, h - POST - 0.006]) {
        f(0, s * (d / 2 - 0.036), y0, w - POST * 2 + 0.02, POST, 0.06);
        f(s * (w / 2 - 0.036), 0, y0, 0.06, POST, d - POST * 2 + 0.02);
      }
      // the brace runs from corner to corner of the frame
      const H = h - POST * 2,
        brace = L => ({ l: Math.hypot(L - POST * 2, H) - 0.1, a: Math.atan2(H, L - POST * 2) }),
        p = brace(w),
        q = brace(d);
      f(0, s * (d / 2 - 0.034), h / 2 - 0.055, p.l, 0.11, 0.03, { rz: s * p.a });
      f(s * (w / 2 - 0.034), 0, h / 2 - 0.055, 0.03, 0.11, q.l, { rx: s * q.a });
    }
  };
  /** wheel of a car, bus or cart, its hub at y. `axis`: where the vehicle points, `out`: the side the rim is seen from, 1 or -1 */
  const wheel = (x, y, z, axis, out, r = 0.34, w = 0.2, o = {}) => {
    const turn = axis === 'x' ? 0 : -Math.PI / 2,
      e = { ...o, ...deco };
    add(xf(new THREE.CylinderGeometry(r, r, w, 20).rotateX(Math.PI / 2), x, y, z, turn), 'dark', e);
    // the rim is a shallow cone, so that light picks it out of the tyre
    const rim = new THREE.CylinderGeometry(r * 0.24, r * 0.68, 0.03, 20, 1, true).rotateX((out * Math.PI) / 2).translate(0, 0, out * (w / 2 + 0.015));
    add(xf(rim, x, y, z, turn), 'copper', e);
    const hub = new THREE.CircleGeometry(r * 0.24, 20).rotateY(out > 0 ? 0 : Math.PI).translate(0, 0, out * (w / 2 + 0.03));
    add(xf(hub, x, y, z, turn), 'dark', e);
  };
  /**
   * Body of a vehicle, w wide: its side view as an outline [forward, up] from the front end of its lower edge over the roof to the rear end,
   * with an arch over each wheel at `at`, and the wheels. Only drawn.
   */
  const hull = (x, y, z, axis, w, at, r, outline, mat, o = {}) => {
    const s = new THREE.Shape(),
      low = outline[0][1],
      arch = r + 0.08,
      // where the arch meets the lower edge
      a = Math.asin((low - r) / arch);
    s.moveTo(...outline[outline.length - 1]);
    for (const u of at) s.absarc(u, r, arch, Math.PI - a, a, true);
    for (const p of outline.slice(0, -1)) s.lineTo(...p);
    const g = new THREE.ExtrudeGeometry(s, { depth: w - 0.1, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, 0.05 - w / 2);
    g.deleteAttribute('uv');
    add(xf(mergeVertices(toCreasedNormals(g, 0.5)), x, y, z, axis === 'x' ? 0 : -Math.PI / 2), mat, { ...o, ...deco });
    for (const u of at)
      for (const e of [-1, 1]) {
        const v = e * (w / 2 - 0.13);
        wheel(...(axis === 'x' ? [x + u, y + r, z + v] : [x - v, y + r, z + u]), axis, e, r, 0.2, o);
      }
  };
  /** parked car, 4.3 m long, as cover. Rises to 1.45 m. It is solid as two boxes and the slanted cabin between them */
  const car = (x, z, axis, mat, y = 0, o = {}) => {
    const turn = axis === 'x' ? 0 : -Math.PI / 2,
      hidden = { ...o, solid: true, show: false },
      drawn = { ...o, ...deco },
      f = (u, v, y0, l, w, h, m, e) =>
        axis === 'x'
          ? box(x + u, y + y0, z + v, l, h, w, m, { b: 0.08, seg: 1.6, ...drawn, ...e })
          : box(x - v, y + y0, z + u, w, h, l, m, { b: 0.08, seg: 1.6, ...drawn, ...e }),
      put = (g, m, e = drawn) => add(xf(g, x, y, z, turn), m, e),
      BACK = -0.25; // the cabin sits behind the middle
    f(0, 0, 0.28, 4.3, 1.8, 0.6, mat, hidden);
    f(BACK, 0, 1.33, 1.9, 1.28, 0.1, mat, hidden);
    hull(
      x,
      y,
      z,
      axis,
      1.8,
      [-1.35, 1.35],
      0.34,
      [
        [2.04, 0.34],
        [2.1, 0.5],
        [2.08, 0.68],
        [1.98, 0.75],
        [0.95, 0.83],
        [-1.45, 0.83],
        [-2.02, 0.8],
        [-2.1, 0.7],
        [-2.1, 0.45],
        [-2.06, 0.34]
      ],
      mat,
      drawn
    );
    f(0, 0, 0.26, 4, 1.4, 0.45, 'dark', { b: 0, seg: 9 });
    // cabin: windows all around that lean inwards between pillars, under a flat roof
    const c = new THREE.CylinderGeometry(0.5, Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed();
    c.deleteAttribute('uv');
    c.scale(2.5, 0.48, 1.64).translate(BACK, 1.1, 0);
    c.computeVertexNormals();
    put(c, 'dark', o);
    const pillar = (u0, u1, w) => {
      for (const e of [-1, 1]) {
        const p = V(BACK + u0, 0.84, e * 0.8),
          q = V(BACK + u1, 1.36, e * 0.57),
          n = V().subVectors(q, p),
          k = new THREE.BoxGeometry(w, n.length(), 0.07);
        k.deleteAttribute('uv');
        k.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n.clone().normalize())).translate(...p.addScaledVector(n, 0.5));
        put(k, mat);
      }
    };
    pillar(1.22, 0.84, 0.08);
    pillar(-0.12, -0.08, 0.1);
    pillar(-1.2, -0.82, 0.16);
    f(BACK, 0, 1.33, 1.82, 1.24, 0.09, mat, { b: 0.035 });
    for (const e of [-1, 1]) {
      // doors, their handles and the mirrors
      for (const u of [0.86, -0.36, -1.12]) f(u, e * 0.898, u < -1 ? 0.7 : 0.36, 0.014, 0.012, u < -1 ? 0.13 : 0.46, 'dark', { b: 0, seg: 9 });
      for (const u of [-0.2, -0.98]) f(u, e * 0.905, 0.69, 0.16, 0.03, 0.03, 'copper', { b: 0, seg: 9 });
      f(0.78, e * 0.93, 0.86, 0.12, 0.2, 0.13, mat, { b: 0.03, seg: 9 });
      // bumper, grille or number plate, lamps
      f(e * 2.1, 0, 0.33, 0.14, 1.78, 0.17, 'dark', { b: 0.04, seg: 4 });
      f(e * 2.12, 0, 0.56, 0.05, e > 0 ? 0.86 : 0.5, 0.12, e > 0 ? 'dark' : 'trim', { b: 0.015, seg: 9 });
      for (const w of [-0.65, 0.65]) f(e > 0 ? 2.115 : -2.14, w, 0.545, 0.07, 0.36, 0.14, e > 0 ? 'trim' : 'accent', { b: 0.025, seg: 9 });
    }
  };
  /** solid with straight sides over any outline [[x, z], ...] */
  const prism = (pts, y0, y1, mat, o = {}) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))),
      g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
    add(xf(g, 0, y0, 0, 0, -Math.PI / 2), mat, o);
  };
  /** half ring on two posts, scenery with collision */
  const arch = (x, z, r, ry, y = 0, post = 5.5, th = 0.42, o = {}) => {
    const g = new THREE.TorusGeometry(r, th, 6, 22, Math.PI);
    g.scale(1, 1, 1.4);
    add(xf(g, x, y + post, z, ry), o.mat || 'stone', o);
    for (const s of [-1, 1])
      box(x + Math.cos(ry) * r * s, y, z - Math.sin(ry) * r * s, th * 2.3, post + 0.1, th * 2.9, o.mat || 'stone', { b: 0.1, ...o, ry });
    const k = new THREE.TorusGeometry(r - th - 0.05, 0.05, 5, 30, Math.PI);
    add(xf(k, x, y + post, z, ry), 'glow', { ...o, ...deco });
  };
  const dome = (x, y, z, r, mat = 'copper', o = {}) => {
    const g = new THREE.SphereGeometry(r, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2);
    g.deleteAttribute('uv');
    add(xf(g, x, y, z), mat, o);
    cyl(x, y + r - 0.1, z, 0.09, 0.03, r * 0.55, 12, 'trim', { ...o, ...deco });
  };
  /** irregular floating rock with a flat top */
  const rk = rng(seed);
  const rock = (x, y, z, sx, sy, sz) => {
    let g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position,
      o = [rk() * 9, rk() * 9, rk() * 9];
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i),
        n =
          Math.sin(v.x * 5 + o[0]) * Math.sin(v.y * 4 + o[1]) * Math.sin(v.z * 5 + o[2]) * 0.24 +
          Math.sin(v.x * 11 + o[1]) * Math.sin(v.z * 12 + o[0]) * 0.1,
        low = v.y < 0 ? 1 + 0.45 * v.y : 1;
      v.multiplyScalar(1 + n);
      if (v.y > 0.25) v.y = 0.25;
      p.setXYZ(i, x + v.x * sx * low, y + v.y * sy, z + v.z * sz * low);
    }
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    if (facets) g.computeVertexNormals();
    g = mergeVertices(g);
    g.computeVertexNormals();
    add(g, 'rock', { sym: false, solid: false });
  };
  /** water to wade through: a bed `deep` metres below the ground, which has to be left out there, with banks to walk out on every side in `banks` */
  const pool = (x0, x1, z0, z1, { mat = 'rock', deep = 0.55, bank = 1.2, banks = ['x0', 'x1', 'z0', 'z1'], ...o } = {}) => {
    const x = (x0 + x1) / 2,
      z = (z0 + z1) / 2,
      up = (...a) => ramp(...a, mat, { smooth: true, ...o });
    box(x, -deep - 1, z, x1 - x0, 1, z1 - z0, mat, { b: 0.005, seg: 1.3, ...o });
    if (banks.includes('x0')) up(x0 + bank, z, -deep, x0, z, 0, z1 - z0);
    if (banks.includes('x1')) up(x1 - bank, z, -deep, x1, z, 0, z1 - z0);
    if (banks.includes('z0')) up(x, z0 + bank, -deep, x, z0, 0, x1 - x0);
    if (banks.includes('z1')) up(x, z1 - bank, -deep, x, z1, 0, x1 - x0);
    water(x0, x1, z0, z1, -0.08, o);
  };
  /** shipping container, 7 x 3 x 2.9 m. open: hollow with both ends open, so it works as a tunnel */
  const container = (x, z, axis, { y = 0, mat = 'paint', open = false, len = 7, ...o } = {}) => {
    const W = 3,
      H = 2.9,
      along = (a, b, y0, l, w, h, m, e) =>
        axis === 'x' ? box(x + a, y0, z + b, l, h, w, m, { ...o, ...e }) : box(x + b, y0, z + a, w, h, l, m, { ...o, ...e });
    if (open) {
      for (const s of [-1, 1]) along(0, s * (W / 2 - 0.07), y, len, 0.14, H - 0.1, mat, { b: 0.02, seg: 1 });
      along(0, 0, y + H - 0.16, len, W, 0.16, mat, { b: 0.02, seg: 1 });
    } else along(0, 0, y, len, W, H, mat, { b: 0.04, seg: 1.2 });
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) along(e * (len / 2 - 0.08), s * (W / 2 - 0.06), y - 0.01, 0.26, 0.22, H + 0.03, 'dark', { b: 0.02, seg: 3, ...deco });
      // castings on all eight corners, which take the hooks
      for (const e of [-1, 1])
        for (const h of [-0.03, H - 0.19])
          along(e * (len / 2 - 0.13), s * (W / 2 - 0.11), y + h, 0.36, 0.32, 0.24, 'dark', { b: 0.03, seg: 3, ...deco });
      for (const h of [-0.02, H - 0.15]) along(0, s * (W / 2 - 0.04), y + h, len + 0.02, 0.16, 0.17, 'dark', { b: 0.02, seg: 3, ...deco });
    }
    if (!open)
      for (const e of [-1, 1])
        for (const s of [-0.5, 0.5]) along(e * (len / 2 + 0.03), s, y + 0.2, 0.05, 0.06, H - 0.4, 'dark', { b: 0.01, seg: 3, ...deco });
  };
  /** low concrete barrier */
  const barrier = (x, z, axis, len = 2.6, h = 1.05, y = 0, o = {}) => {
    const f = (l, w, y0, hh) =>
      axis === 'x' ? box(x, y0, z, l, hh, w, 'stone', { b: 0.06, seg: 0.8, ...o }) : box(x, y0, z, w, hh, l, 'stone', { b: 0.06, seg: 0.8, ...o });
    f(len, 0.7, y, 0.4);
    f(len - 0.04, 0.4, y + 0.34, h - 0.34);
  };
  /** railing with posts, solid as one thin panel. cap: material of the handrail */
  const railing = (axis, at, a, b, y, { cap = 'copper', ...o } = {}) => {
    const c = (a + b) / 2,
      L = b - a,
      f = (p, y0, l, hh, t, m, e) =>
        axis === 'x' ? box(p, y0, at, l, hh, t, m, { b: 0.02, seg: 3, ...o, ...e }) : box(at, y0, p, t, hh, l, m, { b: 0.02, seg: 3, ...o, ...e });
    f(c, y + 0.95, L, 0.09, 0.12, cap);
    f(c, y + 0.12, L, 0.62, 0.05, 'copper');
    for (let i = 0, n = Math.max(1, Math.round(L / 2)); i <= n; i++) f(a + (L * i) / n, y, 0.09, 0.98, 0.09, 'copper', deco);
  };
  /** painted on a floor or a wall: a thin block between two corners that nobody bumps into */
  const paint = (x0, x1, y0, y1, z0, z1, mat = 'accent', o = {}) => mass(x0, x1, z0, z1, y0, y1, mat, { b: 0.005, seg: 2.4, ...o, ...deco });
  /** slanted stripe on a wall that runs along `axis` at `at`: from u at the bottom to u + lean at the top */
  const slash = (axis, at, u, w, lean, y0, y1, mat = 'accent', o = {}) => {
    const h = y1 - y0,
      k = w / 2,
      flip = axis === 'x' ? 1 : -1,
      s = new THREE.Shape(
        [
          [-k, 0],
          [k, 0],
          [lean + k, h],
          [lean - k, h]
        ].map(([p, q]) => new THREE.Vector2(p * flip, q))
      ),
      g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }).translate(0, 0, -0.02);
    add(axis === 'x' ? xf(g, u, y0, at) : xf(g, at, y0, u, Math.PI / 2), mat, { ...o, ...deco });
  };
  /** flat lamp on a wall that runs along `axis`; `out` is the side it hangs on, 1 or -1 */
  const sconce = (axis, at, u, y, out, w = 1.2, o = {}) => {
    const f = (d, y0, l, h, t, mat) =>
      axis === 'x'
        ? box(u, y0, at + out * d, l, h, t, mat, { b: 0.02, seg: 3, ...o, ...deco })
        : box(at + out * d, y0, u, t, h, l, mat, { b: 0.02, seg: 3, ...o, ...deco });
    f(0.13, y + 0.08, w + 0.12, 0.1, 0.3, 'dark');
    f(0.14, y, w, 0.09, 0.2, 'lamp');
  };
  /** `fine`: how round it is; small ones look the same with 1 as with 3 and take a tenth of the light data */
  const blob = (x, y, z, sx, sy, sz, mat, amp = 0.3, { fine = 3, ...o } = {}) => {
    const g = ball(fine),
      p = g.attributes.position,
      q = [rk() * 9, rk() * 9, rk() * 9];
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i),
        n =
          Math.sin(v.x * 6 + q[0]) * Math.sin(v.y * 6 + q[1]) * Math.sin(v.z * 6 + q[2]) * amp +
          Math.sin(v.x * 10 + q[1]) * Math.sin(v.y * 9 + q[2]) * Math.sin(v.z * 9 + q[0]) * amp * 0.35;
      v.multiplyScalar(1 + n);
      p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.computeVertexNormals();
    add(xf(g, x, y, z), mat, { ...deco, ...o });
  };
  /** tree with a solid trunk and root flare, its crown stays above head height and lets shots through. mat: of the crown, y: of the ground */
  const tree = (x, z, h = 10, r = 1.1, crown = 4.6, { mat = 'leaf', y = 0, ...o } = {}) => {
    cyl(x, y - 0.3, z, r * 1.15, r * 0.75, h, 9, o.trunk || 'wood', o);
    cyl(x, y - 0.3, z, r * 1.75, r * 0.95, 1.5, 9, o.trunk || 'wood', o);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + x,
        d = crown * 0.55;
      blob(x + Math.cos(a) * d, y + h + (i % 2) * 1.3, z + Math.sin(a) * d, crown * 0.72, crown * 0.42, crown * 0.72, mat, 0.3, o);
    }
    blob(x, y + h + 2.4, z, crown * 0.8, crown * 0.5, crown * 0.8, mat, 0.3, o);
  };
  /** `mat` for maps where `leaf` is something else */
  const bush = (x, y, z, r, { mat = 'leaf', ...o } = {}) => blob(x, y + r * 0.35, z, r, r * 0.75, r, mat, 0.35, o);
  /** palm with a slim, slightly bent trunk and a crown of fronds */
  const palm = (x, y, z, h, { mat = 'leaf', trunk = 'wood', ...o } = {}) => {
    const lean = rk() * 6.28,
      at = t => [x + Math.cos(lean) * t * t * h * 0.12, y + t * h, z + Math.sin(lean) * t * t * h * 0.12],
      n = 5;
    for (let i = 0; i < n; i++) {
      const [a, b] = [V(...at(i / n)), V(...at((i + 1) / n))],
        g = new THREE.CylinderGeometry(0.17 - i * 0.015, 0.24 - i * 0.02, a.distanceTo(b) + 0.08, 8);
      g.deleteAttribute('uv');
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()));
      add(g.translate(...a.lerp(b, 0.5).toArray()), trunk, o);
    }
    const [cx, cy, cz] = at(1),
      pos = [],
      idx = [];
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4 + rk() * 0.4,
        L = h * (0.32 + rk() * 0.1),
        up = k % 3 ? 0.5 : 0.95,
        first = pos.length / 3;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6,
          w = 0.36 * Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.88)),
          r = L * t * (1 - 0.18 * t);
        // two halves that hang down from the rib
        for (const s of [-1, 0, 1])
          pos.push(
            cx + Math.cos(a) * r - Math.sin(a) * s * w,
            cy + L * (up * t - 1.15 * t * t) - Math.abs(s) * w * 0.5,
            cz + Math.sin(a) * r + Math.cos(a) * s * w
          );
        if (i)
          for (const s of [0, 1]) {
            const q = first + i * 3 + s;
            idx.push(q - 3, q, q + 1, q - 3, q + 1, q - 2, q - 3, q + 1, q, q - 3, q - 2, q + 1);
          }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // every face looks up, or the undersides would be black
    g.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        pos.map((_, i) => [0, 1, 0][i % 3]),
        3
      )
    );
    g.setIndex(idx);
    add(g, mat, { ...o, ...deco });
  };
  /** fir with snow on its branches */
  const fir = (x, y, z, h, { mat = 'leaf', snow = 'rock', ...o } = {}) => {
    const e = { ...o, ...deco };
    cyl(x, y, z, h * 0.035, h * 0.02, h * 0.4, 7, 'wood', e);
    for (let i = 0; i < 5; i++) {
      const r = h * (0.23 - i * 0.042),
        at = y + h * (0.16 + i * 0.165),
        ry = i * 1.3 + x;
      cyl(x, at, z, r, r * 0.12, h * 0.27, 9, mat, { ...e, ry });
      cyl(x, at + h * 0.05, z, r * 0.84, r * 0.1, h * 0.225, 7, snow, { ...e, ry });
    }
  };
  /** spruce without snow: rings of branches in one light piece, for whole woods of them. Its trunk is solid, the branches begin above the head */
  const spruce = (x, y, z, h, { mat = 'leaf', trunk = 'wood', foot = 0.22, ...o } = {}) => {
    const pos = [],
      idx = [],
      turn = rk() * 6.28,
      n = 9;
    if (trunk) cyl(x, y - 0.3, z, h * 0.035, h * 0.018, h * 0.5, 7, trunk, o);
    for (let i = 0; i < 5; i++) {
      const t = i / 5,
        r = h * 0.26 * (1 - t * 0.82),
        at = y + h * (foot + t * (0.92 - foot)),
        first = pos.length / 3;
      pos.push(x, at + h * 0.2 * (1 - t * 0.35), z);
      for (let k = 0; k < n * 2; k++) {
        const a = turn + i * 0.6 + (k * Math.PI) / n,
          q = r * (k % 2 ? 0.62 : 0.94 + rk() * 0.2);
        pos.push(x + Math.cos(a) * q, at - (k % 2 ? 0 : h * 0.035), z + Math.sin(a) * q);
      }
      for (let k = 0; k < n * 2; k++) {
        const [a, b] = [first + 1 + k, first + 1 + ((k + 1) % (n * 2))];
        idx.push(first, b, a);
      }
      // seen from below as well
      pos.push(x, at + h * 0.03, z);
      for (let k = 0; k < n * 2; k++) idx.push(first + n * 2 + 1, first + 1 + k, first + 1 + ((k + 1) % (n * 2)));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, mat, { ...o, ...deco });
  };
  /** pitched roof on the walls between two corners, the ridge along `axis` and `rise` above y. over: how far it reaches past the walls at the sides, ends: past the gables */
  const gable = (
    x0,
    x1,
    z0,
    z1,
    y,
    rise,
    { axis = 'x', over = 0.7, ends = over, th = 0.22, mat = 'facade', end = 'wood', cap = 'copper', ...o } = {}
  ) => {
    const ax = axis === 'x',
      [s0, s1, l0, l1] = ax ? [z0, z1, x0, x1] : [x0, x1, z0, z1],
      [half, mid, L, c] = [(s1 - s0) / 2, (s0 + s1) / 2, l1 - l0 + ends * 2, (l0 + l1) / 2],
      a = Math.atan(rise / half),
      wide = (half + over) / Math.cos(a),
      top = y + rise + th / Math.cos(a);
    for (const s of [-1, 1]) {
      const u = mid + (s * (half + over)) / 2,
        h = y + rise - ((half + over) / 2) * Math.tan(a) + (th / 2) * (1 / Math.cos(a) - 1);
      if (ax) box(c, h, u, L, th, wide, mat, { b: 0.03, seg: 1.3, ...o, rx: s * a });
      else box(u, h, c, wide, th, L, mat, { b: 0.03, seg: 1.3, ...o, rz: -s * a });
    }
    if (ax) box(c, top - 0.12, mid, L + 0.04, 0.2, 0.34, cap, { ...o, ...deco, b: 0.04, seg: 2 });
    else box(mid, top - 0.12, c, 0.34, 0.2, L + 0.04, cap, { ...o, ...deco, b: 0.04, seg: 2 });
    if (!end) return;
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]), {
      depth: 0.24,
      bevelEnabled: false
    }).translate(0, 0, -0.12);
    for (const l of [l0 + 0.12, l1 - 0.12]) add(ax ? xf(g.clone(), l, y, mid, Math.PI / 2) : xf(g.clone(), mid, y, l), end, o);
  };
  /**
   * Steep rock all around a map, whose foot follows a rectangle with round corners: nobody gets up there. profile: [metres outwards, height] from
   * the foot to the top, no part of it may be flatter than 55 degrees as far as somebody can jump
   */
  const bluff = (X, Z, r, profile, { step = 1.7, rough = 0.45, mat = 'rock', gaps } = {}) => {
    const path = [],
      side = (x0, z0, x1, z1, nx, nz) => {
        const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
        for (let i = 0; i < n; i++) path.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, nx, nz]);
      },
      corner = (x, z, from) => {
        const n = Math.max(2, Math.round((r * Math.PI) / 2 / step));
        for (let i = 0; i < n; i++) {
          const a = from + ((Math.PI / 2) * i) / n;
          path.push([x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
        }
      };
    side(X, -Z + r, X, Z - r, 1, 0);
    corner(X - r, Z - r, 0);
    side(X - r, Z, -X + r, Z, 0, 1);
    corner(-X + r, Z - r, Math.PI / 2);
    side(-X, Z - r, -X, -Z + r, -1, 0);
    corner(-X + r, -Z + r, Math.PI);
    side(-X + r, -Z, X - r, -Z, 0, -1);
    corner(X - r, -Z + r, Math.PI * 1.5);
    const pos = [],
      idx = [],
      n = path.length,
      m = profile.length;
    path.forEach(([x, z, nx, nz], i) => {
      const wave = (k, f) => Math.sin(i * f + k * 2.1 + seed) * 0.6 + Math.sin(i * f * 2.7 + k * 4.3) * 0.4;
      profile.forEach(([out, y], k) => {
        const d = out + (k ? (0.5 + 0.5 * wave(k, 0.9)) * rough + (0.5 + 0.5 * wave(0, 0.31)) * rough * 1.6 : 0),
          h = y * (gaps?.(x, z) ?? 1) + (k > 1 ? wave(k + 3, 0.55) * Math.min(0.5, y * 0.05) * (k === m - 1 ? 3 : 1) : 0);
        pos.push(x + nx * d, h, z + nz * d);
      });
    });
    for (let i = 0; i < n; i++)
      for (let k = 0; k < m - 1; k++) {
        const [a, b] = [i * m + k, ((i + 1) % n) * m + k];
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, mat, { sym: false });
  };
  /** rope between two points that hangs through by `sag`; hang(x, y, z, i, yaw) is called for `n` things along it */
  const rope = (a, b, sag, { n = 0, hang, mat = 'dark', r = 0.02, ...o } = {}) => {
    const mid = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2),
      line = new THREE.QuadraticBezierCurve3(V(...a), mid, V(...b)),
      g = new THREE.TubeGeometry(line, 10, r, 4);
    g.deleteAttribute('uv');
    add(g, mat, { ...o, ...deco });
    for (let i = 0; i < n; i++) {
      const p = line.getPoint((i + 0.5) / n);
      hang(p.x, p.y, p.z, i, -Math.atan2(b[2] - a[2], b[0] - a[0]));
    }
  };
  /** rope with little flags in turn in the materials `mats` */
  const bunting = (a, b, sag, n, mats, o = {}) =>
    rope(a, b, sag, {
      ...o,
      n,
      hang: (x, y, z, i, ry) => box(x, y - 0.42, z, 0.34, 0.42, 0.02, mats[i % mats.length], { ...o, ...deco, b: 0, seg: 2, ry })
    });
  /** creeper that hangs `drop` metres down a wall from x, y, z; nx, nz point away from that wall */
  const creeper = (x, y, z, nx, nz, drop, { mat = 'leaf', ...o } = {}) => {
    const pos = [],
      nor = [],
      out = V(nx, 0, nz),
      side = V(nz, 0, -nx),
      r = (a, b) => a + (b - a) * rk();
    for (let i = 0, n = Math.round(70 + drop * 70); i < n; i++) {
      // a third lies in a mound on top, the rest gets sparser towards the tip
      const top = i % 3 === 0,
        d = top ? 0 : rk() ** 1.5 * drop,
        wide = 0.75 * (1 - (0.75 * d) / drop),
        c = V(x, y - d + (top ? r(0, 0.3) : 0), z)
          .addScaledVector(side, r(-wide, wide) + Math.sin(d * 2.3 + x) * 0.15)
          .addScaledVector(out, top ? r(-0.6, 0.2) : r(0.02, 0.22)),
        n1 = V(r(-1, 1), r(-0.2, 1), r(-1, 1)).addScaledVector(out, 1).normalize(),
        u = V(r(-0.7, 0.7), -1, r(-0.7, 0.7)).cross(n1).normalize(),
        v = V().crossVectors(n1, u),
        l = r(0.12, 0.2),
        at = (p, q) =>
          c
            .clone()
            .addScaledVector(u, p * l)
            .addScaledVector(v, q * l),
        [a, b, e, f] = [at(0, -1), at(0.62, 0), at(0, 1), at(-0.62, 0)];
      for (const k of [a, b, e, a, e, f, a, e, b, a, f, e]) {
        pos.push(k.x, k.y, k.z);
        nor.push(n1.x, n1.y, n1.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    add(mergeVertices(g), mat, { ...o, ...deco });
  };
  return {
    flat,
    mass,
    cover,
    crate,
    pillar,
    panel,
    wall,
    facade,
    bars,
    car,
    hull,
    wheel,
    prism,
    arch,
    dome,
    rock,
    pool,
    container,
    barrier,
    railing,
    paint,
    slash,
    sconce,
    blob,
    tree,
    bush,
    creeper,
    palm,
    fir,
    spruce,
    gable,
    bluff,
    rope,
    bunting
  };
};
/** [x, y, z, yaw, team] -> spawn entries; mirrored copies go to the other team */
export const spawns = (list, mirror) =>
  (mirror ? list.flatMap(s => [s, [-s[0], s[1], -s[2], s[3] + Math.PI, 1 - (s[4] ?? 0)]]) : list).map(s => ({
    p: V(s[0], s[1] + 0.05, s[2]),
    yaw: s[3],
    team: s[4] ?? 0
  }));
/** yaw that looks from x/z towards tx/tz (yaw 0 looks down -z) */
export const face = (x, z, tx = 0, tz = 0) => Math.atan2(-(tx - x), -(tz - z));
