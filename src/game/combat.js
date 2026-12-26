// Hit detection and shooting. The shooter decides what was hit, the host decides what it does.
import { V, dirFrom, rnd } from '../util.js';
import { WEAPONS, FLASHCOL, falloff } from '../weapons/data.js';
import { fallOf, ringing } from '../weapons/feel.js';
import { surfaceOf } from '../theme.js';
import { chestOf, headOf, onBody, spotOf, raySeg, r3 } from './player.js';
const a1 = V();
/** a bullet that has gone through so many bodies is spent */
const THROUGH = 4;
/** the pieces of a soldier that are heard when they hit the ground: [sound, volume, rate]; the chest stands for all of the armour */
const CLATTER = { gun: ['all.magdrop', 0.55, 0.8], chest: ['pieces', 0.6, 1] };

export const Combat = {
  remoteFire(p, e) {
    p.spotT = this.now();
    if (!p.av) return;
    p.av.shoot();
    this.shotFx(p.av.g.visible && !p.av.debris ? p.av.muzzle() : chestOf(p.s), e);
  },
  /** a body that breaks into pieces; the player at this machine has none */
  fallApart(av, s, e) {
    const dir = V(...e.q),
      at = spotOf(s, e.p),
      how = fallOf(e.w);
    if (e.w !== 'fall') this.fx.death(at, e.c, dir, how);
    av?.shatter(dir, how, {
      at,
      crit: e.c,
      world: this.world.col,
      fx: this.fx,
      drop: (piece, p, ground) => {
        this.fx.thud(ground, piece === 'chest' || piece === 'pelvis');
        const [name, vol, rate] = CLATTER[piece] || [];
        if (name) this.sound.play(name, { pos: p, vol, rate, quiet: 18, ref: 3, vary: 0.1, wet: 0.2 });
      }
    });
  },
  /** a bullet from a ends at b, in a wall or in nothing; water on the way swallows it. heard: volume and reach of the sound, if there is to be one */
  struck(a, b, wall, size, heard) {
    const wet = this.world.col.dip(a, b);
    if (wet) this.fx.splash(wet, 0.45 * size);
    else if (wall) this.fx.impact(wall.point, wall.normal, wall.mat, size);
    else return;
    if (heard) this.bulletHole(wet || wall.point, wet ? 'water' : surfaceOf(this.world.theme, wall.mat), ...heard);
  },
  /** flash, tracers, impacts and sound of a shot from the muzzle m */
  shotFx(m, e, quiet) {
    const w = WEAPONS[e.w];
    if (quiet) {
      // one more bolt of the same pull
    } else if (w.mode === 'beam') this.sound.hold(`beam${e.id}`, e.w, { pos: m, vol: 1.2, ref: 6, wet: 0.2, keep: 0.25 });
    else this.sound.play(e.w, { pos: m, vol: 0.95, ref: w.loud ? 9 : 6, wet: ringing(e.w, this.local.roof), who: e.id });
    const [r, g, b] = FLASHCOL[w.tracer];
    this.fx.light(m, r / 4, g / 4, b / 4, 16 * w.flash, 22, 8);
    const at = e.h[0];
    if (at) this.fx.flash(m, V(at[0], at[1], at[2]).sub(m).normalize(), e.w);
    const cam = this.R.camera.position;
    e.h.forEach((h, i) => {
      const q = V(h[0], h[1], h[2]);
      if (i < 8) this.fx.tracer(m, q, w.tracer);
      if (i < 8) {
        const d = q.clone().sub(m).normalize(),
          hit = h[3] >= 0 && this.world.col.ray(q.clone().addScaledVector(d, -0.4), d, 0.8);
        this.struck(m, q, hit, 0.7, i === 0 && !quiet && [0.7, 16]);
      }
      const c = raySeg(m, q.clone().sub(m).normalize(), cam, cam.clone().add(V(0, -0.3, 0)));
      if (i === 0 && c.dist < 1.6 && c.t > 3 && c.t < m.distanceTo(q)) this.sound.play('flyby', { vol: 0.7, pos: c.p });
    });
  },
  /** the sound of a bullet that ends at p, a moment after the shot, which would drown it. Inaudible further away than `far` */
  bulletHole(p, ground, vol, far) {
    const d = p.distanceTo(this.R.camera.position);
    this.sound.play('on' + ground, { pos: p, vol, quiet: far, ref: 10, wet: 0.2, delay: 0.045 + d / 500, vary: 0.08 });
  },
  /** first player, gadget or wall along a ray; magnet = degrees of bullet bend, past: whom the bullet has already gone through */
  scan(from, o, d, magnet = 0, max = 200, past) {
    const wall = this.world.col.ray(o, d, max),
      L = wall ? wall.dist : max;
    let best = null;
    for (const p of this.players.values()) {
      if (!p.alive || p === from || past?.has(p) || !this.enemy(from, p)) continue;
      const h = headOf(p.s, a1.clone()),
        hh = raySeg(o, d, h, h.clone().add(V(0, 0.02, 0)));
      if (hh.t > 0 && hh.dist < 0.19 * (p.s.big || 1) && hh.t - 0.19 < L && (!best || hh.t < best.t || best.near)) {
        best = { p, t: hh.t - 0.12, crit: true, pt: o.clone().addScaledVector(d, hh.t - 0.12) };
        continue;
      }
      const lo = p.s.p.clone().add(V(0, 0.22, 0)),
        hi = h.clone().add(V(0, -0.26, 0)),
        b = raySeg(o, d, lo, hi);
      if (b.t > 0 && b.dist < 0.29 * (p.s.big || 1) && b.t - 0.29 < L) {
        if (!best || b.t < best.t || best.near) best = { p, t: b.t - 0.2, crit: false, pt: o.clone().addScaledVector(d, b.t - 0.2) };
        continue;
      }
      if (magnet && (!best || best.near)) {
        const lim = Math.tan((magnet * Math.PI) / 180) * b.t + 0.29,
          hl = Math.tan((magnet * 0.42 * Math.PI) / 180) * hh.t + 0.19;
        let c = null;
        if (hh.dist < hl && this.inSight(o, h)) c = { crit: true, q: h, over: hh.dist / hl };
        else if (b.dist < lim && b.t > 1 && this.inSight(o, b.p)) c = { crit: false, q: b.p, over: b.dist / lim };
        if (c && (!best || c.over < best.over)) best = { p, t: c.q.distanceTo(o), crit: c.crit, near: true, over: c.over, pt: c.q.clone() };
      }
    }
    for (const g of this.gadgets.values()) {
      if (g === from || !this.enemy(from, g)) continue;
      const b = raySeg(o, d, ...g.core()),
        r = g.G.core[2];
      if (b.t > 0 && b.dist < r && b.t - r < L && (!best || best.near || b.t < best.t))
        best = { p: g, t: Math.max(0, b.t - r * 0.7), crit: false, pt: o.clone().addScaledVector(d, Math.max(0, b.t - r * 0.7)) };
    }
    return { hit: best, wall, end: best ? best.pt : wall ? wall.point : o.clone().addScaledVector(d, max) };
  },
  /** Fires one trigger pull worth of rays for a player; returns the hits so the shooter can react instantly. */
  shoot(p, o, dir, id, { spread = 0, cone = 0, magnet = 0, n = 0, mult = 1 } = {}) {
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
      let s = this.scan(p, o, d, count > 1 && i > 0 ? 0 : magnet);
      const past = new Set();
      for (let left = mult; s.hit; left *= w.pierce) {
        const q = s.hit,
          dm = (q.crit ? w.crit : w.body) * falloff(w, q.t) * left,
          e = hits.get(q.p) || { p: q.p, d: 0, crit: false, pt: q.pt, dir: d };
        e.d += dm;
        e.crit ||= q.crit;
        hits.set(q.p, e);
        past.add(q.p);
        if (!w.pierce || q.p.gadget || past.size >= THROUGH) break;
        // it goes on the way it really took, which may have bent a little towards the first one
        if (past.size === 1) d.copy(q.pt).sub(o).normalize();
        s = this.scan(p, o, d, 0, 200, past);
      }
      h.push([...r3(s.end), s.hit ? -1 : s.wall ? s.wall.mat : -1]);
      s.dir = d;
      h[h.length - 1].s = s;
    }
    return { ends: h, hits: [...hits.values()] };
  },
  /** what the knife does to t: far more from behind, where nobody sees it coming */
  cut(p, t, heavy) {
    const w = WEAPONS.knife,
      way = t.s.p.clone().sub(p.s.p).setY(0).normalize(),
      back = way.dot(dirFrom(t.s.yaw, 0)) > 0.45;
    return { back, d: heavy ? (back ? w.stab.back : w.stab.dmg) : back ? w.crit : w.body };
  },
  /** what makes a hit of p something special, see `damage` */
  style(p) {
    const own = p.id === this.myId,
      mv = own ? this.local.mv : p.brain.mv,
      up = own ? this.local.ads : +p.s.ads;
    return { ...(up < 0.5 && { ns: 1 }), ...(!mv.grounded && mv.airT > 0.15 && { ai: 1 }) };
  },
  sendShot(p, id, res) {
    const h = res.ends.map(e => e.slice(0, 4));
    if (p.id === this.myId) {
      this.replay.note({ k: 'fire', id: p.id, w: id, h });
      this.req({ k: 'fire', w: id, h });
    } else this.emit({ k: 'fire', id: p.id, w: id, h });
    // so that the host knows which hits came from one and the same bullet
    const one = WEAPONS[id].pierce && res.hits.length > 1 && { s: (this.shots = (this.shots || 0) + 1) };
    for (const x of res.hits) {
      const m = {
        k: 'hit',
        t: x.p.id,
        d: x.d,
        c: x.crit ? 1 : 0,
        w: id,
        q: r3(x.dir),
        ...(!x.p.gadget && { p: onBody(x.pt.clone().sub(x.p.s.p).toArray()) }),
        ...this.style(p),
        ...one
      };
      if (p.id === this.myId) this.req(m);
      else this.handle(p.id, m);
    }
  }
};
