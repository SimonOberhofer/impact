// node test/overlap.mjs [map id ...]   finds blocks that lie inside each other: things in the way on a flight of stairs, and furniture stuck in something else
import { inside, isWay, loadMap, mapIds, piecesOf } from './_pieces.mjs';
import { V } from '../src/util.js';
const ids = process.argv.length > 2 ? process.argv.slice(2) : await mapIds(),
  f = a => a.map(x => +x.toFixed(2)).join(),
  say = p => `${p.part || 'block'} in ${p.mat}, line ${p.call.split('<').pop()} [${f(p.lo)} .. ${f(p.hi)}]`,
  line = p => +p.call.split('<').pop(),
  size = p => p.h[0] * p.h[1] * p.h[2] * 8;
let bad = 0;
const fail = t => (bad++, console.log('FAIL', t));

/** everything within the space that a body needs to walk over the stairs, except for parapets that run along them */
const blocked = ({ from, to, w }, pieces) => {
  const way = V().subVectors(to, from),
    L = Math.hypot(way.x, way.z),
    side = V(way.z / L, 0, -way.x / L),
    found = new Map();
  for (let t = -0.5; t < L + 0.5; t += 0.1)
    for (let s = 0.05 - w / 2; s < w / 2; s += 0.1)
      for (const up of [0.12, 0.3, 0.6, 1, 1.4, 1.75]) {
        const q = from
          .clone()
          .addScaledVector(way, t / L)
          .addScaledVector(side, s);
        q.y = from.y + way.y * Math.min(1, Math.max(0, t / L)) + up;
        for (const p of pieces) {
          if (!inside(p, q)) continue;
          const d = found.get(p) || { t0: t, deep: 0 };
          d.t1 = t;
          d.deep = Math.max(d.deep, w / 2 - Math.abs(s));
          found.set(p, d);
        }
      }
  for (const [p, d] of found) if (d.deep < 0.25 && (d.t1 - d.t0 > L * 0.6 || d.t0 > L - 0.3 || d.t1 < 0)) found.delete(p);
  return found.keys();
};
/** how far two pieces reach into each other: the shortest way to pull them apart, and its direction */
const depth = (a, b) => {
  const d = V().subVectors(a.c, b.c),
    reach = (p, x) => p.ax.reduce((s, y, i) => s + Math.abs(y.dot(x)) * p.h[i], 0);
  let best = { by: Infinity };
  for (const x of [...a.ax, ...b.ax]) {
    const by = reach(a, x) + reach(b, x) - Math.abs(d.dot(x));
    if (by < best.by) best = { by, up: Math.abs(x.y) > 0.7 };
  }
  return best;
};
/** round pieces fill less than their box: is any point of a really inside of b? */
const meets = (a, b) => {
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++)
      for (let k = -4; k <= 4; k++) {
        const q = a.c.clone();
        [i, j, k].forEach((n, m) => q.addScaledVector(a.ax[m], (n / 4) * a.h[m]));
        if (inside(b, q, 0.05)) return true;
      }
  return false;
};
for (const id of ids) {
  const { pieces, flights } = piecesOf(id, await loadMap(id)),
    was = bad,
    // of the ring of rock around a map only the bounds are known, and they hold everything
    hard = pieces.filter(p => p.mat !== 'water' && p.mat !== 'leaf' && !(p.rough && size(p) > 9000));
  for (const s of flights)
    if (!s.twin && isWay(s)) for (const p of blocked(s, hard)) fail(`${id}: on the stairs of line ${s.call.split('<').pop()} stands ${say(p)}`);
  const solid = hard.filter(p => p.solid && !p.rough && p.ax[1].y > 0.99),
    thing = p => Math.max(...p.h) < 2.6 && Math.min(...p.h) > 0.12 && p.h[1] > 0.25 && size(p) < 16 && p.hi[1] > 0.1,
    seen = new Set();
  for (const a of solid)
    for (const b of solid) {
      // ground and whole buildings may hold things, one thing is built from pieces on neighbouring lines, a pillar stands in the middle of its foot, and the same material grows together
      if (
        a === b ||
        !thing(a) ||
        size(b) > 100 ||
        Math.abs(line(a) - line(b)) < 4 ||
        a.mat === b.mat ||
        Math.hypot(a.c.x - b.c.x, a.c.z - b.c.z) < 0.1
      )
        continue;
      const { by, up } = depth(a, b),
        key = [a.call, b.call].sort().join();
      if (by < (up ? 0.35 : 0.2) || seen.has(key) || !meets(a, b)) continue;
      seen.add(key);
      fail(`${id}: ${by.toFixed(2)} m inside each other: ${say(a)} and ${say(b)}`);
    }
  if (bad === was) console.log(`ok   ${id}: ${pieces.length} pieces, ${flights.length} flights of stairs`);
}
process.exit(bad ? 1 : 0);
