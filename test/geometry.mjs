// node test/geometry.mjs   finds broken normals, which turn into black or blinking pixels on some graphics cards,
// gaps between glove and sleeve, and faces of a weapon that lie in the same plane, which flicker
import * as THREE from 'three';
import { MODELS } from '../src/weapons/models.js';
import { MAT } from '../src/weapons/materials.js';
import { buildHand, WRIST } from '../src/weapons/hands.js';
import { FOREARM, HAND, geos } from '../src/avatar/body.js';
import { MAPS } from '../src/maps/index.js';
import { buildMap } from '../src/mapkit.js';
let bad = 0;
const check = (name, g) => {
  const n = g.attributes.normal,
    p = g.attributes.position;
  let z = 0;
  for (let i = 0; i < n.count; i++) {
    const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i));
    if (!(l > 0.5) || !Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) z++;
  }
  if (z) (bad++, console.log('FAIL', name, z, 'of', n.count));
};
const walk = (name, o) => o.traverse(m => m.isMesh && check(name + ' ' + (m.parent?.name || ''), m.geometry));
/** faces of different materials that look the same way, less than a tenth of a millimetre apart and on top of each other */
const flicker = (id, group) => {
  const byWay = new Map(),
    found = new Map();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || o.userData.label) return;
    const P = o.geometry.attributes.position,
      mat = Object.keys(MAT).find(k => MAT[k] === o.material) || 'glow';
    for (let i = 0; i < P.count; i += 3) {
      const a = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(P, i + k).applyMatrix4(o.matrixWorld)),
        n = a[1].clone().sub(a[0]).cross(a[2].clone().sub(a[0])),
        area = n.length() / 2;
      if (area < 1e-7) continue;
      n.normalize();
      const key = n.toArray().map(v => Math.round(v * 50)).join(); // prettier-ignore
      if (!byWay.has(key)) byWay.set(key, []);
      byWay.get(key).push({ a, n, area, mat, d: n.dot(a[0]), mid: a[0].clone().add(a[1]).add(a[2]).divideScalar(3) });
    }
  });
  const inside = (p, { a, n }) => a.every((u, i) => a[(i + 1) % 3].clone().sub(u).cross(p.clone().sub(u)).dot(n) >= -1e-9);
  for (const L of byWay.values())
    for (const s of L)
      for (const t of L) {
        if (s.mat === t.mat || s.area > t.area * 4 || Math.abs(t.n.dot(s.mid) - t.d) > 8e-5 || s.n.dot(t.n) < 0.9995) continue;
        if (![s.mid, ...s.a.map(q => q.clone().lerp(s.mid, 0.3))].some(p => inside(p, t))) continue;
        const name = `${id}: ${s.mat} in the surface of ${t.mat} at ${s.mid.toArray().map(v => v.toFixed(2))}`;
        found.set(name, (found.get(name) || 0) + s.area);
      }
  for (const [name, area] of found) if (area > 3e-7) (bad++, console.log('FAIL', name));
};
for (const id in MODELS) {
  const { group } = MODELS[id]();
  walk(id, group);
  flicker(id, group);
}
walk('hand', buildHand(false));
walk('hand left', buildHand(true));
for (const far of [false, true])
  for (const [n, L] of Object.entries(geos(far))) for (const [m, g] of Object.entries(L)) check('soldier ' + n + ' ' + m, g);
// glove and sleeve both reach past the wrist, otherwise a bent hand floats in front of the arm
for (const far of [false, true])
  for (const n of ['L', 'R']) {
    const B = geos(far),
      size = b => new THREE.Box3().setFromBufferAttribute(B[b + n].body.attributes.position);
    if (size('hd').max.z < WRIST.z * HAND + 0.02 || size('fa').min.y > -FOREARM - 0.01) (bad++, console.log('FAIL gap at the wrist', n, far));
  }
for (const m of MAPS) for (const [k, g] of Object.entries(buildMap(m).visual)) check(m.id + ' ' + k, g);
console.log(bad ? bad + ' broken places' : 'ok   all normals fine, no weapon flickers');
process.exit(bad ? 1 : 0);
