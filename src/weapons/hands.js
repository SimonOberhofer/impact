// First-person hands and the anchors that place them on a weapon.
import * as THREE from 'three';
import { V, lerp, smooth } from '../util.js';
import { curve, keyAt } from './clips.js';
import { BONES, POSE, WRIST, bend, mirror, skinned } from './handshape.js';
import { solid } from './builder.js';
import { MAT } from './materials.js';
import { GRIPS } from './grips.js';
import { folds, loft, plate, wrinkle } from '../avatar/shape.js';

export { WRIST };
/** the skeleton of a hand gets its matrices from poseHand(), nothing is worked out per frame for a hand that keeps still */
class Fingers extends THREE.Skeleton {
  constructor() {
    super(Array.from({ length: BONES }, () => new THREE.Bone()));
    this.m = Array.from({ length: BONES }, () => new THREE.Matrix4());
  }
  update() {
    if (!this.fresh) return;
    this.fresh = false;
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}
/** where the end of the strap lies around the wrist, in degrees */
const PATCH = [-22, 62];
/** glove with its forearm. The fingers move with poseHand(), the forearm is aimed at the elbow each frame */
export function buildHand(left) {
  const grp = new THREE.Group(),
    fingers = new Fingers();
  for (const [n, g] of Object.entries(skinned(left))) {
    const k = new THREE.SkinnedMesh(g, MAT[n === 'skin' ? 'glove' : 'plate']);
    k.bindMode = 'detached';
    k.bind(fingers, new THREE.Matrix4());
    k.frustumCulled = false;
    grp.add(k);
  }
  const arm = new THREE.Group(),
    add = (m, ...L) => {
      for (const g of L) arm.add(new THREE.Mesh(g, MAT[m]));
    },
    tube = (keys, o) => loft(keys, { side: left ? -1 : 1, ...o }).rotateX(Math.PI / 2);
  arm.position.copy(WRIST);
  if (left) arm.position.x *= -1;
  // the wrist of the glove, a wide strap with hook and loop that closes it, and the hem of the sleeve over its end
  add('cuff', tube([[-0.013, 0.0165, 0.027], [-0.01, 0.0232, 0.0345], [0.002, 0.0246, 0.0354], [0.016, 0.0262, 0.0362], [0.03, 0.0275, 0.0368], [0.044, 0.0285, 0.0375]], { n: 32, m: 18, fold: wrinkle(-0.004, 0.012, 0.0009, 420) })); // prettier-ignore
  const strap = (z, d) => {
    const k = (z + 0.001) / 0.03;
    return [z, lerp(0.0262, 0.0288, k) + d, lerp(0.0368, 0.0382, k) + d];
  };
  add('strap', tube([strap(-0.001, -0.003), strap(-0.0005, 0.0012), strap(0.0012, 0.002), strap(0.0032, 0.0008), strap(0.0258, 0.0008), strap(0.0278, 0.002), strap(0.0295, 0.0012), strap(0.03, -0.003)], { n: 40, m: 28 })); // prettier-ignore
  // its end, on the side of the thumb: a frame with the rough patch in it
  const patch = (z0, z1, a0, a1, d, o) => solid(plate([[...strap(z0, d), 0, 0, a0, a1], [...strap((z0 + z1) / 2, d), 0, 0, a0, a1], [...strap(z1, d), 0, 0, a0, a1]], { side: left ? -1 : 1, n: 14, m: 6, ...o })).rotateX(Math.PI / 2); // prettier-ignore
  add('cuff', patch(-0.002, 0.031, PATCH[0], PATCH[1], 0.0008, { t: 0.0034, bevel: 0.0016 }));
  add('strap', patch(0.0016, 0.0274, PATCH[0] + 6, PATCH[1] - 6, 0.0022, { t: 0.0026, bevel: 0.0008 }));
  add(
    'sleeve',
    tube([[0.05, 0.0275, 0.0365], [0.037, 0.0295, 0.0385], [0.0355, 0.0322, 0.0412], [0.038, 0.0338, 0.0428], [0.05, 0.0345, 0.0436], [0.07, 0.0368, 0.0446], [0.11, 0.0412, 0.0462], [0.17, 0.0462, 0.0492], [0.24, 0.0512, 0.0532], [0.42, 0.0585, 0.0605]], { n: 40, m: 72, fold: folds(wrinkle(0.082, 0.05, 0.003, 150), wrinkle(0.17, 0.09, 0.0042, 82, 1), wrinkle(0.29, 0.1, 0.005, 70)) }) // prettier-ignore
  );
  grp.add(arm);
  grp.userData = { arm, fingers, left, pose: new Float32Array(POSE).fill(1e3) };
  poseHand(grp, POSES.grip);
  return grp;
}
/** bends the fingers of a hand from buildHand() */
export function poseHand(h, P) {
  const { fingers, left, pose } = h.userData,
    all = fingers.m;
  if (pose.every((v, i) => Math.abs(v - P[i]) < 0.01)) return;
  pose.set(P);
  bend(P, all);
  for (let b = 0; b < BONES - 2; b++) (left ? mirror(all[b]) : all[b]).toArray(fingers.boneMatrices, b * 16);
  fingers.fresh = true;
}
const half = new THREE.Quaternion(),
  turn = new THREE.Matrix4(),
  from = V(),
  ONE = V(1, 1, 1);
/** points the forearm of a placed hand at an elbow; the glove bends along at the wrist */
export function aimArm(h, elbow) {
  const { arm, fingers } = h.userData,
    w = arm.position.clone().applyQuaternion(h.quaternion).add(h.position),
    z = elbow.clone().sub(w).normalize(),
    x = V(0, 1, 0).cross(z).normalize();
  arm.quaternion.setFromRotationMatrix(turn.makeBasis(x, z.clone().cross(x), z)).premultiply(half.copy(h.quaternion).invert());
  // it turns around its own length without twisting the wrist
  for (const [b, k] of [
    [BONES - 2, 0.5],
    [BONES - 1, 1]
  ]) {
    // prettier-ignore
    half.setFromUnitVectors(V(0, 0, 1), V(0, 0, 1).applyQuaternion(arm.quaternion).lerp(V(0, 0, 1), 1 - k).normalize()); // prettier-ignore
    turn.compose(from.copy(arm.position).sub(arm.position.clone().applyQuaternion(half)), half, ONE).toArray(fingers.boneMatrices, b * 16);
  }
  fingers.fresh = true;
}
/** what the fingers do while they are not reaching around something of a weapon, see handshape.js for the numbers */
export const POSES = {
  grip: [62, 72, 40, 0, 62, 78, 42, 0, 62, 78, 42, 0, 60, 74, 40, 0, 40, 0, -10, 25, 30, 0, 0, 0],
  open: [12, 16, 9, 6, 14, 18, 10, 1, 18, 22, 12, -4, 22, 26, 14, -10, 36, 18, -45, 12, 14, 0, 0, 0],
  fist: [82, 98, 60, 0, 84, 100, 60, 0, 86, 100, 60, 0, 88, 98, 58, 0, 52, 4, -30, 30, 45, 0, 0, 0]
};
/**
 * what the free hand can hold: where in it, how it is turned (degrees), its size, and hints for grips.mjs. `thumb`: its five
 * angles (see POSE) above a button and while it presses it. `light`: [r, g, b, strength] of what shines on the hand
 */
export const HOLD = {
  grenade: { at: [-0.01, 0.0, -0.012], turn: [0, 0, 0], k: 0.72, how: { still: true } },
  sticky: { at: [-0.008, 0, -0.014], turn: [0, 0, 0], k: 0.72, how: { still: true } },
  fire: { at: [-0.01, 0.012, -0.012], turn: [0, 0, 0], k: 0.92, how: { still: true }, light: [1, 0.55, 0.2, 0.7] },
  dagger: { at: [0, 0.035, 0], turn: [90, 0, 0], k: 1, how: { still: true } },
  flash: { at: [0, 0, 0], turn: [0, 0, 0], k: 0.92, how: { still: true } },
  smoke: { at: [-0.002, 0.004, -0.004], turn: [0, 0, 0], k: 0.86, how: { still: true } },
  slam: { at: [0.006, 0, -0.106], turn: [90, 90, 0], k: 0.62, how: { still: true }, light: [1, 0.35, 0.13, 1] },
  drive: { at: [0, 0, 0], turn: [-90, 0, 0], k: 0.9, how: { still: true }, light: [1, 0.6, 0.15, 0.14] },
  phone: {
    at: [0.012, 0.042, -0.012],
    turn: [-24, -90, 0],
    k: 0.95,
    how: { still: true },
    thumb: [
      [60, 5, -40, 50, 54],
      [40, 8, -50, 52, 60]
    ],
    light: [0.5, 0.8, 1, 0.5]
  },
  jammer: {
    at: [0.008, 0.036, -0.012],
    turn: [-24, -90, 0],
    k: 0.95,
    how: { still: true },
    thumb: [
      [48, 19, -60, 45, 42],
      [40, 19, -60, 45, 60]
    ],
    light: [1, 0.25, 0.2, 0.5]
  },
  remote: {
    at: [0.004, 0.012, -0.066],
    turn: [-20, -90, 0],
    k: 0.95,
    how: { still: true },
    thumb: [
      [56, 35, -40, 15, 24],
      [56, 35, -20, 10, 60]
    ],
    light: [0.8, 0.9, 1, 0.4]
  },
  pointer: {
    at: [0.004, 0.004, -0.02],
    turn: [0, 0, 90],
    k: 1,
    how: { still: true },
    thumb: [
      [64, 19, -60, 55, 18],
      [72, 11, -40, 55, 48]
    ],
    light: [1, 0.15, 0.1, 0.3]
  },
  flare: { at: [0, 0, 0], turn: [0, 0, 0], k: 1, how: { still: true } },
  torch: { at: [0, 0, 0], turn: [0, 0, 0], k: 1, how: { still: true }, light: [1, 0.3, 0.16, 1.2] },
  case: { at: [0, 0, 0], turn: [90, 90, 0], k: 0.62, how: { still: true } },
  pouch: { at: [-0.012, -0.01, -0.02], turn: [0, -90, 0], k: 0.95, how: { still: true }, light: [0.4, 1, 0.5, 0.08] }
};
const B = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
/** Hand bases: how the grip post (local y) and wrist direction (local z) sit in gun space. */
const BASIS = {
  R: B([1, 0, 0], [0, 1, 0], [0, 0, 1]),
  // left palm below, fingers up the right side. The wrist points back and down to the elbow, not straight out to the side
  U: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.62, 0.42, 'YXZ')).multiply(B([0, 1, 0], [0, 0, -1], [-1, 0, 0])),
  M: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.7, 0)), // left hand around a magazine, wrist to the left/back
  H: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.55, 0)), // support hand over the right hand
  P: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, -1.0, 0.5)), // pinch from the left
  S: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
  A: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0.85, 'YXZ')).multiply(B([0, 1, 0], [0, 0, -1], [-1, 0, 0])), // left hand around the weapon from below, to its right side
  B: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.5, -0.3))
};
/** turns [x, y, f, basis, rx, ry, rz] from a weapon model into the place and rotation of a hand in gun space */
export function anchor(a, out = {}) {
  const q = BASIS[a[3]].clone(),
    e = new THREE.Quaternion().setFromEuler(new THREE.Euler((a[4] * Math.PI) / 180, (a[5] * Math.PI) / 180, 0));
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (((a[3] === 'R' || a[3] === 'H' ? -a[6] : 0) * Math.PI) / 180) * -1)).premultiply(
    e
  );
  out.p = V(a[0], a[1], -a[2]);
  out.q = q;
  return out;
}

const D = Math.PI / 180,
  E = new THREE.Euler(0, 0, 0, 'YXZ');
/** takes a point of the resting weapon, and a rotation, along with a part to where that is right now. A part can hang on another one */
const ride = (part, p, q) => {
  for (let o = part; o?.userData.rest; o = o.parent) p.sub(o.userData.rest);
  for (let o = part; o?.userData.rest; o = o.parent) (p.applyQuaternion(o.quaternion).add(o.position), q?.premultiply(o.quaternion));
  return p;
};
/** where a key of a track puts the hand, in gun space */
const place = (m, [, name, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => {
  const [n, part] = name.split('@'),
    p = V(x, y, z).add(m.a[n].p),
    q = new THREE.Quaternion().setFromEuler(E.set(rx * D, ry * D, rz * D)).multiply(m.a[n].q);
  if (part) ride(m.parts[part], p, q);
  return { p, q };
};
/** where a hand is at time t of a keyframe track (see clips.js), in gun space. m: the weapon with its anchors in m.a, its parts already moved */
export function trackHand(m, keys, t, p, q) {
  const i = keyAt(keys, t),
    n = Math.min(i + 1, keys.length - 1),
    at = {};
  for (let k = Math.max(0, i - 1); k < Math.min(keys.length, i + 3); k++) at[k] = place(m, keys[k]);
  for (let a = 0; a < 3; a++)
    p.setComponent(
      a,
      curve(keys, i, t, 8, k => at[k].p.getComponent(a))
    );
  // turning: along the angle covered so far, so that it does not stop at every key either
  const angle = (a, b) => at[a].q.angleTo(at[b].q),
    step = angle(i, n),
    before = i > 0 ? angle(i - 1, i) : 0,
    after = n + 1 < keys.length ? angle(n, n + 1) : 0,
    far = k => (k < i ? -before : k === i ? 0 : k === n ? step : step + after),
    u = step > 1e-4 ? curve(keys, i, t, 8, far) / step : 0;
  q.copy(at[i].q).slerp(at[n].q, u);
}
/** what moves along with the hand at an anchor when a key does not name it */
const HELD = { M: ['shell', 'loader', 'mag'], B: ['bolt', 'charge'], L: ['pump'] },
  spot = V(),
  /** how far a hand at p is from where it could take hold of anchor `n`, wherever that part of the weapon is right now */
  away = (m, name, p) => {
    const [n, part] = name.split('@'),
      on = part ? m.parts[part] : HELD[n]?.map(k => m.parts[k]).find(k => k && (k.visible || k === m.parts.mag));
    return ride(on, spot.copy(m.a[n].p)).distanceTo(p);
  };
/**
 * The fingers of a hand at place p that follows a keyframe track: closed around what it is at, open on the way.
 * m: the weapon with its anchors in m.a
 */
export function trackFingers(m, keys, t, p, out) {
  const i = keyAt(keys, t),
    a = keys[i][1],
    b = keys[Math.min(i + 1, keys.length - 1)][1],
    da = away(m, a, p),
    db = a === b ? da : away(m, b, p),
    k = a === b ? 0 : da / (da + db + 1e-6),
    open = smooth((Math.min(da, db) - 0.01) / 0.06) * 0.9;
  const [A, B] = [a, b].map(n => m.a[n.split('@')[0]].pose);
  for (let j = 0; j < 21; j++) out[j] = lerp(lerp(A[j], B[j], k), POSES.open[j], open);
  return out;
}
/** all the places on a weapon that hands go to, each with what the fingers do there */
export function anchors(m, id) {
  const out = {},
    G = GRIPS[id] || {};
  for (const [n, a] of [
    ['L', m.L],
    ['M', m.Lm],
    ['B', m.Lb || m.L],
    ['R', m.R],
    ['Rb', m.Rb || m.R]
  ]) {
    // prettier-ignore
    const { p, q } = (out[n] = anchor(a)),
      P = (out[n].pose = G[n] || (n === 'B' && !m.Lb && G.L) || (n === 'Rb' && !m.Rb && G.R) || POSES.grip);
    p.add(V(((n[0] === 'R' ? 1 : -1) * P[21]) / 1000, P[22] / 1000, P[23] / 1000).applyQuaternion(q));
  }
  return out;
}
