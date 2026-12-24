// The shape of a gloved hand: one closed skin over a small skeleton, and hard pads on top of it.
// Everything is written down for the right hand and mirrored for the left. The palm looks to -x, the fingers point to -z when they are
// stretched, the index finger is on top (+y) and the wrist lies at +z. A post held in the fist stands at the origin, along y.
import * as THREE from 'three';
import { V, clamp, lerp, smooth } from '../util.js';

/** where the forearm meets the glove */
export const WRIST = V(0.02, -0.004, 0.078);
const D = Math.PI / 180;
/** fingers from the index to the little one: the knuckle, lengths and radii of the three bones, and how far they are spread while the skin is made */
const FINGERS = [
  { at: [0.034, 0.0315, -0.006], len: [0.041, 0.0255, 0.0175], r: [0.0111, 0.0101, 0.0094, 0.0082], fan: 9 },
  { at: [0.0375, 0.0105, -0.011], len: [0.045, 0.0285, 0.0185], r: [0.0113, 0.0104, 0.0096, 0.0083], fan: 2.5 },
  { at: [0.036, -0.0105, -0.008], len: [0.042, 0.0265, 0.018], r: [0.0109, 0.01, 0.0093, 0.0081], fan: -4 },
  { at: [0.0315, -0.0305, 0.001], len: [0.034, 0.0205, 0.0165], r: [0.0101, 0.0092, 0.0085, 0.0075], fan: -12 }
];
const THUMB = { at: [0.0175, 0.02, 0.056], len: [0.043, 0.032, 0.0215], r: [0.0162, 0.0128, 0.0113, 0.0091], turn: [38, 26, -50] };
/**
 * A pose is a list of angles in degrees: for each finger how far its three joints are bent and how far it is spread towards the index finger,
 * then for the thumb out to the side, up, around itself, and its two joints. The last three numbers move the hand itself, in millimetres.
 */
export const POSE = 24;
const BIND = [...FINGERS.flatMap(f => [0, 0, 0, f.fan]), ...THUMB.turn, 0, 0];

// ---------- skeleton
/** bones: the palm, then for each finger and the thumb three of them, each after a helper that takes half of the turn and keeps the joint round */
const JOINTS = 1 + 5 * 6;
/** and two for the wrist, half and all of the way towards the forearm: buildHand() places them */
export const BONES = JOINTS + 2;
const M = () => new THREE.Matrix4(),
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1),
  ONE = V(1, 1, 1),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  o = V();
/** places all bones of a right hand in the pose P; out: matrices */
function skeleton(P, out) {
  out[0].identity();
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4,
      f = thumb ? THUMB : FINGERS[i],
      k = i * 4,
      b = 1 + i * 6;
    // the first joint turns every way, the others only bend
    if (thumb)
      qa.setFromAxisAngle(Y, P[16] * D)
        .multiply(qb.setFromAxisAngle(X, P[17] * D))
        .multiply(qb.setFromAxisAngle(Z, P[18] * D));
    else qa.setFromAxisAngle(X, P[k + 3] * D).multiply(qb.setFromAxisAngle(Y, P[k] * D));
    out[b + 1].compose(o.set(...f.at), qa, ONE);
    for (const [j, a] of thumb
      ? [
          [1, -P[19]],
          [2, -P[20]]
        ]
      : [
          [1, P[k + 1]],
          [2, P[k + 2]]
        ]) {
      // prettier-ignore
      const from = out[b + j * 2 - 1];
      o.set(0, 0, -f.len[j - 1]);
      out[b + j * 2].compose(o, qb.setFromAxisAngle(Y, (a / 2) * D), ONE).premultiply(from);
      out[b + j * 2 + 1].compose(o, qb.setFromAxisAngle(Y, a * D), ONE).premultiply(from);
    }
  }
  return out;
}
const REST = skeleton(BIND, Array.from({ length: JOINTS }, M)),
  BACK = REST.map(m => m.clone().invert()),
  half = M(),
  ps = V(),
  ss = V();
/** how a pose moves the skin of a right hand, one matrix per bone */
export function bend(P, out) {
  skeleton(P, out);
  for (let b = 1; b < JOINTS; b++) if ((b - 1) % 6) out[b].multiply(BACK[b]);
  // the helper at the root of a finger: half of its turn, around the knuckle
  for (let i = 0; i < 5; i++) {
    const b = 1 + i * 6;
    out[b + 1].decompose(ps, qa, ss);
    qa.slerp(qb.identity(), 0.5);
    o.set(...(i < 4 ? FINGERS[i] : THUMB).at);
    out[b].compose(ps.copy(o).sub(o.applyQuaternion(qa)), qa, ONE);
  }
  return out;
}
/** the same for the other hand */
export function mirror(m) {
  const e = m.elements;
  for (const i of [1, 2, 4, 8, 12]) e[i] = -e[i];
  return m;
}
/** the joints of finger i in a pose: [[x, y, z, radius], ...] from its root to its tip, for reaching around things */
const bones = Array.from({ length: JOINTS }, M);
export function joints(P, i) {
  skeleton(P, bones);
  const f = i < 4 ? FINGERS[i] : THUMB,
    b = 1 + i * 6,
    end = V(0, 0, -f.len[2]).applyMatrix4(bones[b + 5]);
  return [...[1, 3, 5].map((n, j) => [...V().setFromMatrixPosition(bones[b + n]), f.r[j]]), [...end, f.r[3]]];
}

// ---------- skin
/** distance to a bone with round ends of different size */
function rod(x, y, z, a, b, ra, rb) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2],
    h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
  return Math.sqrt((px - ux * h) ** 2 + (py - uy * h) ** 2 + (pz - uz * h) ** 2) - ra - (rb - ra) * h;
}
/** the smaller of two distances, with a soft transition of width k */
const melt = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const LINES = [...FINGERS, THUMB].map((f, i) => {
  const b = 1 + i * 6;
  return [1, 3, 5]
    .map(n =>
      V()
        .setFromMatrixPosition(REST[b + n])
        .toArray()
    )
    .concat([
      V(0, 0, -f.len[2])
        .applyMatrix4(REST[b + 5])
        .toArray()
    ]);
});
/** from the wrist to the knuckles, and the ball of the little finger */
export const PALM = [
  ...FINGERS.map((f, i) => [[0.0225, [0.013, 0.004, -0.006, -0.0145][i], 0.074], f.at, 0.0145, f.r[0] + 0.0012]),
  [[0.0185, -0.0165, 0.064], [0.024, -0.03, 0.018], 0.0128, 0.0112],
  [[0.019, 0.0, 0.05], [0.026, 0.006, 0.014], 0.0125, 0.0115],
  [[0.0205, 0.009, 0.074], [0.0205, 0.009, 0.092], 0.0175, 0.0175],
  [[0.0205, -0.013, 0.074], [0.0205, -0.013, 0.092], 0.0175, 0.0175]
];
function finger(i, x, y, z) {
  const f = i < 4 ? FINGERS[i] : THUMB,
    L = LINES[i];
  let d = 9;
  for (let j = 0; j < 3; j++) d = melt(d, rod(x, y, z, L[j], L[j + 1], f.r[j] - (j ? 0.0004 : 0), f.r[j + 1] - 0.0002), 0.003);
  return d;
}
export function palm(x, y, z) {
  let d = 9;
  for (const [a, b, ra, rb] of PALM) d = melt(d, rod(x, y, z, a, b, ra, rb), 0.012);
  return d;
}
/** something around a finger that is quickly measured */
const BALLS = LINES.map((L, i) => {
  const c = V(...L[0]).lerp(V(...L[3]), 0.5);
  return [...c, Math.max(...L.map(q => c.distanceTo(V(...q)))) + (i < 4 ? FINGERS[i] : THUMB).r[0]];
});
const ball = (i, x, y, z) => Math.sqrt((x - BALLS[i][0]) ** 2 + (y - BALLS[i][1]) ** 2 + (z - BALLS[i][2]) ** 2) - BALLS[i][3];
/** distance to the skin. Fingers melt into the palm but not into each other */
export function skin(x, y, z) {
  const p = palm(x, y, z);
  let d = p;
  for (let i = 0; i < 5; i++) if (ball(i, x, y, z) < Math.max(d, 0) + 0.016) d = Math.min(d, melt(p, finger(i, x, y, z), i < 4 ? 0.007 : 0.016));
  return d;
}
function slope(x, y, z, out) {
  const e = 0.0006;
  return out.set(skin(x + e, y, z) - skin(x - e, y, z), skin(x, y + e, z) - skin(x, y - e, z), skin(x, y, z + e) - skin(x, y, z - e)).normalize();
}
/** a net around everything inside of dist(), with cells of the given size: { position, index } */
function net(dist, lo, hi, cell) {
  const n = lo.map((v, a) => Math.ceil((hi[a] - v) / cell) + 1),
    [nx, ny, nz] = n,
    at = (i, j, k) => i + nx * (j + ny * k),
    F = new Float32Array(nx * ny * nz).fill(1),
    B = 4;
  // far away from the skin a look at every fourth corner is enough
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const m = (B * cell) / 2,
          d = dist(lo[0] + i * cell + m, lo[1] + j * cell + m, lo[2] + k * cell + m);
        if (Math.abs(d) > m * 2.6) {
          if (d < 0)
            for (let c = k; c < Math.min(nz, k + B); c++)
              for (let b = j; b < Math.min(ny, j + B); b++) F.fill(-1, at(i, b, c), at(Math.min(nx, i + B), b, c));
          continue;
        }
        for (let c = k; c < Math.min(nz, k + B); c++)
          for (let b = j; b < Math.min(ny, j + B); b++)
            for (let a = i; a < Math.min(nx, i + B); a++) F[at(a, b, c)] = dist(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
      }
  const id = new Int32Array(nx * ny * nz).fill(-1),
    position = [],
    index = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let x = 0,
          y = 0,
          z = 0,
          c = 0;
        const edge = (i0, j0, k0, i1, j1, k1) => {
          const a = F[at(i + i0, j + j0, k + k0)],
            b = F[at(i + i1, j + j1, k + k1)];
          if (a < 0 === b < 0) return;
          const t = a / (a - b);
          x += i0 + (i1 - i0) * t;
          y += j0 + (j1 - j0) * t;
          z += k0 + (k1 - k0) * t;
          c++;
        };
        for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) (edge(0, u, v, 1, u, v), edge(u, 0, v, u, 1, v), edge(u, v, 0, u, v, 1)); // prettier-ignore
        if (!c) continue;
        id[at(i, j, k)] = position.length / 3;
        position.push(lo[0] + (i + x / c) * cell, lo[1] + (j + y / c) * cell, lo[2] + (k + z / c) * cell);
      }
  const quad = (a, b, c, d, flip) => (flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = F[at(i, j, k)] < 0;
        if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
        if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
        if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
      }
  return { position, index };
}
/** which bones hold a point of the skin: [[bone, share], ...], and where on the glove it is */
const p = V(),
  dir = V();
function held(x, y, z) {
  const P = palm(x, y, z);
  let i = 0,
    best = 9;
  for (let j = 0; j < 5; j++) {
    const d = finger(j, x, y, z);
    if (d < best) ((best = d), (i = j));
  }
  const f = i < 4 ? FINGERS[i] : THUMB,
    L = LINES[i],
    b = 1 + i * 6,
    // how far past a joint, from 0 to 1
    past = (j, r) => {
      p.set(x - L[j][0], y - L[j][1], z - L[j][2]);
      dir.set(L[j + 1][0] - L[j][0], L[j + 1][1] - L[j][1], L[j + 1][2] - L[j][2]).normalize();
      return clamp((p.dot(dir) + r) / (2 * r), 0, 1);
    },
    u = [past(0, i < 4 ? 0.0115 : 0.02), past(1, i < 4 ? 0.0085 : 0.011), past(2, 0.0078)];
  if (i === 4) u[0] *= smooth((P - best + 0.004) / 0.014);
  const w = [];
  let left = 1;
  for (let j = 2; j >= 0; j--) {
    const next = left * smooth(Math.max(0, 2 * u[j] - 1)),
      mid = left * (u[j] < 0.5 ? smooth(2 * u[j]) : 1 - smooth(2 * u[j] - 1));
    w.push([b + j * 2 + 1, next], [b + j * 2, mid]);
    left -= next + mid;
  }
  const back = smooth((z - 0.056) / 0.022) * left;
  w.push([0, left - back], [JOINTS, back * (1 - smooth((z - 0.076) / 0.012))], [JOINTS + 1, back * smooth((z - 0.076) / 0.012)]);
  return { i, u, w: w.sort((a, c) => c[1] - a[1]).slice(0, 4), palm: P, finger: best };
}
/**
 * The skin of a glove. cell: how fine, in metres. The attribute `zone` is what the material draws with: above 0 is leather, along the seams,
 * and how deep in a crease
 */
function skinGeo(cell) {
  const { position, index } = net(skin, [-0.055, -0.062, -0.119], [0.064, 0.095, 0.0905], cell),
    n = position.length / 3,
    normal = [],
    zone = [],
    bone = [],
    share = [],
    N = V(),
    pad = V(),
    q = V();
  for (let v = 0; v < n; v++) {
    const [x, y, z] = position.slice(v * 3, v * 3 + 3),
      h = held(x, y, z);
    slope(x, y, z, N);
    normal.push(N.x, N.y, N.z);
    // leather inside the hand and over the tips of the fingers
    pad.set(h.i === 4 ? 1 : -1, 0, 0).transformDirection(REST[1 + h.i * 6 + 1]);
    const on = smooth((h.palm - h.finger) / 0.01 + 0.5) * (h.i === 4 ? smooth(h.u[0] * 1.6 - 0.6) : 1),
      side = lerp(-N.x - 0.12 - 1.6 * smooth((z - 0.045) / 0.03), N.dot(pad) + 0.05, on),
      L = LINES[h.i],
      tip =
        (q.set(x - L[2][0], y - L[2][1], z - L[2][2]).dot(
          dir
            .set(...L[3])
            .sub(pad.set(...L[2]))
            .normalize()
        ) -
          0.0085) *
        110,
      along = [0, 1, 2].reduce((s, j) => s + Math.hypot(x - L[j][0], y - L[j][1], z - L[j][2]), 0);
    zone.push(
      Math.max(side, lerp(-1, clamp(tip, -1, 1), on)),
      lerp(z * 2.4, along, on),
      Math.exp(-(((h.palm - h.finger) / 0.004) ** 2)) * (h.i < 4 ? 1 : 0.35)
    );
    const sum = h.w.reduce((s, k) => s + k[1], 0);
    for (const [k, s] of h.w) (bone.push(k), share.push(s / sum));
  }
  return { position, normal, zone, bone, share, index };
}
/**
 * A hard pad that follows the skin: laid out around `at` (a place above it), `w` wide and `l` long, h high. It is `bone`'s.
 * cut: grooves across it
 */
function padGeo({ at, up, along, w, l, h, bone, cut = 0, sq = 4, n = 7, m = 9 }) {
  const position = [],
    normal = [],
    index = [],
    N = V(),
    A = V(...at),
    U = V(...up).normalize(),
    L = V(...along)
      .addScaledVector(U, -V(...along).dot(U))
      .normalize(),
    W = V().crossVectors(L, U),
    q = V(),
    high = (s, t) => {
      const e = Math.max(0, 1 - Math.pow(Math.abs(s), sq) - Math.pow(Math.abs(t), sq));
      return (
        h *
          (Math.min(1, Math.pow(e, 0.42) * 1.15) - (cut && Math.abs(t) < 0.75 ? 0.38 * Math.pow(Math.max(0, Math.cos(t * Math.PI * cut)), 10) : 0)) -
        0.0006
      );
    },
    spot = (s, t, out) => {
      // rounded outline
      const k = 1 / Math.pow(Math.pow(Math.abs(s), 5) + Math.pow(Math.abs(t), 5) + 1e-9, 0.2),
        e = Math.max(Math.abs(s), Math.abs(t)),
        a = s * k * e,
        b = t * k * e;
      out
        .copy(A)
        .addScaledVector(W, (a * w) / 2)
        .addScaledVector(L, (b * l) / 2);
      for (let i = 0; i < 12; i++) out.addScaledVector(U, -skin(out.x, out.y, out.z) * 0.9);
      slope(out.x, out.y, out.z, N);
      return out.addScaledVector(N, high(a, b));
    };
  const e1 = V(),
    e2 = V(),
    e3 = V();
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const s = -1 + (2 * i) / n,
        t = -1 + (2 * j) / m,
        d = 0.02,
        back = s => (s > 1 - d ? -d : d),
        ds = back(s),
        dt = back(t);
      spot(s, t, q);
      position.push(q.x, q.y, q.z);
      e1.copy(spot(s + ds, t, e3))
        .sub(q)
        .multiplyScalar(Math.sign(ds));
      e2.copy(spot(s, t + dt, e3))
        .sub(q)
        .multiplyScalar(Math.sign(dt));
      e1.cross(e2).normalize();
      normal.push(e1.x, e1.y, e1.z);
    }
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
    }
  return { position, normal, index, bone };
}
/** the pads on the back of the hand and of the fingers */
function pads(fine) {
  const L = [],
    size = fine ? {} : { n: 4, m: 4 };
  FINGERS.forEach((f, i) => {
    const b = 1 + i * 6;
    for (const j of [0, 1]) {
      const m = REST[b + 1 + j * 2],
        len = f.len[j],
        r = f.r[j];
      L.push({
        at: V(r + 0.012, 0, -len * (j ? 0.5 : 0.56))
          .applyMatrix4(m)
          .toArray(),
        up: V(1, 0, 0).transformDirection(m).toArray(),
        along: V(0, 0, -1).transformDirection(m).toArray(),
        w: r * 1.45,
        l: len * (j ? 0.62 : 0.54),
        h: 0.0021,
        bone: b + 1 + j * 2,
        ...size
      });
    }
    // over the knuckle
    L.push({
      at: [f.at[0] + 0.03, f.at[1] * 0.98, f.at[2] + 0.0075],
      up: [1, 0, 0],
      along: [0, f.at[1] * -4, -1],
      w: 0.0178,
      l: 0.019,
      h: 0.0036,
      bone: 0,
      sq: 3,
      ...size
    });
  });
  // the back of the hand
  L.push({
    at: [0.07, 0.0, 0.038],
    up: [1, 0, 0],
    along: [0, 0, -1],
    w: 0.047,
    l: 0.029,
    h: 0.0022,
    bone: 0,
    cut: 2,
    sq: 6,
    ...(fine ? { n: 12, m: 16 } : size)
  });
  const t = REST[1 + 24 + 3];
  L.push({
    at: V(-0.025, 0, -THUMB.len[1] * 0.5)
      .applyMatrix4(t)
      .toArray(),
    up: V(-1, 0, 0).transformDirection(t).toArray(),
    along: V(0, 0, -1).transformDirection(t).toArray(),
    w: 0.0165,
    l: 0.019,
    h: 0.0021,
    bone: 1 + 24 + 3,
    ...size
  });
  return L.map(q => padGeo(fine ? q : { ...q, h: q.h * 1.35 + 0.0012 })); // thick enough for the coarse skin below
}
const made = {};
/** { skin, pads } of a right hand in the pose it was made in. fine: for the first person */
function shape(fine) {
  if (made[fine]) return made[fine];
  const P = { position: [], normal: [], bone: [], share: [], index: [] };
  for (const g of pads(fine)) {
    const at = P.position.length / 3;
    P.position.push(...g.position);
    P.normal.push(...g.normal);
    P.index.push(...g.index.map(i => i + at));
    for (let i = 0; i < g.position.length / 3; i++) (P.bone.push(g.bone, 0, 0, 0), P.share.push(1, 0, 0, 0));
  }
  return (made[fine] = { skin: skinGeo(fine ? 0.003 : 0.0056), pads: P });
}
const geometry = (g, left) => {
  const r = new THREE.BufferGeometry(),
    flip = a => (left ? a.map((v, i) => (i % 3 ? v : -v)) : a);
  r.setAttribute('position', new THREE.Float32BufferAttribute(flip(g.position), 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(flip(g.normal), 3));
  if (g.zone) r.setAttribute('zone', new THREE.Float32BufferAttribute(g.zone, 3));
  r.setIndex(left ? g.index.map((_, i) => g.index[i - (i % 3) + [0, 2, 1][i % 3]]) : g.index);
  return r;
};
/** geometries with the shares of the bones, for a skinned hand in the first person */
export function skinned(left) {
  const S = shape(true);
  return Object.fromEntries(
    ['skin', 'pads'].map(n => {
      const g = geometry(S[n], left);
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S[n].bone, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(S[n].share, 4));
      return [n, g];
    })
  );
}
/** bones of a hand seen from outside, without the helpers: 0 is the palm, then three for each finger and the thumb */
export const FEW = 1 + 5 * 3;
/** which bone of bend() each of them is */
export const few = k => (k ? 2 + Math.floor((k - 1) / 3) * 6 + ((k - 1) % 3) * 2 : 0);
/** the two bones out of these that hold a point most, from the list held() gives */
function two(w) {
  const sum = new Map(),
    add = (k, s) => sum.set(k, (sum.get(k) || 0) + s);
  for (const [b, s] of w) {
    const i = Math.floor((b - 1) / 6),
      j = (b - 1) % 6;
    if (b === 0 || b >= JOINTS) add(0, s);
    else if (j % 2) add(1 + i * 3 + (j - 1) / 2, s);
    else (add(j ? i * 3 + j / 2 : 0, s / 2), add(1 + i * 3 + j / 2, s / 2));
  }
  const L = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 2),
    all = L.reduce((s, q) => s + q[1], 0);
  return [...L.map(([k, s]) => [k, s / all]), [0, 0]].slice(0, 2);
}
/** from afar: a coarse palm and fingers with five sides */
function rough() {
  const g = net(palm, [-0.02, -0.062, -0.03], [0.064, 0.05, 0.0905], 0.0095),
    normal = [],
    N = V(),
    w = g.position.map(() => 0).slice(0, g.position.length / 3).map(() => [[0, 1], [0, 0]]); // prettier-ignore
  for (let v = 0; v < g.position.length; v += 3) {
    slope(...g.position.slice(v, v + 3), N);
    normal.push(N.x, N.y, N.z);
  }
  LINES.forEach((L, i) => {
    const r = (i < 4 ? FINGERS[i] : THUMB).r;
    for (let j = 0; j < 3; j++) {
      const m = REST[1 + i * 6 + 1 + j * 2],
        long =
          V(...L[j + 1])
            .sub(V(...L[j]))
            .length() + (j === 2 ? r[3] * 0.7 : 0),
        at = g.position.length / 3;
      for (const e of [0, 1])
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          N.set(Math.cos(a), Math.sin(a), e && j === 2 ? -0.8 : 0);
          g.position.push(...V(N.x * r[j + e], N.y * r[j + e], -long * e).applyMatrix4(m).toArray()); // prettier-ignore
          normal.push(...N.normalize().transformDirection(m).toArray());
          w.push([[1 + i * 3 + j, 1], [0, 0]]); // prettier-ignore
        }
      for (let k = 0; k < 5; k++) {
        const q = (k + 1) % 5;
        g.index.push(at + k, at + 5 + k, at + q, at + q, at + 5 + k, at + 5 + q);
      }
      if (j === 2) for (let k = 1; k < 4; k++) g.index.push(at + 5, at + 5 + k + 1, at + 5 + k);
    }
  });
  return { ...g, normal, w };
}
/** a hand for characters seen from outside, stretched out: { skin, pads }, every corner held by two of the FEW bones */
export function plain(left, far) {
  const S = (made['plain' + far] ||= far ? { skin: rough() } : shape(false));
  return Object.fromEntries(
    Object.entries(S).map(([n, q]) => {
      const g = geometry({ ...q, zone: null }, left),
        W = q.w || Array.from({ length: q.position.length / 3 }, (_, i) => two([0, 1, 2, 3].map(k => [q.bone[i * 4 + k], q.share[i * 4 + k]])));
      g.setAttribute('hold', new THREE.Float32BufferAttribute(W.flatMap(([a, b]) => [...a, ...b]), 4)); // prettier-ignore
      return [n, g];
    })
  );
}
