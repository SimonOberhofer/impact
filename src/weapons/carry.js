// How the free hand takes hold of things: once for each of them, in its own coordinates. From this grips.mjs works out where the
// palm goes and closes the fingers, and the clips only say what the thing does: hand, wrist and elbow follow it, see rig.js.
// Something new needs a line here and a run of `node grips.mjs <name>`; test/carry.mjs says whether the hand has got hold of it.
import * as THREE from 'three';
import { GRIPS } from './grips.js';
import { V, lerp } from '../util.js';
import { sway } from '../motion.js';

/**
 * Written down for the left hand, which is the free one. Everything looks to the eyes with +z and stands along +y.
 * at      the middle of what the fist closes around, in metres of the model
 * up      where the side of the thumb points
 * palm    the side of the thing on which the palm lies
 * k       size in the hand
 * stand   how the model is turned (degrees) to stand upright in a clip, for those that were made lying down
 * mid     what a clip moves around: this place of the model. Without it the fist itself, which is right for all that is swung and thrown
 * press   what the thumb taps on, and the side from which it does: [[x, y, z, nx, ny, nz], ...]. The second number of `tap` in a clip says which
 * hangs   from its handle, which lies along `up`: it always finds down by itself
 * light   [r, g, b, strength] of what shines on the hand; flicker: as a flame does
 */
export const CARRY = {
  // what is thrown stands in the fist
  grenade: { at: [0.014, 0, 0.017], up: [0, 1, 0], palm: [-1, 0, 0], k: 0.72 },
  sticky: { at: [0.011, 0, 0.019], up: [0, 1, 0], palm: [-1, 0, 0], k: 0.72 },
  fire: { at: [0.011, -0.013, 0.013], up: [0, 1, 0], palm: [-1, 0, 0], k: 0.92, light: [1, 0.5, 0.18, 0.4], flicker: true },
  dagger: { at: [0, 0, 0.035], up: [0, 0, -1], palm: [-1, 0, 0], k: 1, stand: [90, 0, 0] },
  flash: { at: [0, 0, 0], up: [0, 1, 0], palm: [-1, 0, 0], k: 0.92 },
  smoke: { at: [0.002, -0.005, 0.005], up: [0, 1, 0], palm: [-1, 0, 0], k: 0.86 },
  flare: { at: [0, -0.012, 0], up: [0, 1, 0], palm: [-1, 0, 0], k: 1 },
  torch: { at: [0, -0.012, 0], up: [0, 1, 0], palm: [-1, 0, 0], k: 1, light: [1, 0.3, 0.16, 1.2], flicker: true },
  // needle down
  drive: { at: [0, 0, 0.03], up: [0, 0, 1], palm: [-1, 0, 0], k: 0.9, stand: [-90, 0, 0], light: [1, 0.6, 0.15, 0.14] },
  // its handle stands in the fist, the head hangs below
  slam: { at: [0, 0, 0], up: [0, 1, 0], palm: [-1, 0, 0], k: 0.9, light: [1, 0.35, 0.13, 1] },
  // a bar: the weight goes on in line with the arm
  case: { at: [0, 0, 0], up: [1, 0, 0], palm: [0, 0, -1], k: 0.62, hangs: true },
  // what is looked at: fingers behind it, the thumb in front
  phone: { at: [-0.012, -0.034, 0], up: [-0.5, 0.87, 0], palm: [-0.55, -0.3, -0.8], k: 0.95, mid: [0, 0, 0], press: [[-0.013, -0.016, 0.007, 0, 0, 1], [0.003, -0.031, 0.007, 0, 0, 1], [0.006, -0.052, 0.007, 0, 0, 1]], light: [0.5, 0.8, 1, 0.5] }, // prettier-ignore
  jammer: { at: [-0.012, -0.034, 0], up: [-0.5, 0.87, 0], palm: [-0.55, -0.3, -0.8], k: 0.95, mid: [0, 0, 0], press: [[-0.012, -0.004, 0.011, 0, 0, 1], [-0.004, -0.018, 0.011, 0, 0, 1], [0.004, -0.038, 0.011, 0, 0, 1]], light: [1, 0.25, 0.2, 0.5] }, // prettier-ignore
  remote: { at: [-0.048, -0.026, 0], up: [-0.55, 0.83, 0], palm: [-0.55, -0.35, -0.75], k: 0.95, mid: [0, 0, 0], press: [[-0.056, 0.008, 0.0075, 0, 0, 1], [-0.045, -0.016, 0.0075, 0, 0, 1], [-0.081, 0.024, 0.022, 0, 0, 1]], light: [0.8, 0.9, 1, 0.4] }, // prettier-ignore
  pouch: { at: [-0.044, -0.02, 0.004], up: [-0.15, 1, 0], palm: [-0.85, 0, -0.55], k: 0.95, mid: [0, 0, 0], light: [0.4, 1, 0.5, 0.08] },
  // from above, over its upper edge: like this it can be pushed
  plate: { at: [-0.018, 0.088, 0], up: [0.8, 0.3, 0.6], palm: [-0.3, 1, 0.15], k: 0.95, mid: [0, 0, 0] },
  // a pistol grip: four fingers around it, the thumb over its back onto the button on the inside
  pointer: { at: [0, -0.02, 0], up: [0, 1, 0], palm: [-1, 0, 0], k: 1, press: [[0.0198, 0.027, -0.004, 1, 0, 0]], light: [1, 0.15, 0.1, 0.03] }
};

const D = Math.PI / 180,
  M = new THREE.Matrix4(),
  made = {};
/** the hand on a thing before it is moved up against it: { p, q } in the space of the clip, `turn` and `mid` of the model in there */
export function reach(id) {
  const { at, up, palm, k, stand = [0, 0, 0], mid } = CARRY[id],
    turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...stand.map(a => a * D), 'YXZ')),
    y = V(...up).normalize(),
    // the palm lies flat against its side, but the thumb decides
    x = V(...palm).negate().addScaledVector(y, V(...palm).dot(y)).normalize(), // prettier-ignore
    p = V(...at).multiplyScalar(k).applyQuaternion(turn); // prettier-ignore
  return {
    p,
    q: turn.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(x, y, x.clone().cross(y)))),
    turn,
    mid: mid ? V(...mid).multiplyScalar(k).applyQuaternion(turn) : p.clone() // prettier-ignore
  };
}
/**
 * Everything about a thing in the hand: `hand` where it is when the thing is at the origin of a clip, `thing` where that is in the
 * hand, both { p, q }; `pose` of the fingers, and `above` and `down` of the thumb for every spot it taps on
 */
export function carry(id) {
  if (made[id]) return made[id];
  const c = CARRY[id],
    { p, q, turn, mid } = reach(id),
    { pose, above, down } = GRIPS.props[id],
    back = q.clone().invert();
  p.add(V(-pose[21], pose[22], pose[23]).divideScalar(1000).applyQuaternion(q));
  return (made[id] = {
    hand: { p: p.clone().sub(mid), q },
    thing: { p: p.clone().negate().applyQuaternion(back), q: back.clone().multiply(turn) },
    pose,
    above,
    down,
    k: c.k,
    light: c.light,
    hangs: c.hangs
  });
}
/** the five angles of the thumb: how far it is down, and on which spot; in between it is on its way from one to the next */
export function thumbOn({ above, down }, tap, spot, late = tap) {
  const i = Math.min(above.length - 1, Math.floor(spot)),
    j = Math.min(above.length - 1, i + 1),
    // it goes there in a bow, and its tip comes after its root
    high = Math.sin(Math.PI * (spot - i)) * 0.7 * (1 - tap);
  return above[i].map((_, n) => {
    const k = (n > 2 ? late : tap) - high;
    return lerp(lerp(above[i][n], down[i][n], k), lerp(above[j][n], down[j][n], k), spot - i);
  });
}
/**
 * All fingers of a hand with something that is tapped on. The others hold it, so they are never quite still: they give a little while the
 * thumb is in the air, press against it one after the other when it comes down, and shift about. at: see thumbAt() in clips.js, t: seconds
 */
export function tapping(it, { tap, spot, late }, t) {
  const P = [...it.pose];
  for (let i = 0; i < 4; i++) {
    const give = 1 - lerp(tap, late, i / 3),
      play = sway(t * 1.3, i * 2.3) * 1.6;
    P[i * 4] -= give * 1.5;
    P[i * 4 + 1] += play - give * (4 + i);
    P[i * 4 + 2] += play - give * 3;
  }
  P.splice(16, 5, ...thumbOn(it, tap, spot, late));
  return P;
}
const swing = new THREE.Quaternion(),
  low = V();
/**
 * Puts a model into a hand. q: how the hand is turned, down: where down is in the same space. What hangs from a handle turns
 * around it, as far as the fingers let it
 */
export function putIn(m, c, q, down, size = 1) {
  m.position.copy(c.thing.p);
  m.quaternion.copy(c.thing.q);
  m.scale.setScalar(c.k * size);
  if (c.hangs) {
    // the handle is the y axis of the hand, and the weight continues the arm along -z
    low.copy(down).applyQuaternion(swing.copy(q).invert());
    const a = Math.max(-1.3, Math.min(1.3, Math.atan2(-low.x, -low.z)));
    swing.setFromAxisAngle(low.set(0, 1, 0), a);
    m.quaternion.premultiply(swing);
    m.position.applyQuaternion(swing);
  }
  m.position.multiplyScalar(size);
}
