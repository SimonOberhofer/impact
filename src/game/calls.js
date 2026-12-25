// What calling a streak leaves in the world for everybody: the red dot of the laser pointer, and the flare that shows a crate the way.
// Nothing is sent for it. The dot follows from what the hands of a player do and where they look, the flare from the `sup` event.
import { V, clamp, dirFrom, rnd, smooth, times } from '../util.js';
import { eyeHeight } from '../physics.js';
import { STREAKS } from '../weapons/data.js';
import { callTime, clipOf } from '../weapons/clips.js';
import { prop } from '../weapons/props.js';
import { actOf } from './acts.js';

const UP = V(0, 1, 0),
  DOWN = V(0, -1, 0),
  READY = 0.45, // seconds until the pointer is up
  SWEEP = callTime('strike')[0] - clipOf('m4', 'strike').dur, // and how long it draws its ring once the place is picked
  ROUNDS = 1.6,
  FALL = 15,
  RED = [0.85, 0.2, 0.15];

export const Calls = {
  /** the free hand of another player */
  handOf(p) {
    return p.av?.g.visible ? p.av.b.hdL.getWorldPosition(V()) : p.s.p.clone().setY(p.s.p.y + 1.3);
  },
  stepCalls(dt) {
    for (const p of this.players.values()) {
      const act = p.alive ? actOf(p.s.act) : '',
        was = p.laser || 0;
      if (act === 'strike') p.laser = Math.min(READY, was) + dt;
      else if (act !== 'mark') p.laser = 0;
      const eye = p.s.p.clone().setY(p.s.p.y + eyeHeight(p.s.crouch)),
        d = dirFrom(p.s.yaw, p.s.pitch);
      if (act !== 'mark' || !was) p.ring = null;
      else {
        // who called it knows the place, everybody else sees where they looked
        const at = p.ring ? p.ring.at : (p.id === this.myId ? this.local.calling?.at : p.brain?.spot) || this.strikeSpot(eye, d);
        if (!at) p.laser = 0;
        else (p.ring ||= { at, t: 0, last: null }).t += dt;
      }
      if (p.id !== this.myId && this.shines(p)) this.point(p, eye, d, this.handOf(p));
    }
    for (const f of this.flares) this.fly(f, dt);
    // the crate comes down on it
    for (const f of this.flares) if (f.t >= STREAKS.crate.fall) this.world.scene.remove(f.m);
    this.flares = this.flares.filter(f => f.t < STREAKS.crate.fall);
  },
  shines: p => p.laser >= READY && !(p.ring?.t > SWEEP),
  /** the ground where somebody looks, also when that is at a wall */
  groundAt(eye, d, range) {
    const { col } = this.world,
      h = col.ray(eye, d, range);
    if (!h) return null;
    const p = h.point.clone().addScaledVector(h.normal, 0.3);
    return col.ray(p, DOWN, 14)?.point.clone() || p;
  },
  /** where an airstrike goes. Under a roof the shells come down beside it, if there is open sky anywhere near */
  strikeSpot(eye, d) {
    const at = this.groundAt(eye, d, STREAKS.strike.range);
    return at && (this.skySpot(at) || at);
  },
  /** the pointer of a player: it goes where they look, and around the place once that is picked. The ring is as wide as the shells spread */
  point(p, eye, d, from) {
    const { ring } = p;
    if (!ring) return void this.laser(eye, d, from);
    const u = ring.t / SWEEP,
      a = Math.atan2(eye.z - ring.at.z, eye.x - ring.at.x) + u * ROUNDS * 2 * Math.PI,
      r = STREAKS.strike.spread * smooth(u * ROUNDS * 3), // out from the middle within a third of a round
      to = V(Math.cos(a) * r, 0.05, Math.sin(a) * r).add(ring.at),
      hit = this.laser(eye, to.clone().sub(eye).normalize(), from);
    // it glows on for a moment where the dot went, but not on a wall far in front of the ring or behind it
    const on = hit && hit.distanceTo(to) < 2 ? hit : null;
    if (on && ring.last && on !== ring.last) {
      const way = on.clone().sub(ring.last),
        len = way.length();
      if (len > 0.01) this.fx.spawn({ p: ring.last.clone().lerp(on, 0.5), d: way.divideScalar(len), life: 1.1, r: 11, g: 0.7, b: 0.5, s0: 0.06, s1: 0.02, len: len * 0.55, k: 1 }); // prettier-ignore
    }
    ring.last = on;
  },
  /** the dot of a pointer and a hint of its beam. eye and d: where its owner points, from: where the pointer is. Gives back the dot */
  laser(eye, d, from) {
    const h = this.world.col.ray(eye, d, STREAKS.strike.range),
      to = h ? h.point.clone().addScaledVector(d, -0.12) : eye.clone().addScaledVector(d, STREAKS.strike.range),
      way = to.clone().sub(from),
      len = way.length(),
      k = rnd(0.85, 1.1);
    this.fx.spawn({
      p: from.addScaledVector(way, 0.5),
      d: way.divideScalar(len),
      once: 1,
      fade: 0,
      r: 0.9 * k,
      g: 0.04,
      b: 0.03,
      s0: 0.006,
      s1: 0.006,
      len: len / 2,
      k: 1
    });
    if (!h) return null;
    // as big on the screen near and far, so that it can be aimed with
    const s = clamp(this.R.camera.position.distanceTo(to) * 0.011, 0.03, 0.6);
    this.fx.spawn({ p: to, once: 1, fade: 0, r: 30 * k, g: 2.5, b: 1.8, s0: s, s1: s });
    this.fx.spawn({ p: to, once: 1, fade: 0, r: 5 * k, g: 0.25, b: 0.16, s0: s * 4.5, s1: s * 4.5 });
    return to;
  },
  /** sparks and smoke of a flare that begins to burn in the own hand */
  ignite(p) {
    this.fx.sparks(p, UP, 14, [9, 3, 1.2], 1.6, 0.02, 0.6);
    this.fx.smoke(p, UP, 3, 0.09, 0.7, RED, 0.3);
  },
  throwFlare(from, at) {
    const T = clamp(from.distanceTo(at) / 22, 0.35, 1),
      m = prop('torch');
    m.scale.setScalar(1.5); // to be seen from afar
    this.world.scene.add(m);
    this.flares.push({ m, from, at: at.clone(), T, t: 0, spin: rnd(9, 14), yaw: rnd(6.28) });
  },
  fly(f, dt) {
    const { m, from, at, T } = f;
    f.t += dt;
    const t = Math.min(f.t, T),
      lies = f.t >= T;
    m.position.lerpVectors(from, at, t / T);
    m.position.y += 0.5 * FALL * t * (T - t) + (lies ? 0.03 : 0);
    m.rotation.set(lies ? Math.PI / 2 : t * f.spin, f.yaw, 0, 'YXZ');
    m.visible = !this.replay.clip;
    if (lies && !f.down) {
      f.down = true;
      this.sound.play('bounce', { pos: at, vol: 0.5, ref: 5 });
      this.fx.sparks(at, UP, 10, [9, 3, 1.2], 3);
    }
    this.sound.hold(f, 'torch', { pos: m.position, vol: 0.8, quiet: 45, ref: 4, wet: 0.15 });
    const tip = V(0, 0.16, 0).applyQuaternion(m.quaternion).add(m.position),
      k = rnd(0.7, 1.1);
    this.fx.spawn({ p: tip, once: 1, fade: 0, r: 14 * k, g: 3 * k, b: 1.4 * k, s0: 0.16 * k, s1: 0.16 * k });
    for (let i = times(dt * (lies ? 12 : 45)); i > 0; i--) this.fx.smoke(tip, UP, 1, lies ? 0.55 : 0.22, lies ? 1.4 : 0.8, RED, 0.35);
    for (let i = times(dt * 25); i > 0; i--) this.fx.sparks(tip, UP, 1, [9, 3, 1.2], 2.2, 0.03);
  },
  clearFlares() {
    for (const f of this.flares) this.world.scene.remove(f.m);
    this.flares = [];
  }
};
