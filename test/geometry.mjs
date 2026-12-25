// node test/geometry.mjs   finds broken normals, which turn into black or blinking pixels on some graphics cards,
// walls one can see through, water that is none, gaps between glove and sleeve, and faces of a model that lie in the same plane, which flicker
import * as THREE from 'three';
import { MODELS } from '../src/weapons/models.js';
import { PROPS, prop } from '../src/weapons/props.js';
import { MAT } from '../src/weapons/materials.js';
import { buildHand, WRIST } from '../src/weapons/hands.js';
import { HAND, geos } from '../src/avatar/body.js';
import { BONES, FORE, INVERSE } from '../src/avatar/skeleton.js';
import { MAPS, RANGE } from '../src/maps/index.js';
import { buildMap } from '../src/mapkit.js';
import { MATS, LIGHTS, MATERIALS, isClear, soundOf, themeOf } from '../src/theme.js';
import { Surfaces } from '../src/surfaces.js';
import { Space } from '../src/space.js';
import { DRIFT } from '../src/drift.js';
import { LANDS } from '../src/backdrop.js';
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
const walk = (name, o) => o.traverse(m => m.isMesh && m.geometry.attributes.normal && check(name + ' ' + (m.parent?.name || ''), m.geometry));
/** faces of different materials that look the same way, less than a tenth of a millimetre apart and on top of each other */
const flicker = (id, group) => {
  const byWay = new Map(),
    found = new Map();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || o.userData.label || !o.geometry.attributes.normal) return; // flames have none
    const P = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).attributes.position,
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
for (const id of [...Object.keys(MODELS), ...PROPS]) {
  const group = MODELS[id]?.().group ?? prop(id);
  walk(id, group);
  flicker(id, group);
}
walk('hand', buildHand(false));
walk('hand left', buildHand(true));
for (const far of [false, true]) {
  const G = geos(far),
    P = G.body.whole.attributes.position,
    I = G.body.torn.attributes.skinIndex,
    p = new THREE.Vector3(),
    reach = {};
  for (const m in G) check('soldier ' + m, G[m].whole);
  // glove and sleeve both reach past the wrist, otherwise a bent hand floats in front of the arm
  for (let i = 0; i < P.count; i++) {
    const n = BONES[I.getX(i)],
      s = n.at(-1);
    if (!/^(fa|hd)[LR]$/.test(n)) continue;
    const d = p.fromBufferAttribute(P, i).applyMatrix4(INVERSE[BONES.indexOf('fa' + s)]).y + FORE;
    reach[n] = Math.min(reach[n] ?? 9, d);
  }
  for (const s of ['L', 'R'])
    if (reach['fa' + s] > -0.01 || reach['hd' + s + 1] < WRIST.z * HAND + 0.02) (bad++, console.log('FAIL gap at the wrist', s, far));
}
// the materials as the game sets them up, only without a graphics card
const surf = new Surfaces({ getRenderTarget() {}, setRenderTarget() {}, render() {} }, { time: { value: 0 }, sun: null, space: new Space() }),
  SOUNDS = ['stone', 'metal', 'wood', 'soft', 'glass', 'water'];
for (const m of [...MAPS, RANGE]) {
  const { visual } = buildMap(m),
    T = themeOf(m),
    fail = t => (bad++, console.log('FAIL', m.id, t));
  surf.apply(T);
  for (const [k, g] of Object.entries(visual)) check(m.id + ' ' + k, g);
  for (const [k] of T.drift) if (!DRIFT[k]) fail(`nothing called ${k} can drift through the air`);
  for (const k of MATS) {
    const wet = k === 'water';
    if (!LIGHTS[k] && !MATERIALS[T.tex[k]]) fail(`${k} has the unknown texture ${T.tex[k]}`);
    if (isClear(T, k) !== wet) fail(`${k} looks like ${T.tex[k]}: only water may be clear, and it has to be`);
    if ((surf.mats[k].transparent || surf.mats[k].opacity < 1) !== wet) fail(`one can see through ${k}`);
    if (!SOUNDS.includes(soundOf(T, k)) || (soundOf(T, k) === 'water') !== wet) fail(`${k} sounds like ${soundOf(T, k)}`);
  }
}
for (const k in LANDS) check('horizon ' + k, LANDS[k]());
console.log(bad ? bad + ' broken places' : 'ok   all normals fine, only water is clear, no weapon flickers');
process.exit(bad ? 1 : 0);
