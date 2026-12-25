// node test/solid.mjs [map id ...]   nothing looks solid from one side and is missing from the other: no face of a map, a weapon, a thing or
// a soldier shows its back, which is not drawn, to where somebody can stand. Without a browser
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMap } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { Nav } from '../src/nav.js';
import { LIGHTS, MATERIALS, themeOf } from '../src/theme.js';
import { MODELS } from '../src/weapons/models.js';
import { PROPS, prop } from '../src/weapons/props.js';
import { geos } from '../src/avatar/body.js';
import { BONES } from '../src/avatar/skeleton.js';
import { V } from '../src/util.js';
import { loadMap, mapIds, piecesOf } from './_pieces.mjs';

const ask = process.argv.slice(2);
let bad = 0;
const fail = t => (bad++, console.log('FAIL', t));

/** surfaces with an open edge, each as the numbers of its triangles. A closed one can only show its back to somebody inside it */
function sheets(P) {
  const ids = new Map(),
    root = [],
    at = new Int32Array(P.length / 3),
    find = i => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    };
  for (let i = 0; i < at.length; i++) {
    const k = `${Math.round(P[i * 3] * 5000)},${Math.round(P[i * 3 + 1] * 5000)},${Math.round(P[i * 3 + 2] * 5000)}`;
    let n = ids.get(k);
    if (n === undefined) (ids.set(k, (n = root.length)), root.push(n));
    at[i] = n;
  }
  const edges = new Map(),
    N = root.length;
  for (let t = 0; t < at.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = at[t + e],
        b = at[t + ((e + 1) % 3)];
      if (a === b) continue;
      root[find(a)] = find(b);
      const k = Math.min(a, b) * N + Math.max(a, b);
      edges.set(k, (edges.get(k) || 0) + (a < b ? 1 : -1));
    }
  const open = new Set(),
    out = new Map();
  for (const [k, n] of edges) if (n) open.add(find(k % N));
  for (let t = 0; t < at.length; t += 3) {
    const r = find(at[t]);
    if (!open.has(r)) continue;
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(t / 3);
  }
  return out.values();
}
/** where the backs of `P` (corners of triangles, one after the other) can be seen from one of `eyes`: [[middle, size, eye], ...].
 * tree: all that is in the way. thin: what lies closer together than this counts as one */
function backs(P, tree, eyes, far, thin) {
  const found = [],
    tri = [V(), V(), V()],
    n = V(),
    c = V(),
    d = V(),
    ray = new THREE.Ray();
  for (const T of sheets(P)) {
    const box = new THREE.Box3();
    let seen = 0,
      from = null;
    for (const t of T) for (let k = 0; k < 3; k++) box.expandByPoint(tri[0].fromArray(P, t * 9 + k * 3));
    const some = Math.max(1, Math.floor(T.length / 60));
    for (let i = 0; i < T.length && seen < 3; i += some) {
      tri.forEach((v, k) => v.fromArray(P, T[i] * 9 + k * 3));
      n.subVectors(tri[1], tri[0]).cross(d.subVectors(tri[2], tri[0]));
      if (n.length() < 1e-7) continue;
      n.normalize();
      c.copy(tri[0]).add(tri[1]).add(tri[2]).divideScalar(3);
      for (const eye of eyes) {
        d.subVectors(eye, c);
        const L = d.length();
        // edge-on there is nothing to see
        if (L > far || d.dot(n) > -0.1 * L) continue;
        ray.origin.copy(eye);
        ray.direction.copy(d).divideScalar(-L);
        // free as far as the back, and no other face lies on it that is drawn
        if (tree.raycastFirst(ray, THREE.DoubleSide, 0, L - thin) || tree.raycastFirst(ray, THREE.FrontSide, 0, L + thin)) continue;
        seen++;
        from = eye;
        break;
      }
    }
    if (seen > (T.length > 6 ? 1 : 0)) found.push([box.getCenter(V()), box.getSize(V()), from]);
  }
  return found;
}
const corners = g => (g.index ? g.toNonIndexed() : g).attributes.position.array,
  treeOf = L => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(L.flatMap(P => [...P])), 3));
    return new MeshBVH(g);
  },
  show = (v, d = 1) => v.toArray().map(x => +x.toFixed(d)).join(', '); // prettier-ignore

// ---------- maps, from the height of the eyes wherever bots can walk, standing and in a jump
for (const id of ask.length ? ask : await mapIds()) {
  const def = await loadMap(id),
    map = buildMap(def),
    T = themeOf(def),
    col = new Collider(map.collide),
    nav = new Nav(col, map),
    drawn = Object.entries(map.visual).filter(([k]) => !MATERIALS[T.tex[k]]?.clear),
    tree = treeOf(drawn.map(([, g]) => corners(g))),
    N = nav.good,
    eyes = N.filter((_, i) => i % Math.ceil(N.length / 220) === 0).flatMap(n => {
      const top = col.ray(V(n.x, n.y + 0.5, n.z), V(0, 1, 0), 2.8)?.dist ?? 3;
      return [1.65, Math.max(1.65, Math.min(3.1, 0.2 + top))].map(h => V(n.x, n.y + h, n.z));
    }),
    { pieces } = piecesOf(id, await loadMap(id)),
    said = new Set();
  let count = 0;
  for (const [k, g] of drawn) {
    // leaves and grass are drawn from both sides
    if (LIGHTS[k] || MATERIALS[T.tex[k]].grows === 'leaves') continue;
    for (const [mid, size, eye] of backs(corners(g), tree, eyes, 60, 0.004)) {
      const p = pieces.filter(p => p.mat === k).sort((a, b) => a.c.distanceTo(mid) - b.c.distanceTo(mid))[0],
        where = `${p?.part || 'piece'} of line ${p?.call}`;
      count++;
      if (said.has(where)) continue;
      said.add(where);
      fail(`${id}: ${k} at ${show(mid)}, ${show(size)} m, seen from ${show(eye)}: ${where}`);
    }
  }
  console.log(count ? '    ' : 'ok  ', `${id}: ${eyes.length} places to look from, ${count} pieces with a back to see`);
}

// ---------- weapons, things and soldiers, from all around
const all = [...Array(90).keys()].map(i => {
  const y = 1 - (2 * i + 1) / 90,
    a = i * 2.39996;
  return V(Math.cos(a), y, Math.sin(a)).multiply(V(Math.sqrt(1 - y * y), 1, Math.sqrt(1 - y * y)));
});
const look = (name, L, tight) => {
  // everything is in the way, but only what has one side can be missing
  const tree = treeOf(L.map(([P]) => P)),
    box = new THREE.Box3().setFromArray(L.flatMap(([P]) => [...P])),
    R = box.getSize(V()).length() * 2,
    eyes = all.map(v => v.clone().multiplyScalar(R).add(box.getCenter(V())));
  for (const [P, what, own = P] of L)
    if (what)
      for (const [mid, size] of backs(own, tree, eyes, R * 2, tight))
        if (size.length() > 0.004) fail(`${name}: ${what} at ${show(mid, 3)}, ${show(size, 3)} m`);
};
/** a soldier without the hands: a glove is open at the wrist, and that lies in the sleeve in every pose but the one it is built in */
const held = g => {
  const q = g.index ? g.toNonIndexed() : g,
    b = q.attributes.skinIndex;
  return q.attributes.position.array.filter((_, i) => !BONES[b.getX(Math.floor(i / 9) * 3)].startsWith('hd'));
};
if (!ask.length) {
  for (const id of [...Object.keys(MODELS), ...PROPS]) {
    const group = MODELS[id]?.().group ?? prop(id),
      L = [];
    group.updateMatrixWorld(true);
    group.traverse(o => {
      const m = o.material;
      if (!o.isMesh || o.userData.label || !o.geometry.attributes.normal || m.transparent) return;
      const P = corners(o.geometry.clone().applyMatrix4(o.matrixWorld));
      L.push([P, m.side === THREE.FrontSide && (o.parent?.name || 'body')]);
    });
    look(id, L, 0.0002);
  }
  for (const far of [false, true])
    look(
      far ? 'soldier far away' : 'soldier',
      Object.entries(geos(far)).map(([k, g]) => [corners(g.whole), k, held(g.whole)]),
      far ? 0.004 : 0.0005 // nobody sees a crack from afar
    );
  console.log('     weapons, things and soldiers looked at');
}
console.log(bad ? `${bad} places with a missing side` : 'ok   everything has both its sides');
process.exit(bad ? 1 : 0);
