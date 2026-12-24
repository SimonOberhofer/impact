// node test/sight.mjs <id>: sight-line statistics
import { buildMap } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { Nav } from '../src/nav.js';
import { V, rng } from '../src/util.js';
const d = (await import(`../src/maps/${process.argv[2]}.js`)).default,
  m = buildMap(d),
  c = new Collider(m.collide, m),
  n = new Nav(c, m),
  r = rng(5),
  E = q => V(q.x, q.y + 1.5, q.z);
const ok = n.N.filter(q => n.ok[q.id]);
const S = ok.filter(() => r() < 450 / ok.length);
let vis = 0,
  tot = 0;
const L = [];
const ex = S.map(a => {
  let k = 0;
  for (const b of S)
    if (a !== b) {
      tot++;
      if (c.los(E(a), E(b))) {
        vis++;
        k++;
        L.push([Math.hypot(a.x - b.x, a.z - b.z), a, b]);
      }
    }
  return k / (S.length - 1);
});
L.sort((a, b) => b[0] - a[0]);
const f = q => [q.x, q.y.toFixed(1), q.z].join();
console.log(
  d.name,
  'ok nodes',
  ok.length,
  'visible',
  ((vis / tot) * 100).toFixed(1) + '%',
  'sight median',
  L[L.length >> 1][0].toFixed(1),
  'p95',
  L[(L.length * 0.05) | 0][0].toFixed(1),
  'max',
  L[0][0].toFixed(1),
  f(L[0][1]),
  '->',
  f(L[0][2])
);
const by = {};
for (const q of ok) {
  const k = Math.round(q.y);
  by[k] = (by[k] || 0) + 1;
}
console.log('floor height share', JSON.stringify(by), 'dead (one-way) ', n.N.length - ok.length);
for (const s of m.spawns) {
  const k = S.filter(b => c.los(V(s.p.x, s.p.y + 1.5, s.p.z), E(b))).length / S.length,
    o = m.spawns.filter(t => t !== s && c.los(V(s.p.x, s.p.y + 1.5, s.p.z), V(t.p.x, t.p.y + 1.5, t.p.z))).length;
  console.log(
    '  spawn',
    s.p
      .toArray()
      .map(x => x.toFixed(1))
      .join(),
    'exposed',
    (k * 100).toFixed(0) + '%',
    'sees spawns',
    o,
    'min dist',
    Math.min(...m.spawns.filter(t => t !== s).map(t => t.p.distanceTo(s.p))).toFixed(1)
  );
}
// travel times between random good nodes at sprint speed
let T = 0,
  k = 0;
for (let i = 0; i < 40; i++) {
  const a = n.good[(r() * n.good.length) | 0],
    b = n.good[(r() * n.good.length) | 0],
    p = n.path(V(a.x, a.y, a.z), V(b.x, b.y, b.z));
  if (!p) continue;
  let l = 0;
  for (let j = 1; j < p.length; j++) l += Math.hypot(p[j].x - p[j - 1].x, p[j].z - p[j - 1].z);
  T += l;
  k++;
}
console.log('average way', (T / k).toFixed(1) + ' m');
