// node test/flights.mjs [map id ...]   walks up and down every flight of stairs on every map, in the middle and along both sides, with the real controller
import { isWay, loadMap, mapIds, piecesOf } from './_pieces.mjs';
import { buildMap } from '../src/mapkit.js';
import { Collider, Mover } from '../src/physics.js';
import { V } from '../src/util.js';
const ids = process.argv.length > 2 ? process.argv.slice(2) : await mapIds();
let bad = 0;
for (const id of ids) {
  const def = await loadMap(id),
    m = buildMap(def),
    col = new Collider(m.collide, m),
    was = bad;
  let n = 0;
  const flights = piecesOf(id, def).flights.filter(isWay);
  for (const { from: foot, to: head, w } of flights) {
    const along = V(head.x - foot.x, 0, head.z - foot.z),
      L = along.length();
    along.divideScalar(L);
    const side = V(along.z, 0, -along.x);
    for (const up of [1, 0])
      for (const lane of [0, 1, -1])
        for (const sprint of [false, true]) {
          n++;
          const from = up ? foot : head,
            way = along.clone().multiplyScalar(up ? 1 : -1),
            v = new Mover(col),
            at = from
              .clone()
              .addScaledVector(side, lane * (w / 2 - 0.42))
              .addScaledVector(way, 0.45);
          at.y += (up ? 1 : -1) * ((head.y - foot.y) / L) * 0.45 + 0.08;
          v.reset(at, Math.atan2(-way.x, -way.z));
          let slow = 0,
            far = 0,
            where = null;
          for (let i = 0; i < 600 && far < L + 0.3; i++) {
            v.step({ x: 0, z: -1, sprint }, 1 / 120);
            far = v.pos.clone().sub(from).dot(way);
            if (i > 40 && v.vel.dot(way) < 2 && far < L + 0.3 && ++slow === 12) where = v.pos.clone();
          }
          if (far >= L + 0.3 && !where) continue;
          bad++;
          console.log(
            `FAIL ${id}: stairs ${foot.toArray()} > ${head.toArray()} going ${up ? 'up' : 'down'}, ${lane ? (lane > 0 ? 'one side' : 'other side') : 'middle'}, stuck at ${(where || v.pos).toArray().map(q => q.toFixed(2))}`
          );
        }
  }
  if (bad === was) console.log(`ok   ${id}: ${n} walks over ${flights.length} flights of stairs`);
}
process.exit(bad ? 1 : 0);
