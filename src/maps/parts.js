// Building blocks shared by the maps. Everything is made from the kit, so light bake and collision work as usual.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rng } from '../util.js';
/** seed and facets only change the shape of rocks and leaves */
export const parts = (kit, { seed = 11, facets = false } = {}) => {
  const { box, cyl, add, xf } = kit,
    deco = { solid: false };
  /** waist-high cover with a metal cap, h is the total height */
  const cover = (x, z, w, d, h = 1.15, y = 0, o = {}) => {
    box(x, y, z, w, h - 0.1, d, o.mat || 'stone', { b: 0.07, seg: 0.6, ...o });
    box(x, y + h - 0.12, z, w + 0.1, 0.12, d + 0.1, o.cap || 'copper', { b: 0.03, seg: 0.8, ...o });
  };
  /** square pillar with foot and head */
  const pillar = (x, z, y, h, w = 0.9, o = {}) => {
    box(x, y, z, w, h, w, o.mat || 'stone', { b: 0.09, seg: 0.7, ...o });
    box(x, y - 0.02, z, w + 0.35, 0.32, w + 0.35, 'dark', { b: 0.05, seg: 1, ...o, ...deco });
    box(x, y + h - 0.34, z, w + 0.3, 0.26, w + 0.3, 'copper', { b: 0.05, seg: 1, ...o, ...deco });
  };
  /** straight wall along x or z with openings: doors = [[from, to, height]] in world coordinates of the running axis */
  const wall = (axis, at, a, b, y, h, t, doors = [], o = {}) => {
    const seg = (p, q, y0, hh) => {
      if (q - p < 0.02 || hh < 0.02) return;
      const c = (p + q) / 2,
        L = q - p;
      axis === 'x'
        ? box(c, y0, at, L, hh, t, o.mat || 'stone', { b: 0.05, seg: 0.8, ...o })
        : box(at, y0, c, t, hh, L, o.mat || 'stone', { b: 0.05, seg: 0.8, ...o });
    };
    let p = a;
    for (const [d0, d1, dh] of [...doors].sort((m, n) => m[0] - n[0])) {
      seg(p, d0, y, h);
      seg(d0, d1, y + dh, h - dh);
      for (const e of [d0 - 0.07, d1 + 0.07])
        axis === 'x'
          ? box(e, y, at, 0.22, dh + 0.12, t + 0.14, 'copper', { b: 0.03, seg: 1, ...o, ...deco })
          : box(at, y, e, t + 0.14, dh + 0.12, 0.22, 'copper', { b: 0.03, seg: 1, ...o, ...deco });
      const c = (d0 + d1) / 2,
        L = d1 - d0 + 0.44;
      axis === 'x'
        ? box(c, y + dh - 0.05, at, L, 0.24, t + 0.18, 'copper', { b: 0.03, seg: 1, ...o, ...deco })
        : box(at, y + dh - 0.05, c, t + 0.18, 0.24, L, 'copper', { b: 0.03, seg: 1, ...o, ...deco });
      p = d1;
    }
    seg(p, b, y, h);
  };
  /** straight wall with doors and windows: holes = [[from, to, bottom, top]], heights above y. Frames in the `frame` material. */
  const facade = (axis, at, a, b, y, h, t, holes = [], { mat = 'stone', frame = 'trim', ...o } = {}) => {
    const put = (p, q, y0, y1, th, m, e) => {
      if (q - p < 0.02 || y1 - y0 < 0.02) return;
      const c = (p + q) / 2;
      axis === 'x'
        ? box(c, y + y0, at, q - p, y1 - y0, th, m, { b: 0.03, ...o, ...e })
        : box(at, y + y0, c, th, y1 - y0, q - p, m, { b: 0.03, ...o, ...e });
    };
    const f = { ...deco, b: 0.01, seg: 3 };
    let p = a;
    for (const [l, r, lo, hi] of [...holes].sort((m, n) => m[0] - n[0])) {
      put(p, l, 0, h, t, mat);
      put(l, r, 0, lo, t, mat);
      put(l, r, hi, h, t, mat);
      for (const s of [l + 0.03, r - 0.03]) put(s - 0.07, s + 0.07, lo, hi, t + 0.1, frame, f);
      put(l - 0.08, r + 0.08, hi - 0.05, hi + 0.1, t + 0.14, frame, f);
      if (lo) put(l - 0.08, r + 0.08, lo - 0.08, lo + 0.04, t + 0.2, frame, f);
      p = r;
    }
    put(p, b, 0, h, t, mat);
  };
  /** parked car, 4.3 m long, as cover. Rises to 1.45 m */
  const car = (x, z, axis, mat, y = 0, o = {}) => {
    const f = (u, v, y0, l, w, h, m, e) =>
      axis === 'x'
        ? box(x + u, y + y0, z + v, l, h, w, m, { b: 0.08, seg: 1.6, ...o, ...e })
        : box(x + v, y + y0, z + u, w, h, l, m, { b: 0.08, seg: 1.6, ...o, ...e });
    f(0, 0, 0.28, 4.3, 1.8, 0.6, mat);
    f(-0.25, 0, 0.86, 2.3, 1.62, 0.5, 'dark', { b: 0.16 });
    f(-0.25, 0, 1.34, 1.9, 1.5, 0.12, mat);
    for (const s of [-1, 1]) {
      f(s * 2.12, 0, 0.32, 0.14, 1.84, 0.2, 'copper', { ...deco, b: 0.03, seg: 4 });
      for (const w of [-0.62, 0.62]) f(s * 2.14, w, 0.6, 0.06, 0.34, 0.16, 'glow', { ...deco, b: 0.02, seg: 4 });
      for (const w of [-1, 1])
        cyl(...(axis === 'x' ? [x + s * 1.35, y + 0.23, z + w * 0.8] : [x + w * 0.8, y + 0.23, z + s * 1.35]), 0.34, 0.34, 0.22, 14, 'dark', {
          ...o,
          ...deco,
          ...(axis === 'x' ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 })
        });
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
      for (const h of [-0.02, H - 0.15]) along(0, s * (W / 2 - 0.04), y + h, len + 0.02, 0.16, 0.17, 'dark', { b: 0.02, seg: 3, ...deco });
    }
    if (!open)
      for (const e of [-1, 1])
        for (const s of [-0.5, 0.5]) along(e * (len / 2 + 0.03), s, y + 0.2, 0.05, 0.06, H - 0.4, 'trim', { b: 0.01, seg: 3, ...deco });
  };
  /** low concrete barrier */
  const barrier = (x, z, axis, len = 2.6, h = 1.05, y = 0, o = {}) => {
    const f = (l, w, y0, hh) =>
      axis === 'x' ? box(x, y0, z, l, hh, w, 'stone', { b: 0.06, seg: 0.8, ...o }) : box(x, y0, z, w, hh, l, 'stone', { b: 0.06, seg: 0.8, ...o });
    f(len, 0.7, y, 0.4);
    f(len - 0.04, 0.4, y + 0.34, h - 0.34);
  };
  /** railing with posts, solid as one thin panel */
  const railing = (axis, at, a, b, y, o = {}) => {
    const c = (a + b) / 2,
      L = b - a,
      f = (p, y0, l, hh, t, e) =>
        axis === 'x'
          ? box(p, y0, at, l, hh, t, 'copper', { b: 0.02, seg: 3, ...o, ...e })
          : box(at, y0, p, t, hh, l, 'copper', { b: 0.02, seg: 3, ...o, ...e });
    f(c, y + 0.95, L, 0.09, 0.12, {});
    f(c, y + 0.12, L, 0.62, 0.05, {});
    for (let i = 0, n = Math.max(1, Math.round(L / 2)); i <= n; i++) f(a + (L * i) / n, y, 0.09, 0.98, 0.09, deco);
  };
  const blob = (x, y, z, sx, sy, sz, mat, amp = 0.3, o = {}) => {
    let g = new THREE.IcosahedronGeometry(1, 3);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g);
    const p = g.attributes.position,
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
  /** jungle tree: solid trunk with root flare, crown stays above head height and lets shots through */
  const tree = (x, z, h = 10, r = 1.1, crown = 4.6, o = {}) => {
    cyl(x, -0.3, z, r * 1.15, r * 0.75, h, 9, o.trunk || 'wood', o);
    cyl(x, -0.3, z, r * 1.75, r * 0.95, 1.5, 9, o.trunk || 'wood', o);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + x,
        d = crown * 0.55;
      blob(x + Math.cos(a) * d, h + (i % 2) * 1.3, z + Math.sin(a) * d, crown * 0.72, crown * 0.42, crown * 0.72, 'leaf', 0.3, o);
    }
    blob(x, h + 2.4, z, crown * 0.8, crown * 0.5, crown * 0.8, 'leaf', 0.3, o);
  };
  const bush = (x, y, z, r, o = {}) => blob(x, y + r * 0.35, z, r, r * 0.75, r, 'leaf', 0.35, o);
  return { cover, pillar, wall, facade, car, prism, arch, dome, rock, container, barrier, railing, blob, tree, bush };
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
