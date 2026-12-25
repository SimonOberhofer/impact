// node test/floating.mjs [id]   finds pieces of a weapon or of anything else in props.js that hang in the air instead of touching the rest of it
import * as THREE from 'three';
import { MODELS } from '../src/weapons/models.js';
import { PROPS, prop } from '../src/weapons/props.js';
const GAP = 3e-4; // closer than this counts as touching
const T = new THREE.Triangle(),
  q = new THREE.Vector3(),
  ray = new THREE.Ray(),
  box = a => new THREE.Box3().setFromPoints(a),
  near = (a, b) =>
    a.min.x - GAP < b.max.x &&
    b.min.x - GAP < a.max.x &&
    a.min.y - GAP < b.max.y &&
    b.min.y - GAP < a.max.y &&
    a.min.z - GAP < b.max.z &&
    b.min.z - GAP < a.max.z;
/** all closed shells of a model: triangles that share corners */
function shells(group) {
  const out = [];
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || !o.parent?.name) return; // labels hang on the group itself
    const P = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).attributes.position,
      up = [],
      at = new Map(),
      root = i => (up[i] === i ? i : (up[i] = root(up[i]))),
      by = new Map();
    const pts = Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld));
    pts.forEach((v, i) => {
      const k = v.toArray().map(x => Math.round(x * 2e5)).join(); // prettier-ignore
      up[i] = i % 3 ? up[i - (i % 3)] : i;
      if (at.has(k)) up[root(i)] = root(at.get(k));
      else at.set(k, i);
    });
    for (let i = 0; i < pts.length; i += 3) {
      const r = root(i),
        a = [pts[i], pts[i + 1], pts[i + 2]];
      if (!by.has(r)) by.set(r, []);
      by.get(r).push({ a, box: box(a) });
    }
    for (const tris of by.values()) out.push({ part: o.parent.name, tris, box: tris.reduce((b, t) => b.union(t.box), new THREE.Box3()) });
  });
  return out;
}
const pierces = (a, b, t) => {
  ray.origin.copy(a);
  ray.direction.copy(b).sub(a);
  const l = ray.direction.length();
  ray.direction.divideScalar(l || 1);
  return ray.intersectTriangle(...t.a, false, q) && q.distanceTo(a) <= l;
};
const close = (p, t) =>
  T.set(...t.a)
    .closestPointToPoint(p, q)
    .distanceTo(p) < GAP;
const edges = ({ a }) => a.map((p, i) => new THREE.Line3(p, a[(i + 1) % 3]));
const gapped = (e, f) => e.distanceSqToLine3(f) < GAP * GAP;
const meet = (s, t) =>
  s.a.some((p, i) => close(p, t) || pierces(p, s.a[(i + 1) % 3], t)) ||
  t.a.some((p, i) => close(p, s) || pierces(p, t.a[(i + 1) % 3], s)) ||
  edges(s).some(e => edges(t).some(f => gapped(e, f)));
/** inside another piece nobody sees it, so it cannot hang in the air */
const within = (s, o) => {
  if (!o.box.containsPoint(s.tris[0].a[0])) return false;
  ray.origin.copy(s.tris[0].a[0]);
  ray.direction.set(0.31, 0.83, 0.47).normalize();
  return o.tris.filter(t => ray.intersectTriangle(...t.a, false, q)).length % 2 === 1;
};
const touch = (s, o) => {
  if (!near(s.box, o.box)) return false;
  const A = s.tris.filter(t => near(t.box, o.box)),
    B = o.tris.filter(t => near(t.box, s.box));
  return A.some(a => B.some(b => near(a.box, b.box) && meet(a, b))) || within(s, o) || within(o, s);
};
let bad = 0;
for (const id of [...Object.keys(MODELS), ...PROPS]) {
  if (process.argv[2] && process.argv[2] !== id) continue;
  const L = shells(MODELS[id]?.().group ?? prop(id)),
    islands = [];
  for (const left = new Set(L); left.size;) {
    const [first] = left,
      I = [first];
    left.delete(first);
    for (const s of I) for (const o of left) if (touch(s, o)) (I.push(o), left.delete(o));
    islands.push(I);
  }
  islands.sort((a, b) => b.length - a.length);
  for (const I of islands.slice(1)) {
    const b = I.reduce((b, s) => b.union(s.box), new THREE.Box3()),
      f = v => v.toArray().map(x => (x * 1000).toFixed(1)).join(' '); // prettier-ignore
    bad++;
    console.log('FAIL', id, [...new Set(I.map(s => s.part))].join('+'), I.length, 'pieces hang in the air, mm from', f(b.min), 'to', f(b.max));
  }
}
console.log(bad ? bad + ' loose groups' : 'ok   nothing on a model hangs in the air');
process.exit(bad ? 1 : 0);
