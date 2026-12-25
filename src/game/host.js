// The rules. Only the host runs this: roster, requests, damage, kills, spawns and the clock.
import { V, clamp, rnd, pick } from '../util.js';
import { WEAPONS, BLADE_CLIPS, BLAST, CAUSE, LATE, REGEN, STREAKS, TIERS, punch } from '../weapons/data.js';
import { Bot, botName } from '../bots.js';
import { camTime } from '../replay.js';
import { MAPS } from '../maps/index.js';
import { cleanLoadout, randomLoadout } from './loadout.js';
import { PRACTICE, Target } from './range.js';
import { CATCH } from './projectiles.js';
import { ranking } from './points.js';
import { roleOf, shieldOf } from './roles.js';
import { RULE_REQUESTS } from './rules.js';
import { COLORS, MODES, Player, SEATS, freeColor, onBody, r2, r3 } from './player.js';

/** seconds the best three stand there after a match and its films */
const PODIUM_TIME = 12,
  /** and longer still when the next map is put to the vote */
  VOTE_TIME = 4;
const num = x => Number.isFinite(x),
  vec = a => Array.isArray(a) && a.length >= 3 && a.slice(0, 3).every(num);

/** what a player may ask for. Everything in `m` comes from the network and is checked here. */
const REQUESTS = {
  ...RULE_REQUESTS,
  hit(p, m) {
    if (p.voidT > this.time && CAUSE[m.w]) return; // of a grenade that has been caught
    if (this.phase === 'play' && num(m.d) && (Object.hasOwn(WEAPONS, m.w) || Object.hasOwn(CAUSE, m.w)))
      this.damage(this.target(m.t), p, clamp(m.d, 0, 420), !!m.c, m.w, vec(m.q) ? m.q : [0, 0, 0], m);
  },
  fire(p, m) {
    if (Object.hasOwn(WEAPONS, m.w) && Array.isArray(m.h) && m.h.length <= 14 && m.h.every(vec)) {
      p.spotT = this.now(); // bots hear it, also when the host fires
      p.safe = 0; // whoever attacks needs no protection any more
      this.emit({ k: 'fire', id: p.id, w: m.w, h: m.h }, p.id);
    }
  },
  proj(p, m) {
    if (!vec(m.p) || !vec(m.v) || !num(m.n)) return;
    p.safe = 0;
    this.emit(
      { k: 'proj', id: p.id, ty: Object.hasOwn(BLAST, m.ty) && m.ty !== 's' ? m.ty : 'g', n: m.n, p: m.p, v: m.v, ...(m.bk && { bk: 1 }) },
      p.id
    );
  },
  boom(p, m) {
    if (!vec(m.p) || !Object.hasOwn(BLAST, m.ty)) return;
    // somebody has caught it a moment ago and only this one has not heard yet
    if (this.voided.has(`${p.id}:${m.n}`)) p.voidT = this.time + 0.3;
    else this.emit({ k: 'boom', id: p.id, ty: m.ty, n: m.n, p: m.p }, p.id);
  },
  stick(p, m) {
    if (vec(m.p) && this.players.get(m.t)?.alive) this.emit({ k: 'stick', id: p.id, n: m.n, t: m.t, p: onBody(m.p) }, p.id);
  },
  /** o, n: whose grenade it is and its number. Whoever is first gets it, or it goes off */
  grab(p, m) {
    const q = this.projs.find(q => q.id === m.o && q.n === m.n),
      by = this.players.get(m.o);
    if (!q || !by || !p.alive || !BLAST[q.ty].back || !this.enemy(p, by) || q.p.distanceTo(p.s.p) > CATCH.host) return;
    this.emit({ k: 'grab', id: p.id, o: m.o, n: m.n, ty: q.ty });
  },
  ping(p, m) {
    this.ping(p, { t: m.t, i: m.i, at: vec(m.p) ? V(...m.p) : null });
  },
  /** s: which swing of the knife, none for the fist */
  slap(p, m) {
    this.emit({ k: 'slap', id: p.id, ...(num(m.s) && BLADE_CLIPS[m.s] && { s: m.s }) }, p.id);
  },
  push(p, m) {
    const t = this.players.get(m.t);
    if (t?.alive && vec(m.v) && this.enemy(p, t) && t.s.p.distanceTo(p.s.p) < 8) this.pushPlayer(t, V(...m.v.map(x => clamp(x, -14, 14))));
  },
  sup(p, m) {
    if (this.phase === 'play' && Object.hasOwn(STREAKS, m.u)) this.castStreak(p, m.u, vec(m.p) ? V(...m.p) : null, num(m.y) ? m.y : 0);
  },
  fall(p) {
    if (p.alive && this.phase === 'play') this.kill(p, null, 'fall', false);
  },
  /** has the map and everything else (see arrival.js), so it may be put on it */
  ready(p) {
    this.awaited.delete(p.id);
  },
  /** seen enough of the killcam, back into the match as soon as the rules allow */
  go(p) {
    if (!p.alive && p.respawnAt) p.respawnAt = Math.min(p.respawnAt, Math.max(p.readyAt || 0, this.time));
  },
  /** counts from the next life on, or at once while everybody still waits for the start and on the range */
  load(p, m) {
    Object.assign(p, cleanLoadout(m));
    if (p.alive && this.phase === 'play' && (this.wait || this.practice) && !this.gunGame) this.emit({ k: 'kit', id: p.id, ...this.gear(p) });
  },
  take(p, m) {
    this.take(p, m.i);
  },
  team(p, m) {
    if (this.phase !== 'play' && this.mode.team) this.setTeam(p.id, m.t ? 1 : 0);
  },
  vote(p, m) {
    if (this.phase !== 'play') this.castVote(p, m.i);
  },
  chat(p, m) {
    const t = String(m.t || '')
      .slice(0, 120)
      .trim();
    if (t) this.emit({ k: 'chat', id: p.id, t });
  }
};

export const Host = {
  // ---------- lobby and roster (host)
  openLobby(me) {
    this.isHost = true;
    this.myId = this.hostId = 0;
    this.hold = false;
    this.gone.clear();
    this.clear();
    this.phase = 'lobby';
    this.vote = this.upNext = null;
    this.addPlayer(0, me);
    // the map behind the menu will do if it suits, it is already there
    if (this.cfg.anyMode) this.cfg.mode = this.drawMode();
    if (this.cfg.rot === 1) this.cfg.map = this.fitting().includes(this.world.id) ? this.world.id : pick(this.fitting());
    this.fillBots();
    if (this.cfg.rot === 2) this.openVote();
    else this.setMap(this.cfg.map, true);
  },
  addPlayer(id, o) {
    const p = new Player(id, o);
    p.team = this.pickTeam(p);
    // whoever comes late starts level with the last one
    if (this.gunGame && this.phase === 'play' && this.players.size) p.score = Math.min(...this.roster.map(q => q.score));
    this.players.set(id, p);
    return p;
  },
  pickTeam(p) {
    if (this.mode.sides) return this.phase === 'play' ? this.ask('side', p) : 0;
    const n = [0, 0];
    for (const q of this.players.values()) if (q !== p) n[q.team]++;
    return n[0] <= n[1] ? 0 : 1;
  },
  fillBots() {
    if (this.phase !== 'play' && !this.practice) this.settle(); // the mode has a say in how many there are
    const want = this.botsIn(this.cfg.mode),
      bots = this.roster.filter(p => p.bot);
    while (bots.length > want) {
      const b = bots.pop();
      this.drop(b.id);
    }
    while (bots.length < want) {
      let id = 100;
      while (this.players.has(id)) id++;
      const used = new Set(this.roster.map(p => p.name));
      const p = this.addPlayer(id, { name: botName(used), color: freeColor(this.roster, id - 97), bot: true, ...randomLoadout() });
      p.brain = new (this.practice ? Target : Bot)(this, p);
      bots.push(p);
      this.emit({ k: 'join', p: p.pub() });
      if (this.phase === 'play') p.respawnAt = this.time + 1;
    }
    this.balance();
    this.ui.lobby();
  },
  balance() {
    if (!this.mode.team) return;
    const L = this.roster;
    for (;;) {
      const n = [0, 0];
      L.forEach(p => n[p.team]++);
      const g = n[0] > n[1] ? 0 : 1;
      if (n[g] - n[1 - g] < 2) break;
      const b = L.filter(p => p.team === g).sort((a, b) => b.bot - a.bot || b.id - a.id)[0];
      b.team = 1 - g;
      this.emit({ k: 'team', id: b.id, t: b.team });
    }
  },
  setTeam(id, t) {
    const p = this.players.get(id);
    if (!p) return;
    p.team = t;
    this.emit({ k: 'team', id, t });
    const bots = this.roster.filter(q => q.bot && q.team === t);
    const n = this.roster.filter(q => q.team === t).length;
    if (n > this.players.size / 2 && bots[0]) {
      bots[0].team = 1 - t;
      this.emit({ k: 'team', id: bots[0].id, t: 1 - t });
    }
  },
  drop(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (!p.bot) this.gone.set(id, p); // may come back
    this.awaited.delete(id);
    this.emit({ k: 'leave', id });
  },
  init() {
    return {
      k: 'init',
      cfg: this.cfg,
      host: this.myId,
      hold: this.hold,
      vote: this.vote,
      nx: this.upNext,
      ph: this.phase,
      left: this.left,
      wait: this.wait,
      next: this.nextIn,
      ts: this.teamScore,
      pl: this.roster.map(p => ({ ...p.pub(), uav: Math.max(0, p.uavT - this.time), jam: Math.max(0, p.jamT - this.time) })),
      pk: [...this.picks.values()].map(k => ({ i: k.i, y: k.y, p: r3(k.p), b: k.by, tm: k.team, f: k.fall })),
      gd: this.gadgetState(),
      ar: this.areaState(),
      md: this.modeState()
    };
  },
  /** settles what is played next, once for every match */
  decide() {
    this.decided = true;
    const next = this.phase === 'lobby' ? this.cfg : this.upNext || this.draw();
    if (!this.practice) this.cfg = { ...this.cfg, ...this.redraw(next), limit: 0 }; // somebody may have left since the draw
    if (this.cfg.rot === 2 && this.vote) this.cfg.map = this.countVotes();
    this.playedMode = this.cfg.mode;
    this.fillBots(); // evens out the teams, so the mode has to be known
    this.played = [this.cfg.map, ...this.played].slice(0, MAPS.length);
    this.cfg.limit = MODES[this.cfg.mode]?.limits?.(this.players.size) || 0; // stays the same whoever comes or leaves
  },
  start() {
    if (!this.decided) this.decide();
    this.decided = false;
    this.fillBots(); // somebody may have come or gone meanwhile
    for (const p of this.players.values()) {
      Object.assign(p, { k: 0, d: 0, a: 0, score: 0, streak: 0, alive: false, multi: 0, dry: 0, readyAt: 0, tally: {} }); // the event below clears the rest
    }
    this.teamScore = [0, 0];
    this.left = this.mode.time;
    this.phase = 'play';
    this.gone.clear();
    this.heavyAt = this.gunGame || this.practice ? 0 : 30;
    this.matchT = 0;
    if (this.mode.sides) for (const p of this.players.values()) if (p.team) this.emit({ k: 'team', id: p.id, t: 0 });
    this.emit({ k: 'start', cfg: this.cfg, left: this.left });
    this.ammoAt = this.gunGame ? [] : this.world.map.ammo.map(() => 4); // the event has loaded the new map
    let i = 0;
    for (const p of this.players.values()) p.respawnAt = this.time + 0.1 + 0.05 * i++;
    this.ask('begin');
    if (!this.practice) this.countdown(3);
  },
  /** everybody stands still for so many seconds: 3, 2, 1, go */
  countdown(s) {
    this.emit({ k: 'wait', s });
  },
  // ---------- requests from players
  handle(id, m) {
    const p = this.players.get(id);
    if (p) {
      if (Object.hasOwn(REQUESTS, m.k)) REQUESTS[m.k].call(this, p, m);
    } else if (m.k === 'hello') this.welcome(id, m);
  },
  evictBot() {
    const b = this.roster.filter(q => q.bot).pop();
    if (b) this.drop(b.id);
  },
  /** somebody new: takes the place of a bot if the room is full */
  welcome(id, m) {
    const name =
      String(m.name || 'Guest')
        .replace(/[^\p{L}\p{N} _.\-!?]/gu, '')
        .trim()
        .slice(0, 16) || 'Guest';
    const seat = this.seatOf(m, name);
    if (this.players.size >= SEATS && !this.players.has(seat?.id)) this.evictBot();
    if (seat) {
      Object.assign(seat, cleanLoadout(m));
      this.resume(seat, id, m);
      return this.fillBots();
    }
    const p = this.addPlayer(id, { name, color: COLORS.includes(m.color) ? m.color : freeColor(this.roster, id), ...cleanLoadout(m) });
    this.net.send(id, { ...this.init(), you: id });
    this.net.ready(id);
    this.emit({ k: 'join', p: p.pub() }, id);
    this.fillBots();
    this.awaited.add(id);
    if (this.phase === 'play') p.respawnAt = this.time + 0.6;
  },
  pushPlayer(t, v) {
    if (t.bot) t.brain.mv.impulse(v);
    else this.emit({ k: 'push', id: t.id, v: r3(v) });
  },
  /** how: `ns` without the scope, `ai` in the middle of a jump, `p` where it hit, from the feet, `s` which bullet if it hit several. Only whoever fired knows that for certain */
  damage(v, by, d, crit, w, q, how) {
    if (v?.gadget) return this.wear(v, by, d);
    if (!v || !v.alive || this.wait || (by !== v && !this.enemy(by, v)) || !(by.alive || LATE.includes(w) || this.time - (by.diedAt || 0) < 0.35))
      return;
    if (w === 'melee') d = punch(d, v.hp + v.sh);
    if (v.resistT > this.time) d *= v.resist;
    d *= this.thick(v);
    if (this.time < (v.safe || 0) && by !== v) d *= 0.2;
    d = Math.round(d);
    if (d <= 0) return;
    const at = how?.p && vec(how.p) ? onBody(how.p) : null,
      hadSh = v.sh > 0,
      n = Math.min(d, Math.ceil(v.hp + v.sh)); // no credit for more than there was left
    let r = d;
    const s = Math.min(v.sh, r);
    v.sh -= s;
    r -= s;
    v.hp = Math.max(0, v.hp - r);
    v.lastHit = this.time;
    if (by !== v) {
      const e = v.dmgBy.get(by.id) || { d: 0 };
      e.d += d;
      e.t = this.time;
      v.dmgBy.set(by.id, e);
    }
    this.emit({
      k: 'dmg',
      t: v.id,
      b: by.id,
      d,
      c: crit ? 1 : 0,
      w,
      n,
      hp: Math.round(v.hp),
      sh: Math.round(v.sh),
      q: q.map(r2),
      br: hadSh && v.sh <= 0 ? 1 : 0,
      ...(at && { p: at })
    });
    if (this.practice) v.brain?.worn(d, v.hp <= 0);
    if (v.hp <= 0) this.kill(v, by, w, crit, q, { ...how, p: at });
  },
  kill(v, by, w, crit, q = [0, 0, 0], how = {}) {
    if (!v.alive) return;
    v.alive = false;
    v.diedAt = this.time;
    v.d++;
    if (!by || by === v) by = this.lastHitter(v, 9) || by;
    const e = {
      k: 'kill',
      v: v.id,
      b: by ? by.id : v.id,
      w,
      c: crit ? 1 : 0,
      q: q.map(r2),
      rs: this.practice ? PRACTICE.back : this.mode.duel ? 1.5 : this.sided ? 3.4 : 2.2
    };
    if (how.p) e.p = how.p;
    if (by && by !== v) {
      if (how.ns && WEAPONS[w]?.fullScope) e.ns = 1;
      if (how.ai) e.ai = 1;
      if (how.bk) e.bk = 1; // thrown back
      if (how.on) e.on = 1; // it stuck to them
      if (v.blindT > this.time) e.bl = 1;
      this.credit(v, by, e, how.s);
      if (this.gunGame) this.climb(v, by, w);
    } else if (!this.teamWin) v.score = Math.max(0, v.score - 1);
    v.dry = v.streak || v.run ? 0 : v.dry + 1;
    v.streak = 0;
    v.dmgBy.clear();
    v.readyAt = this.time + e.rs;
    // people get the time to watch the killcam to its end, whoever skips it is back at `readyAt`
    v.respawnAt = v.bot || !by || by === v ? v.readyAt : Math.max(v.readyAt, this.time + camTime(w) + 0.6);
    this.emit(e);
    this.ask('killed', v, by, e);
    this.scores();
    if (Math.random() < 0.75 && !this.gunGame && !this.practice) {
      const p = this.dropSpot(v.s.p.clone().add(V(rnd(-0.7, 0.7), 0, rnd(-0.7, 0.7))));
      this.addPick('brick', p, 22);
    }
    this.checkEnd(true);
  },
  /** who hurt this player last, within so many seconds */
  lastHitter(v, within) {
    let best = null;
    for (const [id, e] of v.dmgBy) if (this.time - e.t < within && this.players.has(id) && (!best || e.t > best.t)) best = { id, t: e.t };
    return best && this.players.get(best.id);
  },
  /** score, streak and assists of a kill, and what the event says about it */
  credit(v, by, e, bullet) {
    if (this.roster.every(p => !p.k)) e.fb = 1;
    if (by.dry >= 4) e.cb = 1;
    if (this.sided && this.time - v.lastKill < 4) e.av = 1; // that one was one of us, or it was me
    by.dry = 0;
    by.k++;
    by.score++;
    if (this.mode.kills) this.teamScore[by.team]++;
    by.streak++;
    if (this.counts(by, e.w)) this.advance(by);
    by.multi = this.time - by.lastKill < 4.2 ? by.multi + 1 : 1;
    by.lastKill = this.time;
    e.m = by.multi;
    e.st = by.streak;
    e.ds = Math.round(by.s.p.distanceTo(v.s.p));
    e.hp = Math.round(by.hp + by.sh);
    if (v.streak >= TIERS[1]) {
      e.sd = v.streak >= TIERS[2] ? 2 : 1;
      e.sn = v.streak;
    }
    // two or more with one bullet
    if (WEAPONS[e.w]?.pierce && num(bullet)) {
      const same = by.pierced?.s === bullet && this.time - by.pierced.t < 0.5;
      by.pierced = { s: bullet, t: this.time, n: same ? by.pierced.n + 1 : 1 };
      if (same) e.co = by.pierced.n;
    }
    if (!by.alive) e.gh = 1;
    else if (by.hp <= 25) e.lo = 1;
    if (by.alive) by.sh = Math.min(shieldOf(by), by.sh + (roleOf(by).prize ?? 100)); // the reward, right for the next one. The health stays as it is
    if (v.blindT > this.time && !v.dmgBy.has(v.blindBy)) v.dmgBy.set(v.blindBy, { d: 0, t: this.time });
    for (const [id, x] of v.dmgBy) {
      const a = id !== by.id && this.time - x.t < 8 && (x.d >= 40 || (v.blindT > this.time && v.blindBy === id)) && this.players.get(id);
      if (!a || a === v) continue;
      a.a++;
      (e.as ||= []).push(id);
    }
  },
  scores() {
    this.emit({
      k: 'sc',
      ts: this.teamScore,
      pl: this.roster.map(p => [p.id, p.k, p.d, p.a, p.score, p.id && !p.bot ? this.net.rtt(p.id) : 0, p.pts])
    });
  },
  checkEnd(byKill) {
    if (this.phase !== 'play') return;
    const [a, b] = this.teamScore,
      team = this.teamWin,
      done = this.left <= 0 || (team ? Math.max(a, b) : Math.max(...this.roster.map(p => p.score))) >= this.mode.limit,
      win = this.rule.over ? this.ask('over') : !done ? undefined : !team ? ranking(this)[0].id : a === b ? -1 : a > b ? 0 : 1;
    if (win === undefined) return;
    this.phase = 'end';
    const s = this.replay.finaleTime(byKill) + PODIUM_TIME + (this.cfg.rot === 2 ? VOTE_TIME : 0);
    this.endAt = this.time + s;
    this.emit({ k: 'end', s, win, fk: byKill ? 1 : 0, top: this.podium(win), aw: this.awards() });
    this.planNext();
  },
  /** what comes after this match, for everybody to see: mode and map, or the mode and three maps to vote for */
  planNext() {
    if (this.practice) return;
    const { mode, map } = this.draw();
    this.emit({ k: 'next', mode, map: this.cfg.rot === 2 ? '' : map });
    if (this.cfg.rot === 2) this.openVote(mode);
  },
  /** what a player carries into a new life */
  gear(p) {
    const { gear } = roleOf(p);
    if (gear) return { ...gear };
    return this.gunGame ? { pri: this.rung(p) } : { pri: p.pri, spe: p.spe, t1: p.t1, t2: p.t2, ...this.streakGear(p) };
  },
  /** the place somebody has by the rules, if there is one; everybody else gets one from spawns.js */
  postFor(p) {
    return (this.practice && p.bot && this.postOf(p)) || this.ask('place', p);
  },
  /** at: where, unless the rules say so */
  spawn(p, at) {
    const post = this.practice && p.bot && this.postOf(p),
      s = post || this.ask('place', p) || at || this.spawnPoint(p);
    p.search = null;
    if (post) p.name = post.name;
    this.become(p, this.ask('role', p));
    p.hp = 100;
    p.sh = shieldOf(p);
    p.alive = true;
    p.dmgBy.clear();
    p.driveT = 0;
    p.crated = false;
    p.age = 0;
    this.emit({ k: 'sp', id: p.id, r: p.role, p: r3(s.p), y: r2(this.practice ? s.yaw : (s.look ?? this.nav.outlook(s))), ...this.gear(p) });
  },
  /** health first, what is left goes into the shield */
  mend(p, n) {
    const h = Math.min(n, 100 - p.hp);
    p.hp += h;
    p.sh = Math.min(shieldOf(p), p.sh + n - h);
  },
  /** healing during Overdrive and after a while without a hit */
  recover(p, dt) {
    if (p.driveT > this.time) this.mend(p, STREAKS.drive.heal * dt);
    if (roleOf(p).regen === false) return;
    const what = p.hp < 100 ? 'hp' : 'sh',
      { after, rate } = REGEN[what];
    if (this.time - p.lastHit > after) p[what] = Math.min(what === 'hp' ? 100 : shieldOf(p), p[what] + rate * dt);
  },
  tickHost(dt) {
    if (this.phase === 'end') {
      if (this.time <= this.endAt) return;
      if (this.players.size < 2)
        this.emit({ k: 'lobby' }); // everybody else has gone
      else this.goOn();
      return;
    }
    if (this.phase !== 'play') return;
    for (const p of this.players.values())
      if (!p.alive && p.respawnAt && this.time >= p.respawnAt && !this.awaited.has(p.id) && (this.ask('lives', p) ?? true)) {
        const at = !this.postFor(p) && this.landing(p);
        if (at === undefined) continue; // still looking
        p.respawnAt = 0;
        this.spawn(p, at);
      }
    if (this.wait) return;
    this.matchT += dt;
    this.left -= dt;
    this.ask('tick', dt);
    if (this.phase !== 'play') return;
    if (this.left <= 0 && !this.mode.rounds) {
      this.left = 0;
      this.checkEnd();
      return;
    }
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      this.recover(p, dt);
      this.watch(p, dt);
      if (p.s.p.y < this.world.map.killY && p.id !== this.myId) this.kill(p, null, 'fall', false);
    }
    this.tickZones(dt);
    if (this.heavyAt && this.matchT > this.heavyAt) {
      this.heavyAt = 0;
      if (this.world.map.heavy) this.addPick('heavy', this.world.map.heavy);
    }
    this.ammoAt.forEach((t, i) => {
      if (t && this.matchT > t) {
        this.ammoAt[i] = 0;
        this.addPick('brick', this.world.map.ammo[i], 0, i);
      }
    });
    for (const k of this.picks.values()) if (k.ttl && this.time > k.ttl) this.emit({ k: 'pk-', i: k.i, b: -1 });
  }
};
