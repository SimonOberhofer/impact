// The free hand with everything it can hold, from several sides. See carry.mjs.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { aimArm, buildHand, poseHand } from '../src/weapons/hands.js';
import { CARRY, carry, putIn, thumbOn } from '../src/weapons/carry.js';
import { GRIPS } from '../src/weapons/grips.js';
import { COMMON } from '../src/weapons/clips.js';
import { joints } from '../src/weapons/handshape.js';
import { prop } from '../src/weapons/props.js';
import { V } from '../src/util.js';

const c = document.createElement('canvas');
document.body.append(c);
const gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
gl.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(24, 1, 0.01, 10),
  sun = new THREE.DirectionalLight(0xffffff, 3);
scene.background = new THREE.Color(0x8d959e);
scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
sun.position.set(-1, 2, 1.5);
scene.add(sun);
const hand = buildHand(true),
  /** seen from the eyes, from the left, from behind the thing, from the right */
  VIEWS = [[0, 0.25, 1], [-1, 0.3, 0.15], [0.1, 0.3, -1], [1, 0.2, 0.2]]; // prettier-ignore
scene.add(hand);
/** one row per thing: as it stands in a clip, from all sides, then with the thumb on its button */
window.sheet = (ids, w) => {
  gl.setSize(w * 5, w * ids.length, false);
  gl.setScissorTest(true);
  ids.forEach((id, j) => {
    const it = carry(id),
      m = prop(id);
    scene.add(m);
    hand.position.copy(it.hand.p);
    hand.quaternion.copy(it.hand.q);
    putIn(m, it, hand.quaternion, V(0, -1, 0));
    m.position.applyQuaternion(hand.quaternion).add(hand.position);
    m.quaternion.premultiply(hand.quaternion);
    aimArm(hand, V(0, 0, 0.35).applyQuaternion(hand.quaternion).add(hand.position));
    for (let i = 0; i < 5; i++) {
      const P = [...it.pose];
      if (it.down) P.splice(16, 5, ...thumbOn(it, i === 4 ? 1 : 0, 0));
      poseHand(hand, P);
      cam.position.set(...VIEWS[i % 4]).setLength(0.85); // prettier-ignore
      cam.lookAt(0, 0, 0);
      const x = i * w,
        y = (ids.length - 1 - j) * w;
      gl.setViewport(x, y, w, w);
      gl.setScissor(x, y, w, w);
      gl.render(scene, cam);
    }
    scene.remove(m);
  });
};
/** how far the bones of a finger are from the model at the closest place, in millimetres and in the space of a right hand */
function touch(tree, P, i) {
  const hit = {},
    J = joints(P, i),
    p = V();
  let near = 99;
  for (let k = 0; k < 3; k++)
    for (let n = 0; n <= 4; n++) {
      const t = n / 4,
        [a, b] = [J[k], J[k + 1]];
      p.set(...[0, 1, 2].map(q => a[q] + (b[q] - a[q]) * t));
      near = Math.min(near, (tree.closestPointToPoint(p, hit).distance - a[3] - (b[3] - a[3]) * t) * 1000);
    }
  return near;
}
/** numbers instead of pictures: a thing without a grip, fingers in the air or in the model, a thumb beside its button */
window.check = () => {
  const bad = [],
    // whatever a clip puts into the hand
    held = Object.values(COMMON).flatMap(c => (c.hold ? (Array.isArray(c.hold[0]) ? c.hold : [c.hold]) : []).map(h => h[0]));
  for (const id of new Set(held)) if (!/^t[12]$/.test(id) && !CARRY[id]) bad.push(`${id}: a clip holds it, but carry.js has no line for it`);
  for (const id in CARRY) {
    if (!GRIPS.props[id]) {
      bad.push(`${id}: run node grips.mjs ${id}`);
      continue;
    }
    const it = carry(id),
      m = prop(id),
      P = [],
      v = V();
    m.position.copy(it.thing.p);
    m.quaternion.copy(it.thing.q);
    m.scale.setScalar(it.k);
    m.updateMatrixWorld(true);
    m.traverse(o => {
      if (!o.isMesh || o.userData.label) return;
      const A = o.geometry.attributes.position,
        I = o.geometry.index;
      for (let i = 0; i < (I ? I.count : A.count); i++) {
        v.fromBufferAttribute(A, I ? I.getX(i) : i).applyMatrix4(o.matrixWorld);
        P.push(-v.x, v.y, v.z);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const tree = new MeshBVH(g),
      far = [0, 1, 2, 3, 4].map(i => touch(tree, it.pose, i));
    if (far.slice(0, 4).filter(d => d < 3).length < 3) bad.push(`${id}: fingers in the air, ${far.map(d => d.toFixed(1)).join(' ')} mm`);
    if (!it.down && far[4] > 6) bad.push(`${id}: the thumb is ${far[4].toFixed(1)} mm away`);
    // half a thumb is between its bone and the button
    (CARRY[id].press || []).forEach(([x, y, z, ...n], i) => {
      const spot = V(x, y, z).applyMatrix4(m.matrixWorld),
        side = V(...n).applyQuaternion(m.quaternion),
        off = [0, 1].map(tap => {
          const J = joints([...it.pose.slice(0, 16), ...thumbOn(it, tap, i)], 4),
            pad = V(...[0, 1, 2].map(q => J[2][q] * 0.25 + J[3][q] * 0.75));
          pad.x *= -1;
          return pad.sub(spot).addScaledVector(side, -0.0112).multiplyScalar(1000);
        });
      if (off[1].length() > 4) bad.push(`${id}: the thumb misses button ${i} by ${off[1].length().toFixed(1)} mm`);
      if (off[0].dot(side) < 3) bad.push(`${id}: the thumb lifts off button ${i} by only ${off[0].dot(side).toFixed(1)} mm`);
    });
    // a thumb cannot turn around itself: from one button to the next it does so by a little at most
    const roll = [...(it.down || []), ...(it.above || [])].map(a => a[2]);
    if (Math.max(...roll) - Math.min(...roll) > 20) bad.push(`${id}: the thumb twists between its buttons`);
    window.log.push([id, ...far.map(d => +d.toFixed(1))]);
  }
  return bad;
};
window.log = [];
window.ids = Object.keys(CARRY);
window.ok = 1;
