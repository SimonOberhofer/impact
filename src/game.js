// Match state, networking roles and combat rules. Player 0 is always the host; offline play is simply a host without links.
import * as THREE from 'three';
import { V, clamp, lerp, damp, rnd, pick, angDiff, dirFrom } from './util.js';
import { Mover, launchVel } from './physics.js';
import { WEAPONS, ABIL, falloff, CAUSE } from './weapons.js';
import { Avatar } from './avatar.js';
import { MODELS, MAT, wearMat } from './models.js';
import { Bot, BOTNAMES } from './bots.js';
import { Nav } from './nav.js';
import { MAPS } from './maps/index.js';

export const COLORS = ['#e8622c', '#2aa39a', '#d9b23a', '#b8324a', '#5a7fd0', '#8fae3c', '#d77fa1', '#8c6bc4', '#e0e0d8', '#5b6470'];
export const TEAMCOL = ['#e8622c', '#2f9fb8'],
  TEAMNAME = ['Glut', 'Asche'];
export const MODES = {
  ffa: { name: 'Jeder gegen jeden', limit: 20, team: false, desc: '' },
  tdm: { name: 'Teamgefecht', limit: 40, team: true, desc: 'Glut gegen Asche. Erstes Team mit 40 Abschüssen gewinnt.' },
  spark: { name: 'Funkenjagd', limit: 30, team: true, desc: 'Nur eingesammelte Funken zählen. Eigene Funken retten geht auch.' }
};
const limitFor = n => (n <= 2 ? 10 : n <= 4 ? 15 : 20);
const WID = Object.keys(WEAPONS),
  r2 = x => Math.round(x * 100) / 100,
  r3 = p => [r2(p.x), r2(p.y), r2(p.z)];
const REC = 25,
  SKIN = { p: V() };
const zero = () => ({ p: V(), v: V(), yaw: 0, pitch: 0, grounded: true, sliding: false, sprint: false, ads: false, crouch: 0, weapon: 'sonntag' });
export class Player {
  constructor(id, o) {
    this.id = id;
    Object.assign(
      this,
      {
        name: 'Spieler',
        color: COLORS[id % 10],
        team: 0,
        bot: false,
        alive: false,
        hp: 100,
        sh: 100,
        k: 0,
        d: 0,
        a: 0,
        score: 0,
        w: 0,
        streak: 0,
        pri: 'sonntag',
        spe: 'tuer'
      },
      o
    );
    this.s = zero();
    this.buf = [];
    this.off = null;
    this.jit = 20;
    this.dmgBy = new Map();
    this.lastHit = -99;
    this.multi = 0;
    this.lastKill = -99;
    this.superT = 0;
    this.spotT = -9;
  }
  pub() {
    const { id, name, color, team, bot, alive, k, d, a, score, w, pri, spe } = this;
    return { id, name, color, team, bot, alive, k, d, a, score, w, pri, spe, p: r3(this.s.p) };
  }
}
export function headOf(s, out = V()) {
  const cr = s.crouch,
    sl = s.sliding ? 1 : 0,
    lean = 0.06 + 0.16 * (s.sprint ? 1 : 0) + 0.1 * cr - 0.5 * sl,
    th = -lean + s.pitch * 0.35,
    y = 0.92 - 0.42 * cr - 0.1 * sl + 0.09,
    z = 0.02 + 0.1 * cr + 0.58 * Math.sin(th);
  return out.set(s.p.x + z * Math.sin(s.yaw), s.p.y + y + 0.58 * Math.cos(th), s.p.z + z * Math.cos(s.yaw));
}
export const chestOf = (s, out = V()) => out.set(s.p.x, s.p.y + 1.22 - 0.47 * s.crouch - 0.1 * (s.sliding ? 1 : 0), s.p.z);
const a1 = V(),
  b1 = V(),
  c1 = V(),
  w0 = V();
/** closest approach between a ray and a segment: {t along ray, dist, point on segment} */
function raySeg(o, d, a, b) {
  const u = b1.subVectors(b, a),
    w = w0.subVectors(o, a),
    B = d.dot(u),
    C = u.dot(u),
    D = d.dot(w),
    E = u.dot(w),
    den = C - B * B;
  let s = den > 1e-6 ? clamp((E - B * D) / den, 0, 1) : 0,
    t = Math.max(0, s * B - D);
  s = C > 0 ? clamp((t * B + E) / C, 0, 1) : 0;
  const p = a.clone().addScaledVector(u, s);
  t = Math.max(0, c1.subVectors(p, o).dot(d));
  return { t, dist: c1.copy(o).addScaledVector(d, t).distanceTo(p), p };
}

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
    this.pid = 1;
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
    if (this.mc?.limit !== limit)
      this.mc = { ...m, limit, duel, name: duel ? 'Eins gegen eins' : m.name, desc: `Wer zuerst ${limit} Abschüsse hat, darf angeben.` };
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
        name: pick(BOTNAMES.filter(n => !used.has(n))),
        color: COLORS[(id - 97) % 10],
        bot: true,
        pri: pick(['sonntag', 'dauer', 'amts']),
        spe: pick(['tuer', 'gluh', 'fern', 'tuer'])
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
      pk: [...this.picks.values()].map(k => ({ i: k.i, y: k.y, p: r3(k.p), tm: k.tm }))
    };
  }
  start() {
    this.cfg = { ...this.cfg, limit: 0 };
    this.fillBots();
    if (this.cfg.rot) this.cfg.map = this.pickMap(this.played);
    this.played = this.cfg.map;
    if (!this.mode.team) this.cfg.limit = limitFor(this.players.size);
    for (const p of this.players.values()) Object.assign(p, { k: 0, d: 0, a: 0, score: 0, streak: 0, alive: false, multi: 0, nem: null });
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
    for (const k of this.picks.values()) this.world.scene.remove(k.m);
    this.picks.clear();
  }
  // ---------- host: requests from players
  handle(id, m) {
    const p = this.players.get(id);
    if (m.k === 'hello') {
      if (p) return;
      const name =
        String(m.name || 'Gast')
          .replace(/[^\p{L}\p{N} _.\-!?]/gu, '')
          .trim()
          .slice(0, 16) || 'Gast';
      const bots = [...this.players.values()].filter(q => q.bot);
      if (this.players.size >= 8 && bots.length) this.drop(bots[bots.length - 1].id);
      const q = this.addPlayer(id, {
        name,
        color: COLORS.includes(m.color) ? m.color : COLORS[id % 10],
        pri: WEAPONS[m.pri]?.slot === 0 ? m.pri : 'sonntag',
        spe: WEAPONS[m.spe]?.slot === 1 ? m.spe : 'tuer'
      });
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
        if (WEAPONS[m.w] && Array.isArray(m.h) && m.h.length <= 14 && m.h.every(vec)) this.emit({ k: 'fire', id, w: m.w, h: m.h }, id);
        break;
      case 'proj':
        if (vec(m.p) && vec(m.v) && num(m.n)) this.emit({ k: 'proj', id, ty: m.ty === 'r' ? 'r' : 'g', n: m.n, p: m.p, v: m.v }, id);
        break;
      case 'boom':
        if (vec(m.p)) this.emit({ k: 'boom', id, ty: m.ty, n: m.n, p: m.p }, id);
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
        p.superT = this.time + 1.4;
        this.emit({ k: 'sup', id }, id);
        break;
      case 'fall':
        if (p.alive) this.kill(p, null, 'fall', false);
        break;
      case 'load':
        if (WEAPONS[m.pri]?.slot === 0) p.pri = m.pri;
        if (WEAPONS[m.spe]?.slot === 1) p.spe = m.spe;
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
  pushPlayer(t, v) {
    if (t.bot) t.brain.mv.impulse(v);
    else this.emit({ k: 'push', id: t.id, v: r3(v) });
  }
  damage(v, by, d, crit, w, q) {
    if (!v || !v.alive || (by !== v && !this.enemy(by, v)) || !(by.alive || w === 'polter' || w === 'granate' || this.time - (by.diedAt || 0) < 0.35))
      return;
    if (v.superT > this.time) d *= 0.4;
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
    if (this.cfg.mode === 'spark' && by && by !== v) {
      const p = this.dropSpot(v.s.p);
      this.addPick('spark', p, v.team, 25);
    }
    if (Math.random() < 0.75) {
      const p = this.dropSpot(v.s.p.clone().add(V(rnd(-0.7, 0.7), 0, rnd(-0.7, 0.7))));
      this.addPick('brick', p, 0, 22);
    }
    this.checkEnd();
  }
  dropSpot(p) {
    const h = p.y > -1 && this.world.col.ray(p.clone().add(V(0, 0.6, 0)), V(0, -1, 0), 14);
    if (h && h.normal.y > 0.5 && h.point.y > -0.5) return h.point;
    const n = this.nav.near(p);
    return n ? V(n.x, n.y, n.z) : V(0, 3.6, 0);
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
  addPick(y, p, tm = 0, ttl = 0, slot = -1) {
    const i = this.pkid++;
    this.emit({ k: 'pk', i, y, p: r3(p), tm });
    const k = this.picks.get(i);
    k.ttl = ttl ? this.time + ttl : 0;
    k.slot = slot;
    return k;
  }
  take(p, i) {
    const k = this.picks.get(i);
    if (!k || !p.alive || p.s.p.distanceTo(k.p) > 4) return;
    if (k.slot >= 0) this.ammoAt[k.slot] = this.matchT + 22;
    if (k.y === 'heavy') this.heavyAt = this.matchT + 70;
    this.emit({ k: 'pk-', i, b: p.id });
    if (k.y === 'spark') {
      if (p.team !== k.tm) {
        this.teamScore[p.team]++;
        p.score++;
        this.scores();
        this.checkEnd();
      }
    }
    if (p.bot) p.brain.got(k.y);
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
    p.superT = 0;
    this.emit({ k: 'sp', id: p.id, p: r3(s.p), y: r2(c), pri: p.pri, spe: p.spe });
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
        this.addPick('brick', this.world.map.ammo[i], 0, 0, i);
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
        if (!e.p.bot) this.ui.note(`${e.p.name} ist dabei`);
        break;
      case 'leave': {
        const p = P.get(e.id);
        if (!p) break;
        p.av?.dispose();
        P.delete(e.id);
        this.ui.lobby();
        if (!p.bot) this.ui.note(`${p.name} ist raus`);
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
        p.pend = 0;
        p.supAt = p.preK = 0;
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
        if (p.id === this.myId) this.local.spawn(p.s.p, e.y, e.pri, e.spe);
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
          if (e.b !== this.myId || e.w === 'granate' || e.w === 'super' || e.w === 'polter') p.av.hit(e.sh > 0 || e.br, e.c, dir, e.d);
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
        if (v.id !== this.myId || true) {
          if (e.w !== 'fall') this.fx.death(at, [c.r, c.g, c.b], e.c);
        }
        if (v.id !== this.myId) {
          if (v.av) {
            v.av.shatter(
              dir,
              e.w === 'faust'
                ? 13
                : e.w === 'super' || e.w === 'granate' || e.w === 'polter'
                  ? 9
                  : e.w === 'tuer' || e.w === 'fern'
                    ? 8
                    : e.w === 'gluh' || e.w === 'sonntag'
                      ? 5.5
                      : 4,
              this.world.col,
              e.c,
              this.fx
            );
          }
        } else this.local.die(e, b);
        if (e.b !== this.myId && v.id !== this.myId) this.sound.play('kill', { pos: at, vol: 0.4 });
        if (e.b === this.myId && v.id !== this.myId) this.local.killed(e, v);
        if (e.as?.includes(this.myId)) this.ui.points('Vorarbeit', v.name);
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
        if (e.id !== this.myId) this.addProj(e.ty, e.id, e.n, V(...e.p), V(...e.v), false);
        if (e.ty === 'r') {
          const p = P.get(e.id);
          if (p && p.id !== this.myId) {
            this.sound.play('polter', { pos: p.s.p, vol: 1, ref: 9 });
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
        if (p) p.supAt = this.now();
        if (p && p.id !== this.myId) {
          this.sound.play('superup', { pos: p.s.p, vol: 1, ref: 10 });
          p.glowT = 1;
        }
        break;
      }
      case 'pk':
        this.mkPick(e);
        if (e.y === 'heavy') {
          this.sound.play('heavy', { vol: 0.7 });
          this.ui.note('POLTERABEND liegt auf der Sonnenuhr');
        }
        break;
      case 'pk-': {
        const k = this.picks.get(e.i);
        if (!k) break;
        this.world.scene.remove(k.m);
        this.picks.delete(e.i);
        const b = P.get(e.b);
        if (e.b === this.myId) this.local.pickup(k);
        else if (b && k.y === 'heavy') this.ui.note(`${b.name} hat den POLTERABEND`);
        if (b) this.fx.spawnIn(k.p, k.y === 'brick' ? [0.3, 0.9, 0.4] : [1, 0.5, 0.2]);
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
    return me && this.enemy(me, p) ? '#ff5a30' : '#59d8e0';
  }
  avatar(p) {
    if (!p.av) {
      p.av = new Avatar(this.world.scene, this.colorOf(p));
      p.av.setColor(this.colorOf(p), this.rim(p));
    }
    return p.av;
  }
  remoteFire(p, e) {
    const w = WEAPONS[e.w];
    p.spotT = this.now();
    if (!p.av) return;
    p.av.shoot();
    const m = p.av.g.visible && !p.av.debris ? p.av.muzzle() : chestOf(p.s);
    this.sound.play(e.w, { pos: m, vol: 0.95, ref: e.w === 'fern' || e.w === 'tuer' ? 9 : 6, wet: 0.5 });
    this.fx.light(m, 1, 0.65, 0.35, 16, 22, 8);
    this.fx.spawn({ p: m, life: 0.05, r: 5, g: 2.8, b: 1.2, s0: 0.32, s1: 0.12 });
    const cam = this.R.camera.position;
    e.h.forEach((h, i) => {
      const q = V(h[0], h[1], h[2]);
      if (i < 8) this.fx.tracer(m, q, w.tracer);
      if (h[3] >= 0) {
        const d = q.clone().sub(m).normalize(),
          hit = this.world.col.ray(q.clone().addScaledVector(d, -0.4), d, 0.8);
        if (hit && i < 8) this.fx.impact(hit.point, hit.normal, hit.mat, 0.7);
      }
      const c = raySeg(m, q.clone().sub(m).normalize(), cam, cam.clone().add(V(0, -0.3, 0)));
      if (i === 0 && c.dist < 1.6 && c.t > 3 && c.t < m.distanceTo(q)) this.sound.play('whoosh', { vol: 0.5, rate: 1.9, pos: c.p });
    });
  }
  // ---------- hit scan against players. magnet = degrees of bullet bend.
  scan(from, o, d, w, magnet = 0, max = 200) {
    const wall = this.world.col.ray(o, d, max),
      L = wall ? wall.dist : max;
    let best = null;
    for (const p of this.players.values()) {
      if (!p.alive || p === from || !this.enemy(from, p)) continue;
      const h = headOf(p.s, a1.clone()),
        hh = raySeg(o, d, h, h.clone().add(V(0, 0.02, 0)));
      if (hh.t > 0 && hh.dist < 0.19 && hh.t - 0.19 < L && (!best || hh.t < best.t || best.near)) {
        best = { p, t: hh.t - 0.12, crit: true, pt: o.clone().addScaledVector(d, hh.t - 0.12) };
        continue;
      }
      const lo = p.s.p.clone().add(V(0, 0.22, 0)),
        hi = h.clone().add(V(0, -0.26, 0)),
        b = raySeg(o, d, lo, hi);
      if (b.t > 0 && b.dist < 0.29 && b.t - 0.29 < L) {
        if (!best || b.t < best.t || best.near) best = { p, t: b.t - 0.2, crit: false, pt: o.clone().addScaledVector(d, b.t - 0.2) };
        continue;
      }
      if (magnet && (!best || best.near)) {
        const lim = Math.tan((magnet * Math.PI) / 180) * b.t + 0.29,
          hl = Math.tan((magnet * 0.42 * Math.PI) / 180) * hh.t + 0.19;
        let c = null;
        if (hh.dist < hl && this.world.col.los(o, h)) c = { crit: true, q: h, over: hh.dist / hl };
        else if (b.dist < lim && b.t > 1 && this.world.col.los(o, b.p)) c = { crit: false, q: b.p, over: b.dist / lim };
        if (c && (!best || c.over < best.over)) best = { p, t: c.q.distanceTo(o), crit: c.crit, near: true, over: c.over, pt: c.q.clone() };
      }
    }
    return { hit: best, wall, end: best ? best.pt : wall ? wall.point : o.clone().addScaledVector(d, max) };
  }
  /** Fires one trigger pull worth of rays for a player; returns the hits so the shooter can react instantly. */
  shoot(p, o, dir, id, { spread = 0, cone = 0, magnet = 0, n = 0 } = {}) {
    const w = WEAPONS[id],
      count = n || w.pellets || 1,
      h = [],
      hits = new Map(),
      right = V(0, 1, 0).cross(dir).normalize().negate(),
      up = right.clone().cross(dir);
    for (let i = 0; i < count; i++) {
      const d = dir.clone();
      let a = rnd(6.283),
        r = spread * Math.sqrt(Math.random());
      if (cone) {
        const ring = i === 0 ? 0 : i <= 4 ? 0.45 : 0.92;
        a = i * 2.4 + rnd(0.35);
        r = cone * (ring + rnd(-0.08, 0.08));
        if (n === 1) r = cone * Math.sqrt(Math.random()) * 0.8;
      }
      const t = Math.tan((r * Math.PI) / 180);
      d.addScaledVector(right, Math.cos(a) * t)
        .addScaledVector(up, Math.sin(a) * t)
        .normalize();
      const s = this.scan(p, o, d, w, count > 1 && i > 0 ? 0 : magnet);
      h.push([...r3(s.end), s.hit ? -1 : s.wall ? s.wall.mat : -1]);
      if (s.hit) {
        const q = s.hit,
          dist = q.t,
          dm = (q.crit ? w.crit : w.body) * falloff(w, dist),
          e = hits.get(q.p) || { p: q.p, d: 0, crit: false, pt: q.pt, dir: d };
        e.d += dm;
        e.crit ||= q.crit;
        hits.set(q.p, e);
      }
      s.dir = d;
      h[h.length - 1].s = s;
    }
    return { ends: h, hits: [...hits.values()] };
  }
  sendShot(p, id, res) {
    const h = res.ends.map(e => e.slice(0, 4));
    if (p.id === this.myId) this.req({ k: 'fire', w: id, h });
    else this.emit({ k: 'fire', id: p.id, w: id, h });
    for (const x of res.hits) {
      const m = { k: 'hit', t: x.p.id, d: x.d, c: x.crit ? 1 : 0, w: id, q: r3(x.dir) };
      if (p.id === this.myId) this.req(m);
      else this.handle(p.id, m);
    }
  }
  // ---------- projectiles
  mkMeshes() {
    this.orbG = new THREE.IcosahedronGeometry(0.11, 2);
    this.orbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.3, 0.5) });
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 14), MAT.rust),
      t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 14), MAT.brass);
    b.rotation.x = t.rotation.x = -Math.PI / 2;
    t.position.z = -0.24;
    g.add(b, t);
    this.rocketM = g;
    const brick = new THREE.Group(),
      bx = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.2), wearMat({ color: 0x2c4a34, metalness: 0.4, roughness: 0.4 })),
      bl = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.05, 0.21), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 3.2, 1.2) }));
    bx.castShadow = true;
    brick.add(bx, bl);
    const spark = new THREE.Group();
    spark.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2, 0.6) })));
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.018, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.5) }));
    spark.add(rg);
    this.pkM = { brick, spark };
  }
  addProj(ty, id, n, p, v, own) {
    const m = ty === 'g' ? new THREE.Mesh(this.orbG, this.orbM) : this.rocketM.clone();
    m.position.copy(p);
    this.world.scene.add(m);
    const q = { ty, id, n, p: p.clone(), v: v.clone(), own, t: 0, fuse: -1, m, em: 0 };
    this.projs.push(q);
    return q;
  }
  rmProj(q) {
    this.world.scene.remove(q.m);
    this.projs = this.projs.filter(x => x !== q);
  }
  launch(p, ty, o, v) {
    const n = this.pid++;
    const q = this.addProj(ty, p.id, n, o, v, true),
      m = { k: 'proj', ty, n, p: r3(o), v: r3(v) };
    if (p.id === this.myId) this.req(m);
    else {
      this.emit({ ...m, id: p.id }, null);
      const L = this.projs.filter(x => x.id === p.id && x.n === n && !x.own);
      L.forEach(x => this.rmProj(x));
    }
    return q;
  }
  stepProj(dt) {
    for (const q of [...this.projs]) {
      q.t += dt;
      if (q.ty === 'g') q.v.y -= 17 * dt;
      const L = q.v.length() * dt;
      let boom = false;
      if (L > 1e-5) {
        const d = q.v.clone().normalize();
        const h = this.world.col.ray(q.p, d, L + 0.1),
          ow = this.players.get(q.id);
        let direct = null;
        for (const p of this.players.values())
          if (p.alive && ow && this.enemy(ow, p)) {
            const c = raySeg(q.p, d, p.s.p.clone().add(V(0, 0.2, 0)), headOf(p.s, V()));
            if (c.dist < (q.ty === 'r' ? 0.75 : 0.5) && c.t < L + 0.3 && (!h || c.t < h.dist)) direct = p;
          }
        if (direct) {
          boom = true;
          q.p.addScaledVector(d, Math.min(L, 0.2));
        } else if (h) {
          if (q.ty === 'r') {
            q.p.copy(h.point).addScaledVector(h.normal, 0.15);
            boom = true;
          } else {
            q.p.copy(h.point).addScaledVector(h.normal, 0.11);
            const vn = q.v.dot(h.normal);
            q.v.addScaledVector(h.normal, -1.42 * vn).multiplyScalar(0.72);
            if (q.fuse < 0) q.fuse = 0.7;
            if (Math.abs(vn) > 2) {
              this.sound.play('bounce', { pos: q.p, vol: 0.6 });
              this.fx.sparks(q.p, h.normal, 5, [5, 2, 0.6], 3);
            }
          }
        } else q.p.addScaledVector(q.v, dt);
      }
      if (q.fuse >= 0) {
        q.fuse -= dt;
        if (q.fuse <= 0) boom = true;
      }
      if (q.t > (q.ty === 'g' ? 2.6 : 5)) boom = true;
      if (q.p.y < -25) {
        this.rmProj(q);
        continue;
      }
      q.m.position.copy(q.p);
      if (q.ty === 'r') {
        q.m.lookAt(q.p.clone().sub(q.v));
        q.m.rotateZ(q.t * 9);
      } else q.m.scale.setScalar(1 + (q.fuse >= 0 ? 0.5 * Math.abs(Math.sin(q.t * 26)) : 0));
      q.em += dt;
      while (q.em > 0.012) {
        q.em -= 0.012;
        if (q.ty === 'r') {
          this.fx.spawn({
            p: q.p.clone().addScaledVector(q.v, -0.008),
            life: 0.7,
            r: 0.2,
            g: 0.17,
            b: 0.15,
            a: 0.3,
            s0: 0.08,
            s1: 0.38,
            k: 2,
            v: V(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4))
          });
          this.fx.spawn({ p: q.p, life: 0.12, r: 6, g: 2.4, b: 0.6, s0: 0.16, s1: 0.02 });
        } else this.fx.spawn({ p: q.p, life: 0.3, r: 3.4, g: 1.1, b: 0.2, s0: 0.07, s1: 0.01, v: V(rnd(-0.5, 0.5), rnd(0, 1), rnd(-0.5, 0.5)) });
      }
      if (boom) {
        if (q.own) this.explode(this.players.get(q.id), q);
        else if (q.t > 5.5 || q.fuse < -0.6 || q.ty === 'r') this.rmProj(q);
      }
    }
  }
  explode(p, q) {
    this.rmProj(q);
    if (!p) return;
    const m = { k: 'boom', ty: q.ty, n: q.n, p: r3(q.p) };
    this.boomFx(q.p, q.ty, p.id);
    if (p.id === this.myId) this.req(m);
    else if (this.net.role === 'host') this.net.all({ ...m, id: p.id });
    this.area(p, q.p, q.ty === 'r' ? 7 : ABIL.grenade.r, q.ty === 'r' ? 290 : ABIL.grenade.dmg, q.ty === 'r' ? 'polter' : 'granate');
  }
  area(p, c, R, dmg, w) {
    for (const v of this.players.values()) {
      if (!v.alive || (v !== p && !this.enemy(p, v)) || (w === 'super' && v === p)) continue;
      const t = chestOf(v.s),
        d = Math.max(0, Math.min(t.distanceTo(c), v.s.p.distanceTo(c)) - 0.4);
      if (d > R) continue;
      const up = c.clone().add(V(0, 0.25, 0));
      if (!this.world.col.los(up, t) && !this.world.col.los(up, headOf(v.s, V()))) continue;
      let k = 1 - 0.75 * Math.pow(d / R, 1.1);
      if (v === p) k *= 0.45;
      const dir = t.clone().sub(c).normalize(),
        m = { k: 'hit', t: v.id, d: dmg * k, c: 0, w, q: r3(dir) };
      if (p.id === this.myId) {
        if (v !== p) this.local.predict(v, dmg * k, false, t);
        this.req(m);
      } else this.handle(p.id, m);
    }
  }
  boomFx(p, ty, by) {
    const big = ty === 's',
      R = big ? ABIL.super.r : ty === 'r' ? 7 : ABIL.grenade.r;
    this.fx.explosion(p, R * (big ? 0.9 : 0.8), big);
    this.sound.play('boom', { pos: p, vol: 1, ref: 12, rate: big ? 0.75 : ty === 'r' ? 0.92 : 1.08, wet: 0.6 });
    this.local.shakeAt(p, R);
    const push = (s, mv, own) => {
      const d = chestOf(s).sub(p),
        L = d.length();
      if (L > R + 1) return;
      d.y += 0.6;
      mv.impulse(d.normalize().multiplyScalar((own ? 13 : 9) * (1 - L / (R + 1.5))));
    };
    const me = this.me;
    if (me?.alive && !(big && by === this.myId)) push(me.s, this.local.mv, by === this.myId);
    if (this.isHost) for (const q of this.players.values()) if (q.bot && q.alive && !(big && by === q.id)) push(q.s, q.brain.mv, by === q.id);
  }
  // ---------- pickups
  mkPick(e) {
    const g = new THREE.Group();
    let m;
    if (e.y === 'heavy') {
      const w = MODELS.polter();
      m = w.group;
      m.scale.setScalar(1.25);
      m.rotation.z = 0.3;
    } else m = this.pkM[e.y].clone();
    if (e.y === 'spark') {
      const c = new THREE.Color(TEAMCOL[e.tm]).multiplyScalar(4);
      m.traverse(o => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.color.copy(c);
        }
      });
    }
    g.add(m);
    g.position.set(...e.p);
    this.world.scene.add(g);
    this.picks.set(e.i, { i: e.i, y: e.y, p: V(...e.p), tm: e.tm, m: g, in: m, t: rnd(5), ask: 0 });
  }
  stepPicks(dt) {
    const me = this.me;
    for (const k of this.picks.values()) {
      k.t += dt;
      k.in.rotation.y = k.t * 1.4;
      k.in.position.y = (k.y === 'heavy' ? 0.95 : k.y === 'spark' ? 0.85 : 0.42) + Math.sin(k.t * 2.4) * 0.07;
      if (Math.random() < dt * (k.y === 'heavy' ? 14 : 5))
        this.fx.spawn({
          p: k.p.clone().add(V(rnd(-0.3, 0.3), 0.1, rnd(-0.3, 0.3))),
          v: V(0, rnd(0.5, 1.4), 0),
          life: 1,
          r: k.y === 'brick' ? 0.8 : 4,
          g: k.y === 'brick' ? 3 : 1.6,
          b: k.y === 'brick' ? 1.1 : 0.4,
          s0: 0.025,
          s1: 0.004
        });
      k.ask -= dt;
      if (
        me?.alive &&
        k.ask <= 0 &&
        Math.hypot(me.s.p.x - k.p.x, me.s.p.z - k.p.z) < 1.35 &&
        Math.abs(me.s.p.y - k.p.y) < 1.7 &&
        (k.y !== 'brick' || this.local.needsAmmo())
      ) {
        k.ask = 0.35;
        this.req({ k: 'take', i: k.i });
      }
    }
  }
  // ---------- state replication
  write(dv, o, p, t) {
    const s = p.s;
    dv.setUint8(o, p.id);
    dv.setUint16(o + 1, t & 65535);
    const q = (x, k) => clamp(Math.round(x * k), -32767, 32767);
    dv.setInt16(o + 3, q(s.p.x, 500));
    dv.setInt16(o + 5, q(s.p.y, 500));
    dv.setInt16(o + 7, q(s.p.z, 500));
    dv.setInt16(o + 9, q(s.v.x, 500));
    dv.setInt16(o + 11, q(s.v.y, 500));
    dv.setInt16(o + 13, q(s.v.z, 500));
    const y = (((s.yaw / (Math.PI * 2)) % 1) + 1) % 1;
    dv.setUint16(o + 15, Math.round(y * 65535));
    dv.setInt16(o + 17, q(s.pitch, 20000));
    dv.setUint8(o + 19, (s.grounded ? 1 : 0) | (s.sliding ? 2 : 0) | (s.sprint ? 4 : 0) | (s.ads ? 8 : 0) | (p.alive ? 16 : 0));
    dv.setUint8(o + 20, Math.round(s.crouch * 255));
    dv.setUint8(o + 21, WID.indexOf(s.weapon));
    dv.setUint8(o + 22, Math.round(p.hp));
    dv.setUint8(o + 23, Math.round(p.sh));
    dv.setUint8(o + 24, 0);
  }
  read(dv, o) {
    const f = dv.getUint8(o + 19);
    return {
      id: dv.getUint8(o),
      t: dv.getUint16(o + 1),
      p: V(dv.getInt16(o + 3) / 500, dv.getInt16(o + 5) / 500, dv.getInt16(o + 7) / 500),
      v: V(dv.getInt16(o + 9) / 500, dv.getInt16(o + 11) / 500, dv.getInt16(o + 13) / 500),
      yaw: (dv.getUint16(o + 15) / 65535) * Math.PI * 2,
      pitch: dv.getInt16(o + 17) / 20000,
      grounded: !!(f & 1),
      sliding: !!(f & 2),
      sprint: !!(f & 4),
      ads: !!(f & 8),
      alive: !!(f & 16),
      crouch: dv.getUint8(o + 20) / 255,
      weapon: WID[dv.getUint8(o + 21)] || 'sonntag',
      hp: dv.getUint8(o + 22),
      sh: dv.getUint8(o + 23)
    };
  }
  sendState() {
    if (!this.net.role) return;
    const t = Math.round(this.now());
    if (!this.isHost) {
      const me = this.me;
      if (!me?.alive) return;
      const b = new ArrayBuffer(REC);
      this.write(new DataView(b), 0, me, t);
      this.net.allU(b);
      return;
    }
    const L = [...this.players.values()].filter(p => p.alive && (p.bot || p.id === 0 || p.raw)),
      b = new ArrayBuffer(4 + L.length * REC),
      d = new DataView(b);
    d.setUint8(0, this.phase === 'play' ? 1 : 0);
    d.setUint16(1, Math.round(this.left * 10));
    d.setUint8(3, L.length);
    L.forEach((p, i) => {
      const o = 4 + i * REC;
      this.write(d, o, p, t);
      if (p.raw && !p.bot && p.id !== 0) {
        const r = p.raw,
          keep = { ...p.s };
        p.s = { ...r };
        this.write(d, o, p, r.t);
        p.s = keep;
      }
    });
    this.net.allU(b);
  }
  gotState(from, b) {
    const d = new DataView(b);
    if (this.isHost) {
      if (b.byteLength !== REC) return;
      const r = this.read(d, 0),
        p = this.players.get(from);
      if (!p || !p.alive) return;
      this.push(p, r);
      if (p.buf.includes(r)) p.raw = r;
      return;
    }
    if (b.byteLength < 4) return;
    this.left = d.getUint16(1) / 10;
    const n = d.getUint8(3);
    if (b.byteLength !== 4 + n * REC) return;
    for (let i = 0; i < n; i++) {
      const r = this.read(d, 4 + i * REC),
        p = this.players.get(r.id);
      if (!p) continue;
      p.hp = r.hp;
      p.sh = r.sh;
      if (p.id === this.myId || !p.alive) continue;
      this.push(p, r);
    }
  }
  push(p, r) {
    const now = this.now(),
      last = p.buf[p.buf.length - 1];
    let t = r.t;
    if (p.lastT !== undefined) {
      let dt = ((t - (p.lastT & 65535) + 65536 + 32768) % 65536) - 32768;
      t = p.lastT + dt;
      if (dt <= 0) return;
    }
    if (now - (p.spAt || 0) < 700 && r.p.distanceTo(p.s.p) > 9 && !p.buf.length) return;
    p.lastT = t;
    r.T = t;
    const off = now - t;
    if (p.off == null || off < p.off || Math.abs(off - p.off) > 1500) p.off = off;
    else p.off += Math.min(1, off - p.off) * 0.01;
    const late = off - p.off;
    p.jit = Math.max(late, p.jit * 0.985);
    if (last) p.iv = p.iv ? p.iv + (clamp(r.T - last.T, 4, 80) - p.iv) * 0.06 : clamp(r.T - last.T, 4, 80);
    if (last && last.p.distanceTo(r.p) > 7) p.buf.length = 0;
    p.buf.push(r);
    if (p.buf.length > 40) p.buf.shift();
  }
  interp(p, dt) {
    const B = p.buf;
    if (!B.length) return;
    const want = clamp((p.iv || 30) * 1.15 + 3 + p.jit * 1.1, 18, 200);
    p.dl = p.dl ? damp(p.dl, want, 2.5, dt) : want;
    const T = this.now() - p.off - p.dl,
      s = p.s;
    while (B.length > 2 && B[1].T <= T) B.shift();
    const a = B[0],
      b = B[1];
    const set = (x, y, k) => {
      s.yaw = x.yaw + angDiff(x.yaw, y.yaw) * k;
      s.pitch = lerp(x.pitch, y.pitch, k);
      s.crouch = lerp(x.crouch, y.crouch, k);
      const n = k > 0.5 ? y : x;
      s.grounded = n.grounded;
      s.sliding = n.sliding;
      s.sprint = n.sprint;
      s.ads = n.ads;
      s.weapon = n.weapon;
      s.v.lerpVectors(x.v, y.v, k);
    };
    if (b && T >= a.T) {
      const L = (b.T - a.T) / 1000,
        k = clamp((T - a.T) / (b.T - a.T), 0, 1),
        k2 = k * k,
        k3 = k2 * k;
      s.p
        .set(0, 0, 0)
        .addScaledVector(a.p, 2 * k3 - 3 * k2 + 1)
        .addScaledVector(a.v, (k3 - 2 * k2 + k) * L)
        .addScaledVector(b.p, -2 * k3 + 3 * k2)
        .addScaledVector(b.v, (k3 - k2) * L);
      set(a, b, k);
    } else {
      const l = b || a,
        e = clamp((T - l.T) / 1000, 0, 0.12);
      s.p.copy(l.p).addScaledVector(l.v, e);
      set(l, l, 1);
    }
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
        if (p.glowT > 0) {
          p.glowT -= dt;
          this.fx.spawn({
            p: chestOf(s).add(V(rnd(-0.5, 0.5), rnd(-0.8, 0.8), rnd(-0.5, 0.5))),
            life: 0.4,
            r: 5,
            g: 2,
            b: 0.4,
            s0: 0.09,
            s1: 0.01,
            v: V(0, 3, 0)
          });
        }
      }
  }
}
export { CAUSE, launchVel, dirFrom, raySeg };
