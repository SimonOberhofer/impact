// Grenades, 40 mm shells and rockets. Whoever fired one simulates it and reports the blast.
import { V, rnd } from '../util.js';
import { BLAST } from '../weapons/data.js';
import { ammoMesh, grenadeMesh, rocketMesh, shellMesh } from '../weapons/projectiles.js';
import { chestOf, headOf, raySeg, r3 } from './player.js';

export const Projectiles = {
  mkMeshes() {
    this.projMesh = { g: grenadeMesh(), n: shellMesh(), r: rocketMesh() };
    this.pickMesh = { brick: ammoMesh() };
  },
  addProj(ty, id, n, p, v, own) {
    const m = this.projMesh[ty].clone();
    m.position.copy(p);
    this.world.scene.add(m);
    const q = { ty, id, n, p: p.clone(), v: v.clone(), own, t: 0, fuse: -1, m, em: 0 };
    this.projs.push(q);
    return q;
  },
  rmProj(q) {
    this.world.scene.remove(q.m);
    this.projs = this.projs.filter(x => x !== q);
  },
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
  },
  stepProj(dt) {
    for (const q of [...this.projs]) {
      q.t += dt;
      const B = BLAST[q.ty],
        bounce = q.ty === 'g';
      q.v.y -= B.gravity * dt;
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
              this.sound.play('bounce', { pos: q.p, vol: 0.6 });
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
    const every = q.ty === 'r' ? 0.012 : 0.02;
    while (q.em > every) {
      q.em -= every;
      if (q.ty === 'r') {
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
    this.area(p, q.p, BLAST[q.ty], q.hit);
  },
  /** blast damage around c for everyone p may hurt, with a bonus for the one hit directly */
  area(p, c, { r: R, dmg, direct = 0, cause: w }, hit) {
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
        total = dmg * k + (v === hit ? direct : 0),
        m = { k: 'hit', t: v.id, d: total, c: 0, w, q: r3(dir) };
      if (p.id === this.myId) {
        if (v !== p) this.local.predict(v, total, false, t);
        this.req(m);
      } else this.handle(p.id, m);
    }
  },
  boomFx(p, ty, by) {
    const big = ty === 's',
      R = BLAST[ty].r;
    this.fx.explosion(p, R * (big ? 0.9 : 0.8), big);
    this.sound.play(big ? 'slam' : ty === 'r' ? 'boom' : 'frag', { pos: p, vol: 1, ref: 12, wet: 0.6 });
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
