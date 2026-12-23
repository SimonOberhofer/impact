// Match state, rules and networking roles. Player 0 is always the host; offline play is simply a host without links.
import * as THREE from 'three';
import { V, clamp, rnd, pick } from './util.js';
import { WEAPONS, PRIMARY, SPECIAL, HEAVY, BLAST, DEFAULT_LOADOUT, KILL_HEAL, ULTS } from './weapons/data.js';
import { Avatar } from './avatar.js';
import { Bot, botName } from './bots.js';
import { Nav } from './nav.js';
import { MAPS } from './maps/index.js';
import { COLORS, MODES, Player, TEAMCOL, chestOf, limitFor, r2, r3 } from './game/player.js';
import { Combat } from './game/combat.js';
import { Projectiles } from './game/projectiles.js';
import { Pickups } from './game/pickups.js';
import { Replication } from './game/replication.js';

/** blasts still count after their owner died */
const LATE = Object.values(BLAST).map(b => b.cause);
const FORCE = { melee: 13, slam: 9, strike: 9, grenade: 9 };
/** a loadout from the network, unknown ids replaced */
const loadout = m => ({
  pri: WEAPONS[m.pri]?.slot === 0 ? m.pri : DEFAULT_LOADOUT.pri,
  spe: WEAPONS[m.spe]?.slot === 1 ? m.spe : DEFAULT_LOADOUT.spe,
  ult: Object.hasOwn(ULTS, m.ult) ? m.ult : DEFAULT_LOADOUT.ult
});

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.players = new Map();
    this.phase = 'menu';
    this.cfg = { mode: 'ffa', bots: 5, skill: 1, map: MAPS[0].id, rot: 1 };
    this.myId = 0;
    this.isHost = true;
    this.time = 0;
    this.left = 0;
    this.teamScore = [0, 0];
    this.projs = [];
    this.picks = new Map();
    this.pid = 1; // running numbers for projectiles and pickups
    this.pkid = 1;
    this.nav = new Nav(this.world.col, this.world.map);
    this.q = [];
    this.snapT = 0;
    this.dummy = new THREE.Group();
    this.world.scene.add(this.dummy);
    this.mkMeshes();
  }
  get me() {
    return this.players.get(this.myId);
  }
  /** free-for-all scales with the head count: two players get a short duel */
  get mode() {
    const m = MODES[this.cfg.mode];
    if (m.team) return m;
    const n = this.players.size,
      limit = this.cfg.limit || limitFor(n),
      duel = limit === 10;
    if (this.mc?.limit !== limit) this.mc = { ...m, limit, duel, name: duel ? 'Duel' : m.name, desc: `First to ${limit} kills wins.` };
    return this.mc;
  }
  now() {
    return performance.now();
  }
  enemy(a, b) {
    return a !== b && (!this.mode.team || a.team !== b.team);
  }
  colorOf(p) {
    return this.mode.team ? TEAMCOL[p.team] : p.color;
  }
  // ---------- maps
  setMap(id) {
    if (!this.world.load(id)) return;
    this.fx.clear();
    this.nav = new Nav(this.world.col, this.world.map);
    this.R.vmScene.environment = this.world.env;
    for (const p of this.players.values()) if (p.brain) p.brain.path = null;
  }
  /** a map that suits the head count, avoiding the one just played */
  pickMap(not) {
    const n = this.players.size,
      fit = MAPS.filter(m => n >= m.players[0] && n <= m.players[1]),
      L = (fit.length > 1 ? fit : fit.length && fit[0].id !== not ? fit : MAPS).filter(m => m.id !== not);
    return (L.length ? pick(L) : MAPS[0]).id;
  }
  // ---------- messaging
  emit(e, except) {
    if (this.net.role === 'host') this.net.all(e, except);
    if (except !== this.myId) this.on(e);
  }
  req(m) {
    if (this.isHost) this.handle(this.myId, m);
    else this.net.send(0, m);
  }
  // ---------- lobby and roster (host)
  openLobby(me) {
    this.isHost = true;
    this.myId = 0;
    this.clear();
    this.phase = 'lobby';
    this.addPlayer(0, me);
    this.fillBots();
  }
  addPlayer(id, o) {
    const p = new Player(id, o);
    p.team = this.pickTeam(p);
    this.players.set(id, p);
    return p;
  }
  pickTeam(p) {
    const n = [0, 0];
    for (const q of this.players.values()) if (q !== p) n[q.team]++;
    return n[0] <= n[1] ? 0 : 1;
  }
  fillBots() {
    const humans = [...this.players.values()].filter(p => !p.bot).length,
      want = clamp(this.cfg.bots, 0, 8 - humans),
      bots = [...this.players.values()].filter(p => p.bot);
    while (bots.length > want) {
      const b = bots.pop();
      this.drop(b.id);
    }
    while (bots.length < want) {
      let id = 100;
      while (this.players.has(id)) id++;
      const used = new Set([...this.players.values()].map(p => p.name));
      const p = this.addPlayer(id, {
        name: botName(used),
        color: COLORS[(id - 97) % 10],
        bot: true,
        pri: pick(PRIMARY),
        spe: pick(SPECIAL),
        ult: pick(Object.keys(ULTS))
      });
      p.brain = new Bot(this, p);
      bots.push(p);
      this.emit({ k: 'join', p: p.pub() });
      if (this.phase === 'play') p.respawnAt = this.time + 1;
    }
    this.balance();
    this.ui.lobby();
  }
  balance() {
    if (!this.mode.team) return;
    const L = [...this.players.values()];
    for (;;) {
      const n = [0, 0];
      L.forEach(p => n[p.team]++);
      const g = n[0] > n[1] ? 0 : 1;
      if (n[g] - n[1 - g] < 2) break;
      const b = L.filter(p => p.team === g).sort((a, b) => b.bot - a.bot)[0];
      b.team = 1 - g;
      this.emit({ k: 'team', id: b.id, t: b.team });
    }
  }
  setTeam(id, t) {
    const p = this.players.get(id);
    if (!p) return;
    p.team = t;
    this.emit({ k: 'team', id, t });
    const bots = [...this.players.values()].filter(q => q.bot && q.team === t);
    const n = [...this.players.values()].filter(q => q.team === t).length;
    if (n > this.players.size / 2 && bots[0]) {
      bots[0].team = 1 - t;
      this.emit({ k: 'team', id: bots[0].id, t: 1 - t });
    }
  }
  drop(id) {
    if (this.players.has(id)) this.emit({ k: 'leave', id });
  }
  init() {
    return {
      k: 'init',
      cfg: this.cfg,
      ph: this.phase,
      left: this.left,
      ts: this.teamScore,
      pl: [...this.players.values()].map(p => p.pub()),
      pk: [...this.picks.values()].map(k => ({ i: k.i, y: k.y, p: r3(k.p) }))
    };
  }
  start() {
    this.cfg = { ...this.cfg, limit: 0 };
    this.fillBots();
    if (this.cfg.rot) this.cfg.map = this.pickMap(this.played);
    this.played = this.cfg.map;
    if (!this.mode.team) this.cfg.limit = limitFor(this.players.size);
    for (const p of this.players.values()) {
      Object.assign(p, { k: 0, d: 0, a: 0, score: 0, streak: 0, alive: false, multi: 0, nem: null });
      p.brain?.reset();
    }
    this.teamScore = [0, 0];
    this.left = this.mode.team ? 480 : 360;
    this.phase = 'play';
    this.heavyAt = 30;
    this.matchT = 0;
    this.emit({ k: 'start', cfg: this.cfg, left: this.left });
    this.ammoAt = this.world.map.ammo.map(() => 4);
    /* after the event: it loads the new map */ let i = 0;
    for (const p of this.players.values()) p.respawnAt = this.time + 0.1 + 0.05 * i++;
  }
  joinAs(id) {
    this.isHost = false;
    this.clear();
    this.myId = id;
    this.phase = 'lobby';
  }
  clear() {
    for (const p of this.players.values()) p.av?.dispose();
    this.players.clear();
    this.clearMatch();
  }
  clearMatch() {
    for (const p of this.projs) this.world.scene.remove(p.m);
    this.projs = [];
    this.strikes = [];
    this.beacons = [];
    for (const k of this.picks.values()) this.world.scene.remove(k.m);
    this.picks.clear();
  }
  // ---------- host: requests from players
  handle(id, m) {
    const p = this.players.get(id);
    if (m.k === 'hello') {
      if (p) return;
      const name =
        String(m.name || 'Guest')
          .replace(/[^\p{L}\p{N} _.\-!?]/gu, '')
          .trim()
          .slice(0, 16) || 'Guest';
      const bots = [...this.players.values()].filter(q => q.bot);
      if (this.players.size >= 8 && bots.length) this.drop(bots[bots.length - 1].id);
      const q = this.addPlayer(id, { name, color: COLORS.includes(m.color) ? m.color : COLORS[id % 10], ...loadout(m) });
      this.net.send(id, { ...this.init(), you: id });
      this.net.ready(id);
      this.emit({ k: 'join', p: q.pub() }, id);
      this.fillBots();
      if (this.phase === 'play') q.respawnAt = this.time + 0.6;
      return;
    }
    if (!p) return;
    const num = x => Number.isFinite(x),
      vec = a => Array.isArray(a) && a.length >= 3 && a.slice(0, 3).every(num);
    switch (m.k) {
      case 'hit':
        if (this.phase === 'play' && num(m.d)) this.damage(this.players.get(m.t), p, clamp(m.d, 0, 420), !!m.c, m.w, vec(m.q) ? m.q : [0, 0, 0]);
        break;
      case 'fire':
        if (WEAPONS[m.w] && Array.isArray(m.h) && m.h.length <= 14 && m.h.every(vec)) {
          p.spotT = this.now(); // bots hear it, also when the host fires
          this.emit({ k: 'fire', id, w: m.w, h: m.h }, id);
        }
        break;
      case 'proj':
        if (vec(m.p) && vec(m.v) && num(m.n)) this.emit({ k: 'proj', id, ty: BLAST[m.ty] && m.ty !== 's' ? m.ty : 'g', n: m.n, p: m.p, v: m.v }, id);
        break;
      case 'boom':
        if (vec(m.p) && BLAST[m.ty]) this.emit({ k: 'boom', id, ty: m.ty, n: m.n, p: m.p }, id);
        break;
      case 'slap':
        this.emit({ k: 'slap', id }, id);
        break;
      case 'push': {
        const t = this.players.get(m.t);
        if (t?.alive && vec(m.v) && this.enemy(p, t) && t.s.p.distanceTo(p.s.p) < 8) this.pushPlayer(t, V(...m.v.map(x => clamp(x, -14, 14))));
        break;
      }
      case 'sup':
        if (Object.hasOwn(ULTS, m.u)) this.castUlt(p, m.u, vec(m.p) ? m.p : null);
        break;
      case 'fall':
        if (p.alive && this.phase === 'play') this.kill(p, null, 'fall', false);
        break;
      case 'load':
        Object.assign(p, loadout(m));
        break;
      case 'take':
        this.take(p, m.i);
        break;
      case 'team':
        if (this.phase !== 'play' && this.mode.team) this.setTeam(id, m.t ? 1 : 0);
        break;
      case 'chat': {
        const t = String(m.t || '')
          .slice(0, 120)
          .trim();
        if (t) this.emit({ k: 'chat', id, t });
        break;
      }
    }
  }
  /** host: an ultimate starts, for a client or a bot */
  castUlt(p, u, at) {
    p.resist = ULTS[u].resist;
    p.resistT = this.time + ULTS[u].dur;
    p.driveT = u === 'drive' ? p.resistT : 0;
    this.emit({ k: 'sup', id: p.id, u, p: at && r3(V(...at)) }, p.bot ? null : p.id);
  }
  pushPlayer(t, v) {
    if (t.bot) t.brain.mv.impulse(v);
    else this.emit({ k: 'push', id: t.id, v: r3(v) });
  }
  damage(v, by, d, crit, w, q) {
    if (!v || !v.alive || (by !== v && !this.enemy(by, v)) || !(by.alive || LATE.includes(w) || this.time - (by.diedAt || 0) < 0.35)) return;
    if (v.resistT > this.time) d *= v.resist;
    if (this.time < (v.safe || 0) && by !== v) d *= 0.2;
    d = Math.round(d);
    if (d <= 0) return;
    const hadSh = v.sh > 0;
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
      hp: Math.round(v.hp),
      sh: Math.round(v.sh),
      q: q.map(r2),
      br: hadSh && v.sh <= 0 ? 1 : 0
    });
    if (v.hp <= 0) this.kill(v, by, w, crit, q);
  }
  kill(v, by, w, crit, q = [0, 0, 0]) {
    if (!v.alive) return;
    v.alive = false;
    v.diedAt = this.time;
    v.d++;
    if (!by || by === v) {
      let best = null;
      for (const [id, e] of v.dmgBy) if (this.time - e.t < 9 && this.players.has(id) && (!best || e.t > best.t)) best = { id, t: e.t };
      by = best ? this.players.get(best.id) : by || null;
    }
    const e = { k: 'kill', v: v.id, b: by ? by.id : v.id, w, c: crit ? 1 : 0, q: q.map(r2), rs: this.mode.duel ? 1.5 : this.mode.team ? 3.4 : 2.2 };
    if (by && by !== v) {
      by.k++;
      by.streak++;
      by.multi = this.time - by.lastKill < 4.2 ? by.multi + 1 : 1;
      by.lastKill = this.time;
      if (by.alive) by.heal = { left: KILL_HEAL.steps, at: this.time + KILL_HEAL.every };
      e.m = by.multi;
      e.st = by.streak;
      if (by.nem === v.id) {
        e.rv = 1;
        by.nem = null;
      }
      if (v.streak >= 5) e.sd = 1;
      e.ds = Math.round(by.s.p.distanceTo(v.s.p));
      if (by.hp <= 25 && by.alive) e.lo = 1;
      if (!by.alive) e.gh = 1;
      v.nem = by.id;
      e.hp = Math.round(by.hp + by.sh);
      if (this.cfg.mode === 'ffa') by.score++;
      else if (this.cfg.mode === 'tdm') {
        by.score++;
        this.teamScore[by.team]++;
      }
      for (const [id, x] of v.dmgBy)
        if (id !== by.id && this.time - x.t < 8 && x.d >= 40) {
          const a = this.players.get(id);
          if (a) {
            a.a++;
            (e.as ||= []).push(id);
          }
        }
    } else if (this.cfg.mode === 'ffa') v.score = Math.max(0, v.score - 1);
    v.streak = 0;
    v.dmgBy.clear();
    v.respawnAt = this.time + e.rs;
    this.emit(e);
    this.scores();
    if (Math.random() < 0.75) {
      const p = this.dropSpot(v.s.p.clone().add(V(rnd(-0.7, 0.7), 0, rnd(-0.7, 0.7))));
      this.addPick('brick', p, 22);
    }
    this.checkEnd();
  }
  scores() {
    this.emit({ k: 'sc', ts: this.teamScore, pl: [...this.players.values()].map(p => [p.id, p.k, p.d, p.a, p.score]) });
  }
  checkEnd() {
    const lim = this.mode.limit,
      top = this.mode.team ? Math.max(...this.teamScore) : Math.max(...[...this.players.values()].map(p => p.score));
    if (top >= lim || this.left <= 0) {
      if (this.phase !== 'play') return;
      this.phase = 'end';
      let win;
      if (this.mode.team) win = this.teamScore[0] === this.teamScore[1] ? -1 : this.teamScore[0] > this.teamScore[1] ? 0 : 1;
      else {
        const s = [...this.players.values()].sort((a, b) => b.score - a.score || a.d - b.d);
        win = s[0].id;
      }
      this.endAt = this.time + 8;
      this.emit({ k: 'end', win });
    }
  }
  spawnPoint(p) {
    let best = null,
      bs = -1e9;
    const foes = [...this.players.values()].filter(q => q.alive && this.enemy(p, q));
    for (const s of this.world.map.spawns) {
      let c = rnd(4);
      if (this.mode.team) c += s.team === p.team ? 14 : 0;
      let near = 99;
      for (const f of foes) {
        const d = f.s.p.distanceTo(s.p);
        near = Math.min(near, d);
        if (d < 34 && this.world.col.los(chestOf(f.s), s.p.clone().add(V(0, 1.4, 0)))) c -= 16;
      }
      c += Math.min(near, this.mode.duel ? 17 : 30);
      if (near < 9) c -= 30;
      for (const q of this.players.values()) if (q.alive && q.s.p.distanceTo(s.p) < 1.5) c -= 60;
      if (this.recent === s) c -= 5;
      if (c > bs) {
        bs = c;
        best = s;
      }
    }
    this.recent = best;
    return best;
  }
  spawn(p) {
    const s = this.spawnPoint(p),
      c = Math.atan2(-(0 - s.p.x), -(0 - s.p.z));
    p.hp = p.sh = 100;
    p.alive = true;
    p.safe = this.time + 1.2;
    p.dmgBy.clear();
    p.resistT = p.driveT = 0;
    p.heal = null;
    this.emit({ k: 'sp', id: p.id, p: r3(s.p), y: r2(c), pri: p.pri, spe: p.spe, u: p.ult });
  }
  /** health first, what is left goes into the shield */
  mend(p, n) {
    const h = Math.min(n, 100 - p.hp);
    p.hp += h;
    p.sh = Math.min(100, p.sh + n - h);
  }
  tickHost(dt) {
    if (this.phase === 'end') {
      if (this.time > this.endAt) this.start();
      return;
    }
    if (this.phase !== 'play') return;
    this.matchT += dt;
    this.left -= dt;
    if (this.left <= 0) {
      this.left = 0;
      this.checkEnd();
      return;
    }
    for (const p of this.players.values()) {
      if (!p.alive) {
        if (p.respawnAt && this.time >= p.respawnAt) {
          p.respawnAt = 0;
          this.spawn(p);
        }
        continue;
      }
      if (p.heal && this.time >= p.heal.at) {
        this.mend(p, KILL_HEAL.amount);
        p.heal.at += KILL_HEAL.every;
        if (--p.heal.left <= 0) p.heal = null;
      }
      if (p.driveT > this.time) this.mend(p, ULTS.drive.heal * dt);
      const q = this.time - p.lastHit;
      if (q > 4.2) {
        if (p.hp < 100) p.hp = Math.min(100, p.hp + 60 * dt);
        else if (p.sh < 100) p.sh = Math.min(100, p.sh + 75 * dt);
      }
      if (p.s.p.y < this.world.map.killY && p.id !== this.myId) this.kill(p, null, 'fall', false);
    }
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
  // ---------- events seen by everyone
  on(e) {
    const P = this.players,
      me = this.me;
    switch (e.k) {
      case 'init':
        this.cfg = e.cfg;
        this.setMap(e.cfg.map);
        this.phase = e.ph;
        this.left = e.left;
        this.teamScore = e.ts;
        this.myId = e.you;
        for (const p of e.pl) {
          const q = new Player(p.id, p);
          q.s.p.set(...p.p);
          P.set(p.id, q);
        }
        for (const k of e.pk) this.mkPick(k);
        this.ui.onInit();
        break;
      case 'join':
        if (!P.has(e.p.id)) P.set(e.p.id, new Player(e.p.id, e.p));
        this.ui.lobby();
        if (!e.p.bot) this.ui.note(`${e.p.name} joined`);
        break;
      case 'leave': {
        const p = P.get(e.id);
        if (!p) break;
        p.av?.dispose();
        P.delete(e.id);
        this.ui.lobby();
        if (!p.bot) this.ui.note(`${p.name} left`);
        break;
      }
      case 'cfg':
        this.cfg = e.cfg;
        if (!e.cfg.rot) this.setMap(e.cfg.map);
        this.ui.lobby();
        break;
      case 'team': {
        const p = P.get(e.id);
        if (p) p.team = e.t;
        this.recolor();
        this.ui.lobby();
        break;
      }
      case 'lobby':
        this.phase = 'lobby';
        this.cfg = { ...this.cfg, limit: 0 };
        this.clearMatch();
        for (const p of P.values()) {
          p.alive = false;
          if (p.av) p.av.g.visible = false;
        }
        this.ui.toLobby();
        break;
      case 'start':
        this.cfg = e.cfg;
        this.setMap(e.cfg.map);
        this.left = e.left;
        this.phase = 'play';
        this.teamScore = [0, 0];
        this.clearMatch();
        for (const p of P.values()) {
          Object.assign(p, { k: 0, d: 0, a: 0, score: 0, alive: false });
          if (p.av) p.av.g.visible = false;
        }
        this.recolor();
        this.ui.onStart();
        break;
      case 'sc':
        this.teamScore = e.ts;
        for (const [id, k, d, a, s] of e.pl) {
          const p = P.get(id);
          if (p) Object.assign(p, { k, d, a, score: s });
        }
        this.ui.score();
        break;
      case 'sp': {
        const p = P.get(e.id);
        if (!p) break;
        p.alive = true;
        p.hp = p.sh = 100;
        p.pend = p.resistAt = p.preK = p.glowT = 0;
        p.pri = e.pri;
        p.spe = e.spe;
        p.s.p.set(...e.p);
        p.s.v.set(0, 0, 0);
        p.s.yaw = e.y;
        p.s.pitch = 0;
        p.s.crouch = 0;
        p.s.sliding = false;
        p.buf = [];
        p.raw = null;
        p.s.weapon = e.pri;
        p.spAt = this.now();
        if (p.bot && this.isHost) p.brain.spawn(p.s.p, e.y);
        if (p.id === this.myId) this.local.spawn(p.s.p, e.y, e.pri, e.spe, e.u);
        else {
          this.avatar(p).revive();
          p.av.setGun(e.pri);
          const c = new THREE.Color(this.colorOf(p));
          this.fx.spawnIn(p.s.p, [c.r, c.g, c.b]);
        }
        break;
      }
      case 'dmg': {
        const p = P.get(e.t),
          b = P.get(e.b);
        if (!p) break;
        p.hp = e.hp;
        p.sh = e.sh;
        const dir = V(...e.q);
        if (p.id === this.myId) this.local.hurt(e, b);
        else if (p.av) {
          if (e.b !== this.myId || LATE.includes(e.w)) p.av.hit(e.sh > 0 || e.br, e.c, dir, e.d);
          if (e.b !== this.myId) this.fx.blood(chestOf(p.s), dir, e.c, e.sh > 0);
        }
        if (e.br && p.id !== this.myId) {
          this.sound.play('shieldbreak', { pos: p.s.p, vol: e.b === this.myId ? 0.9 : 0.5 });
          this.fx.ball(chestOf(p.s), 1.1, [0.5, 1.8, 2.2], 0.3);
        }
        if (e.b === this.myId && p.id !== this.myId) this.local.confirm(e, p);
        break;
      }
      case 'kill': {
        const v = P.get(e.v),
          b = P.get(e.b);
        if (!v) break;
        v.alive = false;
        v.hp = 0;
        const c = new THREE.Color(this.colorOf(v)),
          at = chestOf(v.s);
        const dir = V(...e.q);
        if (e.w !== 'fall') this.fx.death(at, [c.r, c.g, c.b], e.c);
        if (v.id !== this.myId) {
          if (v.av) {
            v.av.shatter(dir, WEAPONS[e.w]?.force ?? FORCE[e.w] ?? 4, this.world.col, e.c, this.fx);
          }
        } else this.local.die(e, b);
        if (e.b !== this.myId && v.id !== this.myId) this.sound.play('kill', { pos: at, vol: 0.4 });
        if (e.b === this.myId && v.id !== this.myId) this.local.killed(e, v);
        if (e.as?.includes(this.myId)) this.ui.points('Assist', v.name);
        this.ui.feed(e, v, b);
        break;
      }
      case 'fire': {
        const p = P.get(e.id);
        if (!p || e.id === this.myId) break;
        this.remoteFire(p, e);
        break;
      }
      case 'proj':
        if (e.id !== this.myId) this.addProj(e.ty, e.id, e.n, V(...e.p), V(...e.v), this.isHost && !!P.get(e.id)?.bot);
        if (e.ty === 'r' || e.ty === 'n') {
          const p = P.get(e.id);
          if (p && p.id !== this.myId) {
            this.sound.play(e.ty === 'r' ? HEAVY : 'm79', { pos: p.s.p, vol: 1, ref: 9 });
            p.av?.shoot();
          }
        }
        break;
      case 'push':
        if (e.id === this.myId && me?.alive) this.local.mv.impulse(V(...e.v));
        break;
      case 'boom': {
        const pr = this.projs.find(q => q.id === e.id && q.n === e.n);
        if (pr) this.rmProj(pr);
        if (e.id !== this.myId) this.boomFx(V(...e.p), e.ty, e.id);
        break;
      }
      case 'slap': {
        const p = P.get(e.id);
        if (p?.av) {
          p.av.slapT = 0.4;
          this.sound.play('whoosh2', { pos: p.s.p, vol: 0.8 });
        }
        break;
      }
      case 'sup': {
        const p = P.get(e.id);
        if (p) {
          p.resist = ULTS[e.u].resist;
          p.resistAt = this.now() + ULTS[e.u].dur * 1000;
        }
        if (e.u === 'strike' && e.p) this.mark(V(...e.p));
        if (p && p.id !== this.myId) {
          this.sound.play('superup', { pos: p.s.p, vol: 1, ref: 10 });
          p.glowT = Math.max(1, ULTS[e.u].dur);
        }
        break;
      }
      case 'pk':
        this.mkPick(e);
        if (e.y === 'heavy') {
          this.sound.play('heavy', { vol: 0.7 });
          this.ui.note(`${WEAPONS[HEAVY].name} has spawned`);
        }
        break;
      case 'pk-': {
        const k = this.picks.get(e.i);
        if (!k) break;
        this.world.scene.remove(k.m);
        this.picks.delete(e.i);
        const b = P.get(e.b);
        if (e.b === this.myId) this.local.pickup(k);
        else if (b && k.y === 'heavy') this.ui.note(`${b.name} has the ${WEAPONS[HEAVY].name}`);
        if (b) this.fx.spawnIn(k.p, k.y === 'brick' ? [0.3, 0.9, 0.4] : [0.8, 0.9, 1]);
        break;
      }
      case 'end':
        this.phase = 'end';
        this.win = e.win;
        if (!this.mode.team && P.has(e.win)) P.get(e.win).w++;
        this.ui.onEnd(e.win);
        break;
      case 'chat': {
        const p = P.get(e.id);
        if (p) this.ui.chat(p, e.t);
        break;
      }
    }
  }
  recolor() {
    for (const p of this.players.values()) p.av?.setColor(this.colorOf(p), this.rim(p));
  }
  rim(p) {
    const me = this.me;
    return me && this.enemy(me, p) ? '#ff3b3b' : '#5aa2ff';
  }
  avatar(p) {
    if (!p.av) {
      p.av = new Avatar(this.world.scene, this.colorOf(p));
      p.av.setColor(this.colorOf(p), this.rim(p));
    }
    return p.av;
  }
  // ---------- per frame
  update(dt, visual = true) {
    this.time += dt;
    if (this.isHost && this.phase !== 'menu') this.tickHost(dt);
    else if (this.phase === 'play') this.left = Math.max(0, this.left - dt);
    const active = this.phase === 'play' || this.phase === 'end';
    if (active) {
      for (const p of this.players.values())
        if (p.id !== this.myId) {
          if (p.bot && this.isHost) {
            if (p.alive && this.phase === 'play') p.brain.update(dt);
          } else if (p.alive) this.interp(p, dt);
        }
      this.stepProj(dt);
      this.stepPicks(dt);
    }
    {
      const every = this.net.links.size > 4 ? 1 / 40 : 1 / 62;
      this.snapT += dt;
      if (this.snapT >= every - 0.002) {
        this.snapT = Math.min(Math.max(0, this.snapT - every), every);
        this.sendState();
      }
    }
    this.pingT = (this.pingT || 0) - dt;
    if (this.pingT < 0) {
      this.pingT = 2;
      this.net.ping();
    }
    if (visual && active)
      for (const p of this.players.values()) {
        if (p.id === this.myId) continue;
        if (!p.av) {
          if (!p.alive) continue;
          this.avatar(p);
        }
        if (p.alive && p.av.debris) p.av.revive();
        const s = p.s;
        p.av.update(
          dt,
          {
            p: s.p,
            yaw: s.yaw,
            pitch: s.pitch,
            vx: s.v.x,
            vy: s.v.y,
            vz: s.v.z,
            grounded: s.grounded,
            crouch: s.crouch,
            sliding: s.sliding,
            sprint: s.sprint,
            weapon: s.weapon
          },
          p.alive
        );
        if (p.alive && s.grounded && !s.sliding && Math.hypot(s.v.x, s.v.z) > 4.6 && s.crouch < 0.5) {
          p.stepD = (p.stepD || 0) + Math.hypot(s.v.x, s.v.z) * dt;
          if (p.stepD > 2.5) {
            p.stepD = 0;
            p.st2 = !p.st2;
            this.sound.play(p.st2 ? 'step0' : 'step1', { pos: s.p, vol: s.sprint ? 1 : 0.75, quiet: 24, ref: 4, wet: 0.15 });
          }
        }
        if (p.alive && p.glowT > 0) {
          p.glowT -= dt;
          this.fx.spawn({
            p: chestOf(s).add(V(rnd(-0.5, 0.5), rnd(-0.8, 0.8), rnd(-0.5, 0.5))),
            life: 0.4,
            r: 3,
            g: 3.4,
            b: 4,
            s0: 0.09,
            s1: 0.01,
            v: V(0, 3, 0)
          });
        }
      }
  }
}
Object.assign(Game.prototype, Combat, Projectiles, Pickups, Replication);
export { COLORS, MODES, TEAMCOL, TEAMNAME, chestOf, headOf, raySeg } from './game/player.js';
