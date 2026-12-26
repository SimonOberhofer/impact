// Streaks: kills in one life earn them, a key uses them. The host counts and hands them out, everybody knows who has what.
import { V, dirFrom } from '../util.js';
import { BY_STREAK, GADGETS, HEAVY, MERCY, STREAKS, TIERS } from '../weapons/data.js';
import { r3 } from './player.js';
import { shieldOf } from './perks.js';

const UP = V(0, 1, 0);

export const Streaks = {
  /** how many tiers this match has: all three, only the first in a duel, none in Gun Game or when the host has turned them off */
  get tiers() {
    if (this.cfg.streaks === false || this.gunGame) return 0;
    return this.mode.duel ? 1 : TIERS.length;
  },
  /** what the next life of a player starts with: the streaks to earn and the kills they take */
  streakGear(p) {
    const n = this.tiers,
      need = TIERS.slice(0, n);
    if (n && p.dry >= MERCY.lives) need[0] = MERCY.kills;
    return { st: [p.s1, p.s2, p.s3].slice(0, n), nd: need };
  },
  /** everybody: the streaks of a life, out of a `sp` or `kit` event; none in Gun Game */
  setStreaks(p, e) {
    p.str = e.st || [];
    p.need = e.nd || [];
  },
  /** one kill or zone further in this life */
  advance(p) {
    if (!p.alive || !p.need.length) return;
    const n = this.practice && p.run >= p.need.at(-1) ? 1 : p.run + 1, // on the range they can be earned again and again
      i = p.need.indexOf(n);
    this.emit({ k: 'run', id: p.id, n, ...(i >= 0 && { i, u: p.str[i] }) });
  },
  /** does a kill with w count for the next streak */
  counts: (p, w) => !BY_STREAK.includes(w) && !(w === HEAVY && p.crated),
  /** host: a player or a bot uses what it has earned. at: the place, for those that need one; yaw: where a sentry looks first */
  castStreak(p, u, at, yaw = 0) {
    const S = STREAKS[u],
      placed = S.range || GADGETS[u]; // it needs a place, further away or right in front
    if (!p.alive || !p.got.includes(u) || (placed && !at)) return;
    if (placed && at.distanceTo(p.s.p) > (S.range ? S.range + 20 : 8)) return;
    // two of a team at the same moment: the second one gets it back
    if (this.airspace(p, u)) return this.emit({ k: 'run', id: p.id, n: p.run, i: p.got.indexOf(u), u });
    if (S.resist) {
      p.resist = S.resist;
      p.resistT = this.time + S.dur;
    }
    if (u === 'drive') p.driveT = p.resistT;
    if (u === 'ammo') [p.hp, p.sh] = [100, shieldOf(p)];
    this.emit({ k: 'sup', id: p.id, u, p: at && r3(at) });
    if (u === 'crate') this.addPick('crate', at, S.stay + S.fall, -1, { b: p.id, f: S.fall });
    else if (GADGETS[u]) this.addGadget(u, p, at, yaw);
  },
  /** seconds until p can call streak u, because the side of p already has one in the air; 0 for now */
  airspace(p, u) {
    const { air } = STREAKS[u];
    if (!air) return 0;
    return Math.max(0, ...[...this.players.values()].filter(q => !this.enemy(p, q)).map(q => q[air] - this.time));
  },
  /** what the radar of a player shows: 'uav' everybody, 'jam' nothing, '' whoever makes noise */
  radarOf(p) {
    let uav = '';
    for (const q of this.players.values()) {
      const foe = this.enemy(p, q);
      if (foe && q.jamT > this.time) return 'jam';
      if (!foe && q.uavT > this.time) uav = 'uav';
    }
    return uav;
  },
  /** level ground for a sentry in front of somebody at `p`, or null */
  standAt(p, yaw) {
    const col = this.world.col,
      f = dirFrom(yaw, 0),
      from = p.clone().addScaledVector(UP, 0.9);
    if (col.ray(from, f, 1.9)) return null;
    const h = col.ray(from.addScaledVector(f, 1.4), V(0, -1, 0), 2.2);
    return h && h.normal.y > 0.85 ? h.point.clone() : null;
  },
  /** nothing between this point and the sky, so that a crate can fall there */
  openSky(p) {
    return !this.world.col.ray(p.clone().addScaledVector(UP, 0.3), UP, STREAKS.crate.height);
  },
  /** the place under the open sky nearest to `p`, no more than `reach` metres away, or null */
  skySpot(p, reach = 9) {
    if (this.openSky(p)) return p;
    const top = V(0, 1.2, 0).add(p);
    for (let r = 1; r <= reach; r++)
      for (let i = 0, n = r * 6; i < n; i++) {
        const a = (i / n) * 2 * Math.PI,
          h = this.world.col.ray(V(top.x + Math.cos(a) * r, top.y, top.z + Math.sin(a) * r), V(0, -1, 0), 4);
        if (h && !h.back && h.normal.y > 0.85 && this.openSky(h.point)) return h.point.clone();
      }
    return null;
  },
  /** host: whoever stands under a landing crate */
  crush(k) {
    const by = this.players.get(k.by),
      R = STREAKS.crate.r;
    if (!by) return;
    for (const v of [...this.players.values()])
      if (v.alive && this.enemy(by, v) && Math.hypot(v.s.p.x - k.p.x, v.s.p.z - k.p.z) < R && Math.abs(v.s.p.y - k.p.y) < 2)
        this.damage(v, by, 1000, false, 'crate', [0, -1, 0]);
  }
};
