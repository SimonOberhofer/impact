// The camera of a replay leaves the eyes of the killer and follows what they threw or fired, up to the blast.
import { V, clamp, damp, lerp, smooth } from './util.js';
import { BLAST } from './weapons/data.js';

/** metres behind the thing by its type; everything else about the way there follows from its path and its blast */
const BACK = { g: 1.15, n: 1.4, r: 2.4, a: 4 },
  FAR = 1.6;
/** seconds: it has to be in the air for so long to be worth following, the way out of the head, stepping back before the blast, and what is seen after it */
const WORTH = 0.3,
  OUT = 0.35,
  RETREAT = 0.5,
  STAY = 0.75;
/** and so much before the next shot that kills, the picture is back in the eyes of the killer */
const EYES = 0.4;
/** what kills by flying somewhere first, by the cause it leaves behind */
const FLYING = Object.fromEntries(
  Object.entries(BLAST)
    .filter(([, b]) => b.reach)
    .map(([ty, b]) => [b.cause, ty])
);
export const flies = cause => cause in FLYING;

/** the flight that ended in this kill; at is where the victim stood, if anybody knows */
export function flightOf(flights, e, kill, at) {
  let best = null,
    least = Infinity;
  for (const f of flights) {
    const [end, p] = f.path.at(-1),
      off = Math.abs(end - kill) + (at ? p.distanceTo(at) * 0.02 : 0);
    if (f.ty !== FLYING[e.w] || f.by !== e.b || Math.abs(end - kill) > 0.3 || off >= least) continue;
    best = f;
    least = off;
  }
  return best;
}
/** where a flight is at a time; before and after it, its first and its last place */
export function along({ path: L }, t, out = V()) {
  let k = L.findIndex(q => q[0] >= t);
  if (k < 0) k = L.length - 1;
  const [t1, b] = L[k],
    [t0, a] = L[Math.max(0, k - 1)];
  return out.lerpVectors(a, b, t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 1);
}
/** from when to when each flight of a clip is followed. kills: { at, f: the flight or null, v: who died }, in their order */
export function plan(kills) {
  const L = [];
  kills.forEach(({ at, f, v }, i) => {
    if (!f || L.some(r => r.f === f)) return;
    const before = kills[i - 1],
      next = kills.slice(i + 1).find(k => !k.f),
      from = Math.max(f.path[0][0] + 0.04, before && !before.f ? before.at + EYES : 0),
      to = Math.min(at + STAY, next ? next.at - EYES : Infinity);
    if (at - from > WORTH && to > at) L.push({ f, v, at, from, to });
  });
  return L;
}

export class FlightCam {
  /** takes the camera out of the eyes it is in now; dt in seconds of the film, there: the victim, if in the picture */
  step(ride, t, dt, cam, world, there) {
    const { f, at } = ride,
      eye = cam.position.clone(),
      way0 = cam.quaternion.clone(),
      p = along(f, t),
      v = along(f, t + 0.06)
        .sub(along(f, t - 0.06))
        .divideScalar(0.12),
      close = smooth((t - at + RETREAT) / RETREAT),
      to = there ? there.clone().sub(p) : V();
    if (this.ride !== ride) {
      Object.assign(this, { ride, L: 0, way: v.clone().normalize(), shake: 0 });
      if (!this.way.lengthSq()) cam.getWorldDirection(this.way);
    }
    // behind it as long as it flies; once it lies there, round to where the victim is in the picture
    if (v.lengthSq() > 9) this.way.lerp(v.normalize().setY(v.y * 0.7), 1 - Math.exp(-7 * dt));
    else if (to.setY(0).lengthSq() > 0.5) this.way.lerp(to.normalize().setY(-0.25), 1 - Math.exp(-4 * dt));
    this.way.normalize();
    const far = lerp(BACK[f.ty] ?? FAR, 1.8 + 0.65 * BLAST[f.ty].r, close),
      back = this.way
        .clone()
        .multiplyScalar(-1)
        .add(V(0, 0.32, 0))
        .normalize(),
      from = p.clone().setY(p.y + 0.12),
      wall = world.col.ray(from, back, far + 0.3);
    this.L = Math.min(damp(this.L || far * 0.6, far, 9, dt), wall ? Math.max(0.35, wall.dist - 0.3) : Infinity);
    // before it goes off, the eye wanders over to whom it is meant for
    const mark = there ? p.clone().lerp(there, 0.5 * close) : p;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const s = this.shake * this.shake * 0.12,
      k = smooth((t - ride.from) / Math.min(OUT, (at - ride.from) * 0.6));
    cam.position.copy(from).addScaledVector(back, this.L);
    cam.position.x += Math.sin(t * 91) * s;
    cam.position.y += Math.sin(t * 117 + 1) * s;
    cam.up.set(0, 1, 0);
    cam.lookAt(mark);
    cam.position.lerpVectors(eye, cam.position, k);
    cam.quaternion.copy(way0.slerp(cam.quaternion, k));
    this.k = k;
    cam.updateMatrixWorld();
  }
}
