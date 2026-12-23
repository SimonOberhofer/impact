import { V, clamp, rnd, pick, angDiff, damp, dirFrom } from './util.js';
import { Mover } from './physics.js';
import { WEAPONS, WEAPON_IDS, HEAVY, BLAST, ULTS } from './weapons/data.js';
import { headOf, chestOf } from './game/player.js';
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
/** distances at which a bot reaches for its special weapon */
const SPECIAL_RANGE = { r870: [0, 8], fusion: [4, 17], awm: [24, 99], m79: [9, 20], beam: [4, 24] };

export class Bot {
  constructor(G, p) {
    this.G = G;
    this.p = p;
    this.mv = new Mover(G.world.col);
    this.acc = 0;
    this.reset();
  }
  /** a new match starts with an empty ultimate, like for everybody else */
  reset() {
    this.sup = rnd(80, 150);
  }
  spawn(pos, yaw) {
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
      w: this.p.pri,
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
      nade: rnd(6, 16),
      slap: 0,
      supT: 0,
      stuck: 0,
      charge: 0,
      hop: rnd(3),
      crouchT: 0,
      aimHead: false,
      last: V().copy(pos)
    });
  }
  got(y) {
    if (y === 'heavy') {
      this.heavy = 2;
    } else this.res = Math.min(8, this.res + 3);
    this.path = null;
  }
  goal() {
    const G = this.G,
      p = this.p,
      me = this.mv.pos;
    let best = null,
      bs = -1;
    const c = (pos, s) => {
      s /= 8 + pos.distanceTo(me);
      if (s > bs) {
        bs = s;
        best = pos;
      }
    };
    for (const k of G.picks.values()) c(k.p, k.y === 'heavy' ? 60 : this.res < 3 ? 14 : 4);
    // look where somebody was last seen, but do not wait around once there
    if (this.mem && (G.time - this.mem.t > 7 || this.mem.p.distanceTo(me) < 1.8)) this.mem = null;
    if (this.mem) c(this.mem.p, 40);
    for (const q of G.players.values()) if (q.alive && G.enemy(p, q)) c(q.s.p, G.time - (q.lastKill || -99) < 5 ? 26 : 16);
    if (Math.random() < 0.25 || !best) {
      const n = pick(G.nav.good);
      best = V(n.x, n.y, n.z);
    }
    return best;
  }
  update(dt) {
    const G = this.G,
      p = this.p,
      mv = this.mv,
      sk = SK[G.cfg.skill],
      me = mv.pos,
      eye = V(me.x, me.y + mv.eye, me.z);
    this.think -= dt;
    this.cd -= dt;
    this.nade -= dt;
    this.slap -= dt;
    this.sup -= dt;
    this.strT -= dt;
    this.repath -= dt;
    this.hop -= dt;
    this.crouchT -= dt;
    if (this.think <= 0) {
      // perception
      this.think = 0.12 + rnd(0.06);
      let best = null,
        bs = 1e9;
      for (const q of G.players.values()) {
        if (!q.alive || !G.enemy(p, q)) continue;
        const c = chestOf(q.s),
          d = c.distanceTo(me),
          a = Math.abs(angDiff(mv.yaw, Math.atan2(-(c.x - me.x), -(c.z - me.z))));
        if (d > 70 || (a > 1.25 && d > 7 && this.tgt !== q && !(G.now() - q.spotT < 700 && d < 30))) continue;
        if (!G.world.col.los(eye, c) && !G.world.col.los(eye, headOf(q.s))) continue;
        const s = d * (this.tgt === q ? 0.65 : 1) * (1 + a * 0.3);
        if (s < bs) {
          bs = s;
          best = q;
        }
      }
      if (best !== this.tgt) {
        if (best) {
          this.seen = 0;
          const e = sk.err * (1 + rnd(0.6));
          this.ex = rnd(-1, 1) * e;
          this.ey = rnd(-0.5, 0.7) * e;
          this.aimHead = Math.random() < sk.head;
        } else if (this.tgt) {
          this.mem = { p: this.tgt.s.p.clone(), t: G.time };
          this.path = null;
        }
        this.tgt = best;
      }
      if (best) this.mem = { p: best.s.p.clone(), t: G.time };
      else if (p.dmgBy.size) {
        let l = null;
        for (const [id, e] of p.dmgBy) if (G.time - e.t < 1 && (!l || e.t > l.t)) l = { id, t: e.t };
        const q = l && G.players.get(l.id);
        if (q) this.mem = { p: q.s.p.clone(), t: G.time };
      }
      this.choose();
    }
    const T = this.tgt?.alive ? this.tgt : null,
      inp = { x: 0, z: 0, jump: false, sprint: false, crouch: false, ads: false };
    let wx = 0,
      wz = 0;
    const w = WEAPONS[this.w];
    // travel
    if (!this.path || this.pi >= this.path.length || this.repath <= 0) {
      const g = this.goal();
      if (g) {
        this.path = G.nav.path(me, g);
        this.pi = 1;
      }
      this.repath = rnd(2.5, 5);
    }
    let node = this.path?.[this.pi];
    while (node && Math.hypot(node.x - me.x, node.z - me.z) < 0.62 && Math.abs(node.y - me.y) < 1.1) node = this.path[++this.pi];
    if (node) {
      const dx = node.x - me.x,
        dz = node.z - me.z,
        L = Math.hypot(dx, dz) || 1;
      wx = dx / L;
      wz = dz / L;
      if ((node.k === 2 && mv.grounded && L < 2.6 && node.y > me.y + 0.5) || (node.k === 2 && mv.grounded && L > 1.5 && L < 3.4)) inp.jump = true;
      if (!mv.grounded && mv.jumps < 2 && node.y > me.y + 0.3 && mv.vel.y < 0.5 && !mv.launched) inp.jump = true;
      if (mv.launched) {
        wx *= 0.1;
        wz *= 0.1;
      }
    }
    if (me.distanceTo(this.last) < 0.35) this.stuck += dt;
    else {
      this.stuck = 0;
      this.last.copy(me);
    }
    if (this.stuck > 0.7 && !T) {
      inp.jump = true;
      if (this.stuck > 1.6) {
        this.path = null;
        this.stuck = 0;
        this.repath = 0;
        const n = pick(G.nav.good);
        this.path = G.nav.path(me, V(n.x, n.y, n.z));
        this.pi = 1;
        this.repath = 3;
      }
    }
    let yaw,
      pit = 0;
    if (T) {
      const c = this.aimHead ? headOf(T.s) : chestOf(T.s),
        d = c.distanceTo(eye);
      this.seen += dt;
      if (w.mode === 'launch') {
        const lead = d / w.speed;
        c.copy(T.s.p).addScaledVector(T.s.v, lead);
        c.y += 0.4;
      }
      const want = w.bot[0];
      if (this.strT <= 0) {
        this.strT = rnd(0.35, 1.1);
        this.strafe = Math.random() < 0.5 ? -1 : 1;
        if (Math.random() < 0.15) this.crouchT = 0.5;
      }
      const fx = (c.x - me.x) / d,
        fz = (c.z - me.z) / d,
        ap = clamp((d - want) / 5, -1, 1);
      let sx = fx * ap - fz * this.strafe * sk.str,
        sz = fz * ap + fx * this.strafe * sk.str;
      if (ap > 0.6 && node) {
        sx = wx + sx * 0.5;
        sz = wz + sz * 0.5;
      }
      const sl = Math.hypot(sx, sz) || 1;
      sx /= sl;
      sz /= sl;
      const look = 1.2 + Math.hypot(mv.vel.x, mv.vel.z) * 0.12,
        g = this.floor(sx * look, sz * look, 3.5);
      if (mv.grounded && (!g || G.world.col.ray(V(me.x, me.y + 0.6, me.z), V(sx, 0, sz), 0.8))) {
        this.strafe *= -1;
        this.strT = 0.5;
        if (!g) {
          sx = -sx;
          sz = -sz;
        }
      }
      wx = sx;
      wz = sz;
      if (this.hop < 0 && mv.grounded && this.floor(wx * 4, wz * 4, 4) && this.floor(wx * 2.5, wz * 2.5, 4)) {
        this.hop = rnd(1.6, 5) / sk.str;
        inp.jump = true;
      }
      inp.crouch = this.crouchT > 0;
      inp.ads = d > 9 && !w.pump;
      yaw = Math.atan2(-(c.x - eye.x), -(c.z - eye.z));
      pit = Math.atan2(c.y - eye.y, Math.hypot(c.x - eye.x, c.z - eye.z));
      const vt = T.s.v.clone().sub(mv.vel),
        lat = Math.abs(vt.x * fz - vt.z * fx) / Math.max(d, 3),
        n = sk.err * 0.3 + (lat * 3.2) / sk.settle + (T.s.grounded ? 0 : 0.5);
      this.gx = damp(this.gx, rnd(-1, 1) * n * 5, 5, dt);
      this.gy = damp(this.gy, rnd(-1, 1) * n * 3, 5, dt);
      this.ex = damp(this.ex, 0, sk.settle, dt);
      this.ey = damp(this.ey, 0, sk.settle, dt);
      const D = Math.PI / 180;
      yaw += (this.ex + this.gx) * D;
      pit += (this.ey + this.gy) * D;
      const err = Math.hypot(angDiff(mv.yaw, yaw), mv.pitch - pit) / D;
      if (this.seen > sk.react && err < Math.max(2.2, 22 / d)) this.attack(dt, d, sk, eye, T);
      else this.charge = 0;
      if (d < 3.4 && this.slap < 0 && this.seen > sk.react) {
        this.slap = 1.4 + (2 - G.cfg.skill) * 0.8;
        const c2 = this.slapC > G.time;
        G.emit({ k: 'slap', id: p.id }, null);
        const ch = !c2;
        if (ch) this.slapC = G.time + 10;
        G.handle(p.id, { k: 'hit', t: T.id, d: ch ? 110 : 70, c: 0, w: 'melee', q: [fx, 0.35, fz] });
        if (ch) G.pushPlayer?.(T, V(fx * 11, 5, fz * 11));
      }
      if (this.nade < 0 && d > 7 && d < 26 && this.seen > 0.5) {
        this.nade = rnd(20, 34);
        const t = T.s.p.clone().addScaledVector(T.s.v, 0.5).sub(eye),
          h = Math.hypot(t.x, t.z),
          tm = h / 17;
        G.launch(p, 'g', eye.clone().add(V(0, 0.1, 0)), V(t.x / tm, t.y / tm + 8.5 * tm, t.z / tm));
        G.sound.play('throw', { pos: eye });
        this.cd = 0.4;
      }
      if (this.sup < 0 && p.ult === 'drive' && d < 26) {
        this.sup = rnd(130, 170);
        G.castUlt(p, 'drive');
      }
      if (this.sup < 0 && p.ult === 'strike' && d > 10 && this.seen > 0.6) {
        this.sup = rnd(140, 180);
        G.castUlt(p, 'strike', [T.s.p.x, T.s.p.y, T.s.p.z]);
        G.strike(p, T.s.p);
      }
      if (this.sup < 0 && p.ult === 'slam' && d < 6.5 && mv.grounded) {
        this.sup = rnd(140, 180);
        this.supT = 0.72;
        G.castUlt(p, 'slam');
        mv.impulse(V(fx * 4, 9, fz * 4));
      }
    } else {
      this.charge = 0;
      const s = this.mem && G.time - this.mem.t < 2.5 && this.path?.length < 40;
      const a = this.path?.[Math.min(this.pi + 3, this.path.length - 1)];
      const l = s ? this.mem.p : a;
      if (l) {
        yaw = Math.atan2(-(l.x - me.x), -(l.z - me.z));
        if (Math.hypot(l.x - me.x, l.z - me.z) < 0.5) yaw = undefined;
        else pit = clamp(Math.atan2(l.y - me.y, Math.hypot(l.x - me.x, l.z - me.z)), -0.4, 0.4) * 0.7;
      }
      inp.sprint = !s && mv.grounded;
      if (inp.sprint && this.path && this.path.length - this.pi > 7 && Math.random() < dt * 0.22) this.crouchT = 0.7;
      inp.crouch = this.crouchT > 0 && mv.grounded;
      if (inp.crouch) inp.crouchEdge = true;
    }
    if (this.supT > 0) {
      this.supT -= dt;
      if (this.supT < 0.3) mv.vel.y = -26;
      if (this.supT <= 0) {
        const at = me.clone().add(V(0, 0.2, 0));
        G.boomFx(at, 's', p.id);
        if (G.net.role === 'host') G.net.all({ k: 'boom', id: p.id, ty: 's', n: -1, p: [at.x, at.y, at.z] });
        G.area(p, at, BLAST.s);
      }
    }
    if (this.rel > 0) {
      this.rel -= dt;
      if (this.rel <= 0) this.ammo[this.w] = w.mag;
    } else if (this.ammo[this.w] <= 0 && this.w !== HEAVY) this.rel = w.shell ? 1.6 : w.reloadE;
    else if (!T && this.ammo[this.w] < w.mag * 0.6) this.rel = w.shell ? 1.2 : w.reload;
    if (yaw !== undefined) {
      const k = 1 - Math.exp(-sk.turn * dt),
        mt = sk.turn * 1.1 * dt;
      mv.yaw += clamp(angDiff(mv.yaw, yaw) * k, -mt, mt);
      mv.pitch += clamp((pit - mv.pitch) * k, -mt, mt);
    }
    // knocked or stepped over an edge: steer back to where there was ground, with the second jump if it is left
    if (mv.grounded) (this.safe ||= V()).copy(me);
    else if (this.safe && !mv.launched && !this.floor(0, 0, 9) && !this.floor(mv.vel.x * 0.5, mv.vel.z * 0.5, 9)) {
      const bx = this.safe.x - me.x,
        bz = this.safe.z - me.z,
        L = Math.hypot(bx, bz) || 1;
      wx = bx / L;
      wz = bz / L;
      inp.sprint = false;
      if (mv.vel.y < -2) inp.jump = true;
    }
    const sn = Math.sin(mv.yaw),
      cs = Math.cos(mv.yaw);
    inp.x = wx * cs - wz * sn;
    inp.z = wx * sn + wz * cs;
    if (inp.sprint && inp.z > -0.5) inp.sprint = false;
    mv.speedMul = w.move * (p.driveT > G.time ? ULTS.drive.speed : 1);
    this.acc += dt;
    let first = true;
    while (this.acc > 1 / 120) {
      this.acc -= 1 / 120;
      mv.step(first ? inp : { ...inp, jump: false, crouchEdge: false }, 1 / 120);
      first = false;
    }
    mv.ev.length = 0;
    for (const q of G.world.map.pads)
      if (!mv.launched && Math.hypot(me.x - q.a.x, me.z - q.a.z) < q.r && Math.abs(me.y - q.a.y) < 0.5) {
        mv.vel.copy(q.v);
        mv.pos.y += 0.15;
        mv.grounded = false;
        mv.launched = 1;
        mv.jumps = 1;
        G.sound.play('pad', { pos: q.a, vol: 0.7 });
      }
    const s = p.s;
    s.p.copy(me);
    s.v.copy(mv.vel);
    s.yaw = mv.yaw;
    s.pitch = mv.pitch;
    s.grounded = mv.grounded;
    s.crouch = mv.crouch;
    s.sliding = mv.sliding;
    s.sprint = mv.sprinting;
    s.ads = inp.ads;
    s.weapon = this.w;
    if (!first) for (const k of G.picks.values()) if (Math.hypot(me.x - k.p.x, me.z - k.p.z) < 1.2 && Math.abs(me.y - k.p.y) < 1.5) G.take(p, k.i);
  }
  /** ground below a point next to the bot */
  floor(dx, dz, depth) {
    const me = this.mv.pos;
    return this.G.world.col.ray(V(me.x + dx, me.y + 0.5, me.z + dz), V(0, -1, 0), depth);
  }
  choose() {
    const d = this.tgt ? this.tgt.s.p.distanceTo(this.mv.pos) : 15;
    let w = this.p.pri;
    const S = this.p.spe;
    if (this.heavy > 0 && this.tgt && d > 6) w = HEAVY;
    else if (this.res > 0 && this.ammo[S] > 0) {
      const [from, to] = SPECIAL_RANGE[S];
      if (d > from && d < to) w = S;
    }
    if (w !== this.w && this.rel <= 0 && this.cd < 0.1) {
      this.w = w;
      this.cd = 0.5;
      this.charge = 0;
    }
  }
  attack(dt, d, sk, eye, T) {
    if (this.cd > 0 || this.rel > 0 || this.ammo[this.w] <= 0 || (this.w === HEAVY && this.heavy <= 0)) return;
    const G = this.G,
      w = WEAPONS[this.w],
      dir = dirFrom(this.mv.yaw, this.mv.pitch);
    if (d > w.r1 * 1.25) return;
    if (w.mode === 'charge') {
      if (!this.charge) G.sound.play('charge', { pos: eye, vol: 0.6 });
      this.charge += dt;
      if (this.charge < w.charge) return;
      this.charge = 0;
    }
    if (w.mode === 'launch') {
      if (d < 5) return;
      const off = 0.02 + sk.err * 0.02, // nobody lobs perfectly
        v = dir
          .clone()
          .add(V(rnd(-off, off), rnd(-off, off), rnd(-off, off)))
          .multiplyScalar(w.speed);
      v.y += (BLAST[w.shot].gravity * d) / w.speed / 2; // aim above the target by the drop
      G.launch(this.p, w.shot, eye.clone().addScaledVector(dir, 0.6), v);
      this.cd = 2.4;
      if (w.slot === 2) this.heavy--;
      else {
        this.ammo[this.w]--;
        this.res--;
      }
      return;
    }
    this.ammo[this.w]--;
    if (w.slot === 1 && this.ammo[this.w] % (w.mode === 'beam' ? 25 : 2) === 0) this.res--;
    const r = G.shoot(this.p, eye, dir, this.w, { spread: w.bolt ? 0.1 : 0.35, cone: w.cone || 0, magnet: w.magnet * 0.4 });
    G.sendShot(this.p, this.w, r);
    if (w.mode === 'burst') {
      this.burst++;
      if (this.burst < 3) this.cd = 60 / w.burstRpm;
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
