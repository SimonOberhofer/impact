// Everything that is thrown or fired and flies. Whoever sent it off simulates it and reports the blast; what each of them does
// is written in BLAST.
import { V, rnd, times } from '../util.js';
import { BLAST, STREAKS, THROWS } from '../weapons/data.js';
import { BOOMS } from '../weapons/feel.js';
import { prop } from '../weapons/props.js';
import { surfaceOf } from '../theme.js';
import { chestOf, headOf, onBody, raySeg, r3 } from './player.js';
/** how each kind sounds when it goes off, by its type in BLAST: name, volume, speed */
const BANG = {
  g: ['frag'],
  sticky: ['frag', 0.95, 1.14],
  fire: ['molotov'],
  flash: ['flashbang'],
  smoke: ['smoke', 0.8],
  dagger: ['clang', 0.8],
  n: ['boom'],
  r: ['boom'],
  s: ['slam'],
  a: ['strike'],
  bomb: ['strike', 1.1, 0.8]
};
/** metres from the body in which a grenade can be caught, for whoever throws it back; the host is less strict because of the way there */
export const CATCH = { reach: 2.8, host: 5 };
/** metres from the middle of a body to where something sticks to it */
const SKIN = 0.2;
const UP = V(0, 1, 0),
  LOOKS = { n: 'shell', r: 'rocket', a: 'strike', ...Object.fromEntries(Object.entries(THROWS).map(([id, t]) => [t.ty, id])) };
/** the model of a projectile by its type */
export const projMesh = ty => prop(LOOKS[ty]);
/** how it turns on its way; v: where it flies, t: for how long */
export function tumble(m, ty, v, t) {
  const B = BLAST[ty];
  if (B.bounce || B.stick || B.leaves) return m.rotation.set(t * 9, t * 5, 0);
  if (v.lengthSq()) m.lookAt(m.position.clone().sub(v)); // the nose is -z
  if (B.lies) m.rotateX(-t * 21);
  else m.rotateZ(t * 9);
}

export const Projectiles = {
  /** own: simulated here, so this machine decides when it goes off. back: somebody has thrown it back */
  addProj(ty, id, n, p, v, own, back) {
    const m = projMesh(ty);
    m.position.copy(p);
    this.world.scene.add(m);
    this.projs.push({ ty, id, n, p: p.clone(), v: v.clone(), own, back, t: 0, fuse: -1, m, em: 0 });
  },
  rmProj(q) {
    this.world.scene.remove(q.m);
    this.projs = this.projs.filter(x => x !== q);
  },
  launch(p, ty, o, v, back) {
    const n = this.pid++,
      m = { k: 'proj', ty, n, p: r3(o), v: r3(v), ...(back && { bk: 1 }) };
    if (p.id !== this.myId) return this.emit({ ...m, id: p.id }); // a bot: the event creates the projectile
    this.addProj(ty, p.id, n, o, v, true, back);
    this.replay.note({ ...m, id: p.id });
    this.req(m);
  },
  /** eight shells out of the sky around a point, called by the local player or a bot */
  strike(p, at) {
    this.strikes.push({ p, at: at.clone(), t: STREAKS.strike.delay, n: STREAKS.strike.shells });
    if (p.id === this.myId) this.mark(at);
  },
  mark(at) {
    this.beacons.push({ at: at.clone(), t: 0 });
    this.sound.play('incoming', { pos: at, vol: 1, ref: 14, wet: 0.4 });
    this.sound.play('jet', { pos: at.clone().add(V(0, 25, 0)), vol: 1, ref: 30, wet: 0.4 });
  },
  stepStrikes(dt) {
    const U = STREAKS.strike;
    for (const s of this.strikes)
      if ((s.t -= dt) <= 0 && s.n > 0) {
        const first = s.n-- === U.shells,
          a = rnd(6.28),
          r = first ? 0 : U.spread * Math.sqrt(rnd(1)),
          from = s.at.clone().add(V(Math.cos(a) * r + 6, 42, Math.sin(a) * r + 4));
        this.launch(s.p, 'a', from, V(-6, -42, -4).normalize().multiplyScalar(58));
        s.t = rnd(0.1, 0.24);
      }
    this.strikes = this.strikes.filter(s => s.n > 0);
    for (const b of this.beacons) {
      b.t += dt;
      const k = b.t % 0.4 < 0.2 ? 1 : 0.35;
      this.fx.spawn({ p: b.at.clone().add(V(0, 15, 0)), d: UP, once: 1, fade: 0, r: 10 * k, g: k, b: 0.8 * k, s0: 0.03, s1: 0.03, len: 15, k: 1 });
      for (let i = 0, n = times(60 * dt) * 3; i < n; i++) {
        const a = b.t * 4 + (i * 6.283) / 3;
        this.fx.spawn({
          p: b.at.clone().add(V(Math.cos(a) * U.spread, 0.15, Math.sin(a) * U.spread)),
          life: 0.35,
          r: 4,
          g: 0.4,
          b: 0.3,
          s0: 0.07,
          s1: 0.01
        });
      }
    }
    this.beacons = this.beacons.filter(b => b.t < U.delay + 1.2);
  },
  stepProj(dt) {
    this.stepStrikes(dt);
    for (const q of [...this.projs]) {
      q.t += dt;
      const B = BLAST[q.ty],
        was = q.p.clone();
      let boom = q.stuck ? this.cling(q) : this.soar(q, B, dt);
      if (q.fuse >= 0) {
        q.fuse -= dt;
        if (q.fuse <= 0) boom = true;
      }
      if (q.t > (B.last || 5)) boom = true;
      if (q.p.y < -25) {
        this.rmProj(q);
        continue;
      }
      if (this.world.col.dip(was, q.p)) {
        this.plunge(q.p, 0.5);
        if (B.bounce) q.v.multiplyScalar(0.4);
      }
      q.m.position.copy(q.p);
      if (!q.stuck) tumble(q.m, q.ty, q.v, q.t);
      this.trail(q, dt);
      if (boom) {
        if (q.own) this.explode(this.players.get(q.id), q);
        else if (q.t > 5.5 || q.fuse < -0.6 || !B.fuse) this.rmProj(q);
      }
    }
  },
  /** one step through the air; true if it goes off right there */
  soar(q, B, dt) {
    q.v.y -= B.gravity * dt;
    const L = q.v.length() * dt;
    if (L < 1e-5) return false;
    const d = q.v.clone().normalize(),
      h = this.world.col.ray(q.p, d, L + 0.1),
      ow = this.players.get(q.id);
    let direct = null;
    for (const p of this.targets())
      if (p.alive && ow && this.enemy(ow, p)) {
        const c = raySeg(q.p, d, p.s.p.clone().add(V(0, 0.2, 0)), headOf(p.s, V()));
        if (c.dist < B.reach && c.t < L + 0.3 && (!h || c.t < h.dist)) direct = { p, at: c.p, t: c.t, dist: c.dist };
      }
    if (direct && B.bounce) {
      if (this.bump(q, d, B, direct)) return false;
    } else if (direct) {
      q.hit = direct.p;
      q.at = direct.at;
      if (!B.stick) {
        q.p.addScaledVector(d, Math.min(L, 0.2));
        return true;
      }
      // whoever threw it tells the others on whom it is, their picture may be a little behind
      if (q.own) this.tellStuck(q, direct, d);
      return false;
    }
    if (!h) {
      q.p.addScaledVector(q.v, dt);
      return false;
    }
    if (B.stick) {
      q.p.copy(h.point).addScaledVector(h.normal, 0.05);
      this.stick(q);
      return false;
    }
    if (!B.bounce) {
      q.p.copy(h.point).addScaledVector(h.normal, 0.15);
      return true;
    }
    q.p.copy(h.point).addScaledVector(h.normal, 0.11);
    const vn = q.v.dot(h.normal);
    q.v.addScaledVector(h.normal, -1.42 * vn).multiplyScalar(0.72);
    if (q.fuse < 0) q.fuse = B.fuse;
    if (Math.abs(vn) > 2) {
      this.sound.play(surfaceOf(this.world.theme, h.mat) === 'metal' ? 'bouncemetal' : 'bounce', { pos: q.p, vol: 0.9 });
      this.fx.sparks(q.p, h.normal, 4, [3, 2.6, 2], 3);
    }
    return false;
  },
  /** what bounces does so off a body as well, only softer, and its fuse burns from there; false if it is on its way out already */
  bump(q, d, { reach, fuse }, { at, t, dist }) {
    const to = q.p.clone().addScaledVector(d, Math.max(0, t - Math.sqrt(reach * reach - dist * dist))),
      out = to.clone().sub(at).normalize(),
      vn = q.v.dot(out);
    if (vn >= 0) return false;
    q.p.copy(to);
    q.v.addScaledVector(out, -1.25 * vn).multiplyScalar(0.6);
    if (q.fuse < 0) q.fuse = fuse;
    if (vn < -2) this.sound.play('bounce', { pos: q.p, vol: 0.7, rate: 0.8 });
    return true;
  },
  /** it holds on to a wall, or to somebody (`on`) at a place from their feet (`at`) */
  stick(q, on, at) {
    Object.assign(q, { stuck: true, on, at, yaw: on?.s.yaw, fuse: q.fuse < 0 ? BLAST[q.ty].fuse : q.fuse });
    q.v.set(0, 0, 0);
    if (on) q.p.copy(on.s.p).add(at);
    if (!on || on.id !== this.myId) this.sound.play('sticky', { pos: q.p, vol: 0.8 });
    else this.local.glued();
  },
  /** at: the middle of the body beside which it flew by in the direction d. It stays outside, on the side it came from */
  tellStuck(q, { p, at, t, dist }, d) {
    const skin = SKIN * (p.s.big || 1),
      out = q.p
        .clone()
        .addScaledVector(d, t - Math.sqrt(Math.max(0, skin * skin - dist * dist)))
        .sub(at)
        .setLength(skin),
      m = { k: 'stick', n: q.n, t: p.id, p: onBody(at.clone().add(out).sub(p.s.p).toArray()) },
      by = this.players.get(q.id);
    this.stick(q, p, V(...m.p));
    if (q.id === this.myId) this.req(m);
    else this.emit({ ...m, id: by.id }, this.myId);
  },
  /** goes along with whoever it is on and turns with them; whoever dies leaves it behind */
  cling(q) {
    if (q.on?.alive) {
      const { s, gadget } = q.on;
      if (!gadget && s.yaw !== q.yaw) {
        q.at.applyAxisAngle(UP, s.yaw - q.yaw);
        q.m.rotateOnWorldAxis(UP, s.yaw - q.yaw);
        q.yaw = s.yaw;
      }
      q.p.copy(s.p).add(q.at);
    } else if (q.on) q.on = q.hit = null;
    if (Math.floor(q.t * 7) !== Math.floor((q.t - 0.02) * 7)) this.fx.spawn({ p: q.p, life: 0.1, r: 8, g: 0.8, b: 0.5, s0: 0.12, s1: 0.03 });
    return false;
  },
  /** the nearest grenade that p could throw back now */
  catchable(p) {
    const at = chestOf(p.s);
    let best = null,
      least = CATCH.reach;
    for (const q of this.projs) {
      const by = this.players.get(q.id),
        d = Math.min(q.p.distanceTo(at), q.p.distanceTo(p.s.p));
      if (!BLAST[q.ty].back || !by || !this.enemy(p, by) || q.t < 0.12 || d >= least) continue;
      if (!this.world.col.los(at, q.p.clone().add(V(0, 0.15, 0)))) continue;
      least = d;
      best = q;
    }
    return best;
  },
  trail(q, dt) {
    q.em += dt;
    if (q.stuck) return;
    const rocket = q.ty === 'r' || q.ty === 'a',
      every = rocket ? 0.012 : 0.02;
    while (q.em > every) {
      q.em -= every;
      if (rocket) {
        const p = q.p.clone().addScaledVector(q.v, -0.008),
          v = V(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4));
        this.fx.spawn({ p, v, life: 0.8, r: 0.24, g: 0.24, b: 0.25, a: 0.32, s0: 0.08, s1: 0.42, k: 2 });
        this.fx.spawn({ p, life: 0.07, r: 6, g: 4, b: 1.8, s0: 0.13, s1: 0.02 });
        this.fx.fire(p, q.v.clone().multiplyScalar(0.12), rnd(0.1, 0.2), 0.13, 0.05, 0.03, 0);
      } else if (q.ty === 'fire') this.fx.fire(q.p, q.v.clone().multiplyScalar(0.25), rnd(0.2, 0.36), 0.1, 0.05, 0.03, 2);
      else this.fx.spawn({ p: q.p, life: 0.35, r: 0.2, g: 0.2, b: 0.21, a: 0.24, s0: 0.03, s1: 0.09, k: 2 });
    }
  },
  explode(p, q) {
    this.rmProj(q);
    if (!p) return;
    const m = { k: 'boom', ty: q.ty, n: q.n, p: r3(q.p) };
    this.boomFx(q.p, q.ty, p.id);
    if (p.id === this.myId) this.req(m);
    else if (this.net.role === 'host') this.net.all({ ...m, id: p.id });
    const B = BLAST[q.ty],
      more = { ...(q.back && { bk: 1 }), ...(q.on && q.hit && { on: 1 }) },
      n = B.r ? this.area(p, q.p, B, q.hit, more) : q.hit && B.direct ? this.pierce(p, q, B, more) : 0;
    if (n && q.ty !== 'a' && p.id === this.myId) this.local.hud.hits++;
  },
  /** what has no blast hits only the one it touches */
  pierce(p, q, { direct: d, cause: w }, more) {
    const v = q.hit,
      dir = q.v.clone().normalize(),
      c = !v.gadget && q.at.y > headOf(v.s, V()).y - 0.16 ? 1 : 0;
    const m = { k: 'hit', t: v.id, d, c, w, q: r3(dir), ...(!v.gadget && { p: onBody(q.at.clone().sub(v.s.p).toArray()) }), ...more };
    if (p.id === this.myId) {
      this.local.predict(v, d, !!c, q.at, dir);
      this.req(m);
    } else this.handle(p.id, m);
    return 1;
  },
  /** blast damage around c for everyone p may hurt, with a bonus for the one hit directly; returns how many others it reached */
  area(p, c, { r: R, dmg, direct = 0, cause: w }, hit, more) {
    const up = c.clone().add(V(0, 0.25, 0));
    let n = 0;
    for (const v of [...this.targets()]) {
      if (!v.alive || (v !== p && !this.enemy(p, v)) || (w === 'slam' && v === p)) continue;
      const t = chestOf(v.s),
        d = Math.max(0, Math.min(t.distanceTo(c), v.s.p.distanceTo(c)) - 0.4);
      if (d > R) continue;
      if (!this.world.col.los(up, t) && !this.world.col.los(up, headOf(v.s, V()))) continue;
      let k = 1 - 0.75 * Math.pow(d / R, 1.1);
      if (v === p) k *= 0.45;
      else n++;
      const dir = t.clone().sub(c).normalize(),
        total = dmg * k + (v === hit ? direct : 0),
        m = { k: 'hit', t: v.id, d: total, c: 0, w, q: r3(dir), ...more };
      if (p.id === this.myId) {
        if (v !== p) this.local.predict(v, total, false, t);
        this.req(m);
      } else this.handle(p.id, m);
    }
    return n;
  },
  boomLook(p, ty) {
    const R = BLAST[ty].r,
      look = BOOMS[ty],
      wet = this.world.col.depth(p) > 0,
      d = p.distanceTo(this.R.camera.position),
      [bang, vol = 1, rate = 1] = BANG[ty];
    // the bang takes its time over a distance
    this.sound.play(bang, { pos: p, vol, rate, ref: R || look ? 12 : 5, wet: 0.45 + 0.35 * this.local.roof, delay: Math.max(0, d - 8) / 340 });
    if (!look) return this.fx.sparks(p, UP, 8, [4, 3.4, 2.6], 4);
    if (wet) this.fx.splash(this.world.afloat(p), R ? 2.2 : 1);
    this.fx.explosion(p, look.size || R * (ty === 's' ? 0.9 : 0.8), look, wet);
    if (!R || wet || d > 22) return;
    // and what it threw up patters down again
    const ground = this.world.ground(p);
    this.sound.play('rubble', { pos: p, vol: 0.5, quiet: 24, ref: 6, wet: 0.2, delay: 0.4, vary: 0.12 });
    for (let i = 0; i < 2; i++)
      this.sound.play('on' + ground, {
        pos: p.clone().add(V(rnd(-3, 3), 0, rnd(-3, 3))),
        vol: rnd(0.15, 0.32),
        rate: rnd(0.7, 1.1),
        quiet: 24,
        wet: 0.2,
        delay: rnd(0.45, 1.2)
      });
  },
  boomFx(p, ty, by) {
    const big = ty === 's',
      B = BLAST[ty],
      R = B.r;
    this.boomLook(p, ty);
    this.replay.note({ k: 'boom', id: by, ty, p: r3(p) });
    if (B.leaves) this.addArea(B.leaves, p, by);
    if (this.isHost && B.dazzle) this.dazzle(p, this.players.get(by), B.dazzle);
    if (this.isHost && B.lies && this.phase === 'play') this.addPick(B.cause, this.dropSpot(p), B.lies, -1, { b: by });
    if (!R) return;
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
};
