// node test/stairs.mjs   walks under and over a flight of stairs with the real controller
import { makeKit } from '../src/mapkit.js';
import { Collider, Mover } from '../src/physics.js';
import { V } from '../src/util.js';
const k = makeKit();
k.box(0, -1, 0, 40, 1, 40, 'floor', { sym: false });
k.ramp(0, 6, 0, 0, -6, 6, 3, 'stone', { sym: false });
k.ramp(-14, 4.3, 0, -14, 0, 4.3, 3, 'stone', { sym: false });
k.ramp(20, 0, 0, 20, -14, 7, 6, 'stone', { sym: false });
k.box(-17.6, 0, 12, 3, 0.3, 4, 'stone', { sym: false });
k.box(-17.6, 0, 19, 3, 0.5, 2, 'stone', { sym: false });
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
// standing still on a slope
for (const [name, x, slope] of [
  ['ramp', 0, 6],
  ['steep ramp', -14, 4.3]
]) {
  const m = new Mover(col);
  m.reset(V(x, 3.3, slope / 2 - 0.1), 0);
  const idle = { x: 0, z: 0, jump: false, sprint: false, crouch: false, crouchEdge: false, ads: false };
  for (let i = 0; i < 120; i++) m.step(idle, 1 / 120);
  const at = m.pos.clone();
  for (let i = 0; i < 1200; i++) m.step(idle, 1 / 120);
  ok(m.grounded && m.pos.distanceTo(at) < 0.01, `stands still on the ${name}: ${m.pos.distanceTo(at).toFixed(3)} m in ten seconds`);
}
// kerbs
let over = 0;
for (let i = 0; i < 20; i++) over += walk(V(-17.6, 0.05, 16.5 + i * 0.0137), 0, 0.8).p.z < 13;
ok(over === 20, `walks over a kerb of 30 cm: ${over} of 20 times`);
r = walk(V(-17.6, 0.05, 16.5), Math.PI, 0.8);
ok(r.p.z < 18 && r.p.y < 0.05, 'but not over half a metre: ' + r.p.toArray().map(x => x.toFixed(2)));
// a slide: a little further than running on the flat, short uphill, and no taking off
const slide = (x, z) => {
  const m = new Mover(col);
  m.reset(V(x, 0.05, z), 0);
  let from = null,
    air = 0;
  for (let i = 0; i < 600; i++) {
    const go = m.pos.z < from?.z || m.pos.z < 0 || (z > 9 && i > 60);
    m.step({ x: 0, z: -1, jump: false, sprint: true, crouch: go, crouchEdge: go && !from, ads: false }, 1 / 120);
    if (m.sliding) {
      from ||= m.pos.clone();
      if (!m.grounded) air++;
    } else if (from) break;
  }
  return { d: Math.hypot(m.pos.x - from.x, m.pos.z - from.z), air };
};
const flat = slide(8, 18);
ok(flat.d > 6 && flat.d < 10, `slides ${flat.d.toFixed(1)} m on the flat`);
const up = slide(20, 4);
ok(up.d < flat.d * 0.6 && !up.air, `and ${up.d.toFixed(1)} m uphill, on the ground all the way`);
process.exit(bad ? 1 : 0);
