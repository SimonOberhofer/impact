// node test/move.mjs   running and sliding in every direction on an endless plain, and where the head of the hit test goes
import * as THREE from 'three';
import { ok } from './_page.mjs';
import { headOf } from '../src/game/player.js';
import { Collider, Mover, STEP } from '../src/physics.js';
import { V } from '../src/util.js';
const world = new Collider(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2).toNonIndexed(), []),
  AHEAD = [0, -1],
  RIGHT = [1, 0],
  BACK = [0, 1];
/** plays keys for so many seconds; edges (jump, crouchEdge) count once */
const hold = (m, [x, z], sec, keys = {}) => {
  for (let i = 0; i < Math.round(sec / STEP); i++) m.step({ x, z, ...keys, ...(i && { jump: false, crouchEdge: false }) }, STEP);
  return Math.hypot(m.vel.x, m.vel.z);
};
const runner = (dir, sec = 1, yaw = 0) => {
  const m = new Mover(world);
  m.reset(V(0, 0.05, 0), yaw);
  hold(m, dir, sec, { sprint: true });
  return m;
};
const slide = { crouch: true, crouchEdge: true };

const [f, r, b] = [AHEAD, RIGHT, BACK].map(d => hold(runner(d), d, 0.1, { sprint: true }));
ok(Math.abs(f - 9) < 0.01 && r < f && b < r && b > 7.4, `sprint ahead ${f.toFixed(1)}, sideways ${r.toFixed(1)}, back ${b.toFixed(1)}`);
const diagonal = hold(runner([0.7, -0.7]), [0.7, -0.7], 0.1, { sprint: true });
ok(diagonal > 8.8, 'diagonally ahead as fast as straight on: ' + diagonal.toFixed(1));
for (const [name, d] of [
  ['ahead', AHEAD],
  ['sideways', RIGHT],
  ['back', BACK]
]) {
  const m = runner(d),
    from = m.pos.clone(),
    v = hold(m, d, 0.02, slide);
  ok(m.sliding && v > 10, `slide ${name}: ${v.toFixed(1)}`);
  hold(m, d, 2, { crouch: true });
  ok(!m.sliding && from.distanceTo(m.pos) < 22, '  it ends: ' + from.distanceTo(m.pos).toFixed(1) + ' m');
}
{
  const m = runner(AHEAD),
    v = hold(m, RIGHT, 0.02, slide);
  ok(m.sliding && m.vel.x > 7 && v < 11.4, `out of a run ahead into a slide to the right: ${m.vel.x.toFixed(1)}, ${(-m.vel.z).toFixed(1)}`);
  const back = runner(AHEAD),
    w = hold(back, BACK, 0.02, slide);
  ok(back.vel.z > 0 && w < v, 'turning round on the spot costs more: ' + w.toFixed(1));
}
ok(!(hold(runner(RIGHT, 1), RIGHT, 0.3, { sprint: true, ads: true }) > 4.4), 'no sprint while aiming');
{
  // whatever the way it goes, the head is where the soldier leans, also when the view is turned
  const at = (yaw, d, crouch) => {
    const m = runner(d, 1, yaw),
      s = { p: V(), v: V() };
    if (crouch) hold(m, d, 0.3, slide);
    m.show(s);
    const h = headOf(s).sub(s.p);
    return [(h.x * m.vel.x + h.z * m.vel.z) / Math.hypot(m.vel.x, m.vel.z), h.y];
  };
  for (const yaw of [0, 2]) {
    const run = [AHEAD, RIGHT].map(d => at(yaw, d)[0]),
      low = [AHEAD, RIGHT].map(d => at(yaw, d, true)[0]);
    ok(
      run.every(x => x > 0.03) && low.every(x => x < -0.05),
      `leans into a run, away from a slide: ${run.map(x => x.toFixed(2))} and ${low.map(x => x.toFixed(2))}`
    );
  }
}
