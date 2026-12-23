// Meshes for everything that flies or lies around: grenades, rockets, ammo boxes and tags.
import * as THREE from 'three';
import { Build } from './builder.js';
import { glowMat } from './materials.js';

const GREEN = [0.5, 3, 1.2];
/** fragmentation grenade with lever and pin */
export function grenadeMesh() {
  const b = new Build(glowMat(5, 0.6, 0.4));
  b.cyl('olive', 0, -0.045, 0, 0.034, 0.022, { axis: 'y', r2: 0.046, b: 0.004 })
    .cyl('olive', 0, -0.024, 0, 0.046, 0.04, { axis: 'y', b: 0.004 })
    .cyl('olive', 0, 0.015, 0, 0.046, 0.026, { axis: 'y', r2: 0.024, b: 0.004 });
  for (const y of [-0.018, -0.002, 0.012]) b.tor('dark', 0, y, 0, 0.0458, 0.0012, { rot: [Math.PI / 2, 0, 0] });
  b.cyl('dark', 0, 0.036, 0, 0.014, 0.026, { axis: 'y' })
    .box('steel', 0, 0.06, 0.012, 0.012, 0.004, 0.04, 0.001)
    .box('steel', 0, 0.022, 0.044, 0.012, 0.07, 0.004, 0.001, [0.32, 0, 0]);
  b.tor('steel', 0.026, 0.05, 0, 0.013, 0.0018).cyl('glow', 0, 0.063, -0.004, 0.004, 0.004, { axis: 'y' });
  return b.done({}).group;
}
/** 40 mm round of the M79 in flight */
export function shellMesh() {
  return new Build(glowMat(...GREEN))
    .cyl('olive', 0, 0, -0.05, 0.024, 0.055, { seg: 20 })
    .cyl('brass', 0, 0, 0.005, 0.024, 0.05, { seg: 20, r2: 0.007, b: 0.004 })
    .done({}).group;
}
export function rocketMesh() {
  const b = new Build(glowMat(6, 3.4, 1));
  b.cyl('dark', 0, 0, -0.3, 0.015, 0.2)
    .cyl('olive', 0, 0, -0.1, 0.018, 0.05, { r2: 0.043, b: 0.001 })
    .cyl('olive', 0, 0, -0.05, 0.043, 0.04, { b: 0.001 })
    .cyl('olive', 0, 0, -0.01, 0.044, 0.13, { r2: 0.012, b: 0.001 })
    .cyl('steel', 0, 0, 0.12, 0.0105, 0.03, { r2: 0.006 });
  for (let i = 0; i < 4; i++)
    b.box('dark', i % 2 ? 0 : (i - 1) * 0.04, i % 2 ? (i - 2) * 0.04 : 0, -0.29, i % 2 ? 0.003 : 0.055, i % 2 ? 0.055 : 0.003, 0.05, 0.0008);
  return b.cyl('glow', 0, 0, -0.31, 0.012, 0.01).done({}).group;
}
/** green ammo can */
export function ammoMesh() {
  const b = new Build(glowMat(...GREEN));
  b.box('olive', 0, 0, 0, 0.17, 0.19, 0.32, 0.01)
    .box('olive', 0, 0.105, 0, 0.18, 0.03, 0.33, 0.006)
    .box('dark', 0, 0.09, 0.168, 0.06, 0.06, 0.012, 0.003);
  b.tube(
    'dark',
    [
      [0, 0.12, -0.06],
      [0, 0.155, -0.04],
      [0, 0.155, 0.04],
      [0, 0.12, 0.06]
    ],
    0.006
  );
  for (const s of [-1, 1]) b.box('glow', s * 0.086, 0.0, 0, 0.003, 0.018, 0.2, 0.001);
  return b.done({}).group;
}
/** a pair of dog tags on a chain, tinted in the colour of the fallen team */
export function tagMesh(color) {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.35 }),
    s = new THREE.Shape();
  s.absarc(0, 0.13, 0.09, 0, Math.PI, false);
  s.absarc(0, -0.13, 0.09, Math.PI, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0.16, 0.02, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 14 });
  for (const [x, r] of [
    [-0.03, 0.18],
    [0.04, -0.22]
  ]) {
    const t = new THREE.Mesh(geo, m);
    t.position.set(x, 0, x * 0.6);
    t.rotation.z = r;
    g.add(t);
  }
  return g;
}
