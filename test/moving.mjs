// node test/moving.mjs   how fast somebody walks, sprints and strafes, and what changing direction costs; needs no browser
import * as THREE from 'three';
import { Collider, Mover, STEP } from '../src/physics.js';
import { V } from '../src/util.js';
const ground = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
  world = new Collider(ground),
  still = { x: 0, z: 0, jump: false, sprint: false, crouch: false, crouchEdge: false, ads: false };
const ok = (good, text) => {
  console.log(good ? 'ok  ' : 'FAIL', text);
  if (!good) process.exitCode = 1;
};
const start = () => {
    const m = new Mover(world);
    m.reset(V(0, 0.01, 0), 0);
    go(m, 0.3, {});
    return m;
  },
  go = (m, sec, keys) => {
    for (let i = 0; i < sec / STEP; i++) m.step({ ...still, ...keys }, STEP);
    return Math.hypot(m.vel.x, m.vel.z);
  },
  top = keys => go(start(), 1, keys);
const v = {
  walk: top({ z: -1 }),
  side: top({ x: 1 }),
  back: top({ z: 1 }),
  slant: top({ x: 1, z: -1 }),
  sprint: top({ z: -1, sprint: true }),
  aim: top({ x: 1, ads: true })
};
console.log(
  Object.entries(v)
    .map(([k, s]) => `${k} ${s.toFixed(2)}`)
    .join('  ')
);
ok(v.sprint > v.walk * 1.35 && v.sprint < 8.6, 'sprinting is clearly faster than walking');
ok(v.side < v.walk * 0.92 && v.back < v.walk * 0.92, 'sideways and backwards is slower than forwards');
ok(v.slant < v.walk && v.slant > v.side, 'a slanted step lies in between');
/** seconds until the full speed the other way is reached */
const m = start();
go(m, 0.6, { x: 1 });
let t = 0;
while (m.vel.x > -v.side * 0.98 && t < 1) (m.step({ ...still, x: -1 }, STEP), (t += STEP));
ok(t > 0.17 && t < 0.32, `turning round on the spot takes a moment: ${t.toFixed(2)} s`);
let up = 0;
const n = start();
while (n.vel.x < v.side * 0.98 && up < 1) (n.step({ ...still, x: 1 }, STEP), (up += STEP));
ok(up < 0.1, `setting off from a stand does not: ${up.toFixed(2)} s`);
const s = start();
go(s, 0.6, { z: -1, sprint: true });
s.step({ ...still, z: -1, sprint: true, crouch: true, crouchEdge: true }, STEP);
ok(s.sliding, 'a sprint goes over into a slide');
