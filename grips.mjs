// node grips.mjs [weapon ... | props | name of a prop ...]   works out how the hands hold every weapon and everything else, and writes src/weapons/grips.js
// The fingers close until they touch the model. Run it again after changing a weapon, one of its hand anchors, a line in
// src/weapons/carry.js, the model it is about or the shape of the hand.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import fs from 'fs';
import os from 'os';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { weaponModel } from './src/weapons/models.js';
import { prop } from './src/weapons/props.js';
import { anchor } from './src/weapons/hands.js';
import { CARRY, reach } from './src/weapons/carry.js';
import { GRIPS } from './src/weapons/grips.js';
import { PALM, POSE, joints, palm } from './src/weapons/handshape.js';
import { WEAPON_IDS } from './src/weapons/data.js';

const V = (...a) => new THREE.Vector3(...a),
  SOFT = 0.0008, // so far a glove gives way
  hit = {},
  v = V();
/** distance to the surface of a model for places in the space of a right hand. at: { p, q } of the hand */
function surface(group, at, left, wanted) {
  const P = [],
    m = new THREE.Matrix4().compose(at.p, at.q, V(1, 1, 1)).invert();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || o.userData.label) return;
    const names = [];
    for (let q = o; q; q = q.parent) names.push(q.name);
    if (!wanted(names)) return;
    const A = o.geometry.attributes.position,
      I = o.geometry.index;
    for (let i = 0; i < (I ? I.count : A.count); i++) {
      v.fromBufferAttribute(A, I ? I.getX(i) : i)
        .applyMatrix4(o.matrixWorld)
        .applyMatrix4(m);
      P.push(left ? -v.x : v.x, v.y, v.z);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const tree = new MeshBVH(g);
  // measured once on a lattice of 2 mm and interpolated in between
  const N = 136,
    S = 0.002,
    F = new Float32Array(N ** 3).fill(-1),
    at3 = (i, j, k) => {
      const n = i + N * (j + N * k);
      return F[n] < 0
        ? (F[n] = tree.closestPointToPoint(v.set((i - N / 2) * S, (j - N / 2) * S, (k - N / 2) * S), hit, 0, 0.08)?.distance ?? 0.08)
        : F[n];
    };
  return (x, y, z) => {
    const a = x / S + N / 2,
      b = y / S + N / 2,
      c = z / S + N / 2,
      i = Math.floor(a),
      j = Math.floor(b),
      k = Math.floor(c);
    if (i < 0 || j < 0 || k < 0 || i > N - 2 || j > N - 2 || k > N - 2) return 0.08;
    const u = a - i,
      t = b - j,
      w = c - k,
      row = (q, r) => at3(i, q, r) * (1 - u) + at3(i + 1, q, r) * u;
    return (row(j, k) * (1 - t) + row(j + 1, k) * t) * (1 - w) + (row(j, k + 1) * (1 - t) + row(j + 1, k + 1) * t) * w;
  };
}
/** the smallest gap between a bone and what dist() measures */
const gap = (dist, a, b, n = 4) => {
  let d = 9;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    d = Math.min(d, dist(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t) - a[3] - (b[3] - a[3]) * t);
  }
  return d;
};
/** slides the palm against the surface: the ways to do it, best first, `at` is by how much the hand moves */
function settle(dist, how) {
  const spots = [];
  PALM.slice(0, 6).forEach(([a, b, ra, rb]) => {
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      spots.push([...a.map((q, i) => q + (b[i] - q) * t), ra + (rb - ra) * t]);
    }
  });
  const all = [];
  for (const dz of how.z || [0])
    for (const dy of how.y || [0]) {
      let dx = how.from ?? 0.024;
      const free = x => Math.min(...spots.map(s => dist(s[0] + x, s[1] + dy, s[2] + dz) - s[3]));
      while (dx > -0.03 && free(dx - 0.001) > -SOFT) dx -= 0.001;
      if (free(dx) < -SOFT * 2) continue;
      const score =
        spots.reduce((s, q) => s + Math.min(0.03, Math.max(0, dist(q[0] + dx, q[1] + dy, q[2] + dz) - q[3])), 0) / spots.length +
        Math.abs(dz) * 0.1 +
        Math.abs(dy) * 0.1;
      all.push({ score, at: [dx, dy, dz] });
    }
  return all.sort((a, b) => a.score - b.score);
}
/** closes the joints one after the other until something is in the way. bent(k) are the angles after closing by k */
function close(P, i, at, start, ratio, max, touch) {
  const a = [...start],
    stop = [false, false, false],
    put = () => at.forEach((n, j) => (P[n] = a[j]));
  put();
  if (touch(joints(P, i)).some(d => d < -SOFT)) return null;
  for (let step = 0; step < 90 && !stop[2]; step++) {
    for (let j = 0; j < a.length; j++) {
      if (stop[j]) continue;
      const was = a[j];
      a[j] = Math.min(max[j], a[j] + ratio[j] * 2.5);
      put();
      const d = touch(joints(P, i)),
        k = d.findIndex(q => q < -SOFT);
      if (k >= 0 || a[j] >= max[j]) {
        if (k >= 0) a[j] = was;
        stop[j] = true;
        put();
      }
    }
  }
  return touch(joints(P, i));
}
/** all ways for a finger to lie on the surface */
function finger(P, i, dist, how) {
  const all = [];
  const touch = J => [0, 1, 2].map(k => Math.min(gap(dist, J[k], J[k + 1]), k ? gap(palm, J[k], J[k + 1]) + 0.002 : 1));
  for (const m of [0.35, 0.6, 0.85, 1.15])
    for (const d of [0.45, 0.65, 0.9])
      for (const s of how.start || [
        [-14, 4],
        [12, 4],
        [30, 10],
        [50, 30],
        [72, 60]
      ]) {
        const g = close(P, i, [i * 4, i * 4 + 1, i * 4 + 2], [...s, 3], [m, 1, d], how.max || [92, 104, 66], touch);
        if (!g) continue;
        const [a, b, c] = P.slice(i * 4),
          J = joints(P, i),
          // fingertips on the surface matter most, then the joints before them; and it has to look like a finger
          far = gap(dist, J[2], J[3], 2) * 1.5 + gap(dist, J[1], J[2], 2) + gap(dist, J[0], J[1], 2) * 0.5,
          odd = Math.abs(c - b * 0.6) * 5e-5 + Math.max(0, a - 80) * 1e-4 + Math.max(0, -a) * 1.5e-4 + Math.abs(b - 60) * 1e-5;
        const score = far + odd;
        all.push({ score, far, a: P.slice(i * 4, i * 4 + 3) });
      }
  return all;
}
/** picks one way for each finger so that neighbours are bent alike. all: [[{ score, a }, ...] of every finger] */
function together(all) {
  let before = null;
  for (const L of all) {
    for (const f of L) {
      f.sum = f.score;
      if (!before?.length) continue;
      const cost = q => q.sum + f.a.reduce((s, v, j) => s + Math.abs(v - q.a[j]), 0) * 6e-5;
      f.from = before.reduce((x, q) => (cost(q) < cost(x) ? q : x));
      f.sum += cost(f.from);
    }
    if (L.length) before = L;
  }
  const best = new Set();
  for (let f = before?.reduce((x, q) => (q.sum < x.sum ? q : x)); f; f = f.from) best.add(f);
  return all.map(L => L.find(f => best.has(f)));
}
function thumb(P, dist, how) {
  let best = null;
  const mine = [0, 1, 2, 3].map(i => joints(P, i)),
    [A, B, C] = how.thumb || [38, 10, -35],
    others = (x, y, z) => {
      let d = 9;
      for (const J of mine)
        for (let k = 0; k < 3; k++) {
          const [a, b] = [J[k], J[k + 1]],
            u = b.map((q, n) => q - a[n]),
            t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2)));
          d = Math.min(d, Math.hypot(x - a[0] - u[0] * t, y - a[1] - u[1] * t, z - a[2] - u[2] * t) - a[3] - u[3] * t);
        }
      return d;
    },
    touch = J => [0, 1, 2].map(k => Math.min(gap(dist, J[k], J[k + 1]) + (k ? 0 : 0.002), k ? gap(others, J[k], J[k + 1], 3) + 0.001 : 1));
  for (let a = 5; a <= 80; a += 5)
    for (let b = how.up ?? -30; b <= 40; b += 5)
      for (const c of [-55, -30, -5])
        for (const r of [0.8]) {
          P.splice(16, 5, a, b, c, 0, 0);
          const g = close(P, 4, [19, 20], [-6, 0], [r, 1], [58, 66], touch);
          if (!g) continue;
          const J = joints(P, 4),
            score =
              gap(dist, J[2], J[3], 2) * 1.6 +
              gap(dist, J[1], J[2], 2) * 0.8 +
              Math.abs(a - A) * 1.1e-4 +
              Math.abs(b - B) * 1.1e-4 +
              Math.abs(c - C) * 5e-5 +
              Math.max(0, P[20] - 45) * 1e-4;
          if (!best || score < best.score) best = { score, a: P.slice(16, 21) };
        }
  if (best) P.splice(16, 5, ...best.a);
  return best;
}
/** the index finger lies on the trigger: its last bone in front of it, across */
function trigger(P, dist, to) {
  let best = null;
  const free = P.slice(0, 4);
  for (let m = -6; m <= 70; m += 4)
    for (let p = 0; p <= 95; p += 5)
      for (let d = 0; d <= 60; d += 6)
        for (let s = -26; s <= 26; s += 4) {
          P.splice(0, 4, m, p, d, s);
          const J = joints(P, 0),
            mid = [0, 1, 2].map(k => J[2][k] * 0.35 + J[3][k] * 0.65),
            far = Math.hypot(...mid.map((q, k) => q - to[k]));
          if (far > 0.02 || (best && far * 1.2 > best.score)) continue;
          const g = Math.min(gap(dist, J[0], J[1]), gap(dist, J[1], J[2]), gap(dist, J[2], J[3])),
            score = far * 1.2 + Math.max(0, -g - 0.001) * 3 + Math.abs(d - p * 0.6) * 3e-5;
          if (!best || score < best.score) best = { score, far, g, a: P.slice(0, 4) };
        }
  P.splice(0, 4, ...(best?.a || free));
  return best;
}
const SPREAD = [1.5, 0, -1, -3],
  LOOSE = [
    [24, 34, 18],
    [30, 40, 22],
    [38, 46, 26],
    [44, 52, 28]
  ];
function grasp(dist, how = {}) {
  const all = [];
  for (const { score, at } of how.still ? [{ score: 0, at: [0, 0, 0] }] : settle(dist, how)) {
    const P = Array(POSE).fill(0),
      d = (x, y, z) => dist(x + at[0], y + at[1], z + at[2]),
      note = [];
    let sum = score * 2;
    (how.spread || SPREAD).forEach((a, i) => (P[i * 4 + 3] = a));
    const picked = together([0, 1, 2, 3].map(i => ((i || !how.trigger) && !how.loose?.includes(i) ? finger(P, i, d, how) : [])));
    for (let i = how.trigger ? 1 : 0; i < 4; i++) {
      // a finger that finds nothing hangs loosely
      const f = picked[i];
      (f?.a || LOOSE[i]).forEach((a, j) => (P[i * 4 + j] = a));
      sum += f ? f.far : how.loose?.includes(i) ? 0 : 0.05;
      note.push(f ? (f.far * 1000).toFixed(1) : 'loose');
    }
    all.push({ sum, at, P, d, note });
  }
  if (!all.length) return [Array(POSE).fill(0), 'nowhere'];
  // the thumb and the index finger take longer to work out: only for the best few
  all.sort((a, b) => a.sum - b.sum);
  let best = null;
  for (const c of all.slice(0, 7)) {
    if (best && c.sum > best.sum) break;
    const { at, P, d, note } = c;
    if (how.trigger) {
      const t = trigger(
        P,
        d,
        how.trigger.map((q, k) => q - at[k])
      );
      note.unshift(t ? 'trigger ' + (t.far * 1000).toFixed(1) + '/' + (t.g * 1000).toFixed(1) : 'no trigger');
      c.sum += t ? t.score : 0.05;
    }
    const t = thumb(P, d, how);
    note.push(t ? 'thumb ' + (t.score * 1000).toFixed(1) : 'no thumb');
    if (!t) P.splice(16, 5, 30, 16, -40, 10, 10);
    c.sum += t ? t.score : 0.05;
    if (!best || c.sum < best.sum) best = c;
  }
  best.at.forEach((q, k) => (best.P[21 + k] = q * 1000));
  return [best.P.map(q => +q.toFixed(1)), best.note.join(' ')];
}
/**
 * The thumb with its pad on a button, or `high` above it: { a: its five angles, far: by how much it misses }. near: angles to stay close to.
 * roll: how it is turned around itself. A thumb cannot do that on its own, so it is the same for all buttons of a thing, or it would twist
 * between two of them
 */
function press(P, dist, spot, side, high, near, roll) {
  const Q = [...P],
    to = spot.clone().addScaledVector(side, 0.0112 + high),
    // the pad of the thumb comes down flat, not with its nail
    look = (a, fine) => {
      Q.splice(16, 5, ...a);
      const J = joints(Q, 4),
        tip = [0, 1, 2].map(k => J[2][k] * 0.25 + J[3][k] * 0.75),
        far = Math.hypot(tip[0] - to.x, tip[1] - to.y, tip[2] - to.z),
        along = V(...J[3]).sub(V(...J[2])).normalize(), // prettier-ignore
        deep = Math.max(0, -Math.min(gap(dist, J[1], J[2]), gap(dist, J[2], J[3])) - 0.001),
        // for a thumb a round way is easier than a long one with a kink
        odd = Math.max(0, a[3] - 40) + Math.max(0, a[4] - 45) + Math.max(0, -a[3]) * 2;
      return {
        a: [...a],
        far,
        score:
          far * (fine ? 2 : 1) +
          deep * 3 +
          Math.max(0, along.dot(side)) * 0.01 +
          odd * 6e-5 +
          Math.abs(a[2] - roll) * 3e-4 +
          (near ? near.reduce((s, v, i) => s + Math.abs(v - a[i]), 0) * 5e-5 : 0)
      };
    };
  let best = null;
  for (let a = 0; a <= 84; a += 12)
    for (let b = -35; b <= 60; b += 12)
      for (const c of [roll])
        for (let m = -10; m <= 55; m += 13)
          for (let i = 0; i <= 60; i += 15) {
            const q = look([a, b, c, m, i]);
            if (!best || q.score < best.score) best = q;
          }
  for (let step = 6; step > 0.4; step /= 1.6)
    for (let again = 0; again < 4; again++)
      for (let j = 0; j < 5; j++)
        for (const s of [-1, 1]) {
          const a = [...best.a];
          a[j] = Math.max([-5, -40, -80, -12, 0][j], Math.min([88, 65, 10, 60, 70][j], a[j] + s * step));
          const q = look(a, true);
          if (q.score < look(best.a, true).score) best = q;
        }
  return { ...best, a: best.a.map(v => +v.toFixed(1)) };
}
/** something small between the tips of the thumb and the index finger, w thick; the hand moves so that they meet at the anchor */
function pinch(w) {
  const P = [40, 46, 26, 2, 50, 56, 32, 0, 62, 66, 38, -1, 70, 74, 44, -3, 0, 0, 0, 0, 0, 0, 0, 0],
    I = joints(P, 0),
    tip = [0, 1, 2].map(k => I[2][k] * 0.3 + I[3][k] * 0.7),
    // the pad of the finger looks to where it bends
    n = V(...I[3]).sub(V(...I[2])).cross(V(0, -1, 0)).normalize(), // prettier-ignore
    at = V(...tip).addScaledVector(n, 0.0102 + w / 2),
    to = V(...tip).addScaledVector(n, 0.0102 + w + 0.0112);
  let best = null;
  for (let a = 0; a <= 80; a += 4)
    for (let b = -30; b <= 44; b += 4)
      for (const c of [-60, -45, -30, -15])
        for (let m = 0; m <= 40; m += 8)
          for (let i = 0; i <= 48; i += 8) {
            P.splice(16, 5, a, b, c, m, i);
            const J = joints(P, 4),
              far = Math.hypot(...[0, 1, 2].map(k => J[2][k] * 0.3 + J[3][k] * 0.7 - to.getComponent(k))) + Math.abs(i - 22) * 4e-5;
            if (!best || far < best.far) best = { far, a: P.slice(16, 21) };
          }
  P.splice(16, 5, ...best.a);
  at.toArray().forEach((q, k) => (P[21 + k] = -q * 1000));
  return [P.map(q => +q.toFixed(1)), 'pinch ' + (best.far * 1000).toFixed(1)];
}
const mm = (...a) => a.map(q => q / 1000),
  Z = mm(-12, -8, -4, 0, 4, 8),
  // up: around a post the thumb lies across, above the index finger, and does not hang down
  HOW = {
    R: { y: mm(-14, -12, -10, -8, -6), z: mm(-6, -3, 0, 3, 6, 9, 12), thumb: [34, 4, -20] },
    L: { y: [0], z: Z, thumb: [30, 40, -40] },
    M: { y: mm(-24, -18, -12, -6, 0), z: Z },
    B: { pinch: 0.007 },
    Rb: { pinch: 0.012 }
  },
  // what is held on its own before it goes in
  MORE = { python: { M: { only: true } }, m79: { M: { only: true } }, fusion: { M: { only: true } } };
/** all grips of a weapon, or of what the free hand can hold: [{ name: pose }, what there is to say about it] */
function work(id) {
  const G = {},
    said = [];
  if (CARRY[id]) {
    const c = CARRY[id],
      o = new THREE.Group(),
      m = prop(id),
      at = reach(id);
    // as it stands in a clip, in its size
    m.quaternion.copy(at.turn);
    m.scale.setScalar(c.k);
    o.add(m);
    const dist = surface(o, at, true, () => true),
      [pose, note] = grasp(dist, { y: mm(-8, -4, 0, 4, 8), z: mm(-12, -8, -4, 0, 4, 8, 12), ...c.how });
    G.pose = pose;
    said.push(`${id.padEnd(8)} ${note} | moved ${pose.slice(21).join()}`);
    const back = at.q.clone().invert(),
      off = V(-pose[21], pose[22], pose[23]).divideScalar(1000),
      free = (x, y, z) => dist(x + pose[21] / 1000, y + pose[22] / 1000, z + pose[23] / 1000);
    const spots = (c.press || []).map(([x, y, z, ...n]) => {
      const spot = V(x, y, z).multiplyScalar(c.k).applyQuaternion(at.turn).sub(at.p).applyQuaternion(back).sub(off), // prettier-ignore
        side = V(...n).applyQuaternion(at.turn).applyQuaternion(back); // prettier-ignore
      spot.x *= -1;
      side.x *= -1;
      return [spot, side];
    });
    let best = null;
    for (let roll = spots.length ? -70 : 9; roll <= 0; roll += 10) {
      const q = { sum: 0, down: [], above: [], far: [] };
      for (const s of spots) {
        // the next spot from the last one, and the way up from the way down
        const down = press(pose, free, ...s, 0, q.down.at(-1), roll),
          above = press(pose, free, ...s, 0.011, down.a, roll);
        q.sum += down.score + above.score;
        q.down.push(down.a);
        q.above.push(above.a);
        q.far.push((down.far * 1000).toFixed(1));
      }
      if (!best || q.sum < best.sum) best = q;
    }
    if (best) {
      G.down = best.down;
      G.above = best.above;
      said.push(`${id.padEnd(8)} thumb misses its buttons by ${best.far.join(', ')} mm`);
    }
    return [G, said];
  }
  const m = weaponModel(id);
  for (const [n, a] of [
    ['R', m.R],
    ['L', m.L],
    ['M', m.Lm],
    ['B', m.Lb],
    ['Rb', m.Rb]
  ]) {
    // prettier-ignore
    if (!a) continue;
    const at = anchor(a),
      // shells and speed loaders are only there while they are in the hand
      extra = n === 'M' && ['shell', 'loader'].find(q => m.parts[q]),
      how = { ...HOW[n], ...(a[3] === 'M' && { y: HOW.M.y, up: 10 }), ...MORE[id]?.[n] },
      dist = surface(m.group, at, n[0] !== 'R', names => {
        if (how.only) return names.includes(extra || 'mag');
        return !names.some(q => (q === 'shell' || q === 'loader') && q !== extra);
      });
    if (n === 'R' && m.parts.trigger) {
      const t = new THREE.Box3().setFromObject(m.parts.trigger);
      how.trigger = V(0.001, t.min.y + 0.0125, t.min.z - 0.0055)
        .sub(at.p)
        .applyQuaternion(at.q.clone().invert())
        .toArray();
    }
    const [P, note] = how.pinch ? pinch(how.pinch) : grasp(dist, how);
    G[n] = P;
    said.push(`${id.padEnd(8)} ${n.padEnd(3)} ${note} | moved ${P.slice(21).join()}`);
  }
  return [G, said];
}
if (!isMainThread) for (const id of workerData) parentPort.postMessage([id, ...work(id)]);
else {
  const out = { ...GRIPS, props: Object.fromEntries(Object.entries(GRIPS.props).filter(([n]) => CARRY[n])) },
    all = [...WEAPON_IDS, 'props'],
    todo = (process.argv.length > 2 ? process.argv.slice(2) : all).flatMap(id => (id === 'props' ? Object.keys(CARRY) : [id])),
    n = Math.min(todo.length, os.cpus().length);
  for (let i = 0; i < n; i++)
    new Worker(new URL(import.meta.url), { workerData: todo.filter((_, k) => k % n === i) }).on('message', ([id, G, said]) => {
      if (CARRY[id]) out.props[id] = G;
      else out[id] = G;
      console.log(said.join('\n'));
    });
  process.on('exit', () => {
    const list = P => (Array.isArray(P) ? `[${P.map(v => (Array.isArray(v) ? list(v) : v)).join(', ')}]` : `{ ${Object.entries(P).map(([n, Q]) => `${n}: ${list(Q)}`).join(', ')} }`), // prettier-ignore
      lines = all.filter(id => out[id]).map(id => `  ${id}: {\n${Object.entries(out[id]).map(([n, P]) => `    ${n}: ${list(P)}`).join(',\n')}\n  }`); // prettier-ignore
    fs.writeFileSync(
      'src/weapons/grips.js',
      `// Written by grips.mjs, do not edit: how the fingers lie on every weapon. The numbers are explained at POSE in handshape.js.
/* prettier-ignore */
export const GRIPS = {\n${lines.join(',\n')}\n};\n`
    );
  });
}
