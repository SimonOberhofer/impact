// The first-person weapon on its own in front of a plain wall, for looking at its animations. See hands.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clipTime } from '../src/weapons/clips.js';
import { ViewModel } from '../src/weapons/viewmodel.js';
import { V } from '../src/util.js';
import { strain, wristOf } from '../src/rig.js';

const c = document.createElement('canvas');
document.body.append(c);
const gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
gl.toneMapping = THREE.ACESFilmicToneMapping;
const env = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture,
  R_ = {
    vmScene: new THREE.Scene(),
    vmCamera: new THREE.PerspectiveCamera(56, 16 / 9, 0.01, 10),
    scene: { environment: env },
    camera: new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 100)
  },
  STILL = { ads: 0, speed: 0, vx: 0, vy: 0, vz: 0, grounded: true, dx: 0, dy: 0, sun: 0.8, sunDir: V(-0.5, 0.8, 0.3), mag: 5 };
R_.vmScene.background = new THREE.Color(0x8d959e);
const vm = (window.vm = new ViewModel(R_, { play() {}, handle() {}, lead: () => 0 }));
vm.kit = { t1: 'grenade', t2: 'smoke' };
/**
 * rows: [{gun, s: state, at: [seconds of the pictures], go(t, vm, s): called before every step, round: 'hr' or 'hl'}], drawn from left to right.
 * With `round` the pictures show that hand close up, each from another side: mistakes at a wrist cannot be seen from the own eyes alone
 */
const SIDES = [
  [0.05, 0.12, 0.42], // from behind, the way of the forearm
  [-0.42, 0.08, 0.05], // left
  [0.42, 0.08, 0.05], // right
  [0.1, 0.42, 0.1], // above
  [-0.1, -0.4, 0.12], // below
  [0.12, 0.1, -0.42] // front
];
window.film = (rows, w, h) => {
  const cols = Math.max(...rows.map(r => r.at.length));
  gl.setSize(w * cols, h * rows.length, false);
  c.style.width = w * cols + 'px';
  gl.setScissorTest(true);
  rows.forEach((r, j) => {
    vm.set(r.gun, true);
    vm.stop();
    const s = { ...STILL, ...r.s };
    for (let i = 0; i < 90; i++) vm.update(1 / 60, s);
    let n = 0;
    r.at.forEach((at, i) => {
      for (; n <= Math.round(at * 120); n++) {
        r.go?.(n / 120, vm, s, n);
        vm.update(1 / 120, s);
      }
      const x = i * w,
        y = (rows.length - 1 - j) * h;
      gl.setViewport(x, y, w, h);
      gl.setScissor(x, y, w, h);
      const eye = R_.vmCamera;
      if (r.round) {
        const at = vm[r.round].position;
        eye.position.set(...SIDES[i % SIDES.length]).add(at);
        eye.lookAt(at);
      }
      gl.render(R_.vmScene, eye);
      eye.position.set(0, 0, 0);
    });
  });
};
/**
 * What the free arm does while a clip runs: how far the hand is turned from what the clip asks for, in degrees. Only while one can
 * look at it: a swinging arm takes the hand along, and that is how it should be
 */
const asked = vm.freeArm,
  arm = { off: 0, t: 0, at: V() };
vm.freeArm = function (side, h, elbow, k, dt) {
  if (side > 0) return asked.call(this, side, h, elbow, k, dt);
  const q = h.quaternion.clone(),
    fast = arm.at.distanceTo(h.position) / dt > 0.8;
  arm.at.copy(h.position);
  const at = asked.call(this, side, h, elbow, k, dt),
    off = (q.angleTo(h.quaternion) * 180) / Math.PI;
  if (k > 0.99 && !fast && off > arm.off) Object.assign(arm, { off, t: this.main?.t ?? 0 });
  return at;
};
/** the share of what a wrist can do that this one uses */
const wrist = (h, side) => {
  const fore = V(0, 0, -1).applyQuaternion(h.userData.arm.quaternion).applyQuaternion(h.quaternion);
  return strain(wristOf(side, fore, V(0, 1, 0).cross(fore).normalize(), h.quaternion));
};
/** wrists that are bent further than a wrist goes, while a weapon is held and in every movement of the knife */
window.wrists = (guns, clips) => {
  const bad = [],
    most = (gun, name, s, limit, T) => {
      let far = 0;
      for (let t = 0; t < T; t += 1 / 60) {
        vm.update(1 / 60, s);
        far = Math.max(far, wrist(vm.hr, 1), vm.m.guard ? 0 : wrist(vm.hl, -1));
      }
      if (far > limit) bad.push(`${gun} ${name}: a wrist is bent ${far.toFixed(2)} times as far as it goes`);
    };
  for (const gun of guns)
    for (const [name, o] of Object.entries({ hip: {}, aiming: { ads: 1 }, sprint: { sprint: true, speed: 9 } })) {
      if (gun === 'knife' && o.ads) continue;
      const s = { ...STILL, ...o };
      vm.set(gun, true);
      vm.stop();
      for (let i = 0; i < 60; i++) vm.update(1 / 60, s);
      most(gun, name, s, gun === 'knife' ? 1.05 : 1.3, 0.5);
    }
  for (const name of clips) {
    const s = { ...STILL };
    vm.set('knife', true);
    for (let i = 0; i < 60; i++) vm.update(1 / 60, s);
    vm.play(name);
    most('knife', name, s, 1.7, vm.main.dur);
  }
  return bad;
};
/** numbers instead of pictures: broken clips, hands that do not find back to the weapon, arms that cannot do it, magazines changed out of sight */
window.check = plays => {
  const bad = [];
  for (const [gun, name] of plays) {
    vm.set(gun, true);
    vm.stop();
    const s = { ...STILL };
    for (let i = 0; i < 60; i++) vm.update(1 / 60, s);
    const L = vm.hl.position.clone(),
      R = vm.hr.position.clone();
    vm.play(name);
    arm.off = 0;
    const T = vm.main.dur,
      c = vm.main.c,
      into = c.ev?.find(e => e[1] === 'ammo')?.[0];
    let seen = !into;
    for (let t = 0; t < T + (c.stay ? 0.55 + clipTime(gun, c.next) : 0.25); t += 1 / 60) {
      vm.update(1 / 60, s);
      if (c.stay && vm.main?.c === c && t > T + 0.3) {
        if (!vm.waiting || !vm.held[vm.kit[c.hold[0]] || c.hold[0]].visible) bad.push(`${gun} ${name}: does not wait with it in the hand`);
        vm.play(c.next);
      }
      if (!isFinite(vm.gun.position.length() + vm.gun.quaternion.length() + vm.hl.position.length())) {
        bad.push(`${gun} ${name}: not a number at ${t.toFixed(2)} s`);
        break;
      }
      if (into && Math.abs(t / T - into) < 0.08) {
        vm.root.updateMatrixWorld(true);
        const p = V(0, -0.06, 0)
          .applyMatrix4((vm.m.parts.loader || vm.m.parts.mag).matrixWorld)
          .project(R_.vmCamera);
        seen ||= Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
      }
    }
    if (window.log) log.push([gun, name, arm.off.toFixed(0), arm.t.toFixed(2)]);
    if (arm.off > 30) bad.push(`${gun} ${name}: no arm holds it like that, ${arm.off.toFixed(0)} degrees too far at ${arm.t.toFixed(2)} s`);
    if (!seen) bad.push(`${gun} ${name}: the magazine goes in outside the picture`);
    if (vm.busy) bad.push(`${gun} ${name}: does not end`);
    if (vm.hl.position.distanceTo(L) > 0.012 || !vm.hl.visible) bad.push(`${gun} ${name}: left hand does not come back`);
    if (vm.hr.position.distanceTo(R) > 0.012) bad.push(`${gun} ${name}: right hand does not come back`);
  }
  // running with one hand: the free one stays out of the picture
  for (const gun of ['knife', 'python']) {
    vm.set(gun, true);
    vm.stop();
    const s = { ...STILL, sprint: true, speed: 9 };
    for (let t = 0; t < 2; t += 1 / 60) {
      vm.update(1 / 60, s);
      vm.root.updateMatrixWorld(true);
      const top = V(0, 0.09, 0).add(vm.hl.position).applyMatrix4(vm.root.matrixWorld).project(R_.vmCamera);
      if (t > 0.6 && top.y > -1) {
        bad.push(`${gun}: the free hand swings through the picture while running`);
        break;
      }
    }
  }
  return bad;
};
window.ok = 1;
