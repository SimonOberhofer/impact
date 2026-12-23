// Soldiers in front of a plain wall, for looking at how they hold and move their weapons. See avatar.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Avatar } from '../src/avatar.js';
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
      const worst = { L: 0, R: 0, head: 0, floor: 0 };
      for (let i = 0; i < 150; i++) {
        a.update(1 / 60, s);
        if (i < 60) continue; // settled
        if (o.shoot && i % 40 === 0) a.shoot();
        worst.L = Math.max(worst.L, a.gapL);
        worst.R = Math.max(worst.R, a.gapR);
        worst.head = Math.max(worst.head, a.b.head.position.distanceTo(headOf(s)));
        if (s.grounded) for (const n of ['ftL', 'ftR']) worst.floor = Math.max(worst.floor, 0.04 - a.b[n].position.y);
      }
      const limit = { L: 0.015, R: 0.015, head: 0.13, floor: 0 };
      for (const k in limit) if (!(worst[k] <= limit[k])) bad.push(`${weapon} ${name}: ${k} ${worst[k].toFixed(3)}`);
      a.dispose();
    }
  return bad;
};
window.ok = 1;
