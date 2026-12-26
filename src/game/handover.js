// The room outlives its host. Once a second the host tells everybody what only it knows; when it goes, the next in line
// carries on from there, the others sit down at the new table, and the match waits for them (`hold`).
import { Bot } from '../bots.js';
import { CARRY } from './player.js';

/** seconds the match waits for people to find the new host */
const WAIT = 9;

export const Handover = {
  /** everything the next host needs beyond what all players see anyway */
  keep() {
    return {
      k: 'keep',
      gen: this.net.gen,
      heirs: this.heirs(),
      t: this.time,
      mt: this.matchT,
      hv: this.heavyAt,
      am: this.ammoAt,
      end: this.endAt,
      last: this.played,
      lastMode: this.playedMode,
      md: this.modeState?.(),
      pl: this.roster.map(p => [p.id, CARRY.map(f => p[f])]),
      pk: [...this.picks.values()].map(k => [k.i, k.ttl, k.slot])
    };
  },
  /** who takes over, best connection first; small differences do not count, then it is whoever has been here longer */
  heirs() {
    const lag = p => Math.round(this.net.rtt(p.id) / 60);
    return this.roster
      .filter(p => !p.bot && p.id !== this.myId && this.net.links.get(p.id)?.ready)
      .sort((a, b) => lag(a) - lag(b))
      .map(p => p.id);
  },
  /** this machine was a guest and is the host from now on */
  takeOver() {
    this.hurry();
    const e = this.kept,
      old = this.hostId;
    this.isHost = true;
    this.gen = e.gen + 1;
    this.hostId = this.myId;
    this.kept = null;
    this.gone = new Map();
    this.time = e.t + (this.now() - e.at) / 1000;
    this.matchT = e.mt;
    this.heavyAt = e.hv;
    this.ammoAt = e.am || [];
    this.endAt = e.end;
    this.played = e.last;
    this.playedMode = e.lastMode;
    this.replay.reset(); // filmed with the old clock
    if (e.md !== undefined) this.setModeState?.(e.md);
    for (const [id, vals] of e.pl) {
      const p = this.players.get(id);
      if (p) CARRY.forEach((f, i) => vals[i] != null && (p[f] = vals[i]));
    }
    for (const [i, ttl, slot] of e.pk) {
      const k = this.picks.get(i);
      if (k) Object.assign(k, { ttl, slot });
    }
    this.pkid = Math.max(0, ...this.picks.keys()) + 1;
    for (const q of this.projs) if (q.id !== this.myId) this.world.scene.remove(q.m);
    this.projs = this.projs.filter(q => q.id === this.myId);
    this.drop(old);
    for (const p of this.players.values()) {
      p.resync();
      p.tags.clear(); // by the old clock they could show somebody through walls for minutes
      p.supplyT = 0;
      p.away = !p.bot && p.id !== this.myId;
      if (p.bot) {
        p.brain = new Bot(this, p);
        p.brain.spawn(p.s.p, p.s.yaw, this.gunGame ? this.rung(p) : p.kit.pri);
      }
      if (p.alive) p.respawnAt = 0;
      else p.respawnAt ||= this.time + 1;
    }
    this.ask('resume');
    this.hold = true;
    this.holdT = WAIT;
  },
  /** host: goes on as soon as everybody is back, or without those who take too long */
  tickHold(dt) {
    this.holdT -= dt;
    const missing = this.roster.filter(p => p.away);
    if (missing.length && this.holdT > 0) return;
    this.hold = false;
    for (const p of missing) this.drop(p.id);
    this.emit({ k: 'moved', host: this.myId });
    this.fillBots();
    if (this.phase === 'play' && this.players.size < 2) this.emit({ k: 'lobby' });
    else if (this.phase === 'play') this.countdown(3);
  },
  /** the seat a returning player had, if it is really theirs */
  seatOf(m, name) {
    const p = this.players.get(m.re) || this.gone.get(m.re);
    return p && !p.bot && p.id !== this.myId && p.name === name ? p : null;
  },
  /** somebody is back after a change of host, a dropped connection or a reload */
  resume(p, id, m) {
    const known = this.players.has(p.id);
    this.gone.delete(p.id);
    if (!known) {
      this.players.set(p.id, p);
      p.alive = false;
    }
    p.away = false;
    p.resync();
    this.awaited.add(p.id);
    this.net.reseat(id, p.id);
    // both sides have to agree on who is alive, a new life settles it
    if (p.alive !== !!m.al) p.alive = false;
    if (!p.alive && !(p.respawnAt > this.time)) p.respawnAt = this.time + 0.6;
    this.net.send(p.id, { ...this.init(), you: p.id });
    this.net.ready(p.id);
    if (!known) this.emit({ k: 'join', p: p.pub() }, p.id);
  }
};
