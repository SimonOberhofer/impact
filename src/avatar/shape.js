// Shapes for bodies: bent sleeves with folds, and plates that lie on them. Heights go up along y, the front is -z.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, smooth } from '../util.js';

/** how finely everything below is built: 1 for close up, less for soldiers in the distance */
let detail = 1;
export const setDetail = k => (detail = k);
const fine = (n, least) => Math.max(least, Math.round(n * detail));

/** the value of keyframes [y, ...] at place t (0 to 1 over all of them), without corners */
function at(keys, t, i) {
  const u = t * (keys.length - 1),
    k = Math.min(keys.length - 2, Math.floor(u)),
    f = u - k,
    p = n => keys[clamp(n, 0, keys.length - 1)][i] ?? 0,
    [a, b, c, d] = [p(k - 1), p(k), p(k + 1), p(k + 2)],
    // slopes limited so that the curve never leaves the values it connects
    slope = (l, m, r) => ((m - l) * (r - m) <= 0 ? 0 : (2 * (m - l) * (r - m)) / (r - l)),
    m0 = slope(a, b, c),
    m1 = slope(b, c, d),
    f2 = f * f,
    f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * c + (f3 - f2) * m1;
}
const round = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** a point on a cross-section at angle a (0 front, 90 degrees right); sq: 2 round, higher is boxier */
const rim = (keys, t, a, d, sq, get = at) => {
  const e = 2 / sq;
  return [
    get(keys, t, 3) + round(Math.sin(a), e) * (get(keys, t, 1) + d),
    get(keys, t, 0),
    get(keys, t, 4) - round(Math.cos(a), e) * (get(keys, t, 2) + d)
  ];
};
function build(pos, col, idx, side) {
  const g = new THREE.BufferGeometry();
  if (side < 0) {
    for (let i = 0; i < pos.length; i += 3) pos[i] *= -1;
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
/**
 * A closed sleeve through cross-sections [y, half width, half depth, shift x, shift z] from bottom to top.
 * fold(a, y): how far the cloth stands out there; hollows also turn darker. dark(y): shade of its own, 1 is none
 */
export function loft(keys, { n = 16, m = 14, sq = 2, side = 1, fold, dark } = {}) {
  const pos = [],
    col = [],
    idx = [];
  if (detail < 1) [n, m, fold] = [fine(n, 7), fine(m * 0.6, keys.length > 4 ? 4 : keys.length - 1), null];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        y = at(keys, j / m, 0),
        f = fold ? fold(a, y) : 0,
        c = clamp(1 + f * 70, 0.4, 1.2) * (dark ? dark(y) : 1);
      pos.push(...rim(keys, j / m, a, at(keys, j / m, 1) > 0.012 ? f : 0, sq));
      col.push(c, c, c);
      if (j === m) continue;
      const p = j * n + i,
        q = j * n + ((i + 1) % n);
      idx.push(p, p + n, q, q, p + n, q + n);
    }
  // lids on both ends
  for (const [j, up] of [
    [0, 1],
    [m, 0]
  ])
    for (let i = 1; i < n - 1; i++) idx.push(j * n, j * n + i + 1 - up, j * n + i + up);
  const g = build(pos, col, idx, side);
  g.computeVertexNormals();
  return g;
}
/** the same along straight lines, for outlines with corners */
const line = (keys, t, i) => {
  const u = t * (keys.length - 1),
    k = Math.min(keys.length - 2, Math.floor(u));
  return (keys[k][i] ?? 0) + ((keys[k + 1][i] ?? 0) - (keys[k][i] ?? 0)) * (u - k);
};
/**
 * A plate with bevelled edges on a body: cross-sections like in loft() followed by the angles (in degrees) it covers there.
 * t: how thick it is, bevel: width of the slope at its edge, cut: with corners at the cross-sections instead of curves,
 * well: [width of a raised frame, how thick the rest is compared to it], bend(p): moves every point
 */
export function plate(keys, { t = 0.01, bevel = 0.006, n = 8, m = 6, sq = 2, side = 1, crease = 0.5, cut, well, bend } = {}) {
  if (detail < 1) [n, m] = [fine(n, 3), fine(m, 1)];
  const pos = [],
    idx = [],
    p = new THREE.Vector3(),
    D = Math.PI / 180,
    get = cut ? line : at,
    mid = keys[keys.length >> 1],
    len = keys.at(-1)[0] - keys[0][0],
    wide = (mid[6] - mid[5]) * D * ((mid[1] + mid[2]) / 2),
    // along both directions: the edge on the body, the edge raised, the start of the flat part. [place, height, inside the frame]
    steps = (k, size, corners = []) => {
      const b = Math.min(0.3, bevel / size),
        f = well ? b + well[0] / size : b,
        i = well ? f + (0.4 * bevel) / size : b,
        flat = Array.from({ length: k + 1 }, (_, j) => i + ((1 - 2 * i) * j) / k);
      // a row through every corner, in place of the one next to it
      for (const c of corners) {
        const near = flat.reduce((a, x, j) => (Math.abs(x - c) < Math.abs(flat[a] - c) ? j : a), 0);
        if (near > 0 && near < k) flat[near] = c;
        else if (c > i && c < 1 - i) flat.splice(near ? k : 1, 0, c);
      }
      const L = [[0, -0.3], [0, 0.55], ...(well ? [[b, 1], [f, 1]] : [])]; // prettier-ignore
      return [...L, ...flat.map(x => [x, 1, 1]), ...L.reverse().map(([x, h]) => [1 - x, h])];
    },
    U = steps(n, wide),
    W = steps(m, len, !cut ? [] : keys.slice(1, -1).map((_, i) => (i + 1) / (keys.length - 1)));
  for (const [v, hv, iv] of W)
    for (const [u, hu, iu] of U) {
      const a0 = get(keys, v, 5),
        a1 = get(keys, v, 6),
        h = well && iu && iv ? well[1] : Math.min(hu, hv);
      p.set(...rim(keys, v, (a0 + (a1 - a0) * u) * D, t * h, sq, get));
      bend?.(p);
      pos.push(p.x, p.y, p.z);
    }
  const w = U.length;
  for (let j = 0; j < W.length - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const p = j * w + i;
      idx.push(p, p + w, p + 1, p + 1, p + w, p + w + 1);
    }
  return toCreasedNormals(build(pos, null, idx, side), crease);
}
/** a box of size w, h, d with edges rounded by b, turned by r; from afar a plain one */
export function box(w, h, d, b, x = 0, y = 0, z = 0, r) {
  const g = detail < 1 ? new THREE.BoxGeometry(w, h, d) : new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  if (detail === 1) {
    const P = g.attributes.position,
      N = g.attributes.normal,
      H = [w / 2 - b, h / 2 - b, d / 2 - b],
      k = [w, h, d];
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)],
        // the middle rows move out to where the rounding starts, only the outermost corners are pulled in
        q = p.map((v, a) => Math.sign(v) * H[a]),
        o = p.map((v, a) => (Math.abs(v) > k[a] * 0.49 ? Math.sign(v) : 0)),
        L = Math.hypot(...o);
      P.setXYZ(i, ...q.map((v, a) => v + (o[a] / L) * b));
      N.setXYZ(i, ...o.map(v => v / L));
    }
  }
  if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)));
  return g.translate(x, y, z);
}
/** creases of cloth that is pushed together around height y0, over a length of `size` */
export const wrinkle =
  (y0, size, amp, k = 95, turn = 2) =>
  (a, y) => {
    const w = smooth(1 - Math.abs(y - y0) / size);
    // sharp valleys between soft ridges, running askew around the limb
    const q = Math.sin((y - y0) * k + Math.sin(a * turn + 0.6) * 1.9 + Math.sin(a * 3 + y * 25) * 0.7);
    return w && amp * w * (0.45 - Math.pow(1 - Math.abs(q), 2) * 1.25 + 0.2 * Math.sin((y - y0) * k * 1.9 + a * 3));
  };
/** several of them */
export const folds =
  (...f) =>
  (a, y) =>
    f.reduce((s, q) => s + q(a, y), 0);

/** moves every point of a smooth shape: fn(p, c) changes the place and the shade, both as vectors */
export function sculpt(g, fn) {
  const P = g.attributes.position,
    C = g.attributes.color,
    p = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    c.fromBufferAttribute(C, i);
    fn(p, c);
    P.setXYZ(i, p.x, p.y, p.z);
    C.setXYZ(i, c.x, c.y, c.z);
  }
  g.computeVertexNormals();
  return g;
}
/** a flat band of width w and thickness t through points [x, y, z, normal x, y, z]; the normals say which way it faces */
export function strap(points, w, t = 0.006, { n = 18, side = 1, loop = false } = {}) {
  if (detail < 1) n = fine(n * 0.8, 4);
  const at = k =>
      new THREE.CatmullRomCurve3(
        points.map(p => new THREE.Vector3(p[k] * side, p[k + 1], p[k + 2])),
        loop
      ),
    way = at(0),
    face = at(3),
    pos = [],
    idx = [],
    // across the band: thin edges, the outside a little rounded
    cut = [
      [-0.5, -0.5],
      [-0.5, 0.3],
      [-0.44, 0.5],
      [0.44, 0.5],
      [0.5, 0.3],
      [0.5, -0.5]
    ],
    m = cut.length;
  for (let i = 0; i <= n; i++) {
    const p = way.getPoint(i / n),
      T = way.getTangent(i / n),
      N = face.getPoint(i / n);
    N.addScaledVector(T, -N.dot(T)).normalize();
    const S = T.clone().cross(N);
    for (const [a, b] of cut)
      pos.push(
        ...p
          .clone()
          .addScaledVector(S, a * w)
          .addScaledVector(N, b * t)
          .toArray()
      );
    if (i < n)
      for (let j = 0; j < m; j++)
        idx.push(i * m + j, i * m + ((j + 1) % m), (i + 1) * m + j, (i + 1) * m + j, i * m + ((j + 1) % m), (i + 1) * m + ((j + 1) % m));
  }
  if (!loop) for (let j = 1; j < m - 1; j++) (idx.push(0, j + 1, j), idx.push(n * m, n * m + j, n * m + j + 1));
  return toCreasedNormals(build(pos, null, idx, 1), 0.6);
}
/** a round lead or tube through points */
export const cable = (points, r, side = 1, n = 16) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0] * side, p[1], p[2]))),
    detail < 1 ? 5 : n,
    r,
    detail < 1 ? 4 : 7
  );
/** a ring around a limb: a belt, strap or cuff */
export const band = (y, h, rx, rz, t, x = 0, z = 0, o = {}) =>
  loft(
    [
      [y - h / 2, rx - 0.004, rz - 0.004, x, z],
      [y - h / 2, rx + t, rz + t, x, z],
      [y + h / 2, rx + t, rz + t, x, z],
      [y + h / 2, rx - 0.004, rz - 0.004, x, z]
    ],
    { n: 18, m: 3, ...o }
  );
