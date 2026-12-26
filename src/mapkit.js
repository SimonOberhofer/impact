// Shared toolkit for map modules: pure geometry, no DOM, so the light bake can run in Node.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, finish } from './util.js';
import { launchVel } from './physics.js';

import { MATS, LIGHTS } from './theme.js';
export { MATS, LIGHTS, themeOf } from './theme.js';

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

const shape = (pos, nor, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
};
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
  return shape(pos, nor, idx);
}
/** Without the chamfer it takes a quarter of the vertices: for lamps and trim so thin that nobody sees its edges. */
function plainBox(w, h, d, b, seg) {
  const g = new THREE.BoxGeometry(w, h, d, ...[w, h, d].map(L => Math.max(1, Math.round(L / seg))));
  g.deleteAttribute('uv');
  return g;
}
/** Wedge rising from z=+d/2 (y=0) to z=-d/2 (y=h). under: with a face below, for one that somebody can look at from there */
function wedge(w, h, d, seg, under) {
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
  if (under) {
    pos.push(-w / 2, 0, d / 2, w / 2, 0, d / 2, w / 2, 0, -d / 2, -w / 2, 0, -d / 2);
    for (let i = 0; i < 4; i++) nor.push(0, -1, 0);
    idx.push(b + 4, b + 6, b + 5, b + 4, b + 7, b + 6);
  }
  return shape(pos, nor, idx);
}

/** Side piece of a flight of stairs: upright at both ends, and it stands on the floor instead of cutting through it. */
function stringer(w, h, d, seg) {
  const UP = 0.4,
    DOWN = 0.34,
    n = Math.max(2, Math.round(Math.hypot(h, d) / seg)),
    pos = [],
    // slices from the foot (z=+d/2) to the head (z=-d/2); one of them where the lower edge leaves the floor
    T = [...Array(n + 1).keys()].map(i => i / n);
  T.push(Math.min(0.99, DOWN / h));
  T.sort((a, b) => a - b);
  const P = T.map(t => [d / 2 - d * t, Math.max(0, h * t - DOWN), h * t + UP]),
    tri = (...v) => v.forEach(p => pos.push(...p)),
    quad = (a, b, c, e) => (tri(a, b, c), tri(a, c, e));
  for (let i = 0; i < P.length - 1; i++) {
    const [z0, l0, u0] = P[i],
      [z1, l1, u1] = P[i + 1],
      r = w / 2;
    if (z0 - z1 < 0.01) continue;
    quad([r, l0, z0], [r, l1, z1], [r, u1, z1], [r, u0, z0]);
    quad([-r, l1, z1], [-r, l0, z0], [-r, u0, z0], [-r, u1, z1]);
    quad([-r, u0, z0], [r, u0, z0], [r, u1, z1], [-r, u1, z1]);
    quad([-r, l1, z1], [r, l1, z1], [r, l0, z0], [-r, l0, z0]);
  }
  for (const [[z, l, u], s] of [
    [P[0], 1],
    [P[P.length - 1], -1]
  ]) {
    const r = (s * w) / 2;
    quad([-r, l, z], [r, l, z], [r, u, z], [-r, u, z]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return mergeVertices(g);
}
/** thickness of a flight of stairs, drawn and solid */
const STEP = 0.75;
/** Sloped slab with the same top as `wedge`: collision for stairs, open underneath so people can walk below. */
function slab(w, h, d, thick) {
  const cut = Math.min(1, thick / h),
    // side profile in (height, z), counter-clockwise when seen from +x
    P = [
      [0, d / 2],
      [h, -d / 2],
      [Math.max(0, h - thick), -d / 2],
      [0, d / 2 - d * cut]
    ],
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

/**
 * Building kit handed to every map module: solids go into the collider, the rest is only drawn. `sym` (default) repeats a piece rotated by 180 degrees.
 * So that both halves of a map can be told apart, `twin` names the materials that are others in the repeated half, { paint: 'paint2' }, and
 * `only` keeps one half of a piece: 0 where it was put, 1 the repeated one.
 * Pieces with `open`, such as the bars of a skylight, stop nothing but people: light, shots and whatever falls from the sky go through.
 * detail scales the size of the light-bake grid: above 1 means fewer vertices.
 */
export function makeKit(detail = 1, twin = {}) {
  const vis = Object.fromEntries(MATS.map(m => [m, []])),
    col = [],
    bars = [],
    waters = [];
  const M = new THREE.Matrix4(),
    R = new THREE.Matrix4().makeRotationY(Math.PI);
  /** What a map asks for is only noted at first and shaped piece by piece in assemble(), so that no menu stands still meanwhile. shape() returns [what is drawn, what is solid] */
  const todo = [],
    later = (mat, o, shape) => {
      if (mat === 'water' && !o.wet) throw new Error('water is no colour: use water() or fall(), or another slot for something solid');
      todo.push(() => put(mat, o, ...shape()));
    };
  /** a shape a map has made itself. It may go on using it, so this is a copy */
  const add = (g, mat, o = {}) => {
    const own = g.clone();
    later(mat, o, () => [own, o.collide]);
  };
  const put = (mat, { solid = true, sym = true, only, show = true, open = false, along }, g, collide) => {
    for (let s = 0; s < (sym ? 2 : 1); s++) {
      if (only === 1 - s) continue;
      const slot = (s && twin[mat]) || mat;
      const f = x => {
        const c = x.clone();
        if (s) c.applyMatrix4(R);
        return c;
      };
      if (show) {
        const c = f(g);
        for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal') c.deleteAttribute(k);
        c.userData = { along };
        vis[slot].push(c);
      }
      if (solid) {
        const c = f(collide || g);
        for (const k of Object.keys(c.attributes)) if (k !== 'position') c.deleteAttribute(k);
        const n = c.attributes.position.count;
        c.setAttribute('mat', new THREE.Float32BufferAttribute(new Float32Array(n).fill(MATS.indexOf(slot)), 1));
        (open ? bars : col).push(c);
      }
    }
  };
  const xf = (g, x, y, z, ry = 0, rx = 0, rz = 0) =>
    g.applyMatrix4(M.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)));
  /** where a piece points that is much longer than wide */
  const lengthwise = (size, o) => {
    const [a, b] = [...size].sort((p, q) => q - p);
    if (a < b * 1.8) return;
    return V()
      .setComponent(size.indexOf(a), 1)
      .applyEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
  };
  /** box by centre x/z and bottom y */
  const box = (x, y, z, w, h, d, mat, o = {}) =>
    later(mat, { ...o, along: lengthwise([w, h, d], o) }, () => {
      const b = o.b ?? 0.05,
        at = [x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0],
        g = xf((b > 0.01 && !LIGHTS[mat] ? chamferBox : plainBox)(w, h, d, b, (o.seg ?? 0.9) * detail), ...at),
        c = o.solid === false ? null : xf(new THREE.BoxGeometry(w, h, d), ...at);
      if (c) {
        c.deleteAttribute('uv');
        c.deleteAttribute('normal');
      }
      return [g, c];
    });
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
      add(xf(wedge(w, h, L, 0.8, o.under), (x0 + x1) / 2, y0, (z0 + z1) / 2, ry), mat, { ...o, solid: false });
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
    const cheek = stringer(0.22, h, L, 0.9 * detail);
    for (const s of [-1, 1])
      add(
        xf(cheek.clone(), (x0 + x1) / 2 + (-dz / L) * s * (w / 2 + 0.11), y0, (z0 + z1) / 2 + (dx / L) * s * (w / 2 + 0.11), ry),
        o.cheek || 'copper',
        o
      );
  };
  const cyl = (x, y, z, r0, r1, h, n, mat, o = {}) =>
    later(mat, { ...o, along: lengthwise([r0 * 2, h, r0 * 2], o) }, () => {
      let g = new THREE.CylinderGeometry(r1, r0, h, n, Math.max(1, Math.round(h / 0.9)), !!o.open);
      if (n < 12) {
        g = g.toNonIndexed();
        g.computeVertexNormals();
        g = mergeVertices((g.deleteAttribute('uv'), g));
      }
      return [xf(g, x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0)];
    });
  const glow = (x, y, z, w, h, d, { mat = 'glow', ...o } = {}) => box(x, y, z, w, h, d, mat, { solid: false, b: 0.008, seg: 3, ...o });

  /** a sheet of water people wade through, its surface at y. What is below it has to be built as well */
  const water = (x0, x1, z0, z1, y, { sym = true, seg = 1.4 } = {}) => {
    box((x0 + x1) / 2, y - 0.02, (z0 + z1) / 2, x1 - x0, 0.02, z1 - z0, 'water', { sym, seg, b: 0.005, solid: false, wet: true });
    waters.push({ x0, x1, z0, z1, y });
    if (sym) waters.push({ x0: -x1, x1: -x0, z0: -z1, z1: -z0, y });
  };

  /** water that falls: only to look at, everything goes through it */
  const fall = (x, y, z, w, h, d, o = {}) => box(x, y, z, w, h, d, 'water', { b: 0.02, seg: 1.5, ...o, solid: false, wet: true });

  /** launch pad from a to b; peak = height above the higher end */
  const pad = (a, b, peak = 2.5) => ({ a, b, v: launchVel(a, b, peak), r: 1.05 });
  const assemble = function* () {
    for (const shape of todo.splice(0)) {
      shape();
      yield;
    }
    const visual = {},
      lying = []; // long pieces that do not stand upright: [slot, first vertex, how many, where they point: x, z]
    for (const m of MATS) {
      let first = 0;
      for (const { userData, attributes } of vis[m]) {
        const n = attributes.position.count,
          { along } = userData;
        if (along && Math.abs(along.y) < 0.5) lying.push([m, first, n, along.x, along.z]);
        first += n;
      }
    }
    for (const m of MATS)
      if (vis[m].length) {
        yield;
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
      }
    yield;
    const solid = list =>
      mergeGeometries(
        list.map(g => (g.index ? g.toNonIndexed() : g)),
        false
      );
    return { visual, collide: col.length ? solid(col) : null, bars: bars.length ? solid(bars) : null, waters, lying };
  };
  return { detail, add, xf, box, ramp, cyl, glow, water, fall, pad, assemble, finish: () => finish(assemble()) };
}
/** low: nothing below that height is ground to walk on, only what holds the map up; a map with a pit says how deep it is */
export function* mapParts(def) {
  const kit = makeKit(def.detail, def.twin),
    info = def.build(kit);
  yield;
  return { center: V(), banners: [], heavy: null, ammo: [], pads: [], killY: -14, low: -0.9, ...info, ...(yield* kit.assemble()) };
}
export const buildMap = def => finish(mapParts(def));
