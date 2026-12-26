// First-person weapon and soldier without a picture: only how they move, step by step. See motion.mjs.
import * as THREE from 'three';
import { Avatar } from '../src/avatar.js';
import { ViewModel } from '../src/weapons/viewmodel.js';
import { clipOf } from '../src/weapons/clips.js';
import { V } from '../src/util.js';

const DT = 1 / 60,
  DEG = 180 / Math.PI,
  R = {
    vmScene: new THREE.Scene(),
    vmCamera: new THREE.PerspectiveCamera(56, 16 / 9, 0.01, 10),
    scene: { environment: null },
    camera: new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 100)
  },
  vm = new ViewModel(R, { play() {}, handle() {}, lead: () => 0 }),
  KIT = { t1: 'grenade', t2: 'fire' },
  /** is any of it in the picture? */
  inView = m => {
    const box = new THREE.Box3().setFromObject(m),
      to = V(0, box.max.y, box.max.z);
    return [box.min.x, box.max.x].some(x => {
      const p = V(x, to.y, to.z).project(R.vmCamera);
      return Math.abs(p.x) < 1 && p.y > -0.98 && p.y < 1;
    });
  };
vm.kit = KIT;
/** follows places and turns; `jump` is how much a speed changes from one picture to the next: millimetres and degrees */
class Watch {
  constructor() {
    this.seen = {};
    this.worst = {};
    this.n = 0;
  }
  look(things, t) {
    for (const [k, p, q] of things) {
      const r = (this.seen[k] ||= []);
      if (r.length && r.at(-1).n !== this.n - 1) r.length = 0;
      const e = { n: this.n, p: p.clone(), q: q.clone(), v: V(), w: 0 };
      if (r.length) {
        const a = r.at(-1);
        e.v = p.clone().sub(a.p);
        e.w = a.q.angleTo(q) * DEG;
        // the time it stands still in one go
        e.still = e.v.length() / DT < 0.004 && e.w / DT < 0.8 ? (a.still || 0) + DT : 0;
      }
      r.push(e);
      if (r.length > 3) r.shift();
      const W = (this.worst[k] ||= { jump: 0, turn: 0, still: 0 }),
        most = (what, x) => x > W[what] && ((W[what] = x), (W[what + 'At'] = t));
      most('still', e.still || 0);
      if (r.length < 3) continue;
      most('jump', e.v.distanceTo(r[1].v) * 1000);
      most('turn', Math.abs(e.w - r[1].w));
    }
    this.n++;
  }
}
/** runs jobs [weapon, name, [[time, code]], seconds] and returns what each of them did worst */
window.first = jobs =>
  jobs.map(([gun, name, acts, T]) => {
    const s = { ads: 0, speed: 0, vx: 0, vy: 0, vz: 0, grounded: true, dx: 0, dy: 0, sun: 0.8, sunDir: V(-0.5, 0.8, 0.3), mag: 5 },
      w = new Watch(),
      todo = acts.map(([t, code]) => [t, new Function('vm', 's', code)]);
    let had = '',
      released = false;
    vm.onEvent = e => (released ||= /release|light/.test(e));
    // the ground slam goes off in the hand
    vm.set(gun, true);
    vm.stop();
    for (let i = 0; i < 60; i++) vm.update(DT, s);
    const pops = [];
    for (let t = 0; t < T; t += DT) {
      while (todo.length && todo[0][0] <= t) todo.shift()[1](vm, s);
      // up to the eye at the pace of the weapon, as in local/gunplay.js
      if (vm.aiming) s.ads = Math.min(1, Math.max(0, s.ads + (vm.aiming * DT) / vm.w.ads));
      vm.update(DT, s);
      vm.root.updateMatrixWorld(true);
      const now = Object.keys(vm.held).find(k => vm.held[k].visible) || '';
      w.look([['left', vm.hl.position, vm.hl.quaternion], ['right', vm.hr.position, vm.hr.quaternion], ...(name.includes('swap') ? [] : [['weapon', vm.gun.position, vm.gun.quaternion]]), ...(now ? [[now, vm.held[now].position, vm.held[now].quaternion]] : [])], t); // prettier-ignore
      // what comes into the hand or leaves it does so below the picture, unless it was thrown, lit or put down
      if (now !== had) {
        if (now && !released && inView(vm.held[now])) pops.push(`${now} appears in the picture at ${t.toFixed(2)} s`);
        if (had && had !== 'slam' && !released && inView(vm.held[had])) pops.push(`${had} vanishes in the picture at ${t.toFixed(2)} s`);
        had = now;
      }
      released &&= !!now || vm.busy !== undefined;
    }
    vm.onEvent = () => {};
    return { name: `${gun} ${name}`, worst: w.worst, pops };
  });
window.soldier = jobs =>
  jobs.map(([weapon, name, acts, T]) => {
    const a = new Avatar(new THREE.Scene(), '#fff'),
      s = { p: V(), v: V(), yaw: 0, pitch: 0, grounded: true, sliding: false, sprint: false, ads: false, crouch: 0, act: 0, weapon },
      w = new Watch(),
      todo = acts.map(([t, code]) => [t, new Function('a', 's', code)]),
      p = V(),
      q = new THREE.Quaternion(),
      size = V();
    a.action.kit = KIT;
    for (let i = 0; i < 60; i++) a.update(DT, s);
    for (let t = 0; t < T; t += DT) {
      while (todo.length && todo[0][0] <= t) todo.shift()[1](a, s);
      a.update(DT, s);
      const B = a.b,
        now = Object.keys(a.held).find(k => k && a.held[k].visible),
        see = [['left', B.hdL], ['right', B.hdR], ['weapon', a.gunH], ['head', B.head], ['chest', B.chest], ['hips', B.pelvis]].map(([n, o]) => [n, o.position, o.quaternion]); // prettier-ignore
      if (now) {
        a.held[now].updateWorldMatrix(true, false);
        a.held[now].matrixWorld.decompose(p, q, size);
        see.push([now, p, q]);
      }
      w.look(see, t);
    }
    a.dispose();
    return { name: `soldier ${weapon} ${name}`, worst: w.worst, pops: [] };
  });
/** how long the thing in the hand should be there at least: clips without one count with the hand */
window.hasThing = (gun, name) => !!clipOf(gun, name)?.hold;
window.ok = 1;
