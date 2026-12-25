// Where a new life begins: out of sight of every enemy, near enough to be back in the fight soon.
import { V, finish, pick, rnd } from '../util.js';

/** an enemy this near is too near, even behind a wall (metres) */
const CLOSE = 12,
  /** farther away nobody minds being seen */
  SIGHT = 50,
  /** the best way to the next enemy, and in a duel. Farther is a long walk, nearer has no time to look around */
  WAY = 26,
  DUEL = 17,
  /** on a large map the way may be longer: this share of the distance from its middle to its corner */
  WIDE = 0.65,
  /** Domination and Hardpoint: whoever starts a life has to walk to the points. Metres around one that count against a place, how much each of them does,
   *  and how much less around a zone of the own team, which may have somebody close by to defend it */
  ZONE = { near: 24, cost: 2.4, own: 0.45 },
  /** when every marked place is in danger, so many others are looked at, until some of them are fine */
  SPARE = 400,
  ENOUGH = 8,
  /** and if none of them is, the best of so many has to do */
  WORST = 40,
  /** places that are looked at in one step of the match: on an open map all of them at once cost several pictures */
  AT_ONCE = 14;

export const Spawns = {
  /** what could shoot somebody at p: the nearest enemy, and how many see that place. `eyes` are the enemies and their sentries */
  danger(p, eyes) {
    let near = 99,
      seen = 0;
    for (const { at, head } of eyes) {
      const d = at.distanceTo(p);
      near = Math.min(near, d);
      if (d < SIGHT && [1.6, 0.7].some(h => this.world.col.los(head, V(p.x, p.y + h, p.z)))) seen++;
    }
    return { near, seen, bad: seen > 0 || near < CLOSE };
  },
  /** the same in short: the first enemy who is too near or sees it is enough */
  fine(p, eyes) {
    return (
      eyes.every(e => e.at.distanceTo(p) >= CLOSE) &&
      !eyes.some(({ at, head }) => at.distanceTo(p) < SIGHT && [1.6, 0.7].some(h => this.world.col.los(head, V(p.x, p.y + h, p.z))))
    );
  },
  /** host: goes on looking for a place for p, a bit in every step; returns it once it is found */
  landing(p) {
    p.search ||= this.places(p);
    for (let i = 0; i < AT_ONCE; i++) {
      const { done, value } = p.search.next();
      if (!done) continue;
      p.search = null;
      return value;
    }
  },
  spawnPoint(p) {
    return finish(this.places(p));
  },
  /** where p starts the next life, bit by bit: { p, yaw } and for an unmarked place also `look`, see Nav.outlook() */
  *places(p) {
    const foes = this.roster.filter(q => q.alive && this.enemy(p, q)),
      others = this.roster.filter(q => q.alive && q !== p),
      mates = this.sided ? others.filter(q => q.team === p.team) : [],
      eyes = foes.map(({ s }) => ({ at: s.p, head: V(s.p.x, s.p.y + 1.6 - 0.6 * (s.crouch || 0), s.p.z) }));
    for (const g of this.gadgets.values()) if (g.y === 'sentry' && this.enemy(p, g)) eyes.push({ at: g.s.p, head: V(g.s.p.x, g.s.p.y + 1, g.s.p.z) });
    const { x, z } = this.world.map.bounds,
      way = this.mode.duel ? DUEL : Math.max(WAY, Math.hypot(x, z) * WIDE);
    const rate = s => {
      const { near, seen, bad } = this.danger(s.p, eyes);
      let c = rnd(4) + Math.min(near, way) - 0.5 * Math.max(0, Math.min(near, 90) - way);
      if (seen) c -= 60 + 12 * seen - near; // all of them bad: at least far away
      if (near < CLOSE) c -= 7 * (CLOSE - near);
      if (this.mode.team && s.team === p.team) c += 14;
      if (others.some(q => q.s.p.distanceTo(s.p) < 1.5)) c -= 200;
      for (const z of this.zones) {
        const by = ZONE.near - Math.hypot(z.p.x - s.p.x, z.p.z - s.p.z);
        if (by > 0) c -= by * ZONE.cost * (z.o === p.team && !z.x ? ZONE.own : 1);
      }
      if (this.recent === s) c -= 5;
      if (p.d && p.s.p.distanceTo(s.p) < 14) c -= 10; // not back to where it just ended
      if (mates.some(q => q.s.p.distanceTo(s.p) < 14)) c += 6;
      return { s, c, bad };
    };
    let best = { c: -Infinity };
    for (const s of this.world.map.spawns) {
      const q = rate(s);
      if (q.c > best.c) best = q;
      yield;
    }
    if (best.bad && this.nav.good.length) {
      // the marked places are all in danger, any open floor may do
      const spare = [],
        poor = [];
      for (let i = 0; i < SPARE && spare.length < ENOUGH; i++) {
        const n = pick(this.nav.good),
          at = V(n.x, n.y + 0.05, n.z);
        if (this.world.col.depth(at) || this.world.map.pads.some(q => q.a.distanceTo(at) < 2.5)) continue;
        if (this.fine(at, eyes)) spare.push(rate({ p: at }));
        else if (poor.length < WORST) poor.push(at);
        yield;
      }
      if (!spare.length)
        for (const at of poor) {
          spare.push(rate({ p: at }));
          yield;
        }
      best = spare.reduce((a, b) => (b.c > a.c ? b : a), best);
      if (!this.world.map.spawns.includes(best.s)) best.s.look = yield* this.nav.looking(best.s);
    }
    this.recent = best.s;
    return best.s;
  }
};
