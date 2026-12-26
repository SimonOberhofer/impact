import { V, clamp, rnd, pick, angDiff, damp, dirFrom } from './util.js';
import { Mover } from './physics.js';
import { WEAPONS, WEAPON_IDS, HEAVY, BLAST, STREAKS, ABILITIES, PLATES, PRIMARY, THROWS } from './weapons/data.js';
import { headOf, chestOf } from './game/player.js';
import { setAct } from './game/acts.js';
import { roleOf } from './game/roles.js';
import { aimsAt, lacks, tagged } from './game/perks.js';
import { clipTime, reloadSteps, reloadTime } from './weapons/clips.js';
import { BotArm } from './botarm.js';
const NAMES = [
  'Tom',
  'Jack',
  'Max',
  'Sam',
  'Leo',
  'Ben',
  'Alex',
  'Kate',
  'Nick',
  'Emma',
  'Luke',
  'Mia',
  'Ryan',
  'Zoe',
  'Owen',
  'Finn',
  'Ruby',
  'Cole',
  'Nora',
  'Jake'
];
/** "Bot Tom": a name nobody in the match has yet */
export const botName = used => pick(NAMES.map(n => 'Bot ' + n).filter(n => !used.has(n)));
const SK = [
  { react: 0.55, turn: 5, err: 5.2, settle: 1.5, head: 0.08, fire: 1.35, str: 0.5 },
  { react: 0.34, turn: 8, err: 3.2, settle: 2.3, head: 0.24, fire: 1.12, str: 0.8 },
  { react: 0.2, turn: 12, err: 1.7, settle: 3.6, head: 0.48, fire: 1, str: 1 }
];
/** below this much health a bot looks for cover, for so many seconds, `bare`: the same without a plate if it has some to put in. calm: how many
    of them do, by skill */
const COVER = { hp: 45, bare: 85, time: 5.5, calm: [0.1, 0.4, 0.65] };
/** seconds without an enemy in view until a bot thinks of its plates, by skill */
const PLATING = [1.6, 0.7, 0.35];
/** metres by which a bot is wrong about where somebody is whom it cannot see, by what its radar shows (see radarOf) */
const VAGUE = { uav: 0, '': 9, jam: 25 };
const DEG = Math.PI / 180;
/** how long the sight stays up at least once it is up (on top of the time it takes), and stays down once it is down (seconds) */
const SIGHT = { up: 0.7, down: 0.5 };
/** from how far away a weapon needs its sight: where shots from the hip begin to stray past the middle of a body */
const sightFrom = w => clamp(0.2 / Math.tan(Math.max(0.01, w.spread - w.adsSpread) * DEG), 3, 14);

/** shells a bot puts in before it looks up again */
const SHELLS = 4;

const TIMERS = ['think', 'cd', 't1', 't2', 'slap', 'wait', 'strT', 'repath', 'hop', 'crouchT', 'sightT', 'lone'];
/** no key pressed, see Mover.step */
const STILL = { x: 0, z: 0, jump: false, sprint: false, crouch: false, ads: false };
const yawTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z),
  pitchTo = (a, b) => Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));

/** plays like a person: moves, looks and shoots through the same controls and rules */
export class Bot {
  constructor(G, p) {
    this.G = G;
    this.p = p;
    this.mv = new Mover(G.world.col);
    this.safe = V();
  }
  spawn(pos, yaw, w) {
    this.mv.reset(pos, yaw);
    Object.assign(this, {
      path: null,
      pi: 0,
      tgt: null,
      seen: 0,
      mem: null,
      think: rnd(0.3),
      repath: 0,
      strafe: 1,
      strT: 0,
      w,
      ammo: Object.fromEntries(WEAPON_IDS.map(k => [k, WEAPONS[k].mag])),
      res: 3,
      heavy: 0,
      cd: 0.4,
      rel: 0,
      burst: 0,
      ex: 0,
      ey: 0,
      gx: 0,
      gy: 0,
      t1: rnd(6, 16), // until it throws again
      t2: rnd(3, 12),
      wait: rnd(2, 5), // before it thinks of its streaks
      slap: 0,
      supT: 0,
      toss: 0,
      load: null,
      stuck: 0,
      charge: 0,
      hop: rnd(3),
      crouchT: 0,
      aimHead: false,
      zone: undefined,
      call: null, // a place a teammate has marked, and until when
      sight: false, // looks through it, see sights()
      sightT: 0,
      lone: 0, // until it thinks of its plates, see plating()
      spare: 0, // throwing knives out of kills
      more: this.p.traits.more, // grenades on top of the first
      calm: Math.random(),
      mind: false, // whether it feels like throwing or launching something, and until when, see keen()
      mindTill: 0,
      hide: null, // where to and until when
      ducked: null, // the grenade it has already run from
      tried: null, // and the one it has thought about sending back
      last: pos.clone()
    });
    if (this.G.gunGame) this.give(w);
    this.safe.copy(pos);
  }
  /** Gun Game: one weapon and as many rounds as it takes */
  give(w) {
    this.w = w;
    this.ammo[w] = WEAPONS[w].mag;
    this.res = this.heavy = Infinity;
    this.cd = 0.5;
    this.rel = this.burst = 0;
    this.letGo();
  }
  /** another life all of a sudden, see roles.js */
  arm(kit) {
    this.w = kit.pri;
    for (const w in this.ammo) this.ammo[w] = WEAPONS[w].mag;
    this.t1 = this.t2 = 1;
    this.rel = this.burst = this.heavy = 0;
    this.spare = this.more = 0;
    this.hide = this.path = null;
    this.letGo();
  }
  /** it has killed somebody with w, see TRAITS for what that can bring */
  thrilled(w) {
    const { load, spare } = this.p.traits;
    if (w === 'knife' && spare) this.spare = spare;
    if (load && WEAPONS[this.w].mode !== 'blade') this.ammo[this.w] = Math.max(this.ammo[this.w], WEAPONS[this.w].mag);
  }
  got(y) {
    if (THROWS[y]) this[this.p.kit.t1 === y ? 't1' : 't2'] = 0;
    else if (y === 'heavy' || y === 'crate') this.heavy = 1;
    else if (y === 'brick') this.res = Math.min(8, this.res + 3);
    this.path = null;
  }
  goal() {
    const G = this.G,
      p = this.p,
      me = this.mv.pos;
    if (this.call && (G.time > this.call.till || this.call.p.distanceTo(me) < 2.5)) this.call = null;
    if (this.call) return this.call.p;
    const at = G.ask('aim', p, this); // what the mode is about
    if (at) return at;
    if (G.zones.length && !(this.mem && this.mem.p.distanceTo(me) < 12)) return this.zoneGoal();
    let best = null,
      bs = -1;
    const c = (pos, s) => {
      s /= 8 + pos.distanceTo(me);
      if (s > bs) {
        bs = s;
        best = pos;
      }
    };
    for (const k of G.picks.values()) c(k.p, !G.fits(p, k) ? 0 : k.y !== 'brick' ? (THROWS[k.y] ? 20 : 60) : this.res < 3 ? 14 : 4);
    // look where somebody was last seen, but do not wait around once there
    if (this.mem && (G.time - this.mem.t > 7 || this.mem.p.distanceTo(me) < 1.8)) this.mem = null;
    if (this.mem) c(this.mem.p, 40);
    // it has a rough idea of where everybody is, enough to keep a match going
    const radar = VAGUE[G.radarOf(p)],
      about = q => {
        const off = G.unseen(q) ? VAGUE.jam : radar;
        return q.s.p.clone().add(V(rnd(-off, off), 0, rnd(-off, off)));
      };
    for (const q of G.players.values()) if (q.alive && G.enemy(p, q)) c(about(q), G.time - (q.lastKill || -99) < 5 ? 26 : 16);
    return Math.random() < 0.25 || !best ? this.somewhere() : best;
  }
  /** weak in front of somebody stronger, or with a grenade at its feet: finds a place out of reach and stays there for a while */
  seekCover() {
    const { G, p, tgt: T, sk } = this,
      me = this.mv.pos;
    if (this.hide && (G.time > this.hide.till || (!this.hide.nade && !this.hide.fire && p.hp > 70 && !(lacks(p) && p.sh < PLATES.hp * 2))))
      this.hide = this.path = null;
    if (this.hide && T?.alive && !this.path?.[this.pi]) {
      // found all the same: now it fights to the end
      this.hide = null;
      this.calm = 1;
    }
    if (this.hot(me) && !this.hide?.fire) this.runTo(n => !this.hot(n), { till: G.time + 1.2, fire: true });
    const calm = this.calm <= COVER.calm[SK.indexOf(sk)];
    if (!calm && !p.traits.spot) return;
    const near = q => BLAST[q.ty].fuse && q !== this.ducked && q.p.distanceTo(me) < BLAST[q.ty].r,
      nade = G.projs.find(q => near(q) && (q.id === p.id ? q.fuse >= 0 : G.enemy(p, G.players.get(q.id) || p)));
    if (nade) {
      this.ducked = nade;
      this.runTo(n => n.distanceTo(nade.p) > BLAST[nade.ty].r, { till: G.time + 1.5, nade });
    } else if (
      calm &&
      !this.hide &&
      T?.alive &&
      !T.gadget &&
      p.hp < (lacks(p) && p.sh <= 0 ? COVER.bare : COVER.hp) &&
      T.hp + T.sh > p.hp + p.sh &&
      T.s.p.distanceTo(me) > 5
    ) {
      const eye = headOf(T.s);
      this.runTo(n => !G.world.col.los(eye, n.setY(n.y + 1.2)), { till: G.time + COVER.time });
    }
  }
  /** does the ground at p burn for it? */
  hot(p) {
    const z = this.G.areas.length && this.G.burns(p);
    return !!z && (z.by === this.p.id || this.G.enemy(this.p, this.G.players.get(z.by) || this.p));
  }
  /** the nearest of a few places around here that will do */
  runTo(good, hide) {
    const me = this.mv.pos;
    let best = null;
    for (let i = 0; i < 16; i++) {
      const a = rnd(6.283),
        r = rnd(3, 13),
        n = this.G.nav.near(V(me.x + Math.cos(a) * r, me.y, me.z + Math.sin(a) * r)),
        at = n && V(n.x, n.y, n.z);
      if (at && (!best || at.distanceTo(me) < best.distanceTo(me)) && good(at.clone())) best = at;
    }
    if (!best) return;
    this.hide = hide;
    this.route(best);
  }
  /** stays on one zone until it is taken, then heads for the next that needs somebody */
  zoneGoal() {
    const { zones, time, players } = this.G,
      t = this.p.team,
      safe = z => z.o === t && !z.x && Math.abs(z.c) > 0.95;
    if (this.zone === undefined || safe(zones[this.zone]) || time > this.zoneTill) {
      let bs = -1;
      zones.forEach((z, i) => {
        let s = (safe(z) ? 0.35 : z.o === t ? 1.4 : 1) * rnd(0.7, 1.3);
        for (const q of players.values()) if (q !== this.p && q.team === t && q.alive && q.brain?.zone === i) s *= 0.55;
        s /= 14 + z.p.distanceTo(this.mv.pos);
        if (s > bs) {
          bs = s;
          this.zone = i;
        }
      });
      this.zoneTill = time + rnd(14, 22);
    }
    const a = rnd(6.283),
      r = rnd(0.4, 2);
    return zones[this.zone].p.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  update(dt) {
    const mv = this.mv,
      me = mv.pos,
      eye = V(me.x, me.y + mv.eye, me.z);
    for (const k of TIMERS) this[k] -= dt;
    if (this.think <= 0) {
      this.think = 0.12 + rnd(0.06);
      this.perceive(eye);
      this.catchIt();
      this.seekCover();
      this.useHand();
      this.choose();
    }
    const T = this.tgt?.alive ? this.tgt : null,
      go = { x: 0, z: 0 }, // where to run, in world directions
      inp = { x: 0, z: 0, jump: false, sprint: false, crouch: false, ads: false },
      node = this.travel(inp, go);
    this.unstick(dt, inp, T);
    const look = T ? this.fight(dt, T, eye, inp, go, node) : this.roam(dt, inp),
      aim = this.flare(eye) || look;
    inp.ads = this.sights(T, eye);
    if (this.kneel) {
      // busy with something on the ground
      go.x = go.z = 0;
      Object.assign(inp, { jump: false, sprint: false, crouch: true, ads: false });
    }
    this.slam(dt);
    this.swingArm(dt, eye);
    this.plating(T);
    if (this.toss <= 0) this.reload(dt, T);
    if (aim) {
      const k = 1 - Math.exp(-this.sk.turn * dt),
        most = this.sk.turn * 1.1 * dt;
      mv.yaw += clamp(angDiff(mv.yaw, aim.yaw) * k, -most, most);
      mv.pitch += clamp((aim.pitch - mv.pitch) * k, -most, most);
    }
    this.stayOnMap(inp, go);
    this.move(dt, inp, go);
  }
  /** the match stands still, before it starts and after it ends: lets go of everything, comes to a halt and stays there */
  rest(dt) {
    this.letGo();
    if (this.toss > 0 || this.rel > 0) setAct(this.p.s, '');
    this.toss = this.rel = this.supT = 0;
    this.load = null;
    this.mv.advance(STILL, dt);
    this.mv.ev.length = 0;
    this.mv.show(this.p.s);
    this.p.s.ads = false;
  }
  get sk() {
    return SK[this.G.cfg.skill];
  }
  /** picks the enemy to deal with, or remembers where one was */
  perceive(eye) {
    const G = this.G,
      p = this.p,
      me = this.mv.pos,
      sk = this.sk;
    let best = null,
      bs = 1e9;
    for (const q of p.blindT > G.time ? [] : G.targets()) {
      if (!q.alive || !G.enemy(p, q)) continue;
      const c = chestOf(q.s),
        d = c.distanceTo(me),
        a = Math.abs(angDiff(this.mv.yaw, yawTo(me, c)));
      if (d > 70 || (a > 1.25 && d > 7 && this.tgt !== q && !(G.now() - q.spotT < 700 && d < 30))) continue;
      if (!G.inSight(eye, c) && !G.inSight(eye, headOf(q.s))) continue;
      const s = d * (this.tgt === q ? 0.65 : 1) * (1 + a * 0.3) * (q.gadget ? 1.6 : 1);
      if (s < bs) {
        bs = s;
        best = q;
      }
    }
    if (best && best !== this.tgt) {
      this.seen = 0;
      const e = sk.err * (1 + rnd(0.6));
      this.ex = rnd(-1, 1) * e;
      this.ey = rnd(-0.5, 0.7) * e;
      this.aimHead = Math.random() < sk.head;
      if (!best.gadget) G.tell(p, best);
    } else if (!best && this.tgt) {
      this.remember(this.tgt);
      if (!this.hide) this.path = null;
    }
    this.tgt = best;
    const q = best || G.lastHitter(p, 1);
    if (q) return this.remember(q);
    for (const q of p.traits.mark || p.traits.sense ? G.players.values() : []) {
      if (!q.alive || !G.enemy(p, q)) continue;
      if (p.traits.mark && tagged(G, p, q)) return this.remember(q);
      // it knows that somebody aims at it, but not from where
      if (p.traits.sense && !this.mem && aimsAt(G, q, p)) return (this.mem = { p: this.around(q.s.p, VAGUE['']), t: G.time });
    }
  }
  /** somebody of the own side has marked an enemy or a place */
  told(at, foe) {
    if (foe) this.mem = { p: at.clone(), t: this.G.time };
    else this.call = { p: at.clone(), till: this.G.time + 12 };
    this.path = null;
  }
  remember(q) {
    this.mem = { p: q.s.p.clone(), t: this.G.time };
  }
  route(to) {
    this.path = this.G.nav.path(this.mv.pos, to);
    this.pi = 1;
  }
  /** a place within r metres of p */
  around(p, r) {
    const a = rnd(6.283),
      k = rnd(0.2, 1) * r;
    return p.clone().add(V(Math.cos(a) * k, 0, Math.sin(a) * k));
  }
  somewhere() {
    const n = pick(this.G.nav.good);
    return V(n.x, n.y, n.z);
  }
  /** follows the path to the current goal; returns the next node */
  travel(inp, go) {
    const mv = this.mv,
      me = mv.pos;
    if (!this.hide && (!this.path || this.pi >= this.path.length || this.repath <= 0)) {
      this.route(this.goal());
      this.repath = rnd(2.5, 5);
    }
    let node = this.path?.[this.pi];
    while (node && Math.hypot(node.x - me.x, node.z - me.z) < 0.62 && Math.abs(node.y - me.y) < 1.1) node = this.path[++this.pi];
    if (!node) return null;
    if (!this.hide && this.hot(node) && !this.hot(me)) return null; // waits, or finds another way, see unstick()
    const dx = node.x - me.x,
      dz = node.z - me.z,
      L = Math.hypot(dx, dz) || 1,
      steer = mv.launched ? 0.1 : 1;
    go.x = (dx / L) * steer;
    go.z = (dz / L) * steer;
    if (mv.grounded) inp.jump = node.k === 2 && ((L < 2.6 && node.y > me.y + 0.5) || (L > 1.5 && L < 3.4));
    else inp.jump = mv.jumps < 2 && node.y > me.y + 0.3 && mv.vel.y < 0.5 && !mv.launched;
    return node;
  }
  /** no progress: hop, then try another way */
  unstick(dt, inp, T) {
    if (this.mv.pos.distanceTo(this.last) >= 0.35) {
      this.stuck = 0;
      this.last.copy(this.mv.pos);
      return;
    }
    this.stuck += dt;
    if (this.stuck <= 0.7 || T || this.hide) return;
    inp.jump = true;
    if (this.stuck <= 1.6) return;
    this.stuck = 0;
    this.route(this.somewhere());
    this.repath = 3;
  }
  /** an enemy in view: keep the distance the weapon likes, aim, shoot, use abilities */
  fight(dt, T, eye, inp, go, node) {
    const mv = this.mv,
      me = mv.pos,
      sk = this.sk,
      w = WEAPONS[this.w],
      c = this.aimHead ? headOf(T.s) : chestOf(T.s),
      d = c.distanceTo(eye);
    this.seen += dt;
    if (this.toss <= 0) this.spot = null;
    if (this.spot)
      c.copy(this.spot); // the laser pointer is out
    else if (w.mode === 'launch') {
      c.copy(T.s.p).addScaledVector(T.s.v, d / w.speed);
      c.y += 0.4;
    }
    const fx = (c.x - me.x) / d,
      fz = (c.z - me.z) / d;
    const blade = w.mode === 'blade';
    if (!this.hide) this.dance(inp, go, fx, fz, blade ? +(d > w.bot[0]) : clamp((d - w.bot[0]) / 5, -1, 1), blade ? null : node);
    if (blade) inp.sprint = d > 5 && mv.grounded;
    inp.crouch = this.crouchT > 0;
    const aim = this.aimAt(dt, T, c, eye, d, fx, fz),
      off = Math.hypot(angDiff(mv.yaw, aim.yaw), mv.pitch - aim.pitch) / DEG;
    if (this.toss > 0) return aim; // one hand is busy
    // whoever has the sight up sooner shoots sooner
    const react = sk.react - (this.sight ? w.ads * (1 - this.p.traits.ads) : 0);
    if (this.charge || (this.seen > react && off < (blade ? 40 : Math.max(2.2, 22 / d)))) this.attack(dt, d, eye);
    if (d < 3.4 && !blade && this.slap < 0 && this.seen > sk.react) this.punch(T, fx, fz);
    if (this.wait < 0 && this.toss <= 0) this.useStreak(T, d, fx, fz);
    return aim;
  }
  /** the sight comes up for somebody far away and stays there for a while, also when they are gone behind a corner for a moment */
  sights(T, eye) {
    const w = WEAPONS[this.w],
      from = sightFrom(w);
    if (this.toss > 0 || w.mode === 'blade') return (this.sight = false);
    const d = T ? chestOf(T.s).distanceTo(eye) : 0,
      want = T ? d > (this.sight ? from * 0.75 : from) : false;
    if (want === this.sight || this.sightT > 0) return this.sight;
    this.sightT = want ? w.ads + SIGHT.up : SIGHT.down;
    return (this.sight = want);
  }
  /** footwork in a fight: closer or away (ap), sideways, now and then a jump; never over an edge */
  dance(inp, go, fx, fz, ap, node) {
    const mv = this.mv,
      me = mv.pos,
      sk = this.sk;
    if (this.strT <= 0) {
      this.strT = rnd(0.35, 1.1);
      this.strafe = Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.15) this.crouchT = 0.5;
    }
    let sx = fx * ap - fz * this.strafe * sk.str,
      sz = fz * ap + fx * this.strafe * sk.str;
    if (ap > 0.6 && node) {
      sx = go.x + sx * 0.5;
      sz = go.z + sz * 0.5;
    }
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl;
    sz /= sl;
    const look = 1.2 + Math.hypot(mv.vel.x, mv.vel.z) * 0.12,
      ground = this.floor(sx * look, sz * look, 3.5);
    if (mv.grounded && (!ground || this.G.world.col.ray(V(me.x, me.y + 0.6, me.z), V(sx, 0, sz), 0.8))) {
      this.strafe *= -1;
      this.strT = 0.5;
      if (!ground) {
        sx = -sx;
        sz = -sz;
      }
    }
    go.x = sx;
    go.z = sz;
    if (this.hop < 0 && mv.grounded && this.floor(sx * 4, sz * 4, 4) && this.floor(sx * 2.5, sz * 2.5, 4)) {
      this.hop = rnd(1.6, 5) / sk.str;
      inp.jump = true;
    }
  }
  /** where to look: at c, off by an error that settles and grows with sideways speed */
  aimAt(dt, T, c, eye, d, fx, fz) {
    const sk = this.sk,
      vt = T.s.v.clone().sub(this.mv.vel),
      lat = Math.abs(vt.x * fz - vt.z * fx) / Math.max(d, 3),
      n = sk.err * 0.3 + (lat * 3.2) / sk.settle + (T.s.grounded ? 0 : 0.5);
    this.gx = damp(this.gx, rnd(-1, 1) * n * 5, 5, dt);
    this.gy = damp(this.gy, rnd(-1, 1) * n * 3, 5, dt);
    this.ex = damp(this.ex, 0, sk.settle, dt);
    this.ey = damp(this.ey, 0, sk.settle, dt);
    return { yaw: yawTo(eye, c) + (this.ex + this.gx) * DEG, pitch: pitchTo(eye, c) + (this.ey + this.gy) * DEG };
  }
  punch(T, fx, fz) {
    const G = this.G,
      id = this.p.id,
      { dmg, base } = ABILITIES.melee,
      charged = !(this.slapC > G.time);
    this.slap = 1.4 + (2 - G.cfg.skill) * 0.8;
    G.emit({ k: 'slap', id });
    if (charged) this.slapC = G.time + 10;
    G.handle(id, { k: 'hit', t: T.id, d: charged ? dmg : base, c: 0, w: 'melee', q: [fx, 0.35, fz], ...G.style(this.p) });
    if (charged) G.pushPlayer(T, V(fx * 11, 5, fz * 11));
  }
  /** uses one of the streaks it has earned, if this is a good moment for it; T is missing while nobody is in view */
  useStreak(T, d, fx, fz) {
    const u = this.p.got.find(u => u && this.wants(u, T, d));
    if (!u) return;
    const G = this.G,
      p = this.p;
    this.wait = rnd(3, 8);
    if (u === 'slam') {
      this.supT = STREAKS.slam.dur / 2;
      this.tie('super');
      this.mv.impulse(V(fx * 4, 9, fz * 4));
      return G.castStreak(p, u);
    }
    if (u === 'drive') {
      this.tie('boost');
      return G.castStreak(p, u);
    }
    const at = this.placeFor(u, T);
    this.spot = u === 'strike' ? at : null;
    this.throws(() => {
      if (u === 'ammo') {
        for (const w in this.ammo) this.ammo[w] = WEAPONS[w].mag;
        this.res = 8;
        this.t1 = this.t2 = 0;
      }
      G.castStreak(p, u, at, this.mv.yaw);
      if (u === 'strike') G.strike(p, at);
    }, u);
  }
  wants(u, T, d) {
    if (this.G.airspace(this.p, u)) return false;
    if (u === 'uav' || u === 'jam') return !T; // nobody looks at a phone in a fight
    if (u === 'ammo') return this.res < 3 && (!T || d > 12);
    if (u === 'drive') return T && d < 26;
    if (u === 'slam') return T && d < 6.5 && this.mv.grounded;
    if (u === 'strike') return T && d > 10 && this.seen > 0.6;
    if (u === 'sentry') return (!T || d > 8) && this.mv.grounded && !!this.placeFor(u);
    if (u === 'crate') return !T && this.mv.grounded && !!this.placeFor(u);
    return true;
  }
  /** where to throw it; null for a streak without a place */
  placeFor(u, T) {
    const me = this.mv.pos,
      G = this.G;
    if (u === 'strike') return (G.skySpot(T.s.p) || T.s.p).clone();
    if (u === 'drone') return me.clone().add(V(0, 1.1, 0));
    if (u !== 'sentry' && u !== 'crate') return null;
    const at = G.standAt(me, this.mv.yaw);
    return at && (u === 'sentry' ? at : G.skySpot(at));
  }
  /** nobody in view: look along the path, or to where somebody just was */
  roam(dt, inp) {
    const G = this.G,
      mv = this.mv,
      me = mv.pos,
      path = this.path,
      fresh = this.mem && G.time - this.mem.t < 2.5 && path?.length < 40,
      at = fresh ? this.mem.p : path?.[Math.min(this.pi + 3, path.length - 1)];
    this.letGo();
    if (this.wait < 0 && this.rel <= 0 && this.toss <= 0) this.useStreak();
    inp.sprint = !fresh && mv.grounded && (!this.putting || this.p.traits.run);
    if (inp.sprint && path?.length - this.pi > 7 && Math.random() < dt * 0.22) this.crouchT = 0.7;
    inp.crouch = inp.crouchEdge = this.crouchT > 0 && mv.grounded;
    if (!at || Math.hypot(at.x - me.x, at.z - me.z) < 0.5) return null;
    return { yaw: yawTo(me, at), pitch: clamp(pitchTo(me, at), -0.4, 0.4) * 0.7 };
  }
  /** a Shockwave under way */
  slam(dt) {
    if (this.supT <= 0) return;
    this.supT -= dt;
    if (this.supT < 0.3) this.mv.vel.y = -26;
    if (this.supT > 0) return;
    const G = this.G,
      id = this.p.id,
      at = this.mv.pos.clone().add(V(0, 0.2, 0));
    G.emit({ k: 'boom', id, ty: 's', n: -1, p: at.toArray() });
    G.area(this.p, at, BLAST.s);
  }
  /** as long as a player takes, and with the same movements */
  reload(dt, T) {
    const w = WEAPONS[this.w],
      left = this.ammo[this.w],
      step = () => {
        const name = this.steps.shift();
        this.stepT = clipTime(this.w, name);
        setAct(this.p.s, name);
      };
    if (this.rel > 0) {
      this.rel -= dt;
      if (this.rel <= 0) {
        this.ammo[this.w] = Math.min(w.mag, left + this.fill);
        setAct(this.p.s, '');
      } else if ((this.stepT -= dt) <= 0 && this.steps.length) step();
    } else if (w.mode !== 'blade' && (left <= 0 ? this.w !== HEAVY : !T && left < w.mag * 0.6)) {
      this.fill = w.shell ? Math.min(SHELLS, w.mag - left) : w.mag;
      this.steps = reloadSteps(this.w, left, this.fill);
      this.rel = reloadTime(this.w, left, this.fill);
      step();
    }
  }
  /** a plate goes in as soon as nobody is in view and the magazine is not empty; whoever comes breaks it off */
  plating(T) {
    const { p, G } = this;
    if (this.toss <= 0) this.putting = false;
    if (T) {
      this.lone = PLATING[G.cfg.skill];
      if (!this.putting) return;
      this.putting = false;
      this.toss = this.cd = 0;
      this.load = null;
      return setAct(p.s, '');
    }
    if (this.lone > 0 || this.toss > 0 || this.rel > 0 || this.kneel || !lacks(p) || this.ammo[this.w] <= 0) return;
    this.throws(() => G.putIn(p), 'plate', p.traits.pace);
    this.putting = true;
  }
  /** knocked or stepped over an edge: steer back to where there was ground, with the second jump if it is left */
  stayOnMap(inp, go) {
    const mv = this.mv,
      me = mv.pos;
    if (mv.grounded) {
      this.safe.copy(me);
      return;
    }
    if (mv.launched || this.floor(0, 0, 9) || this.floor(mv.vel.x * 0.5, mv.vel.z * 0.5, 9)) return;
    const bx = this.safe.x - me.x,
      bz = this.safe.z - me.z,
      L = Math.hypot(bx, bz) || 1;
    go.x = bx / L;
    go.z = bz / L;
    inp.sprint = false;
    if (mv.vel.y < -2) inp.jump = true;
  }
  move(dt, inp, go) {
    const { G, p, mv } = this,
      me = mv.pos,
      sn = Math.sin(mv.yaw),
      cs = Math.cos(mv.yaw);
    inp.x = go.x * cs - go.z * sn;
    inp.z = go.x * sn + go.z * cs;
    inp.sprint &&= inp.z <= -0.5;
    mv.speedMul = WEAPONS[this.w].move * (p.driveT > G.time ? STREAKS.drive.speed : 1) * (roleOf(p).speed || 1) * G.haste(p, this.w);
    const moved = mv.advance(inp, dt);
    mv.ev.length = 0;
    const pad = mv.launch(G.world.map.pads);
    if (pad) G.sound.play('pad', { pos: pad.a, vol: 0.2, quiet: 25 });
    mv.show(p.s);
    p.s.ads = inp.ads;
    p.s.weapon = this.w;
    if (moved) for (const k of G.picks.values()) if (Math.hypot(me.x - k.p.x, me.z - k.p.z) < 1.2 && Math.abs(me.y - k.p.y) < 1.5) G.take(p, k.i);
  }
  /** ground below a point next to the bot */
  floor(dx, dz, depth) {
    const me = this.mv.pos;
    return this.G.world.col.ray(V(me.x + dx, me.y + 0.5, me.z + dz), V(0, -1, 0), depth);
  }
  choose() {
    if (this.G.gunGame || this.toss > 0) return;
    const d = this.tgt ? this.tgt.s.p.distanceTo(this.mv.pos) : 15,
      { pri, spe: S } = this.p.kit;
    let w = pri;
    // empty in front of somebody's nose: the blade is faster than a magazine
    if (this.tgt && d < (this.w === 'knife' ? 7 : 4.5) && this.ammo[w] <= 0 && this.cd < 0.1) {
      if (this.w === 'knife') return;
      this.w = 'knife';
      this.rel = 0;
      this.letGo();
      this.cd = 0.35 * this.p.traits.raise;
      setAct(this.p.s, '');
      return;
    }
    const may = id => !WEAPONS[id].shot || (!!this.tgt && this.keen()); // what flies is for the odd fight, not for every one
    if (this.heavy > 0 && this.tgt && d > 6 && may(HEAVY)) w = HEAVY;
    else if (PRIMARY.includes(S)) {
      // two primary weapons: the one for this distance, or the other one while that is empty
      const off = id => Math.abs(WEAPONS[id].bot[0] - d) + (this.ammo[id] > 0 ? 0 : 99) - (id === this.w ? 4 : 0);
      if (off(S) < off(pri)) w = S;
    } else if (S && this.res > 0 && this.ammo[S] > 0) {
      const [from, to] = WEAPONS[S].botUse;
      if (d > from && d < to && may(S)) w = S;
    }
    if (w !== this.w && this.rel <= 0 && this.cd < 0.1) {
      this.w = w;
      this.cd = 0.5 * this.p.traits.raise;
      this.letGo();
    }
  }
  /** the knife: swings in reach, the slow stab for a back that is turned */
  stab(d) {
    const { G, p, tgt: T } = this,
      w = WEAPONS.knife;
    if (!T || d > w.r0 * 0.95) return;
    const heavy = G.cut(p, T, true).back && Math.random() < 0.6,
      hit = G.cut(p, T, heavy);
    this.side = heavy ? 3 : this.side === 1 ? 2 : 1;
    this.cd = (heavy ? w.stab.every : 60 / w.rpm) * this.sk.fire + w.bot[1];
    G.emit({ k: 'slap', id: p.id, s: this.side });
    G.handle(p.id, { k: 'hit', t: T.id, d: hit.d, c: hit.back ? 1 : 0, w: 'knife', q: dirFrom(this.mv.yaw, 0).toArray(), ...G.style(p) });
  }
  /** takes the finger off: a weapon that is charging and the rest of a burst are given up */
  letGo() {
    if (this.charge) this.hum?.stop();
    this.charge = this.burst = 0;
  }
  /** the way a shot that flies really takes: dir, but at a spot beside or short of the target */
  lob(dir, d, w) {
    return dir
      .clone()
      .multiplyScalar(d)
      .add(this.miss(d / w.speed, this.tgt?.s.v || V(), BLAST[w.shot]))
      .normalize();
  }
  attack(dt, d, eye) {
    if (this.cd > 0 || this.rel > 0 || this.ammo[this.w] <= 0 || (this.w === HEAVY && this.heavy <= 0)) return;
    const G = this.G,
      sk = this.sk,
      w = WEAPONS[this.w],
      dir = dirFrom(this.mv.yaw, this.mv.pitch);
    if (w.mode === 'blade') return this.stab(d);
    if (d > w.r1 * 1.25) return this.letGo();
    if (w.mode === 'charge') {
      // once the trigger is down it stays down, as with a player: aim that slips for a moment does not start over
      if (!this.charge) this.hum = G.sound.play('charge', { pos: eye, vol: 0.3, quiet: 30 });
      this.charge += dt;
      if (this.charge < w.charge) return;
      this.charge = 0;
    }
    if (w.mode === 'launch') {
      if (d < 5) return;
      const v = this.lob(dir, d, w).multiplyScalar(w.speed);
      v.y += (BLAST[w.shot].gravity * d) / w.speed / 2; // aim above the target by the drop
      G.launch(this.p, w.shot, eye.clone().addScaledVector(dir, 0.6), v);
      this.cd = 2.4;
      this.spent();
      if (w.slot === 2) this.heavy--;
      else {
        this.ammo[this.w]--;
        this.res--;
      }
      return;
    }
    this.ammo[this.w]--;
    if (w.slot === 1 && this.ammo[this.w] % Math.max(2, Math.round(w.mag / 2.4)) === 0) this.res--;
    const r = G.shoot(this.p, eye, dir, this.w, {
      spread: w.aimOnly && !this.p.s.ads ? w.spread : w.bolt ? 0.1 : 0.35,
      cone: w.cone || 0,
      magnet: w.magnet * 0.4
    });
    G.sendShot(this.p, this.w, r);
    if (w.mode === 'burst') {
      this.burst++;
      if (this.burst < w.burst) this.cd = 60 / w.burstRpm;
      else {
        this.burst = 0;
        this.cd = (60 / w.rpm) * sk.fire;
      }
    } else this.cd = (60 / w.rpm) * sk.fire + w.bot[1];
    if ((w.mode === 'auto' || w.mode === 'beam') && Math.random() < 0.07) this.cd += 0.25;
    if (w.bolt) {
      this.ex += rnd(-1, 1) * sk.err;
      this.ey += sk.err * 0.5;
    }
  }
}
Object.assign(Bot.prototype, BotArm);
