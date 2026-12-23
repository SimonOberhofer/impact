// First-person gloves and the anchors that place them on a weapon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from '../util.js';
import { MAT, wearMat } from './materials.js';

/** Glove in a posed grip around a vertical post at the origin. Right hand; mirror for left. curl: 0 open .. 1 closed. */
export function buildHand(left, pose = 'grip') {
  const s = left ? -1 : 1,
    g = {},
    add = (m, geo) => {
      if (geo.index) geo = geo.toNonIndexed();
      geo.deleteAttribute('uv');
      (g[m] ||= []).push(geo);
    };
  const bone = (m, a, b, r0, r1) => {
    const A = V(a[0] * s, a[1], a[2]),
      B = V(b[0] * s, b[1], b[2]),
      d = B.clone().sub(A),
      L = d.length();
    const c = new THREE.CapsuleGeometry(1, L / ((r0 + r1) / 2), 5, 10);
    c.scale((r0 + r1) / 2, (r0 + r1) / 2, (r0 + r1) / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    c.applyQuaternion(q);
    const M = A.add(B).multiplyScalar(0.5);
    c.translate(M.x, M.y, M.z);
    add(m, c);
  };
  const rb = (m, x, y, z, w, h, d, b, r = [0, 0, 0]) => {
    const c = new THREE.BoxGeometry(w, h, d, 4, 4, 4),
      P = c.attributes.position,
      v = V(),
      H = V(w / 2 - b, h / 2 - b, d / 2 - b);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const k = v.clone().clamp(H.clone().negate(), H);
      v.sub(k);
      const l = v.length();
      if (l > 0) v.multiplyScalar(b / l);
      v.add(k);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    c.computeVertexNormals();
    c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1] * s, r[2] * s)));
    c.translate(x * s, y, z);
    add(m, c);
  };
  rb('glove', 0.03, -0.006, 0.03, 0.032, 0.086, 0.074, 0.014, [0, 0.28, 0]);
  rb('glove', 0.024, 0.008, 0.052, 0.038, 0.062, 0.05, 0.016, [0, 0.2, 0]);
  rb('plate', 0.0465, -0.004, 0.026, 0.008, 0.06, 0.046, 0.0038, [0, 0.28, 0]);
  const Y = [0.03, 0.0085, -0.013, -0.034],
    R = [0.0108, 0.0112, 0.0106, 0.0094],
    c = pose === 'pinch' ? 0.55 : pose === 'open' ? 0.25 : 1;
  for (let i = 0; i < 4; i++) {
    const y = Y[i],
      r = R[i],
      idx = i === 0 && !left && pose === 'grip';
    if (idx) continue;
    const k0 = [0.037, y, -0.004],
      a1 = Math.PI / 2 + 0.25 * c,
      l = 0.034 - Math.abs(i - 1.2) * 0.002,
      k1 = [k0[0] - Math.cos(a1 - Math.PI / 2 + 0.1) * 0 - 0.012 * c, y, k0[2] - l * (1 - 0.1 * c)],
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
  const grp = new THREE.Group();
  const wrist = V(0.02 * s, -0.004, 0.078);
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
  for (const [a, w] of [[0, 1.5]]) {
    const q = new THREE.CylinderGeometry(0.056, 0.043, 0.2, 18, 1, false, -w / 2, w);
    const pr = q.index ? q.toNonIndexed() : q;
    pr.rotateX(Math.PI / 2);
    pr.rotateZ(Math.PI + a);
    pr.scale(1, 1, 1);
    pr.translate(0, 0.001, 0.17);
    pr.deleteAttribute('uv');
    aa('plate', pr);
    const t = new THREE.TorusGeometry(0.0445, 0.004, 6, 22);
    t.translate(0, 0, 0.075);
    t.deleteAttribute('uv');
    aa('dark', t);
  }
  for (const [m, L] of Object.entries(ag)) arm.add(new THREE.Mesh(mergeGeometries(L), m === 'plate' ? HANDPLATE : MAT[m]));
  for (const [m, L] of Object.entries(g)) grp.add(new THREE.Mesh(mergeGeometries(L), m === 'plate' ? HANDPLATE : MAT[m]));
  grp.add(arm);
  grp.userData.arm = arm;
  if (!left && pose === 'grip') {
    const ix = new THREE.Group();
    ix.position.set(0.037, 0.03, -0.004);
    const f = {},
      t = g;
    for (const k in g) delete g[k];
    bone('glove', [0, 0, 0], [-0.004, 0.002, -0.034], 0.0112, 0.0108);
    bone('glove', [-0.004, 0.002, -0.034], [-0.017, -0.002, -0.056], 0.0106, 0.01);
    bone('glove', [-0.017, -0.002, -0.056], [-0.034, -0.006, -0.058], 0.0098, 0.009);
    for (const [m, L] of Object.entries(g)) ix.add(new THREE.Mesh(mergeGeometries(L), MAT[m]));
    grp.add(ix);
    grp.userData.index = ix;
  }
  return grp;
}
export const HANDPLATE = wearMat({ color: 0x3a3d42, metalness: 0.1, roughness: 0.5 }, 0.7);
const B = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
/** Hand bases: how the grip post (local y) and wrist direction (local z) sit in gun space. */
export const BASIS = {
  R: B([1, 0, 0], [0, 1, 0], [0, 0, 1]),
  U: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]), // left palm below, fingers up the right side
  M: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.7, 0)), // left hand around a magazine, wrist to the left/back
  H: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.55, 0)), // support hand over the right hand
  P: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, -1.0, 0.5)), // pinch from the left
  S: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
  B: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.5, -0.3))
};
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
