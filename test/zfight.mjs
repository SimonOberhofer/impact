// node test/zfight.mjs <map id>   finds visible faces that lie in the same plane and overlap (they flicker on screen)
import { buildMap, MATS } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { V } from '../src/util.js';
const id = process.argv[2],
  m = buildMap((await import(`../src/maps/${id}.js`)).default),
  col = new Collider(m.collide, m),
  P = new Map(),
  a = V(),
  b = V(),
  c = V(),
  n = V(),
  u = V();
const plane = (n, d, o) => [n.x, n.y, n.z].map(x => Math.round(x * 200) + 0).join() + '|' + Math.floor(d / 0.006 + o * 0.5) + '|' + o;
for (const mat of MATS) {
  const g = m.visual[mat];
  if (!g || mat === 'leaf' || mat === 'rock') continue;
  const p = g.attributes.position,
    I = g.index.array;
  for (let i = 0; i < I.length; i += 3) {
    a.fromBufferAttribute(p, I[i]);
    b.fromBufferAttribute(p, I[i + 1]);
    c.fromBufferAttribute(p, I[i + 2]);
    n.subVectors(b, a).cross(u.subVectors(c, a));
    const area = n.length() / 2;
    if (area < 0.004) continue;
    n.normalize();
    if (n.y < -0.9 && a.y < -0.5) continue;
    const d = n.dot(a),
      T = { mat, a: a.clone(), b: b.clone(), c: c.clone(), n: n.clone(), area, d };
    for (const o of [0, 1]) {
      const k = plane(n, d, o);
      let L = P.get(k);
      if (!L) P.set(k, (L = []));
      L.push(T);
    }
  }
}
/** is q on triangle t, seen from the front? */
const inside = (q, t) => {
  const s = (x, y) => u.subVectors(y, x).cross(V().subVectors(q, x)).dot(t.n);
  return s(t.a, t.b) > 1e-4 && s(t.b, t.c) > 1e-4 && s(t.c, t.a) > 1e-4;
};
/** nobody sees a face that stands flat on another one, such as the bottom of a box on the floor */
const pressed = (q, t) => {
  const n = t.n.clone().negate();
  return [0, 1].some(o => P.get(plane(n, -t.d, o))?.some(s => inside(q, s)));
};
const hits = new Map();
for (const L of P.values()) {
  if (L.length < 2) continue;
  for (const t of L) {
    const q = V().add(t.a).add(t.b).add(t.c).divideScalar(3);
    for (const s of L) {
      if (s === t || s.a.distanceToSquared(q) > 400 || !inside(q, s) || Math.abs(s.n.dot(q) - s.d) > 0.004 || pressed(q, t)) continue;
      const o = q.clone().addScaledVector(t.n, 0.03),
        up = col.ray(o, V(0.13, 0.97, 0.2).normalize(), 60),
        si = col.ray(o, t.n, 60);
      if ((up && up.back) || (si && si.back)) continue;
      const k = [t.mat, s.mat].sort().join('/') + ' @ ' + [q.x, q.y, q.z].map(x => Math.round(x / 2) * 2).join();
      hits.set(k, (hits.get(k) || 0) + t.area);
      break;
    }
  }
}
const R = [...hits].sort((x, y) => y[1] - x[1]),
  diff = R.filter(([k]) => {
    const [x, y] = k.split(' @ ')[0].split('/');
    return x !== y;
  });
console.log(
  id,
  'overlapping spots',
  R.length,
  'with different materials',
  diff.length,
  '\n ',
  diff
    .slice(0, 14)
    .map(([k, v]) => k + ' ' + v.toFixed(2) + 'm2')
    .join('\n  '),
  '\n  same material:',
  R.filter(r => !diff.includes(r))
    .slice(0, 10)
    .map(([k, v]) => k + ' ' + v.toFixed(2))
    .join(' ; ')
);
