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
  /** places at which the ground burns for every square metre, so that a wide fire has no gaps, and how close one has to be to such a place */
  FLAMES = 0.37,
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
  /** an area as everybody sees it, t seconds after it began; null if there is no ground for it. Changes nothing in the match */
  layArea(a, p, by, t = 0) {
    const A = AREAS[a],
      up = p.clone().add(V(0, 0.4, 0)),
      z = { a, A, p: p.clone(), by, t, tick: 0, c: p.clone().add(V(0, A.hides ? RISE : 0, 0)), spots: [] };
    if (A.hides) {
      z.cloud = this.haze.add(z, this.world);
    } else {
      // the fire runs along the ground from where the bottle burst, not through walls and not over water
      const n = Math.round(FLAMES * Math.PI * A.r ** 2);
      for (let i = 0; i < n; i++) {
        const k = i * 2.4,
          r = A.r * Math.sqrt((i + 0.3) / n),
          to = up.clone().add(V(Math.cos(k) * r, 0, Math.sin(k) * r)),
          g = this.world.col.los(up, to) && this.world.col.ray(to, DOWN, 2.6);
        if (g && g.normal.y > 0.5 && !this.world.col.depth(g.point)) z.spots.push(g.point);
      }
      if (!z.spots.length) return null;
      z.tongues = this.blaze.lay(z);
    }
    return z;
  },
  addArea(a, p, by, t) {
    const z = this.layArea(a, p, by, t);
    if (!z) return;
    // smoke smothers what burns there
    if (z.A.hides) for (const f of this.areas) if (f.A.dmg && f.p.distanceTo(p) < z.A.r) f.t = Math.max(f.t, f.A.dur - 0.4);
    if (z.A.dmg) z.hum = this.sound.play('burning', { pos: p, vol: 0.8, ref: 4 });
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
    this.blaze.clear();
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
    }
    if (this.areas.some(z => z.t >= z.A.dur)) {
      for (const z of this.areas) if (z.t >= z.A.dur) z.hum?.stop();
      this.areas = this.areas.filter(z => z.t < z.A.dur);
    }
    if (visual && !this.replay.clip) this.showAreas(dt, this.areas, [...this.players.values()].filter(p => p.id !== this.myId && p.av?.g.visible)); // prettier-ignore
  },
  /** draws them, and flames on those of `who` ({ s, big }) who stand in the fire. A replay brings its own */
  showAreas(dt, areas, who) {
    const worn = [];
    for (const p of who) {
      const on = p.alive !== false && this.burns(p.s.p, areas);
      p.lit = clamp((p.lit || 0) + (on ? 5 : -2.2) * dt, 0, 1); // it takes a moment to go out
      if (p.lit > 0) worn.push([p.s.p, (headOf(p.s, off).y - p.s.p.y) * 0.95, p.lit]);
    }
    for (const z of areas) {
      if (!z.A.dmg) continue;
      if (!z.pool) this.pool(z);
      this.embers(z, dt);
    }
    this.haze.update(dt, areas, z => this.sizeOf(z));
    this.blaze.update(dt, areas, worn);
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
  /** the burning fuel on the ground, only where the fire reaches */
  pool(z) {
    z.pool = true;
    const g = this.world.col.ray(z.p.clone().add(V(0, 0.4, 0)), DOWN, 2.6),
      far = (s, q) => Math.hypot(s.x - q.x, s.z - q.z),
      high = V(0, 0.3, 0),
      wet = q => {
        const s = z.spots.reduce((a, b) => (far(b, q) < far(a, q) ? b : a));
        return far(s, q) < 1.6 && this.world.col.los(s.clone().add(high), q.clone().add(high));
      };
    if (g) this.fx.decals.burn(g.point, g.normal, z.A.r * 1.25, 'fuel', z.A.dur, z.t, wet);
  },
  /** what a fire sends up: sparks that sail away and dark smoke, thin enough to see through */
  embers(z, dt) {
    const k = smooth(clamp(z.t / 0.5, 0.2, 1)) * smooth(clamp((z.A.dur - z.t) / 1.2, 0, 1)),
      from = () => {
        const s = z.spots[Math.floor(Math.random() * z.spots.length)];
        return s.clone().add(V(rnd(-0.5, 0.5), rnd(0.2, 0.9), rnd(-0.5, 0.5)));
      };
    for (let i = times(42 * k * dt); i > 0; i--)
      this.fx.spawn({
        p: from(),
        v: V(rnd(-0.8, 0.8), rnd(1.4, 3.6), rnd(-0.8, 0.8)),
        life: rnd(0.6, 1.7),
        r: 7,
        g: 2.6,
        b: 0.4,
        s0: rnd(0.009, 0.02),
        s1: 0.003,
        drag: 0.7
      });
    for (let i = times(9 * k * dt); i > 0; i--) this.fx.smoke(from().addScaledVector(UP, 0.7), UP, 1, 0.8, 1.9, [0.09, 0.085, 0.08], 0.26);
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
        s = time * (1 - (d / r) ** 2) * (d < 2 || look > 0.45 ? 1 : look > -0.2 ? 0.55 : 0.25) * (v.sh > 0 ? v.traits.dazzle : 1);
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
    if (e.b !== e.t) this.supplied(this.players.get(e.b), true);
    if (e.t === this.myId) this.local.blinded(e.s);
    else if (e.b === this.myId) this.local.hud.mark('body', Math.min(1, e.s / 2));
    if (e.t !== this.myId) for (let i = 0; i < 6; i++) this.fx.spawn({ p: chestOf(p.s).add(V(rnd(-0.2, 0.2), 0.5, rnd(-0.2, 0.2))), life: 0.5, r: 5, g: 5, b: 5, s0: 0.03, s1: 0.004, v: V(rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1)) }); // prettier-ignore
  }
};
