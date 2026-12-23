// Models of what a streak puts into the world: Sentry Gun, Attack Drone and the crate of a Supply Drop. In metres, -z is forward.
import * as THREE from 'three';
import { Build } from './builder.js';
import { MAT, glowMat } from './materials.js';

const FOE = [7, 0.5, 0.4],
  FRIEND = [0.5, 1.8, 7];

function sentry(glow) {
  const b = new Build(glow);
  // three legs under a post
  b.cyl('dark', 0, 0.3, 0, 0.055, 0.34, { axis: 'y', b: 0.006 }).cyl('steel', 0, 0.6, 0, 0.085, 0.05, { axis: 'y', b: 0.008 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3,
      x = Math.sin(a),
      f = Math.cos(a);
    b.tube('dark', [[x * 0.04, 0.46, f * 0.04], [x * 0.22, 0.27, f * 0.22], [x * 0.4, 0.03, f * 0.4]], 0.024, 8); // prettier-ignore
    b.cyl('rubber', x * 0.4, 0, f * 0.4, 0.06, 0.03, { axis: 'y', b: 0.006 });
  }
  b.part('head', [0, 0.65, 0]).box('olive', -0.15, 0.82, 0, 0.05, 0.3, 0.22, 0.012).box('olive', 0.15, 0.82, 0, 0.05, 0.3, 0.22, 0.012);
  b.box('dark', 0, 0.68, 0, 0.34, 0.05, 0.24, 0.01);
  b.part('gun', [0, 0.9, 0], 'head')
    .box('olive', 0, 0.9, -0.05, 0.22, 0.2, 0.42, 0.02)
    .box('dark', 0, 0.9, 0.17, 0.17, 0.15, 0.05, 0.008)
    .box('dark', 0, 1.015, -0.05, 0.1, 0.03, 0.26, 0.006)
    .box('olive', 0.19, 0.86, -0.1, 0.13, 0.2, 0.26, 0.014)
    .box('glow', 0, 0.955, 0.2, 0.11, 0.022, 0.006, 0.001)
    .box('glow', 0, 1.034, -0.05, 0.03, 0.01, 0.16, 0.002);
  for (const s of [-1, 1])
    b.cyl('steel', s * 0.042, 0.88, 0.19, 0.021, 0.36, { b: 0.003 }).cyl('dark', s * 0.042, 0.88, 0.5, 0.029, 0.09, { b: 0.004 });
  return b.done({});
}
function drone(glow) {
  const b = new Build(glow);
  b.part('head')
    .box('black', 0, 0, 0, 0.26, 0.11, 0.42, 0.03)
    .box('grey', 0, 0.06, -0.02, 0.18, 0.04, 0.28, 0.012)
    .box('glow', 0, 0.015, 0.212, 0.17, 0.02, 0.006, 0.001)
    .box('glow', 0, 0.02, -0.212, 0.1, 0.02, 0.006, 0.001);
  const arms = [-1, 1].flatMap(x => [-1, 1].map(f => [x, f]));
  for (const [x, f] of arms) {
    b.part('head')
      .tube(
        'dark',
        [
          [x * 0.1, 0, f * 0.12],
          [x * 0.24, 0.03, f * 0.22],
          [x * 0.36, 0.05, f * 0.32]
        ],
        0.02,
        6
      ) // prettier-ignore
      .cyl('steel', x * 0.36, 0.03, f * 0.32, 0.034, 0.07, { axis: 'y', b: 0.004 })
      .tor('black', x * 0.36, 0.09, f * 0.32, 0.2, 0.011, { rot: [Math.PI / 2, 0, 0] });
    b.part(`rotor${x}${f}`, [x * 0.36, 0.1, f * 0.32], 'head').box('rubber', x * 0.36, 0.1, f * 0.32, 0.37, 0.006, 0.03, 0.001);
  }
  b.part('gun', [0, -0.09, 0.04], 'head')
    .box('dark', 0, -0.09, 0.04, 0.09, 0.08, 0.2, 0.01)
    .cyl('steel', 0, -0.095, 0.12, 0.015, 0.24, { b: 0.003 })
    .cyl('dark', 0, -0.095, 0.32, 0.021, 0.06, { b: 0.003 });
  return b.done({});
}
const made = {};
/** a new one of kind y, with red lamps for an enemy and blue ones for a friend. userData: head and gun turn, rotors spin */
export function gadgetMesh(y, foe) {
  const key = y + foe,
    { group } = (made[key] ||= (y === 'sentry' ? sentry : drone)(glowMat(...(foe ? FOE : FRIEND)))),
    m = group.clone(),
    gun = m.getObjectByName('gun'),
    rotors = [];
  gun.userData = { rest: gun.position.clone() };
  m.traverse(o => o.name.startsWith('rotor') && rotors.push(o));
  m.userData = { head: m.getObjectByName('head'), gun, rotors };
  return m;
}

/** crate on a parachute; the canopy is the child named `chute` */
export function crateMesh() {
  const b = new Build(glowMat(0.5, 3, 1.2));
  b.box('olive', 0, 0.42, 0, 1, 0.76, 0.8, 0.02);
  for (const x of [-0.5, 0.5]) for (const f of [-0.4, 0.4]) b.box('dark', x, 0.42, f, 0.09, 0.84, 0.09, 0.012);
  for (const y of [0.05, 0.79]) b.box('dark', 0, y, 0, 1.06, 0.07, 0.86, 0.012);
  for (const f of [-0.404, 0.404]) b.box('glow', 0, 0.42, f, 0.44, 0.05, 0.008, 0.002).box('glow', 0, 0.42, f, 0.05, 0.4, 0.008, 0.002);
  const { group } = b.done({}),
    chute = new THREE.Group(),
    cloth = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
      new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.9, side: THREE.DoubleSide })
    );
  cloth.position.y = 2.4;
  cloth.castShadow = true;
  chute.add(cloth);
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ]) {
    // prettier-ignore
    const a = new THREE.Vector3(x * 0.45, 0.82, z * 0.36),
      c = new THREE.Vector3(x * 1.13, 2.86, z * 1.13);
    chute.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, c), 1, 0.012, 4), MAT.rubber));
  }
  chute.name = 'chute';
  group.add(chute);
  return group;
}
