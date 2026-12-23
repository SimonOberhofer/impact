// node test/nav.mjs <map id>   checks bot navigation, spawns, pickups, launch pads, ropes and zones without a browser
import { buildMap } from '../src/mapkit.js';
import { Collider, Mover } from '../src/physics.js';
import { Nav } from '../src/nav.js';
import { V } from '../src/util.js';
const def = (await import(`../src/maps/${process.argv[2] || 'citadel'}.js`)).default,
  m = buildMap(def),
  c = new Collider(m.collide, m.zips),
  n = new Nav(c, m);
let bad = 0;
const fail = (...a) => {
    bad++;
    console.log('BAD ', ...a);
  },
  f = p =>
    p
      .toArray()
      .map(x => x.toFixed(1))
      .join();
let verts = 0;
for (const g of Object.values(m.visual)) verts += g.attributes.position.count;
console.log(def.name, 'vertices', verts, 'triangles', m.collide.attributes.position.count / 3, 'nodes', n.N.length, 'reachable', n.good.length);
if (verts > 130000) fail('too many vertices, the baked light gets large');
const goal = m.heavy || m.center;
for (const p of [...m.spawns.map(s => s.p), ...m.ammo]) {
  const q = n.near(p);
  if (!q || Math.abs(p.y - q.y) > 0.4) fail('no walkable node at', f(p));
  else if (!n.path(p, goal)) fail('no path to the middle from', f(p));
  else if (!n.path(goal, p)) fail('no path from the middle to', f(p));
}
for (const z of m.zones) {
  const q = n.near(z),
    h = c.ray(z.clone().add(V(0, 0.5, 0)), V(0, -1, 0), 3),
    walk = [0, 1].map(t => {
      const L = m.spawns.filter(s => s.team === t).map(s => n.path(s.p, z)?.length ?? 1e3);
      return Math.round(L.reduce((a, b) => a + b, 0) / L.length);
    });
  if (Math.abs(q.y - z.y) > 0.4 || !h || Math.abs(h.point.y - z.y) > 0.12) fail('zone not on the floor', f(z), 'floor at', h?.point.y.toFixed(2));
  console.log('zone', f(z), 'walk for blue and red', walk.join(' / '));
}
for (const s of m.spawns) {
  const v = new Mover(c);
  v.reset(s.p, s.yaw);
  for (let i = 0; i < 120; i++) v.step({ x: 0, z: 0 }, 1 / 120);
  if (!v.grounded || v.pos.distanceTo(s.p) > 0.3) fail('spawn not on free ground', f(s.p), 'ends at', f(v.pos));
}
for (const p of m.pads) {
  const v = new Mover(c);
  v.reset(p.a, 0);
  v.vel.copy(p.v);
  v.pos.y += 0.2;
  v.launched = 1;
  let i = 0;
  do v.step({ x: 0, z: 0 }, 1 / 120);
  while (!v.grounded && ++i < 600);
  if (v.pos.distanceTo(p.b) > 1.6) fail('pad misses', f(p.b), 'lands at', f(v.pos));
}
for (const r of m.zips)
  for (const [a, b] of [
    [r.a, r.b],
    [r.b, r.a]
  ]) {
    const v = new Mover(c);
    v.reset(V(a.x, a.y - 2.45, a.z), Math.atan2(a.x - b.x, a.z - b.z));
    for (let i = 0; i < 30; i++) v.step({ x: 0, z: 0 }, 1 / 120);
    if (!v.grounded || v.pos.distanceTo(V(a.x, a.y - 2.5, a.z)) > 0.3) fail('rope does not start on free ground', f(a), 'stands at', f(v.pos));
    v.step({ x: 0, z: 0, jump: true }, 1 / 120);
    if (!v.zip) fail('rope out of reach', f(a));
    for (let i = 0; i < 600 && !v.grounded; i++) v.step({ x: 0, z: 0 }, 1 / 120);
    if (v.pos.distanceTo(V(b.x, b.y - 2.5, b.z)) > 2.6) fail('rope misses', f(b), 'lands at', f(v.pos));
  }
// every node the bots may choose is a place a player can leave again, not the inside of a block
const leaves = q => {
  for (let k = 0; k < 8; k++) {
    const v = new Mover(c);
    v.reset(V(q.x, q.y + 0.05, q.z), (k * Math.PI) / 4);
    for (let i = 0; i < 120; i++) {
      v.step({ x: 0, z: -1, jump: i === 10 || i === 45, sprint: true }, 1 / 80);
      if (Math.hypot(v.pos.x - q.x, v.pos.z - q.z) > 2.2) return true;
    }
  }
  return false;
};
for (const q of n.N) if (n.ok[q.id] && !leaves(q)) fail('trapped at', f(V(q.x, q.y, q.z)));
const eye = s => s.p.clone().add(V(0, 1.6, 0));
let seen = 0,
  pairs = 0;
for (let i = 0; i < m.spawns.length; i++)
  for (let j = 0; j < i; j++) {
    pairs++;
    if (c.los(eye(m.spawns[i]), eye(m.spawns[j]))) seen++;
  }
console.log('spawns', m.spawns.length, 'pairs that see each other', seen, 'of', pairs);
console.log(bad ? bad + ' problems' : 'all good');
