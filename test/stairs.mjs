// node test/stairs.mjs   walks under and over a flight of stairs with the real controller
import { makeKit } from '../src/mapkit.js';
import { Collider, Mover } from '../src/physics.js';
import { V } from '../src/util.js';
const k = makeKit();
k.box(0, -1, 0, 40, 1, 40, 'floor', { sym: false });
k.ramp(0, 6, 0, 0, -6, 6, 3, 'stone', { sym: false });
const col = new Collider(k.finish().collide);
let bad = 0;
const ok = (c, t) => (c || bad++, console.log(c ? 'ok  ' : 'FAIL', t));
/** walk with W held for n seconds */
const walk = (p, yaw, sec, crouch = false) => {
  const m = new Mover(col);
  m.reset(p, yaw);
  let minY = 9,
    jit = 0,
    last = null;
  for (let i = 0; i < sec * 120; i++) {
    m.step({ x: 0, z: -1, jump: false, sprint: false, crouch, crouchEdge: false, ads: false }, 1 / 120);
    minY = Math.min(minY, m.pos.y);
    if (last && i > sec * 90) jit = Math.max(jit, m.pos.distanceTo(last));
    last = m.pos.clone();
  }
  return { p: m.pos, minY, jit };
};
let r = walk(V(-8, 0.05, -4), -Math.PI / 2, 2.6);
ok(r.p.x > 5, 'crosses under the high end: x=' + r.p.x.toFixed(2));
r = walk(V(0, 0.05, 9), 0, 2.6);
ok(r.p.y > 5.3 || r.p.z < -6, 'climbs the stairs: ' + r.p.toArray().map(x => x.toFixed(2)));
r = walk(V(0, 0.05, -10), Math.PI, 3);
ok(r.minY > -0.1 && r.p.z < 6 && r.p.z > -4, 'stops where the ceiling gets low: ' + r.p.toArray().map(x => x.toFixed(2)));
ok(r.jit < 0.02, 'does not jitter there: ' + r.jit.toFixed(4));
process.exit(bad ? 1 : 0);
