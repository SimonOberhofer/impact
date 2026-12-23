// Ammo boxes and the heavy weapon lying in the map.
import * as THREE from 'three';
import { V, rnd } from '../util.js';
import { HEAVY } from '../weapons/data.js';
import { MODELS } from '../weapons/models.js';
import { r3 } from './player.js';

export const Pickups = {
  dropSpot(p) {
    const h = p.y > -1 && this.world.col.ray(p.clone().add(V(0, 0.6, 0)), V(0, -1, 0), 14);
    if (h && h.normal.y > 0.5 && h.point.y > -0.5) return h.point;
    const n = this.nav.near(p);
    return n ? V(n.x, n.y, n.z) : V(0, 3.6, 0);
  },
  addPick(y, p, ttl = 0, slot = -1) {
    const i = this.pkid++;
    this.emit({ k: 'pk', i, y, p: r3(p) });
    const k = this.picks.get(i);
    k.ttl = ttl ? this.time + ttl : 0;
    k.slot = slot;
    return k;
  },
  take(p, i) {
    const k = this.picks.get(i);
    if (!k || !p.alive || p.s.p.distanceTo(k.p) > 4) return;
    if (k.slot >= 0) this.ammoAt[k.slot] = this.matchT + 22;
    if (k.y === 'heavy') this.heavyAt = this.matchT + 70;
    this.emit({ k: 'pk-', i, b: p.id });
    if (p.bot) p.brain.got(k.y);
  },
  mkPick(e) {
    const g = new THREE.Group();
    let m;
    if (e.y === 'heavy') {
      const w = MODELS[HEAVY]();
      m = w.group;
      m.scale.setScalar(1.25);
      m.rotation.z = 0.3;
    } else m = this.pickMesh[e.y].clone();
    g.add(m);
    g.position.set(...e.p);
    this.world.scene.add(g);
    this.picks.set(e.i, { i: e.i, y: e.y, p: V(...e.p), m: g, in: m, t: rnd(5), ask: 0 });
  },
  stepPicks(dt) {
    const me = this.me;
    for (const k of this.picks.values()) {
      k.t += dt;
      k.in.rotation.y = k.t * 1.4;
      k.in.position.y = (k.y === 'heavy' ? 0.95 : 0.42) + Math.sin(k.t * 2.4) * 0.07;
      if (Math.random() < dt * (k.y === 'heavy' ? 14 : 5))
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
        (k.y !== 'brick' || this.local.needsAmmo())
      ) {
        k.ask = 0.35;
        this.req({ k: 'take', i: k.i });
      }
    }
  }
};
