// Ammo boxes and the heavy weapon lying in the map.
import * as THREE from 'three';
import { V, rnd } from '../util.js';
import { HEAVY, STREAKS, THROWS } from '../weapons/data.js';
import { weaponModel } from '../weapons/models.js';
import { prop } from '../weapons/props.js';
import { shieldOf } from './perks.js';
import { r3 } from './player.js';

const FLARE = 0.7; // seconds until a flare lies there, about

export const Pickups = {
  dropSpot(p) {
    const low = this.world.map.low,
      h = p.y > low - 0.1 && this.world.col.ray(p.clone().add(V(0, 0.6, 0)), V(0, -1, 0), 14);
    if (h && h.normal.y > 0.5 && h.point.y > low) return h.point;
    const n = this.nav.near(p);
    return n ? V(n.x, n.y, n.z) : V(0, 3.6, 0);
  },
  /** more: b, whose Supply Drop it is, and f, the seconds until it has come down */
  addPick(y, p, ttl = 0, slot = -1, more) {
    const i = this.pkid++;
    this.emit({ k: 'pk', i, y, p: r3(p), ...more });
    const k = this.picks.get(i);
    k.ttl = ttl ? this.time + ttl : 0;
    k.slot = slot;
    return k;
  },
  take(p, i) {
    const k = this.picks.get(i);
    if (!k || k.fall > 0 || !p.alive || p.s.p.distanceTo(k.p) > 4 || !this.fits(p, k)) return;
    if (k.slot >= 0) this.ammoAt[k.slot] = this.matchT + 22;
    if (k.y === 'heavy') this.heavyAt = this.matchT + 70;
    if (k.y === 'heavy' || k.y === 'crate') p.crated = k.y === 'crate';
    this.emit({ k: 'pk-', i, b: p.id });
    if (k.y === 'crate') [p.hp, p.sh] = [100, shieldOf(p)];
    this.ask('took', p, k);
    if (p.bot) p.brain.got(k.y);
  },
  /** a grenade that lies there is only for somebody who carries this kind, and who has no weapons of their own cannot use what is for them */
  fits(p, { y }) {
    return y === 'tag' || (THROWS[y] ? p.kit.t1 === y || p.kit.t2 === y || (y === 'dagger' && p.traits.spare > 0) : !p.role);
  },
  mkPick(e) {
    const g = new THREE.Group();
    let m;
    if (e.y === 'heavy') {
      m = weaponModel(HEAVY).group;
      m.scale.setScalar(1.25);
      m.rotation.z = 0.3;
    } else m = prop(e.y === 'brick' ? 'ammo' : e.y, e.tm !== undefined && e.tm !== this.own);
    if (THROWS[e.y]) m.rotation.set(-1.1, rnd(6.28), 0); // it sticks in the ground
    g.add(m);
    g.position.copy(this.world.afloat(V(...e.p)));
    this.world.scene.add(g);
    this.picks.set(e.i, { i: e.i, y: e.y, p: V(...e.p), m: g, in: m, t: rnd(5), ask: 0, by: e.b, team: e.tm, fall: e.f || 0 });
  },
  /** a Supply Drop on its way down; true once it lies there */
  landed(k, dt) {
    const S = STREAKS.crate,
      was = k.fall;
    k.fall = Math.max(0, was - dt);
    k.in.position.y = (k.fall / S.fall) * S.height;
    k.in.rotation.y = k.i + k.fall * 0.5;
    k.in.getObjectByName('chute').visible = k.fall > 0;
    if (k.fall) {
      // red smoke tells everybody to stay clear of the spot, as soon as the flare is there
      if (k.fall < S.fall - FLARE && Math.random() < dt * 30) this.fx.smoke(k.p, V(0, 1, 0), 1, 0.7, 1.2, [0.85, 0.2, 0.15], 0.4);
      return false;
    }
    if (was) {
      this.sound.play('crate', { pos: k.p, vol: 1, ref: 12 });
      this.fx.smoke(k.p, V(0, 1, 0), 14, 1.3, 1, [0.5, 0.48, 0.45], 0.4);
      this.local.shakeAt(k.p, 4);
      if (this.isHost) this.crush(k);
    }
    return true;
  },
  stepPicks(dt) {
    const me = this.me;
    for (const k of [...this.picks.values()]) {
      k.t += dt;
      if (k.y === 'crate' && !this.landed(k, dt)) continue;
      if (THROWS[k.y]) k.in.position.y = 0.1;
      else if (k.y !== 'crate') {
        k.in.rotation.y = k.t * 1.4;
        k.in.position.y = (k.y === 'heavy' ? 0.95 : 0.42) + Math.sin(k.t * 2.4) * 0.07;
      }
      if (Math.random() < dt * (k.y === 'heavy' || k.y === 'crate' ? 14 : 5))
        this.fx.spawn({
          p: k.p.clone().add(V(rnd(-0.3, 0.3), 0.1, rnd(-0.3, 0.3))),
          v: V(0, rnd(0.5, 1.4), 0),
          life: 1,
          r: k.y === 'brick' ? 0.7 : 3,
          g: 3,
          b: k.y === 'brick' ? 1.2 : 3.2,
          s0: 0.025,
          s1: 0.004
        });
      k.ask -= dt;
      if (
        me?.alive &&
        k.ask <= 0 &&
        Math.hypot(me.s.p.x - k.p.x, me.s.p.z - k.p.z) < 1.35 &&
        Math.abs(me.s.p.y - k.p.y) < 1.7 &&
        this.fits(me, k) &&
        this.local.wants(k.y)
      ) {
        k.ask = 0.35;
        this.req({ k: 'take', i: k.i });
      }
    }
  }
};
