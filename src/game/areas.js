// What lies in the match for a while: clouds of smoke that nobody sees through and burning ground, see AREAS. Every machine makes
// them from the same blast; only the host lets them hurt somebody.
import { V, clamp, rnd, smooth, times } from '../util.js';
import { AREAS } from '../weapons/data.js';
import { chestOf, headOf, r2, r3 } from './player.js';

const DOWN = V(0, -1, 0),
  UP = V(0, 1, 0),
  /** the middle of a cloud above the ground it came from */
  RISE = 1.2,
  /** so many metres of smoke hide what is behind them */
  THICK = 1.5,
  /** places at which the ground burns, and how close one has to be to such a place */
  FLAMES = 16,
  HOT = { r: 1, h: 1.5 };
const way = V(),
  off = V();
/** metres of the way from a to b that lead through a ball around c */
function through(a, b, c, r) {
  const L = way.subVectors(b, a).length();
  if (L < 1e-3) return 0;
  way.multiplyScalar(1 / L);
  const t = off.subVectors(c, a).dot(way),
    h2 = r * r - (off.lengthSq() - t * t);
  if (h2 <= 0) return 0;
  const h = Math.sqrt(h2);
  return Math.max(0, Math.min(L, t + h) - Math.max(0, t - h));
}

export const Areas = {
  addArea(a, p, by, t = 0) {
    const A = AREAS[a],
      up = p.clone().add(V(0, 0.4, 0)),
      z = { a, A, p: p.clone(), by, t, tick: 0, c: p.clone().add(V(0, A.hides ? RISE : 0, 0)), spots: [] };
    if (A.hides) {
      // it smothers what burns there
      for (const f of this.areas) if (f.A.dmg && f.p.distanceTo(p) < A.r) f.t = Math.max(f.t, f.A.dur - 0.4);
      z.cloud = this.haze.add(z, this.world);
    } else {
      // the fire runs along the ground from where the bottle burst, not through walls and not over water
      for (let i = 0; i < FLAMES; i++) {
        const k = i * 2.4,
          r = A.r * Math.sqrt((i + 0.3) / FLAMES),
          to = up.clone().add(V(Math.cos(k) * r, 0, Math.sin(k) * r)),
          g = this.world.col.los(up, to) && this.world.col.ray(to, DOWN, 2.6);
        if (g && g.normal.y > 0.5 && !this.world.col.depth(g.point)) z.spots.push(g.point);
      }
      if (!z.spots.length) return;
      z.hum = this.sound.play('burning', { pos: p, vol: 0.8, ref: 4 });
    }
    this.areas.push(z);
  },
  /** for somebody who comes later */
  areaState() {
    return this.areas.map(z => ({ a: z.a, p: r3(z.p), b: z.by, t: r2(z.t) }));
  },
  clearAreas() {
    for (const z of this.areas) z.hum?.stop();
    this.areas = [];
    this.haze.clear();
  },
  /** is there too much smoke between two places to see through? */
  hazed(a, b) {
    let d = 0;
    for (const z of this.areas) if (z.A.hides) d += through(a, b, z.c, this.sizeOf(z) * 0.86);
    return d > THICK;
  },
  /** nothing in the way, neither a wall nor smoke */
  inSight(a, b) {
    return this.world.col.los(a, b) && !this.hazed(a, b);
  },
  /** its radius now: a cloud grows fast and thins out at the end */
  sizeOf({ A, t }) {
    return A.r * smooth(clamp(t / (A.grow || 0.01), 0, 1)) * (A.hides ? smooth(clamp((A.dur - t) / 1.6, 0, 1)) : 1);
  },
  /** does the ground burn at the feet p? */
  burns(p, those = this.areas) {
    return those.find(
      z => z.A.dmg && z.p.distanceTo(p) < z.A.r + 2 && z.spots.some(s => Math.hypot(s.x - p.x, s.z - p.z) < HOT.r && Math.abs(s.y - p.y) < HOT.h)
    );
  },
  stepAreas(dt, visual) {
    for (const z of this.areas) {
      z.t += dt;
      if (z.A.dmg && this.isHost && this.phase === 'play' && (z.tick += dt) >= z.A.every) {
        z.tick -= z.A.every;
        this.scorch(z);
      }
      if (visual && z.A.dmg) this.flames(z, dt);
    }
    if (this.areas.some(z => z.t >= z.A.dur)) {
      for (const z of this.areas) if (z.t >= z.A.dur) z.hum?.stop();
      this.areas = this.areas.filter(z => z.t < z.A.dur);
    }
    if (visual) this.haze.update(dt, this.areas, z => this.sizeOf(z));
  },
  /** host: hurts everybody in it, whoever threw it as well, but less */
  scorch(z) {
    const by = this.players.get(z.by);
    if (!by) return;
    const hurts = (q, v) => {
      const from = this.players.get(q.by);
      return from && (from === v || this.enemy(from, v));
    };
    for (const v of [...this.targets()]) {
      // two fires at one place do not burn twice, but one of a friend is no protection from another
      if (!v.alive || !hurts(z, v) || this.burns(v.s.p, this.areas.filter(q => hurts(q, v))) !== z) continue; // prettier-ignore
      this.damage(v, by, z.A.dmg * (v === by ? 0.5 : 1), false, z.A.cause, [0, 0.4, 0]);
    }
  },
  flames(z, dt) {
    const k = clamp(z.t / 0.5, 0.2, 1) * smooth(clamp((z.A.dur - z.t) / 1.2, 0, 1));
    for (let i = times(135 * k * dt); i > 0; i--) {
      const s = z.spots[Math.floor(Math.random() ** 1.3 * z.spots.length)],
        big = rnd(0.7, 1.25) * (0.6 + 0.4 * k),
        p = s.clone().add(V(rnd(-0.5, 0.5), 0.12, rnd(-0.5, 0.5)));
      this.fx.spawn({
        p,
        v: V(rnd(-0.3, 0.3), rnd(1.4, 2.9) * big, rnd(-0.3, 0.3)),
        life: rnd(0.35, 0.7),
        r: 4.6,
        g: rnd(1.3, 2.1),
        b: 0.35,
        a: 0.22,
        s0: 0.52 * big,
        s1: 0.12,
        k: 2,
        drag: 0.6
      });
      if (i % 3 === 0) this.fx.spawn({ p, v: V(rnd(-0.6, 0.6), rnd(1.5, 4), rnd(-0.6, 0.6)), life: rnd(0.5, 1.2), r: 7, g: 2.8, b: 0.5, s0: rnd(0.01, 0.022), s1: 0.004, drag: 0.8 }); // prettier-ignore
      if (i % 5 === 0) this.fx.smoke(p.clone().addScaledVector(UP, 0.9), UP, 1, 0.7, 1.4, [0.1, 0.1, 0.1], 0.3);
    }
  },
  /** host: a flash at p blinds whoever looks that way, less from the side and from further away; `by` is not spared */
  dazzle(p, by, { r, time }) {
    if (!by || this.phase !== 'play') return;
    const from = p.clone().add(V(0, 0.2, 0));
    for (const v of this.players.values()) {
      if (!v.alive || (v !== by && !this.enemy(by, v))) continue;
      const eye = headOf(v.s, V()),
        d = eye.distanceTo(from);
      if (d > r || !this.inSight(from, eye)) continue;
      const look = from.clone().sub(eye).normalize().dot(lookOf(v.s)),
        s = time * (1 - (d / r) ** 2) * (d < 2 || look > 0.45 ? 1 : look > -0.2 ? 0.55 : 0.25);
      if (s > 0.35) this.emit({ k: 'blind', t: v.id, b: by.id, s: r2(s) });
    }
  }
};
const lookOf = s => V(-Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch));

export const AREA_EVENTS = {
  /** p sees nothing for s seconds */
  blind(e) {
    const p = this.players.get(e.t);
    if (!p) return;
    p.blindT = Math.max(p.blindT, this.time + e.s); // a weaker one does not end a stronger one
    p.blindBy = e.b;
    if (e.t === this.myId) this.local.blinded(e.s);
    else if (e.b === this.myId) this.local.hud.mark('body', Math.min(1, e.s / 2));
    if (e.t !== this.myId) for (let i = 0; i < 6; i++) this.fx.spawn({ p: chestOf(p.s).add(V(rnd(-0.2, 0.2), 0.5, rnd(-0.2, 0.2))), life: 0.5, r: 5, g: 5, b: 5, s0: 0.03, s1: 0.004, v: V(rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1)) }); // prettier-ignore
  }
};
