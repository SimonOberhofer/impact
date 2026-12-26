// How an arm is built: what its joints can do, and where the elbow goes. The same for the arms of the first person and those of the
// soldiers, so that nobody has to think about wrists while writing an animation: a hand is sent somewhere, the rest follows, and what
// no arm could do does not happen.
// Sides: s is 1 for the right arm and -1 for the left. A hand points along -z with its thumb up (+y), the palm looks to -s x.
import * as THREE from 'three';
import { V, clamp } from './util.js';

const D = Math.PI / 180;
/** how far joints go, in degrees, and a little less than doctors measure, because gloves and sleeves are in the way */
export const JOINTS = {
  // towards the palm, the back of the hand, the thumb and the little finger. The last is more than doctors say: a fist holds a bar aslant
  wrist: { in: 62, out: 58, up: 24, down: 50 },
  forearm: { in: 88, out: 92 }, // turning the palm down, turning it up
  elbow: { min: 4, max: 146 },
  shoulder: { back: 48, across: 42 }, // the upper arm behind the back, and in front of the chest to the other side
  neck: { yaw: 72, up: 52, down: 48, roll: 34 },
  spine: { yaw: 46 }
};
/** how far a hand can turn around the grip of a weapon without letting go, in degrees */
export const SLACK = 20;
const e1 = V(),
  e2 = V(),
  way = V(),
  upper = V(),
  side = V(),
  over = V(),
  v = V(),
  out = V(),
  qa = new THREE.Quaternion(),
  qb0 = new THREE.Quaternion(),
  // see elbowOf()
  b1 = V(),
  b2 = V(),
  bw = V(),
  br = V(),
  bg = V();

/**
 * The joints of an arm in degrees: how the wrist is bent towards the palm (`bend`) and the thumb (`tilt`), and how far the forearm
 * is turned (`turn`, above 0 with the palm down). fore: from elbow to wrist, hinge: the axis of the elbow, q: the hand
 */
export function wristOf(s, fore, hinge, q, r = {}) {
  axes(q);
  return angles(s, fore, hinge, r);
}
const X = V(),
  Y = V(),
  Z = V(),
  axes = q => {
    X.set(1, 0, 0).applyQuaternion(q);
    Y.set(0, 1, 0).applyQuaternion(q);
    Z.set(0, 0, 1).applyQuaternion(q);
  };
/** the same for the hand that axes() was asked about last */
function angles(s, fore, hinge, r) {
  const x = fore.dot(X),
    y = fore.dot(Y),
    z = fore.dot(Z),
    n = Math.hypot(x, y),
    a = Math.atan2(n, -z) / D;
  r.bend = n > 1e-6 ? (a * s * x) / n : 0;
  r.tilt = n > 1e-6 ? (-a * y) / n : 0;
  // the back of the hand as it would be with a straight wrist: turned the shortest way from the hand to the forearm
  out.copy(X);
  if (z < 0.9999) out.addScaledVector(v.copy(fore).sub(Z), -x / (1 - z));
  // against the hinge, and against where the upper arm comes from
  r.turn = Math.atan2(-s * out.dot(over.copy(fore).cross(hinge)), out.dot(hinge)) / D;
  return r;
}
/** how much of what the wrist can do is used up, 1 is all of it */
export const strain = ({ bend, tilt }) => strain2(bend, tilt);
function strain2(bend, tilt) {
  const { wrist } = JOINTS,
    x = bend / (bend > 0 ? wrist.in : wrist.out),
    y = tilt / (tilt > 0 ? wrist.up : wrist.down);
  return Math.sqrt(x * x + y * y);
}
const past = (x, lo, hi) => (x > hi ? x - hi : x < lo ? lo - x : 0),
  w = {};
/** the shape of the trunk the elbow stays out of: half as wide and as deep as this, around the chest */
const TRUNK = [0.2, 0.15];

/**
 * Where the elbow goes. root: the shoulder, goal: the wrist, q: the hand, pole: where the elbow would hang by itself,
 * a and b: upper arm and forearm. body: { p, q } of the chest, its base in the middle. Returns the direction to the elbow, away
 * from the line between shoulder and wrist. last: the same a frame ago, an elbow does not change its mind for nothing.
 * grip: how many degrees the hand can turn around what it holds, see settle()
 */
export function elbowOf(s, root, goal, q, pole, a, b, body, last, grip = 0, res = V()) {
  way.copy(goal).sub(root);
  const L = clamp(way.length(), Math.abs(a - b) + 0.02, a + b - 0.002),
    c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1),
    far = a * Math.sqrt(1 - c * c);
  way.normalize();
  e1.copy(pole).addScaledVector(way, -pole.dot(way));
  if (e1.lengthSq() < 1e-6) e1.set(0, -1, 0).addScaledVector(way, way.y);
  e1.normalize();
  e2.copy(way).cross(e1);
  const more = Math.max(0, grip - SLACK),
    { forearm, shoulder } = JOINTS,
    reach = a * c;
  axes(q);
  // the same in the coordinates of the chest: how a point moves when the elbow goes along e1 and e2, seen from the shoulder
  if (body) {
    qb0.copy(body.q).invert();
    b1.copy(e1).applyQuaternion(qb0);
    b2.copy(e2).applyQuaternion(qb0);
    bw.copy(way).applyQuaternion(qb0);
    br.copy(root).sub(body.p).applyQuaternion(qb0);
    bg.copy(goal).sub(body.p).applyQuaternion(qb0);
  }
  // plain numbers: this runs a dozen times for each arm of everybody in every picture
  const cost = f => {
    const x = Math.cos(f),
      y = Math.sin(f),
      dx = e1.x * x + e2.x * y,
      dy = e1.y * x + e2.y * y,
      dz = e1.z * x + e2.z * y;
    let fx = goal.x - (root.x + way.x * reach + dx * far),
      fy = goal.y - (root.y + way.y * reach + dy * far),
      fz = goal.z - (root.z + way.z * reach + dz * far);
    const l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
    fx /= l;
    fy /= l;
    fz /= l;
    // as in angles(), with the hinge across the way and the elbow
    const hx = dy * way.z - dz * way.y,
      hy = dz * way.x - dx * way.z,
      hz = dx * way.y - dy * way.x,
      px = fx * X.x + fy * X.y + fz * X.z,
      py = fx * Y.x + fy * Y.y + fz * Y.z,
      pz = fx * Z.x + fy * Z.y + fz * Z.z,
      n = Math.sqrt(px * px + py * py),
      bent = Math.atan2(n, -pz) / D,
      bend = n > 1e-6 ? (bent * s * px) / n : 0,
      tilt = n > 1e-6 ? (-bent * py) / n : 0,
      k = pz < 0.9999 ? -px / (1 - pz) : 0,
      ox = X.x + (fx - Z.x) * k,
      oy = X.y + (fy - Z.y) * k,
      oz = X.z + (fz - Z.z) * k,
      turn = Math.atan2(-s * (ox * (fy * hz - fz * hy) + oy * (fz * hx - fx * hz) + oz * (fx * hy - fy * hx)), ox * hx + oy * hy + oz * hz) / D,
      u = strain2(bend, tilt) * Math.max(0, 1 - grip / Math.max(n > 1e-6 ? bent : 0, 1e-3)),
      off = (turn - 5) / 70;
    let sum =
      (1 - x) * (grip ? 1.7 : 0.9) +
      (grip ? Math.max(0, 0.8 - x) * 5 : 0) +
      (last ? (1 - (dx * last.x + dy * last.y + dz * last.z)) * 0.7 : 0) +
      u * u * 0.8 +
      Math.max(0, u - 0.9) * 8 +
      off * off * 0.5 +
      past(turn, -forearm.out + 8 - more, forearm.in - 8 + more) * 0.3;
    if (body) {
      const jx = bw.x * reach + (b1.x * x + b2.x * y) * far,
        jy = bw.y * reach + (b1.y * x + b2.y * y) * far,
        jz = bw.z * reach + (b1.z * x + b2.z * y) * far;
      sum += past(Math.asin(clamp(jz / a, -1, 1)) / D, -90, shoulder.back) * 0.15;
      const across = Math.asin(clamp((-s * jx) / a, -1, 1)) / D,
        over = past(across, -90, 6) / 16;
      sum += past(across, -90, shoulder.across) * 0.15;
      // long before that limit it looks twisted: an elbow stays on its own side
      sum += over * over * 0.8;
      // elbow and forearm stay out of the body
      for (let k = 0; k < 0.4; k += 0.35) {
        const vy = (br.y + jy) * (1 - k) + bg.y * k;
        if (vy <= -0.15 || vy >= 0.36) continue;
        const vx = ((br.x + jx) * (1 - k) + bg.x * k) / TRUNK[0],
          vz = ((br.z + jz) * (1 - k) + bg.z * k) / TRUNK[1];
        sum += Math.max(0, 1 - Math.sqrt(vx * vx + vz * vz)) * 14;
      }
    }
    return sum;
  };
  let best = 0,
    least = Infinity;
  const look = f => {
    const k = cost(f);
    if (k < least) ((least = k), (best = f));
  };
  // around the whole arm, and once it is known where the elbow was, from there: that takes a third of the time
  if (last) look(Math.atan2(last.dot(e2), last.dot(e1)));
  const n = last ? 8 : 24;
  for (let i = 0; i < n; i++) look((i * 2 * Math.PI) / n);
  for (let step = last ? Math.PI / 12 : Math.PI / 24; step > 0.03; step /= 2) for (const f of [best - step, best + step]) look(f);
  return res.copy(e1).multiplyScalar(Math.cos(best)).addScaledVector(e2, Math.sin(best));
}
/** the place of the elbow itself */
export function jointOf(root, goal, elbow, a, b, r = V()) {
  way.copy(goal).sub(root);
  const L = clamp(way.length(), Math.abs(a - b) + 0.02, a + b - 0.002),
    c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1);
  way.normalize();
  e1.copy(elbow).addScaledVector(way, -elbow.dot(way)).normalize();
  return r.copy(root).addScaledVector(way, a * c).addScaledVector(e1, a * Math.sqrt(1 - c * c)); // prettier-ignore
}
/** the axis of the elbow for a direction from elbowOf() */
export const hingeOf = (elbow, root, goal, r = V()) => r.copy(elbow).cross(way.copy(goal).sub(root)).normalize();

/**
 * Turns a hand back to where its wrist and its forearm can still go. What it holds comes along, so this is only for a hand that is
 * free to move. fore and hinge as in wristOf()
 */
export function relax(s, fore, hinge, q) {
  wristOf(s, fore, hinge, q, w);
  const u = strain(w),
    turn = clamp(w.turn, -JOINTS.forearm.out, JOINTS.forearm.in);
  if (u <= 1 && turn === w.turn) return false;
  // straight, then turned around the forearm, then bent again as far as it goes
  const k = Math.min(1, 1 / Math.max(u, 1e-6)),
    bend = w.bend * k,
    tilt = w.tilt * k,
    a = Math.hypot(bend, tilt) * D;
  straight(s, fore, hinge, turn, q);
  // `bend` goes around the thumb, `tilt` around the back of the hand
  if (a > 1e-6) q.multiply(qa.setFromAxisAngle(v.set((tilt * D) / a, (s * bend * D) / a, 0), a));
  return true;
}
const loose = new THREE.Quaternion();
/**
 * The same for a hand around the grip of a weapon: it turns in there as far as fingers allow. slack: more than that for a hand on
 * its way from one place to the next. rest: the turn that is still missing after that, for the weapon to follow
 */
export function settle(s, fore, hinge, q, slack = SLACK, rest) {
  loose.copy(q);
  rest?.identity();
  if (!relax(s, fore, hinge, loose)) return false;
  const a = q.angleTo(loose);
  if (a < 1e-5) return false;
  q.slerp(loose, Math.min(1, (slack * D) / a));
  rest?.copy(q).invert().premultiply(loose);
  return a > slack * D;
}
/**
 * Keeps a hand at p out of the body, which is { p, q } of the chest. Returns whether it was in there
 */
export function outside(p, body) {
  v.copy(p).sub(body.p).applyQuaternion(qa.copy(body.q).invert());
  if (v.y < -0.12 || v.y > 0.42) return false;
  // the edge of what is kept free softens towards the ends, so that nothing jumps in or out
  const k = Math.min(1, (v.y + 0.12) / 0.08, (0.42 - v.y) / 0.06),
    x = v.x / 0.25,
    z = (v.z - 0.02) / 0.22,
    n = Math.hypot(x, z);
  if (n >= k) return false;
  if (n < 0.05) v.z = 0.02 - 0.22 * k;
  else ((v.x *= k / n), (v.z = 0.02 + (v.z - 0.02) * (k / n)));
  p.copy(v).applyQuaternion(body.q).add(body.p);
  return true;
}
/**
 * Brings the elbow of the last frame, `e`, closer to where it wants to be. It swings around the line from shoulder to wrist, k of the
 * way and at most `most` radians, because it cannot jump from one side of the arm to the other
 */
export function swing(e, to, root, goal, k, most) {
  way.copy(goal).sub(root).normalize();
  e.addScaledVector(way, -e.dot(way));
  if (e.lengthSq() < 1e-4) return e.copy(to);
  e.normalize();
  const a = Math.atan2(over.copy(e).cross(to).dot(way), e.dot(to));
  return e.applyAxisAngle(way, clamp(a * k, -most, most));
}
/** the shortest way from shoulder to wrist: the elbow does not bend any further */
export const shortest = (a, b) => Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(JOINTS.elbow.max * D));
const m4 = new THREE.Matrix4();
/** a hand in line with the forearm, turned by `turn` degrees around it */
export function straight(s, fore, hinge, turn, q) {
  side.copy(hinge).multiplyScalar(s);
  over.copy(fore).cross(side).multiplyScalar(-s);
  const a = turn * D;
  out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a)).multiplyScalar(s); // the x axis
  v.copy(fore).negate();
  return q.setFromRotationMatrix(m4.makeBasis(out, upper.copy(v).cross(out), v));
}
const E = new THREE.Euler(0, 0, 0, 'YXZ');
/** keeps q within so many degrees of `base`: { yaw, up, down, roll } */
export function within(q, base, { yaw = 180, up = 90, down = 90, roll = 180 }) {
  E.setFromQuaternion(qa.copy(base).invert().multiply(q), 'YXZ');
  const y = clamp(E.y, -yaw * D, yaw * D),
    x = clamp(E.x, -down * D, up * D),
    z = clamp(E.z, -roll * D, roll * D);
  if (x === E.x && y === E.y && z === E.z) return false;
  q.copy(base).multiply(qa.setFromEuler(E.set(x, y, z, 'YXZ')));
  return true;
}
