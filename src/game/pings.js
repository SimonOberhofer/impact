// Pings: a key marks what is in the crosshair for the own team: somebody, something that lies there, a zone, or just a place.
import { V } from '../util.js';
import { chestOf, r3 } from './player.js';

/** seconds a mark stays, by what it is on, and how many a player has at once: one place and one enemy */
const STAYS = { foe: 4.5, place: 9 },
  /** a new one after so many seconds, and no more than `most` within `span` */
  LIMIT = { every: 0.35, most: 5, span: 8 },
  /** degrees around the crosshair in which somebody counts as meant, and how far a ping reaches */
  CONE = 2.2,
  REACH = 160,
  /** metres around the spot in which something that lies there is meant */
  NEAR = 1.7,
  /** teammates without a mind of their own: so many of them follow a mark, and seconds until they tell of the next enemy */
  FOLLOW = 2,
  TELL = 14;

export const Pings = {
  /** what p means who looks from o along d: { t } somebody, { i } something lying there, { p } a place. Nothing in the sky */
  meant(p, o, d) {
    let best = null,
      least = Math.cos((CONE * Math.PI) / 180);
    for (const q of this.targets()) {
      if (!q.alive || !this.enemy(p, q)) continue;
      const c = chestOf(q.s),
        to = c.clone().sub(o),
        L = to.length(),
        // somebody close by fills more of the picture
        a = Math.min(1, to.dot(d) / L + 0.12 / (L * L));
      if (a < least || L > REACH || !this.inSight(o, c)) continue;
      least = a;
      best = q;
    }
    if (best) return { t: best.id };
    const h = this.world.col.ray(o, d, REACH);
    if (!h) return null;
    const at = h.point.clone().addScaledVector(h.normal, 0.1),
      k = [...this.picks.values()].find(k => k.p.distanceTo(at) < NEAR);
    return k ? { i: k.i } : { p: r3(at) };
  },
  /** host: p has pinged. Only the own side hears of it */
  ping(p, { t, i, at }) {
    const now = this.time,
      last = (p.pings = (p.pings || []).filter(s => now - s < LIMIT.span));
    if (!p.alive || this.phase !== 'play' || last.length >= LIMIT.most || now - (last.at(-1) ?? -9) < LIMIT.every) return;
    const foe = t !== undefined && this.target(t),
      k = this.picks.get(i),
      e = { k: 'ping', id: p.id };
    if (foe) {
      if (!foe.alive || !this.enemy(p, foe)) return;
      Object.assign(e, { p: r3(chestOf(foe.s)), t: 1 });
    } else if (k) Object.assign(e, { p: r3(k.p), y: k.y });
    else if (at && at.distanceTo(p.s.p) < REACH + 10) e.p = r3(at);
    else return;
    last.push(now);
    for (const q of this.players.values()) {
      if (q !== p && this.enemy(p, q)) continue;
      if (q.id === this.myId) this.on(e);
      else if (!q.bot) this.net.send(q.id, e);
    }
    this.heed(p, foe, V(...e.p));
  },
  /** bots of the own side listen: whoever fights nobody looks for the enemy, and the nearest of them go to a place */
  heed(p, foe, at) {
    const far = q => q.s.p.distanceTo(at);
    this.roster
      .filter(q => q.bot && q !== p && q.alive && !this.enemy(p, q) && !q.brain.tgt)
      .sort((a, b) => far(a) - far(b))
      .slice(0, FOLLOW)
      .forEach(q => q.brain.told(at, !!foe));
  },
  /** host: a bot has seen somebody and tells the others, if there is a person among them */
  tell(p, q) {
    if (this.time - (this.toldAt?.[p.team] ?? -99) < TELL || !this.roster.some(m => m !== p && !m.bot && m.alive && !this.enemy(p, m))) return;
    (this.toldAt ||= {})[p.team] = this.time;
    this.ping(p, { t: q.id });
  },
  stepPings(dt) {
    for (const m of this.pings) m.t += dt;
    this.pings = this.pings.filter(m => m.t < m.T && (m.y === undefined || [...this.picks.values()].some(k => k.p.distanceTo(m.p) < 0.1)));
  }
};
export const PING_EVENTS = {
  /** t: an enemy was there, y: what lies there */
  ping(e) {
    const p = this.players.get(e.id);
    if (!p) return;
    this.pings = this.pings.filter(m => m.by !== p || !!m.foe !== !!e.t);
    this.pings.push({ by: p, p: V(...e.p), foe: !!e.t, y: e.y, t: 0, T: STAYS[e.t ? 'foe' : 'place'] });
    this.sound.play('uiok', { vol: 0.55, rate: e.t ? 0.78 : 1.15, wet: 0.1 });
  }
};
