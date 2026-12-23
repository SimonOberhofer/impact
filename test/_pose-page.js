import * as THREE from 'three';
import { Renderer } from '../src/render.js';
import { World } from '../src/world.js';
import { Avatar } from '../src/avatar.js';
import { ViewModel } from '../src/weapons/viewmodel.js';
import { FX } from '../src/fx.js';
import { V } from '../src/util.js';
const c = document.createElement('canvas');
document.body.append(c);
const R = new Renderer(c);
R.setQuality('medium');
const W = new World(R.gl, R.scene);
const fx = new FX(R.scene, W);
const vm = new ViewModel(R, { play() {} });
window.vm = vm;
const cols = ['#e5484d', '#3e8bff', '#2fb67c', '#f2c230'];
const st = [{ vz: 0 }, { vz: -6 }, { vz: -9, sprint: 1 }, { vz: -9, sliding: 1, crouch: 1 }];
const avs = cols.map((q, i) => new Avatar(R.scene, q));
window.av = () => {
  R.vmVisible = false;
  avs.forEach((a, i) => {
    const s = {
      p: V(-2.4 + i * 1.6, 3.2 + (i == 3 ? 0 : 0), -1.9),
      yaw: Math.PI + 0.5,
      pitch: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      crouch: 0,
      weapon: ['m4', 'mp5', 'r870', 'awm'][i],
      ...st[i]
    };
    const z = st[i].vz;
    s.vx = -Math.sin(s.yaw) * -z;
    s.vz = -Math.cos(s.yaw) * -z;
    for (let k = 0; k < 40 + i * 3; k++) a.update(0.016, s);
  });
  R.hfov = 60;
  R.setFov(1);
  R.camera.position.set(-0.2, 4.7, 3.6);
  R.camera.lookAt(0, 4.1, -2);
  fx.update(0.01);
  R.render(0.01);
};
const base = { ads: 0, speed: 0, vx: 0, vy: 0, vz: 0, grounded: true, dx: 0, dy: 0, sun: 1, sunDir: W.sun, mag: 5 };
window.gun = (id, clip, t, o = {}, cam) => {
  R.vmVisible = true;
  avs.forEach(a => (a.g.visible = false));
  R.hfov = 100;
  R.setFov(1);
  R.camera.position.set(...(cam || [-14, 1.7, 11]));
  R.camera.lookAt(10, 2.5, -6);
  R.camera.updateMatrixWorld();
  vm.set(id, true);
  const s = { ...base, ...o };
  for (let i = 0; i < 60; i++) vm.update(0.016, s);
  if (clip === 'fire') {
    vm.fire();
    vm.update(0.012, s);
  } else if (clip) {
    vm.play(clip, 1);
    const n = Math.round(t * 100);
    for (let i = 0; i < n; i++) vm.update(0.01, s);
  }
  fx.update(0.01);
  R.render(0.01);
};
window.ok = 1;
window.zoom = (x, back) => {
  av();
  if (back) avs.forEach(a => (a.g.rotation.y += Math.PI));
  R.camera.position.set(x + 0.3, 4.6, 0.6);
  R.camera.lookAt(x, 4.05, -2);
  R.render(0.01);
};
