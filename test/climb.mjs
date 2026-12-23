// node test/climb.mjs <map id> [height]
// random parkour: how high can a player get, and can they leave the map or get stuck?
import { buildMap } from '../src/mapkit.js';
import { Collider, Mover } from '../src/physics.js';
import { Nav } from '../src/nav.js';
import { V, rng } from '../src/util.js';
const id = process.argv[2],
  m = buildMap((await import(`../src/maps/${id}.js`)).default),
  c = new Collider(m.collide, m.zips),
  n = new Nav(c, m),
  r = rng(9),
  hi = new Map(),
  par = new Map(),
  LIM = +process.argv[3] || 9.3,
  stuck = [],
  t0 = Date.now();
let runs = 0,
  falls = 0,
  out = 0;
let pool = n.N.filter(q => n.ok[q.id]).map(q => V(q.x, q.y + 0.05, q.z));
// leaping off a rope is one more way up
for (const z of m.zips)
  for (let s = 1; s < z.len; s++)
    pool.push(
      z.a
        .clone()
        .addScaledVector(z.d, s)
        .add(V(0, -2.15, 0))
    );
const base = pool.length;
while (Date.now() - t0 < 20000) {
  const v = new Mover(c),
    hiPick = r() < 0.5 && pool.length > base,
    a = hiPick ? pool[base + ((r() * (pool.length - base)) | 0)] : pool[(r() * pool.length) | 0];
  v.reset(a, r() * 6.283);
  runs++;
  let air = 0,
    lastG = a.clone();
  for (let i = 0; i < 300; i++) {
    const j = i === 14 || (!v.grounded && v.vel.y < 0.6 && v.jumps < 2);
    v.step({ x: 0, z: -1, jump: j, sprint: true, crouch: false }, 1 / 100);
    v.ev.length = 0;
    if (v.pos.y < -3) {
      falls++;
      break;
    }
    if (v.grounded && i > 40) {
      const y = v.pos.y;
      if (y > 5.2) {
        const k = [Math.round(v.pos.x), Math.round(y), Math.round(v.pos.z)].join();
        if (!hi.has(k)) {
          hi.set(k, y);
          const p = v.pos.clone();
          p.from = a;
          pool.push(p);
        }
      }
      break;
    }
  }
}
// stuck test: from random ground points, walking in 8 directions with jumps must move somewhere
for (let i = 0; i < 250; i++) {
  const a = pool[(r() * base) | 0];
  let best = 0;
  for (let k = 0; k < 8; k++) {
    const v = new Mover(c);
    v.reset(a, k * 0.785);
    for (let q = 0; q < 90; q++) v.step({ x: 0, z: -1, jump: q === 10, sprint: true }, 1 / 100);
    best = Math.max(best, v.pos.distanceTo(a));
  }
  if (best < 2)
    stuck.push(
      a
        .toArray()
        .map(x => x.toFixed(1))
        .join()
    );
}
const H = [...hi].sort((a, b) => b[1] - a[1]);
console.log(
  id,
  'runs',
  runs,
  'falls',
  falls,
  'high spots',
  H.length,
  'top',
  H.slice(0, 8)
    .map(h => h[0])
    .join(' | '),
  'stuck',
  stuck.length,
  stuck.slice(0, 4).join(' ')
);

const f = p =>
  p
    .toArray()
    .map(x => x.toFixed(1))
    .join();
const T = pool.filter(p => p.y > LIM);
let seen = new Set();
for (const p of T) {
  let q = p;
  const L = [f(p)];
  while (q.from) {
    q = q.from;
    L.push(f(q));
  }
  const k = L[1];
  if (seen.has(k) || seen.size > 7) continue;
  seen.add(k);
  console.log('  ', L.reverse().join(' > '));
}
