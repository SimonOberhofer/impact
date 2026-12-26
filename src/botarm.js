// The free hand of a bot: which of its two grenades it throws, when, where to, and the one it sends back. No grenade has rules of
// its own here, everything follows from its numbers in THROWS, BLAST and AREAS.
import { V, rnd } from './util.js';
import { AREAS, BLAST, THROWS } from './weapons/data.js';
import { chestOf } from './game/player.js';
import { setAct } from './game/acts.js';
import { callTime, clipOf, clipTime } from './weapons/clips.js';

/**
 * How a bot misses with anything that flies, by skill:
 * `guess` is the share by which it is wrong about where somebody runs meanwhile and how far the shot drops, so slow shots and high arcs miss more;
 * `loose` is the share of the blast it is content to be off by, because a big blast invites sloppy aim.
 */
const MISS = { guess: [1.15, 0.9, 0.55], loose: [1.3, 1.05, 0.7] };
/**
 * How keen a bot is on everything that flies, thrown or fired, whatever it carries: `will` is the share of its fights in which it thinks
 * of it at all, by skill. One such thought lasts `mind` seconds, and after one shot or throw it is used up: the rest is up to the gun.
 */
const KEEN = { will: [0.35, 0.5, 0.6], mind: [10, 16] };
/** how many of them send a grenade back that lies in reach, and how many look away from a flash, by skill */
const ALERT = { back: [0.12, 0.4, 0.7], shy: [0.15, 0.5, 0.85] };
/** seconds between two throws of one kind, on top of the time until there is a new one */
const AGAIN = [8, 26];
/** seconds for which a spot where somebody disappeared is still worth a grenade */
const LOST = 2.5;
/** anywhere in a circle of r around nothing */
const around = r => {
  const a = rnd(6.283),
    k = r * Math.sqrt(Math.random());
  return V(Math.cos(a) * k, 0, Math.sin(a) * k);
};

/** the velocity that leads from `from` to `to`, the flatter of the two ways; as far as it goes if that is out of reach */
export function arc(from, to, speed, gravity) {
  const w = to.clone().sub(from),
    d = Math.hypot(w.x, w.z) || 1e-3,
    s2 = speed * speed,
    root = s2 * s2 - gravity * (gravity * d * d + 2 * w.y * s2),
    a = gravity ? Math.atan(root > 0 ? (s2 - Math.sqrt(root)) / (gravity * d) : 1) : Math.atan2(w.y, d);
  return V((w.x / d) * Math.cos(a) * speed, Math.sin(a) * speed, (w.z / d) * Math.cos(a) * speed);
}

export const BotArm = {
  /** is this a fight for something that flies? Made up once and kept for a while, or every new glance at somebody would be another chance */
  keen() {
    const { time, cfg } = this.G;
    if (time > this.mindTill) {
      this.mind = Math.random() < KEEN.will[cfg.skill];
      this.mindTill = time + rnd(...KEEN.mind);
    }
    return this.mind;
  },
  /** it has had its shot */
  spent() {
    this.mind = false;
    this.mindTill = this.G.time + rnd(...KEEN.mind);
  },
  /** how far off it is after t seconds in the air towards somebody who runs with v; r: how big the blast is */
  miss(t, v, { r, gravity }) {
    const { skill } = this.G.cfg;
    return around(MISS.loose[skill] * r + MISS.guess[skill] * (Math.hypot(v.x, v.z) * t + (gravity * t * t) / 2));
  },
  /** the hands are busy with clip `name` for `all` seconds: no shot, no reload and no other weapon meanwhile, as for a player */
  tie(name, all = clipTime(this.w, name)) {
    this.toss = this.cd = all;
    this.rel = 0;
    this.load = this.then = null;
    this.letGo();
    setAct(this.p.s, name);
  },
  /** the free hand is busy for as long as with everybody else: with a grenade, or `name` of a streak; `load` happens when it leaves the hand */
  throws(load, name = 'prime', pace = 1) {
    const c = clipOf(this.w, name),
      [out, all] = callTime(name).map(t => t * pace);
    this.tie(name, all);
    this.outAt = all - out;
    this.then = c.next && { name: c.next, at: all - c.dur * pace }; // the second half of the movement
    this.load = load;
  },
  swingArm(dt, eye) {
    if (this.toss <= 0) return;
    this.toss -= dt;
    if (this.toss <= this.then?.at) {
      setAct(this.p.s, this.then.name);
      this.then = null;
    }
    if (this.toss <= 0) setAct(this.p.s, ''); // or a killcam that begins later would show it all over again
    if (!this.load || this.toss > this.outAt) return;
    this.load(eye);
    this.load = null;
  },
  /** throws one of its two if it helps now */
  useHand() {
    if (this.G.gunGame || this.toss > 0 || this.rel > 0 || (!this.tgt && !this.mem)) return;
    if (this.spare > 0) {
      const T = THROWS.dagger,
        at = this.aimFor(T, BLAST[T.ty]);
      if (at) {
        this.spare--;
        return this.throws(from => this.hurl(from, T, this.aimFor(T, BLAST[T.ty]) || at), 'prime3', T.pace);
      }
    }
    if (!this.keen()) return;
    for (const [key, clip] of [
      ['t2', 'prime2'],
      ['t1', 'prime']
    ]) {
      const T = THROWS[this.p.kit[key]];
      if (!T || this[key] > 0) continue;
      const at = this.aimFor(T, BLAST[T.ty]);
      if (!at) continue;
      this[key] = rnd(...AGAIN);
      if (key === 't1' && this.more > 0) this.more--;
      else this[key] += T.cd;
      this.spent();
      return this.throws(from => this.hurl(from, T, this.aimFor(T, BLAST[T.ty]) || at), clip, T.pace);
    }
  },
  /** { p, v }: what to throw it at now, and how that moves; nothing if this is not the moment for it */
  aimFor(T, B) {
    const G = this.G,
      me = this.mv.pos,
      foe = this.tgt?.alive ? this.tgt : null,
      far = p => {
        const d = p.distanceTo(me);
        return d > T.bot[0] && d < T.bot[1];
      },
      still = V();
    if (AREAS[B.leaves]?.hides) {
      // between us and whoever is stronger
      if (!foe || !this.hide || !far(foe.s.p)) return null;
      return { p: me.clone().lerp(foe.s.p, 0.45), v: still };
    }
    if (foe) return this.seen > 0.5 && far(foe.s.p) ? { p: B.direct && !B.r ? chestOf(foe.s) : foe.s.p.clone(), v: foe.s.v } : null;
    // round the corner after somebody who has just gone there: only what does not need to hit
    const M = this.mem;
    if (!M || (B.direct && !B.r) || G.time - M.t > LOST || !far(M.p) || Math.random() > 0.3) return null;
    return { p: M.p.clone(), v: still };
  },
  hurl(from, T, { p, v }, back) {
    const B = BLAST[T.ty],
      o = from.clone().add(V(0, 0.1, 0)),
      t = p.distanceTo(o) / T.speed,
      to = p
        .clone()
        .addScaledVector(v, t)
        .add(this.miss(t, v, { gravity: B.gravity, r: (B.r || AREAS[B.leaves]?.r || B.reach) * 0.5 }));
    if (B.bounce) to.lerp(o, 0.12); // it rolls on
    this.G.launch(this.p, T.ty, o, arc(o, to, T.speed, B.gravity), back);
  },
  /** a grenade in reach: some are quick enough to send it back */
  catchIt() {
    const q = this.toss <= 0 && this.G.catchable(this.p);
    if (!q || this.tried === q) return;
    this.tried = q;
    if (Math.random() < ALERT.back[this.G.cfg.skill]) this.G.handle(this.p.id, { k: 'grab', o: q.id, n: q.n });
  },
  /** it has it, see `grab` in events.js: back to where it came from */
  caught(ty, from) {
    const T = Object.values(THROWS).find(t => t.ty === ty),
      at = this.tgt?.alive ? this.tgt : from;
    this.throws(o => this.hurl(o, T, at ? { p: at.s.p.clone(), v: at.s.v } : { p: this.mv.pos.clone(), v: V() }, true), 'throw');
  },
  /** its grenades are ready sooner by that share */
  recharge(n) {
    for (const key of ['t1', 't2']) this[key] -= n * (THROWS[this.p.kit[key]]?.cd || 0);
  },
  /** where to look so that a flash about to go off does not blind it; the own one it knows about */
  flare(eye) {
    const { G, p } = this,
      q = G.projs.find(q => {
        const B = BLAST[q.ty];
        return (
          B.dazzle &&
          (q.fuse >= 0 || q.t > B.last - 0.6) &&
          q.p.distanceTo(eye) < B.dazzle.r &&
          (q.id === p.id || G.enemy(p, G.players.get(q.id) || p))
        );
      });
    if (!q) return null;
    if (this.glint !== q) {
      this.glint = q;
      this.shy = q.id === p.id || Math.random() < ALERT.shy[G.cfg.skill];
    }
    return this.shy ? { yaw: Math.atan2(q.p.x - eye.x, q.p.z - eye.z), pitch: 0 } : null;
  }
};
