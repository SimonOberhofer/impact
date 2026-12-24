// First-person gloves and the anchors that place them on a weapon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from '../util.js';
import { curve, keyAt } from './clips.js';
import { rbox } from './builder.js';
import { MAT } from './materials.js';

/** where the forearm meets the glove, for the right hand */
export const WRIST = V(0.02, -0.004, 0.078);
/**
 * The pieces of a glove in a posed grip around a vertical post at the origin, per material. Right hand; mirror for left.
 * curl: 0 open .. 1 closed. `index` lies apart because it moves in the first person; `round` is how finely the fingers are turned.
 */
function glove(left, pose, round = [5, 10]) {
  const s = left ? -1 : 1,
    g = {},
    index = [],
    add = (m, geo) => {
      if (geo.index) geo = geo.toNonIndexed();
      geo.deleteAttribute('uv');
      (g[m] ||= []).push(geo);
    };
  const bone = (m, a, b, r0, r1, at) => {
    const A = V(a[0] * s, a[1], a[2]),
      B = V(b[0] * s, b[1], b[2]),
      d = B.clone().sub(A),
      L = d.length();
    const c = new THREE.CapsuleGeometry(1, L / ((r0 + r1) / 2), ...round);
    c.scale((r0 + r1) / 2, (r0 + r1) / 2, (r0 + r1) / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    c.applyQuaternion(q);
    const M = A.add(B).multiplyScalar(0.5);
    c.translate(M.x, M.y, M.z);
    if (at) (c.deleteAttribute('uv'), at.push(c.toNonIndexed()));
    else add(m, c);
  };
  const rb = (m, x, y, z, w, h, d, b, r) => add(m, rbox(w, h, d, b, x * s, y, z, [r[0], r[1] * s, r[2] * s]));
  rb('glove', 0.03, -0.006, 0.03, 0.032, 0.086, 0.074, 0.014, [0, 0.28, 0]);
  rb('glove', 0.024, 0.008, 0.052, 0.038, 0.062, 0.05, 0.016, [0, 0.2, 0]);
  rb('plate', 0.0465, -0.004, 0.026, 0.008, 0.06, 0.046, 0.0038, [0, 0.28, 0]);
  const trigger = !left && pose === 'grip', // the index finger is a part of its own
    Y = [0.03, 0.0085, -0.013, -0.034],
    R = [0.0108, 0.0112, 0.0106, 0.0094],
    c = pose === 'pinch' ? 0.55 : pose === 'open' ? 0.25 : pose === 'ball' ? 0.74 : 1;
  for (let i = 0; i < 4; i++) {
    const y = Y[i],
      r = R[i];
    if (i === 0 && trigger) continue;
    const k0 = [0.037, y, -0.004],
      l = 0.034 - Math.abs(i - 1.2) * 0.002,
      k1 = [k0[0] - 0.012 * c, y, k0[2] - l * (1 - 0.1 * c)],
      ang = 1.5 * c,
      k2 = [k1[0] - Math.sin(ang) * l * 0.95, y, k1[2] - Math.cos(ang) * l * 0.95 + 0.001],
      ang2 = 2.75 * c,
      k3 = [k2[0] - Math.sin(ang2) * l * 0.72, y, k2[2] - Math.cos(ang2) * l * 0.72];
    bone('glove', k0, k1, r * 1.05, r);
    bone('glove', k1, k2, r, r * 0.95);
    bone('glove', k2, k3, r * 0.92, r * 0.85);
    rb('plate', k0[0] + 0.0085, y, (k0[2] + k1[2]) / 2 + 0.002, 0.006, r * 1.5, l * 0.62, 0.0028, [0, 0.3 * c, 0]);
  }
  bone('glove', [0.012, 0.03, 0.052], [-0.012, 0.036, 0.03], 0.0145, 0.013);
  if (pose === 'pinch') bone('glove', [-0.012, 0.036, 0.03], [-0.006, 0.03, -0.012], 0.0125, 0.011);
  else bone('glove', [-0.012, 0.036, 0.03], [-0.024, 0.03, -0.004], 0.0125, 0.011);
  if (trigger) {
    bone('glove', [0, 0, 0], [-0.004, 0.002, -0.034], 0.0112, 0.0108, index);
    bone('glove', [-0.004, 0.002, -0.034], [-0.017, -0.002, -0.056], 0.0106, 0.01, index);
    bone('glove', [-0.017, -0.002, -0.056], [-0.034, -0.006, -0.058], 0.0098, 0.009, index);
  }
  return { g, index };
}
const KNUCKLE = V(0.037, 0.03, -0.004);
/** the closed glove in one piece, for characters seen from outside */
export function gloveGeo(left) {
  const { g, index } = glove(left, 'grip', [2, 7]);
  return mergeGeometries([...g.glove, ...index.map(q => q.translate(KNUCKLE.x, KNUCKLE.y, KNUCKLE.z))]);
}
/** the hard parts on the back of the same glove */
export const knuckleGeo = left => mergeGeometries(glove(left, 'grip', [2, 7]).g.plate);
/** first-person glove with its forearm */
export function buildHand(left, pose = 'grip') {
  const { g, index } = glove(left, pose),
    grp = new THREE.Group(),
    wrist = WRIST.clone();
  if (left) wrist.x *= -1;
  // cuff and forearm hang off the wrist and are aimed at the elbow each frame
  const arm = new THREE.Group();
  arm.position.copy(wrist);
  const ag = {},
    aa = (m, q) => (ag[m] ||= []).push(q.index ? q.toNonIndexed() : q);
  const lathe = (m, pts) => {
    const q = new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])),
      18
    );
    q.rotateX(Math.PI / 2);
    q.deleteAttribute('uv');
    aa(m, q);
  };
  lathe('glove', [
    [0.0, -0.03],
    [0.024, -0.028],
    [0.027, -0.01],
    [0.0275, 0.02],
    [0.033, 0.034],
    [0.034, 0.05],
    [0.03, 0.052]
  ]);
  lathe('cloth', [
    [0.029, 0.04],
    [0.034, 0.06],
    [0.041, 0.1],
    [0.044, 0.16],
    [0.05, 0.24],
    [0.056, 0.42],
    [0.0, 0.42]
  ]);
  const plate = new THREE.CylinderGeometry(0.056, 0.043, 0.2, 18, 1, false, -0.75, 1.5).toNonIndexed();
  plate.rotateX(Math.PI / 2);
  plate.rotateZ(Math.PI);
  plate.translate(0, 0.001, 0.17);
  plate.deleteAttribute('uv');
  aa('plate', plate);
  const strap = new THREE.TorusGeometry(0.0445, 0.004, 6, 22);
  strap.translate(0, 0, 0.075);
  strap.deleteAttribute('uv');
  aa('dark', strap);
  const put = (to, lists) => {
    for (const [m, L] of Object.entries(lists)) to.add(new THREE.Mesh(mergeGeometries(L), MAT[m]));
    return to;
  };
  grp.userData.arm = put(arm, ag);
  put(grp, g).add(arm);
  if (index.length) {
    const ix = new THREE.Group();
    ix.position.copy(KNUCKLE);
    grp.add((grp.userData.index = put(ix, { glove: index })));
  }
  return grp;
}
const B = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
/** Hand bases: how the grip post (local y) and wrist direction (local z) sit in gun space. */
const BASIS = {
  R: B([1, 0, 0], [0, 1, 0], [0, 0, 1]),
  U: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]), // left palm below, fingers up the right side
  M: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.7, 0)), // left hand around a magazine, wrist to the left/back
  H: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.55, 0)), // support hand over the right hand
  P: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, -1.0, 0.5)), // pinch from the left
  S: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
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
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  q2 = new THREE.Quaternion();
/** where a hand is at time t of a keyframe track (see clips.js), in gun space; `at` holds the anchors of the weapon by name */
export function trackHand(at, keys, t, p, q) {
  const i = keyAt(keys, t),
    n = Math.min(i + 1, keys.length - 1),
    place = (k, axis) => (keys[k][2 + axis] || 0) + at[keys[k][1]].p.getComponent(axis),
    turn = (k, o) => {
      const [, a, , , , x = 0, y = 0, z = 0] = keys[k];
      return o.setFromEuler(E.set(x * D, y * D, z * D)).multiply(at[a].q);
    };
  for (let a = 0; a < 3; a++)
    p.setComponent(
      a,
      curve(keys, i, t, 8, k => place(k, a))
    );
  // turning: along the angle covered so far, so that it does not stop at every key either
  const angle = (a, b) => turn(a, q).angleTo(turn(b, q2)),
    step = angle(i, n),
    before = i > 0 ? angle(i - 1, i) : 0,
    after = n + 1 < keys.length ? angle(n, n + 1) : 0,
    far = k => (k < i ? -before : k === i ? 0 : k === n ? step : step + after),
    u = step > 1e-4 ? curve(keys, i, t, 8, far) / step : 0;
  turn(i, q).slerp(turn(n, q2), u);
}
/** all the places on a weapon that hands go to */
export const anchors = m => ({ L: anchor(m.L), M: anchor(m.Lm), B: anchor(m.Lb || m.L), R: anchor(m.R), Rb: anchor(m.Rb || m.R) });
