// Shared toolkit for map modules: pure geometry, no DOM, so the light bake can run in Node.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rng } from './util.js';
import { launchVel } from './physics.js';

export const MATS = ['stone', 'floor', 'copper', 'dark', 'rock', 'glow', 'cloth', 'trim'];
export const ALBEDO = {
  stone: [0.62, 0.53, 0.43],
  floor: [0.5, 0.43, 0.36],
  copper: [0.16, 0.36, 0.33],
  dark: [0.13, 0.13, 0.15],
  rock: [0.33, 0.27, 0.24],
  glow: [0.9, 0.5, 0.2],
  cloth: [0.7, 0.16, 0.08],
  trim: [0.5, 0.34, 0.17]
};
export const PAL = {
  stone: [
    [0.7, 0.58, 0.45],
    [0.52, 0.47, 0.42]
  ],
  floor: [
    [0.56, 0.47, 0.38],
    [0.4, 0.39, 0.37]
  ],
  copper: [
    [0.62, 0.3, 0.17],
    [0.2, 0.44, 0.4]
  ],
  dark: [
    [0.16, 0.155, 0.17],
    [0.12, 0.14, 0.16]
  ],
  rock: [
    [0.42, 0.32, 0.27],
    [0.27, 0.25, 0.25]
  ],
  trim: [
    [0.86, 0.56, 0.25],
    [0.7, 0.42, 0.2]
  ],
  cloth: [
    [0.72, 0.16, 0.06],
    [0.55, 0.12, 0.06]
  ]
};
/** Light and colour of a map; a map's theme only needs to name what differs. */
export const THEME = {
  sun: [0.62, 0.4, 0.36],
  sunCol: [3.5, 2.05, 1.15],
  sky: {
    horizon: [0.98, 0.5, 0.28],
    mid: [0.4, 0.43, 0.5],
    zenith: [0.05, 0.135, 0.23],
    ground: [0.4, 0.29, 0.32],
    glow: [1.05, 0.4, 0.2],
    halo: [1.4, 0.6, 0.25],
    cloudLo: [0.62, 0.36, 0.36],
    cloudHi: [1.5, 0.78, 0.42],
    planet: 1,
    stars: 1
  },
  sea: { lo: [0.3, 0.24, 0.33], hi: [1.05, 0.56, 0.38] },
  fog: { col: [0.8, 0.46, 0.32], density: 0.0042 },
  glowCol: [5.2, 2.0, 0.62],
  bannerCol: [0.72, 0.13, 0.05],
  far: [0.254, 0.159, 0.122],
  ember: [2.4, 1, 0.35],
  pal: {},
  albedo: {}
};
export const themeOf = d => {
  const t = d.theme || {};
  return {
    ...THEME,
    ...t,
    sky: { ...THEME.sky, ...t.sky },
    sea: { ...THEME.sea, ...t.sea },
    fog: { ...THEME.fog, ...t.fog },
    pal: { ...PAL, ...t.pal },
    albedo: { ...ALBEDO, ...t.albedo }
  };
};
/** Cheap version of the sky shader for the bake. */
export function skyColor(T, sun, d) {
  const S = T.sky,
    y = d.y,
    t = Math.max(y, 0),
    s = Math.max(d.dot(sun), 0),
    a = Math.min(t / 0.28, 1),
    b = Math.min(Math.max((t - 0.2) / 0.7, 0), 1),
    g = Math.pow(s, 6) * 0.4,
    k = Math.min(Math.max(-y, 0) / 0.5, 1);
  return [0, 1, 2].map(i => {
    const q = S.horizon[i] + (S.mid[i] - S.horizon[i]) * a,
      u = q + (S.zenith[i] * 1.2 - q) * b;
    return (y < 0 ? S.horizon[i] + (S.ground[i] - S.horizon[i]) * k : u) + S.halo[i] * g;
  });
}

/** Box with chamfered edges whose faces are subdivided for the vertex-light bake. */
function chamferBox(w, h, d, b, seg) {
  const pos = [],
    nor = [],
    idx = [],
    H = [w / 2, h / 2, d / 2];
  b = Math.min(b, H[0] * 0.5, H[1] * 0.5, H[2] * 0.5);
  const lines = a => {
    const L = H[a] - b,
      n = Math.max(1, Math.round((2 * L) / seg)),
      r = [];
    for (let i = 0; i <= n; i++) r.push(-L + (2 * L * i) / n);
    return r;
  };
  const LN = [lines(0), lines(1), lines(2)];
  const vert = (p, n) => {
    pos.push(p[0], p[1], p[2]);
    nor.push(n[0], n[1], n[2]);
    return pos.length / 3 - 1;
  };
  const quad = (a, b2, c, e, n) => {
    // orient by normal
    const A = [0, 1, 2].map(i => pos[a * 3 + i]),
      B = [0, 1, 2].map(i => pos[b2 * 3 + i]),
      C = [0, 1, 2].map(i => pos[c * 3 + i]);
    const u = B.map((x, i) => x - A[i]),
      v = C.map((x, i) => x - A[i]);
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const f = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0;
    if (f) idx.push(a, b2, c, a, c, e);
    else idx.push(a, c, b2, a, e, c);
  };
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
      const u = (a + 1) % 3,
        v = (a + 2) % 3,
        n = [0, 0, 0];
      n[a] = s;
      const base = pos.length / 3,
        U = LN[u],
        W = LN[v];
      for (const y of W)
        for (const x of U) {
          const p = [0, 0, 0];
          p[a] = s * H[a];
          p[u] = x;
          p[v] = y;
          vert(p, n);
        }
      for (let j = 0; j < W.length - 1; j++)
        for (let i = 0; i < U.length - 1; i++) {
          const q = base + j * U.length + i;
          quad(q, q + 1, q + 1 + U.length, q + U.length, n);
        }
      // edges between +-a and +-u
      for (const s2 of [-1, 1]) {
        const n2 = [0, 0, 0];
        n2[a] = s * Math.SQRT1_2;
        n2[u] = s2 * Math.SQRT1_2;
        const st = pos.length / 3;
        for (const y of W) {
          const p = [0, 0, 0];
          p[a] = s * H[a];
          p[u] = s2 * (H[u] - b);
          p[v] = y;
          vert(p, n2);
          const q = [0, 0, 0];
          q[a] = s * (H[a] - b);
          q[u] = s2 * H[u];
          q[v] = y;
          vert(q, n2);
        }
        for (let i = 0; i < W.length - 1; i++) quad(st + i * 2, st + i * 2 + 1, st + i * 2 + 3, st + i * 2 + 2, n2);
      }
    }
  const k = 1 / Math.sqrt(3);
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        const n = [x * k, y * k, z * k],
          a = vert([x * H[0], y * (H[1] - b), z * (H[2] - b)], n),
          c = vert([x * (H[0] - b), y * H[1], z * (H[2] - b)], n),
          e = vert([x * (H[0] - b), y * (H[1] - b), z * H[2]], n);
        if (x * y * z > 0) idx.push(a, c, e);
        else idx.push(a, e, c);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
/** Wedge rising from z=+d/2 (y=0) to z=-d/2 (y=h). */
function wedge(w, h, d, seg) {
  const pos = [],
    nor = [],
    idx = [],
    nx = Math.max(1, Math.round(w / seg)),
    nz = Math.max(1, Math.round(d / seg));
  const L = Math.hypot(h, d),
    n = [0, d / L, h / L];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      pos.push(-w / 2 + (w * i) / nx, (h * j) / nz, d / 2 - (d * j) / nz);
      nor.push(...n);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const q = j * (nx + 1) + i;
      idx.push(q, q + 1, q + nx + 2, q, q + nx + 2, q + nx + 1);
    }
  for (const s of [-1, 1])
    for (let j = 0; j < nz; j++) {
      const b = pos.length / 3,
        z0 = d / 2 - (d * j) / nz,
        z1 = d / 2 - (d * (j + 1)) / nz,
        y0 = (h * j) / nz,
        y1 = (h * (j + 1)) / nz;
      pos.push((s * w) / 2, 0, z0, (s * w) / 2, 0, z1, (s * w) / 2, y1, z1, (s * w) / 2, y0, z0);
      for (let i = 0; i < 4; i++) nor.push(s, 0, 0);
      if (s > 0) idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      else idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
  const b = pos.length / 3;
  pos.push(-w / 2, 0, -d / 2, w / 2, 0, -d / 2, w / 2, h, -d / 2, -w / 2, h, -d / 2);
  for (let i = 0; i < 4; i++) nor.push(0, 0, -1);
  idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** thickness of a flight of stairs, drawn and solid */
const STEP = 0.75;
/** Sloped slab with the same top as `wedge`: collision for stairs, open underneath so people can walk below. */
function slab(w, h, d, thick) {
  const cut = Math.min(1, thick / h),
    // side profile in (height, z), counter-clockwise when seen from +x
    P = [[0, d / 2], [h, -d / 2], [Math.max(0, h - thick), -d / 2], [0, d / 2 - d * cut]],
    pos = [],
    tri = (a, b, c) => pos.push(...a, ...b, ...c),
    at = (i, s) => [(s * w) / 2, P[i][0], P[i][1]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    if (P[i][0] === P[j][0] && P[i][1] === P[j][1]) continue;
    tri(at(i, -1), at(i, 1), at(j, 1));
    tri(at(i, -1), at(j, 1), at(j, -1));
  }
  for (const s of [-1, 1]) {
    tri(at(0, s), at(1, s), at(2, s));
    tri(at(0, s), at(2, s), at(3, s));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/** Building kit handed to every map module: solids go into the collider, the rest is only drawn. `sym` (default) repeats a piece rotated by 180 degrees. */
export function makeKit() {
  const vis = Object.fromEntries(MATS.map(m => [m, []])),
    col = [];
  const M = new THREE.Matrix4(),
    R = new THREE.Matrix4().makeRotationY(Math.PI);
  const add = (g, mat, { solid = true, collide = null, sym = true, show = true } = {}) => {
    for (let s = 0; s < (sym ? 2 : 1); s++) {
      const f = x => {
        const c = x.clone();
        if (s) c.applyMatrix4(R);
        return c;
      };
      if (show) {
        const c = f(g);
        for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal') c.deleteAttribute(k);
        vis[mat].push(c);
      }
      if (solid) {
        const c = f(collide || g);
        for (const k of Object.keys(c.attributes)) if (k !== 'position') c.deleteAttribute(k);
        const n = c.attributes.position.count;
        c.setAttribute('mat', new THREE.Float32BufferAttribute(new Float32Array(n).fill(MATS.indexOf(mat)), 1));
        col.push(c);
      }
    }
  };
  const xf = (g, x, y, z, ry = 0, rx = 0, rz = 0) =>
    g.applyMatrix4(M.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)));
  /** box by centre x/z and bottom y */
  const box = (x, y, z, w, h, d, mat, o = {}) => {
    const b = o.b ?? 0.05,
      g = xf(chamferBox(w, h, d, b, o.seg ?? 0.9), x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0);
    const c = o.solid === false ? null : xf(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0);
    if (c) {
      c.deleteAttribute('uv');
      c.deleteAttribute('normal');
    }
    add(g, mat, { ...o, collide: c });
  };
  /** ramp: start (low) to end (high) along x or z, with carved steps on a smooth collision slab. Open underneath unless `filled`. */
  const ramp = (x0, z0, y0, x1, z1, y1, w, mat = 'stone', o = {}) => {
    const dx = x1 - x0,
      dz = z1 - z0,
      L = Math.hypot(dx, dz),
      ry = Math.atan2(-dx, -dz),
      h = y1 - y0;
    const c = xf(o.filled || o.smooth ? wedge(w, h, L, 50) : slab(w, h, L, STEP), (x0 + x1) / 2, y0, (z0 + z1) / 2, ry);
    c.deleteAttribute('normal');
    add(c, mat, { ...o, show: false });
    if (o.smooth) {
      add(xf(wedge(w, h, L, 0.8), (x0 + x1) / 2, y0, (z0 + z1) / 2, ry), mat, { ...o, solid: false });
      return;
    }
    const n = Math.round(h / 0.2),
      sh = h / n,
      sd = L / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        top = sh * (i + 0.62),
        hh = Math.min(top, o.filled ? top : STEP);
      box(x0 + dx * t, y0 + top - hh, z0 + dz * t, w, hh, sd + 0.03, mat, { ...o, solid: false, ry, b: 0.022, seg: 0.8 });
    }
    for (const s of [-1, 1]) {
      // stringers
      const a = Math.atan2(h, L),
        len = Math.hypot(h, L),
        px = (-dz / L) * s * (w / 2 + 0.11),
        pz = (dx / L) * s * (w / 2 + 0.11);
      box((x0 + x1) / 2 + px, y0 + h / 2 - 0.32, (z0 + z1) / 2 + pz, 0.22, 0.75, len, 'copper', { ...o, ry, rx: a, b: 0.03 });
    }
  };
  const cyl = (x, y, z, r0, r1, h, n, mat, o = {}) => {
    let g = new THREE.CylinderGeometry(r1, r0, h, n, Math.max(1, Math.round(h / 0.9)), !!o.open);
    if (n < 12) {
      g = g.toNonIndexed();
      g.computeVertexNormals();
      g = mergeVertices((g.deleteAttribute('uv'), g));
    }
    xf(g, x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0);
    add(g, mat, o);
  };
  const glow = (x, y, z, w, h, d, o = {}) => box(x, y, z, w, h, d, 'glow', { solid: false, b: 0.008, seg: 3, ...o });

  // ---------- floating rock
  const rk = rng(7);
  const rockAt = (x, y, z, sx, sy, sz, solid = false) => {
    let g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position,
      o = [rk() * 9, rk() * 9, rk() * 9];
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i);
      const n =
        Math.sin(v.x * 5 + o[0]) * Math.sin(v.y * 4 + o[1]) * Math.sin(v.z * 5 + o[2]) * 0.24 +
        Math.sin(v.x * 11 + o[1]) * Math.sin(v.z * 12 + o[0]) * 0.1;
      const low = v.y < 0 ? 1 - 0.45 * -v.y : 1;
      v.multiplyScalar(1 + n);
      if (v.y > 0.25) v.y = 0.25;
      p.setXYZ(i, x + v.x * sx * low, y + v.y * sy, z + v.z * sz * low);
    }
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g.computeVertexNormals();
    g = mergeVertices(g);
    g.computeVertexNormals();
    add(g, 'rock', { sym: false, solid });
  };
  const both = a => a.flatMap(p => [p, [-p[0], p[1], -p[2], p[3] + Math.PI, 1 - (p[4] ?? 0)]]);
  /** launch pad from a to b; peak = height above the higher end */
  const pad = (a, b, peak = 2.5) => ({ a, b, v: launchVel(a, b, peak), r: 1.05 });
  const finish = () => {
    const visual = {};
    for (const m of MATS)
      if (vis[m].length)
        visual[m] = mergeGeometries(
          vis[m].map(g => {
            if (!g.index) {
              const n = g.attributes.position.count;
              g.setIndex([...Array(n).keys()]);
            }
            return g;
          }),
          false
        );
    return {
      visual,
      collide: mergeGeometries(
        col.map(g => (g.index ? g.toNonIndexed() : g)),
        false
      )
    };
  };
  return { THREE, V, rng, launchVel, mergeGeometries, mergeVertices, add, xf, box, ramp, cyl, glow, rockAt, both, pad, finish };
}
export function buildMap(def) {
  const kit = makeKit(),
    info = def.build(kit);
  return { center: V(), banners: [], heavy: null, ammo: [], pads: [], killY: -14, ...info, ...kit.finish() };
}
