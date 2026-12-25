// What makes a movement look alive: nothing here knows about weapons or hands, only about numbers and places.
//   Follow  has weight. It goes after its target, runs past it a little and settles, and it never stops dead
//   Blend   one movement turns into another without a jump: the difference is carried on with its speed and dies away
//   sway    the small wandering of something that is held
// How they work together: docs/animation.md
import * as THREE from 'three';

const STEP = 1 / 240,
  WHOLE = Math.PI * 2;

/** n numbers that follow n others. f: swings a second (few are heavy), z: how fast the swinging dies down, 1 is not at all */
export class Follow {
  constructor(n, f = 5, z = 0.6) {
    this.x = new Array(n).fill(0);
    this.v = new Array(n).fill(0);
    this.t = new Array(n).fill(0);
    this.tune(f, z);
    this.cutting = false;
  }
  tune(f, z) {
    this.w = f * WHOLE;
    this.z = z;
  }
  /** be there at once, at rest */
  set(to) {
    for (let i = 0; i < this.x.length; i++) {
      this.x[i] = this.t[i] = to[i];
      this.v[i] = 0;
    }
    this.cutting = false;
  }
  /** the target is about to jump: that is no speed. turns: which of the numbers are degrees and take the short way round */
  cut(turns) {
    this.cutting = true;
    this.turns = turns;
  }
  /** as if it were pulled along by the target at the target's own speed, so it only lags behind where that speeds up or slows down */
  step(to, dt) {
    const { x, v, t, w, z } = this,
      n = Math.max(1, Math.ceil(dt / STEP)),
      h = dt / n;
    for (let i = 0; i < x.length; i++) {
      if (this.cutting) {
        if (this.turns?.[i]) x[i] -= 360 * Math.round((x[i] - to[i]) / 360);
        t[i] = to[i];
      }
      const tv = dt > 0 ? (to[i] - t[i]) / dt : 0;
      for (let s = 1; s <= n; s++) {
        const at = t[i] + tv * h * s;
        v[i] += (w * w * (at - x[i]) + 2 * z * w * (tv - v[i])) * h;
        x[i] += v[i] * h;
      }
      t[i] = to[i];
    }
    this.cutting = false;
    return x;
  }
}

const q1 = new THREE.Quaternion(),
  v1 = new THREE.Vector3(),
  /** nothing in a hand is faster than this, whatever two pictures far apart say: metres and radians a second */
  FAST = 5,
  SPIN = 18,
  /** how hard an arm pulls, in metres a second a second */
  PULL = 200,
  /** and how hard it turns, in radians */
  TWIST = 900;
/** the turn of a quaternion as an axis as long as its angle */
function logOf(q, out) {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const s = Math.hypot(q.x, q.y, q.z);
  return out.set(q.x, q.y, q.z).multiplyScalar(s < 1e-6 ? 2 : (2 * Math.atan2(s, q.w)) / s);
}
function expOf(r, q) {
  const a = r.length();
  return a < 1e-6 ? q.identity() : q.setFromAxisAngle(v1.copy(r).divideScalar(a), a);
}
/**
 * A place and a turn that may change what they go by. Every picture `step` gets where they should be and corrects it; after `cut`
 * they start from where they were seen last, with the speed they had. rate: how fast the difference is gone, 24 is about a sixth
 * of a second
 */
export class Blend {
  constructor(rate = 24) {
    this.rate = rate;
    this.p = new THREE.Vector3(); // the difference and how fast it changes
    this.r = new THREE.Vector3();
    this.pv = new THREE.Vector3();
    this.rv = new THREE.Vector3();
    this.at = new THREE.Vector3(); // what was seen last
    this.to = new THREE.Quaternion();
    this.av = new THREE.Vector3();
    this.tv = new THREE.Vector3();
    this.seen = this.cutting = false;
  }
  cut(rate = 24, pull = PULL) {
    this.cutting = true;
    this.rate = rate;
    this.pull = pull;
  }
  /** forget everything: the next place is taken as it is */
  reset() {
    this.seen = this.cutting = false;
    for (const v of [this.p, this.r, this.pv, this.rv, this.av, this.tv]) v.set(0, 0, 0);
  }
  /** how far it still is from where it should be, in metres */
  get off() {
    return this.p.length();
  }
  step(p, q, dt) {
    if (this.cutting && this.seen) {
      this.p.copy(this.at).sub(p);
      logOf(q1.copy(q).invert().premultiply(this.to), this.r);
      this.rate = Math.min(this.rate, Math.sqrt(this.pull / (this.p.length() + 0.01)), Math.sqrt(TWIST / (this.r.length() + 0.01))); // a long way takes longer
      this.pv.copy(this.av);
      this.rv.copy(this.tv);
    }
    this.cutting = false;
    if (this.p.lengthSq() + this.r.lengthSq() + this.pv.lengthSq() > 1e-9) {
      fade(this.p, this.pv, this.rate, dt);
      fade(this.r, this.rv, this.rate, dt);
      p.add(this.p);
      q.premultiply(expOf(this.r, q1));
    }
    if (this.seen && dt > 0) {
      this.av.copy(p).sub(this.at).divideScalar(dt).clampLength(0, FAST);
      logOf(q1.copy(this.to).invert().premultiply(q), this.tv).divideScalar(dt).clampLength(0, SPIN);
    }
    this.at.copy(p);
    this.to.copy(q);
    this.seen = true;
  }
}
/** x with the speed v comes to rest at zero as fast as it can without running past it */
function fade(x, v, rate, dt) {
  const e = Math.exp(-rate * dt);
  for (const k of ['x', 'y', 'z']) {
    const j = v[k] + rate * x[k];
    x[k] = e * (x[k] + j * dt);
    v[k] = e * (v[k] - j * rate * dt);
  }
}
/** wanders between about -1 and 1 and never does the same twice; seed: another way for each */
export const sway = (t, seed = 0) =>
  Math.sin(t * 0.83 + seed * 1.7) * 0.5 + Math.sin(t * 1.37 + seed * 4.1) * 0.32 + Math.sin(t * 2.29 + seed * 2.3) * 0.18;
