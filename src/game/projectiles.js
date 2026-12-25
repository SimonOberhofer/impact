// Grenades, 40 mm shells and rockets. Whoever fired one simulates it and reports the blast.
import { V, rnd, times } from '../util.js';
import { BLAST, STREAKS } from '../weapons/data.js';
import { BOOMS } from '../weapons/feel.js';
import { prop } from '../weapons/props.js';
import { surfaceOf } from '../theme.js';
import { chestOf, headOf, raySeg, r3 } from './player.js';
/** how each kind sounds when it goes off, by its type in BLAST */
const BANG = { g: 'frag', n: 'boom', r: 'boom', s: 'slam', a: 'strike' };
const UP = V(0, 1, 0),
  LOOKS = { g: 'grenade', n: 'shell', r: 'rocket', a: 'strike' };
/** the model of a projectile by its type */
export const projMesh = ty => prop(LOOKS[ty]);

export const Projectiles = {
  /** own: simulated here, so this machine decides when it goes off */
  addProj(ty, id, n, p, v, own) {
    const m = projMesh(ty);
    m.position.copy(p);
    this.world.scene.add(m);
    this.projs.push({ ty, id, n, p: p.clone(), v: v.clone(), own, t: 0, fuse: -1, m, em: 0 });
  },
  rmProj(q) {
    this.world.scene.remove(q.m);
    this.projs = this.projs.filter(x => x !== q);
  },
  launch(p, ty, o, v) {
    const n = this.pid++,
      m = { k: 'proj', ty, n, p: r3(o), v: r3(v) };
    if (p.id !== this.myId) return this.emit({ ...m, id: p.id }); // a bot: the event creates the projectile
    this.addProj(ty, p.id, n, o, v, true);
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
        bounce = q.ty === 'g';
      q.v.y -= B.gravity * dt;
      const was = q.p.clone();
      const L = q.v.length() * dt;
      let boom = false;
      if (L > 1e-5) {
        const d = q.v.clone().normalize();
        const h = this.world.col.ray(q.p, d, L + 0.1),
          ow = this.players.get(q.id);
        let direct = null;
        for (const p of this.targets())
          if (p.alive && ow && this.enemy(ow, p)) {
            const c = raySeg(q.p, d, p.s.p.clone().add(V(0, 0.2, 0)), headOf(p.s, V()));
            if (c.dist < B.reach && c.t < L + 0.3 && (!h || c.t < h.dist)) direct = p;
          }
        if (direct) {
          boom = true;
          q.hit = direct;
          q.p.addScaledVector(d, Math.min(L, 0.2));
        } else if (h) {
          if (!bounce) {
            q.p.copy(h.point).addScaledVector(h.normal, 0.15);
            boom = true;
          } else {
            q.p.copy(h.point).addScaledVector(h.normal, 0.11);
            const vn = q.v.dot(h.normal);
            q.v.addScaledVector(h.normal, -1.42 * vn).multiplyScalar(0.72);
            if (q.fuse < 0) q.fuse = 0.7;
            if (Math.abs(vn) > 2) {
              this.sound.play(surfaceOf(this.world.theme, h.mat) === 'metal' ? 'bouncemetal' : 'bounce', { pos: q.p, vol: 0.9 });
              this.fx.sparks(q.p, h.normal, 4, [3, 2.6, 2], 3);
            }
          }
        } else q.p.addScaledVector(q.v, dt);
      }
      if (q.fuse >= 0) {
        q.fuse -= dt;
        if (q.fuse <= 0) boom = true;
      }
      if (q.t > (bounce ? 2.6 : 5)) boom = true;
      if (q.p.y < -25) {
        this.rmProj(q);
        continue;
      }
      if (this.world.col.dip(was, q.p)) {
        this.plunge(q.p, 0.5);
        if (bounce) q.v.multiplyScalar(0.4);
      }
      q.m.position.copy(q.p);
      if (bounce) q.m.rotation.set(q.t * 9, q.t * 5, 0);
      else {
        q.m.lookAt(q.p.clone().sub(q.v)); // the nose is -z
        q.m.rotateZ(q.t * 9);
      }
      this.trail(q, dt);
      if (boom) {
        if (q.own) this.explode(this.players.get(q.id), q);
        else if (q.t > 5.5 || q.fuse < -0.6 || !bounce) this.rmProj(q);
      }
    }
  },
  trail(q, dt) {
    q.em += dt;
    const rocket = q.ty === 'r' || q.ty === 'a',
      every = rocket ? 0.012 : 0.02;
    while (q.em > every) {
      q.em -= every;
      if (rocket) {
        const p = q.p.clone().addScaledVector(q.v, -0.008),
          v = V(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4));
        this.fx.spawn({ p, v, life: 0.8, r: 0.24, g: 0.24, b: 0.25, a: 0.32, s0: 0.08, s1: 0.42, k: 2 });
        this.fx.spawn({ p, life: 0.1, r: 6, g: 4, b: 1.8, s0: 0.15, s1: 0.02 });
      } else this.fx.spawn({ p: q.p, life: 0.35, r: 0.2, g: 0.2, b: 0.21, a: 0.24, s0: 0.03, s1: 0.09, k: 2 });
    }
  },
  explode(p, q) {
    this.rmProj(q);
    if (!p) return;
    const m = { k: 'boom', ty: q.ty, n: q.n, p: r3(q.p) };
    this.boomFx(q.p, q.ty, p.id);
    if (p.id === this.myId) this.req(m);
    else if (this.net.role === 'host') this.net.all({ ...m, id: p.id });
    const n = this.area(p, q.p, BLAST[q.ty], q.hit);
    if (n && q.ty !== 'a' && p.id === this.myId) this.local.hud.hits++;
  },
  /** blast damage around c for everyone p may hurt, with a bonus for the one hit directly; returns how many others it reached */
  area(p, c, { r: R, dmg, direct = 0, cause: w }, hit) {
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
        m = { k: 'hit', t: v.id, d: total, c: 0, w, q: r3(dir) };
      if (p.id === this.myId) {
        if (v !== p) this.local.predict(v, total, false, t);
        this.req(m);
      } else this.handle(p.id, m);
    }
    return n;
  },
  boomLook(p, ty) {
    const R = BLAST[ty].r;
    const wet = this.world.col.depth(p) > 0,
      d = p.distanceTo(this.R.camera.position);
    if (wet) this.fx.splash(this.world.afloat(p), 2.2);
    this.fx.explosion(p, R * (ty === 's' ? 0.9 : 0.8), BOOMS[ty], wet);
    // the bang takes its time over a distance
    this.sound.play(BANG[ty], { pos: p, vol: 1, ref: 12, wet: 0.45 + 0.35 * this.local.roof, delay: Math.max(0, d - 8) / 340 });
    if (wet || d > 22) return;
    // and what it threw up patters down again
    const ground = this.world.ground(p);
    for (let i = 0; i < 4; i++)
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
      R = BLAST[ty].r;
    this.boomLook(p, ty);
    this.replay.note({ k: 'boom', id: by, ty, p: r3(p) });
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
