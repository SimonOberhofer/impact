// Soldiers in front of a plain wall, for looking at how they hold and move their weapons. See avatar.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Avatar } from '../src/avatar.js';
import { HAND } from '../src/avatar/body.js';
import { strain, wristOf } from '../src/rig.js';
import { clipTime } from '../src/weapons/clips.js';
import { WEAPONS } from '../src/weapons/data.js';
import { wristAt } from '../src/weapons/hands.js';
import { headOf } from '../src/game/player.js';
import { V } from '../src/util.js';

const c = document.createElement('canvas');
document.body.append(c);
const gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
gl.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8d959e);
scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.position.set(-2, 4, -3);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x767d85, roughness: 1 })
);
scene.add(sun, floor);
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
const VIEW = { front: [-0.75, 0.1, -1], side: [-1, 0.05, 0], right: [1, 0.05, 0], back: [0.7, 0.25, 1], face: [0, 0, -1], top: [-0.01, 1, 0] };
window.Avatar = Avatar;
window.V = V;
/** cells: [{s: state, view, at, zoom, run: seconds before the picture, act(a), then: seconds after act}] */
window.sheet = (cells, cols, w, h) => {
  const rows = Math.ceil(cells.length / cols);
  gl.setSize(w * cols, h * rows, false);
  c.style.width = w * cols + 'px';
  gl.setScissorTest(true);
  cells.forEach((q, i) => {
    const a = new Avatar(scene, q.color || '#3e8bff'),
      s = { p: V(), v: V(), yaw: 0, pitch: 0, grounded: true, sliding: false, sprint: false, ads: false, crouch: 0, weapon: 'm4', ...q.s };
    if (q.go) s.v.set(q.go[0], q.s?.vy || 0, -q.go[1]);
    a.phase = 0;
    const step = t => {
      for (let k = 0; k < Math.round(t * 60); k++) a.update(1 / 60, s);
    };
    step(q.run ?? 1);
    if (q.act) q.act(a, s);
    step(q.then || 0);
    if (a.gapL > 0.012 || a.gapR > 0.012) console.log('hand off the weapon', i, s.weapon, 'L', a.gapL.toFixed(3), 'R', a.gapR.toFixed(3));
    const eye = Array.isArray(q.at) ? V(...q.at) : V(0, q.at ?? 0.95, 0),
      z = q.zoom || 1;
    cam.aspect = w / h;
    cam.position
      .set(...(Array.isArray(q.view) ? q.view : VIEW[q.view || 'front']))
      .normalize()
      .multiplyScalar(5.2 / z);
    cam.position.add(eye);
    cam.lookAt(eye);
    cam.updateProjectionMatrix();
    const x = (i % cols) * w,
      y = (rows - 1 - Math.floor(i / cols)) * h;
    gl.setViewport(x, y, w, h);
    gl.setScissor(x, y, w, h);
    gl.render(scene, cam);
    a.dispose();
  });
};
/** numbers instead of pictures: hands that miss the weapon, a head away from where shots hit it, soles below the floor */
window.check = (ids, states) => {
  const bad = [];
  for (const weapon of ids)
    for (const [name, o] of Object.entries(states)) {
      const a = new Avatar(scene, '#fff'),
        s = { p: V(), v: V(), yaw: 0, pitch: 0, grounded: true, sliding: false, sprint: false, ads: false, crouch: 0, act: 0, weapon, ...o };
      if (o.go) s.v.set(o.go[0], o.vy || 0, -o.go[1]);
      const worst = { L: 0, R: 0, head: 0, floor: 0, neck: 0, bend: 0, sight: 0, empty: 0 };
      for (let i = 0; i < 180; i++) {
        a.update(1 / 60, s);
        if (i < 90) continue; // the weapon is drawn, which takes its `equip`, and everything has settled
        if (o.shoot && i % 40 === 0) a.shoot();
        worst.L = Math.max(worst.L, a.gapL);
        worst.R = Math.max(worst.R, a.gapR);
        worst.head = Math.max(worst.head, a.b.head.position.distanceTo(headOf(s)));
        // no hand hangs in the air: both are where they hold the weapon, unless one is enough for it
        if (!a.gun.hold.free && !(a.single && o.sprint) && !o.shoot)
          for (const n of ['L', 'R'])
            worst.empty = Math.max(worst.empty, a.gun.a[n].p.clone().applyMatrix4(a.gunH.matrix).distanceTo(a.b['hd' + n].position)); // prettier-ignore
        // the head sits on the neck, and the eye looks through the sight
        const { head, neck } = a.b,
          at = p => p.applyQuaternion(head.quaternion).add(head.position);
        worst.neck = Math.max(worst.neck, V(0, 0.085, 0.005).applyQuaternion(neck.quaternion).add(neck.position).distanceTo(at(V(0, -0.065, 0.02)))); // prettier-ignore
        worst.bend = Math.max(worst.bend, ...bendOf(a));
        if (o.ads && !o.shoot && weapon !== 'knife' && weapon !== 'rpg') {
          const eye = at(V(0.034, -0.008, -0.1)).applyMatrix4(a.gunH.matrix.clone().invert());
          worst.sight = Math.max(worst.sight, Math.hypot(eye.x - a.gun.sight.x, eye.y - a.gun.sight.y));
        }
        if (s.grounded) for (const n of ['ftL', 'ftR']) worst.floor = Math.max(worst.floor, 0.04 - a.b[n].position.y);
      }
      const limit = { L: 0.015, R: 0.015, head: 0.135, floor: 0, neck: 0.003, bend: o.ads ? NECK.ads : NECK.free, sight: 0.012, empty: 0.08 };
      for (const k in limit) if (!(worst[k] <= limit[k])) bad.push(`${weapon} ${name}: ${k} ${worst[k].toFixed(3)}`);
      a.dispose();
    }
  return bad;
};
/** the most the neck leans against the chest, and the head against the neck, in degrees: more on this short a neck looks broken. Behind the sight much less */
const NECK = { free: 29, ads: 18 };
const bendOf = a => {
  const up = [a.trunk, a.b.neck.quaternion, a.b.head.quaternion].map(q => V(0, 1, 0).applyQuaternion(q));
  return [up[0].angleTo(up[1]), up[1].angleTo(up[2])].map(x => (x * 180) / Math.PI);
};
const shoulder = V(),
  elbow = V(),
  wrist = V();
/** the joints of both arms of a soldier, and of head and hips against the chest, in degrees */
window.jointsOf = a => {
  const r = {};
  for (const [n, s] of [
    ['L', -1],
    ['R', 1]
  ]) {
    shoulder.copy(a.b['ua' + n].position);
    elbow.copy(a.b['fa' + n].position);
    wristAt(s, a.b['hd' + n].position, a.b['hd' + n].quaternion, HAND, wrist);
    const upper = elbow.clone().sub(shoulder),
      fore = wrist.clone().sub(elbow).normalize(),
      hinge = upper.clone().cross(fore).normalize(),
      j = wristOf(s, fore, hinge, a.b['hd' + n].quaternion),
      // how the upper arm is turned around itself against one that was lifted there straight from the side of the body, above 0 inwards
      back = a.b.chest.quaternion.clone().invert(),
      u = upper.clone().normalize().applyQuaternion(back),
      h = hinge.clone().applyQuaternion(back),
      h0 = V(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), u));
    r[n] = {
      strain: strain(j),
      ...j,
      elbow: (upper.angleTo(fore) * 180) / Math.PI,
      twist: (Math.atan2(h0.clone().cross(h).dot(u), h0.dot(h)) * -s * 180) / Math.PI,
      ...upper.normalize().applyQuaternion(a.b.chest.quaternion.clone().invert()),
      at: elbow.clone(),
      // how deep elbow and forearm are in the chest, 0 to 1
      deep: Math.max(
        ...[0, 0.35, 0.7, 1].map(k => {
          const v = elbow.clone().lerp(wrist, k).sub(a.b.chest.position).applyQuaternion(a.b.chest.quaternion.clone().invert()); // prettier-ignore
          return v.y > 0 && v.y < 0.36 ? 1 - Math.hypot(v.x / 0.175, v.z / 0.12) : 0;
        })
      )
    };
  }
  const turn = (q, to) => new THREE.Euler().setFromQuaternion(to.quaternion.clone().invert().multiply(q.quaternion), 'YXZ').toArray().slice(0, 3).map(v => (v * 180) / Math.PI); // prettier-ignore
  r.head = turn(a.b.head, a.b.chest);
  r.hips = turn(a.b.pelvis, a.b.chest);
  return r;
};
/** how far joints may go here, degrees, and `strain` the share of what a wrist can do. A little more than in rig.js, for the way there */
const LIMIT = {
  strain: 1.1,
  in: 102,
  out: 102,
  elbow: 149,
  back: 62,
  across: 52,
  deep: 0.25,
  gap: 0.015,
  headyaw: 74,
  headup: 54,
  headdown: 50,
  hips: 48
};
/**
 * What no joint forbids and still looks twisted: the upper arm in front of the chest, the forearm turned out as far as it goes, the upper
 * arm turned around itself. Only for poses that are held; `calm` for standing around, where nothing but the weapon's weight matters
 */
const EASY = { held: { across: 25, turned: 90, outwards: 38, inwards: 84 }, calm: { across: 8, turned: 70, outwards: 8, inwards: 60 } };
/**
 * Joints that go further than they can for longer than an eye notices, a tenth of a second. jobs: [weapon, name of the pose, state, clip]
 */
window.joints = jobs => {
  const bad = [];
  for (const [weapon, name, o, clip] of jobs) {
    const a = new Avatar(scene, '#fff'),
      s = { p: V(), v: V(), yaw: 0, pitch: 0, grounded: true, sliding: false, sprint: false, ads: false, crouch: 0, act: 0, weapon, ...o },
      over = {},
      worst = {},
      look = (k, v, limit = LIMIT[k]) => {
        over[k] = v > limit ? (over[k] || 0) + 1 : 0;
        if (over[k] > 6) worst[k] = Math.max(worst[k] || 0, v);
      },
      run = (t, f) => {
        for (let i = 0; i < t * 60; i++) (a.update(1 / 60, s), f?.());
      };
    a.action.kit = { t1: 'grenade', t2: 'fire' };
    if (o.go) s.v.set(o.go[0], o.vy || 0, -o.go[1]);
    run(1 + WEAPONS[weapon].equip); // it has the weapon up by then
    // the second half of what is thrown or marked comes out of the first
    const first = { throw: 'prime', mark: 'strike' }[clip];
    if (first) (a.action.play(weapon, first), run(1));
    if (clip) a.action.play(weapon, clip);
    // from standing around to aiming, as in the film that shows a player
    if (o.then) Object.assign(s, o.then);
    const easy = !clip && !o.then && EASY[o.calm ? 'calm' : 'held'];
    run(clip ? clipTime(weapon, clip) + 0.2 : 0.8, () => {
      const j = jointsOf(a);
      for (const n of ['L', 'R']) {
        const q = j[n];
        look(n + ' strain', q.strain, LIMIT.strain);
        look(n + ' in', q.turn, LIMIT.in);
        look(n + ' out', -q.turn, LIMIT.out);
        look(n + ' elbow', q.elbow, LIMIT.elbow);
        look(n + ' back', (Math.asin(q.z) * 180) / Math.PI, LIMIT.back);
        look(n + ' across', (Math.asin(n === 'L' ? q.x : -q.x) * 180) / Math.PI, LIMIT.across);
        look(n + ' deep', q.deep, LIMIT.deep);
        look(n + ' gap', a['gap' + n], LIMIT.gap);
        if (!easy) continue;
        look(n + ' upper arm in front of the chest', (Math.asin(n === 'L' ? q.x : -q.x) * 180) / Math.PI, easy.across);
        look(n + ' forearm twisted', Math.abs(q.turn), easy.turned);
        look(n + ' upper arm twisted outwards', -q.twist, easy.outwards);
        look(n + ' upper arm twisted inwards', q.twist, easy.inwards);
      }
      const [low, high] = bendOf(a),
        most = s.ads ? NECK.ads : NECK.free;
      look('neck against the chest', low, most);
      look('head against the neck', high, most);
      look('headyaw', Math.abs(j.head[1]));
      look('headup', j.head[0]);
      look('headdown', -j.head[0]);
      look('hips', Math.abs(j.hips[1]));
    });
    for (const k in worst) bad.push(`${weapon} ${name}: ${k} ${worst[k].toFixed(2)}`);
    a.dispose();
  }
  return bad;
};
window.ok = 1;
