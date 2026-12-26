// What the local player is aiming at: reticle target, controller aim assist, who is in reach of the knife and scope glints.
import { V, clamp, smooth, angDiff, dirFrom } from '../util.js';
import { WEAPONS } from '../weapons/data.js';
import { chestOf, headOf } from '../game/player.js';
const D = Math.PI / 180;

export const Aim = {
  near(range, deg) {
    let b = null,
      bs = 1e9;
    const o = this.cam.position,
      d = this.dir();
    for (const p of this.G.targets()) {
      if (!p.alive || p.id === this.G.myId || !this.G.enemy(this.me, p)) continue;
      const c = chestOf(p.s),
        v = c.clone().sub(o),
        L = v.length();
      if (L > range) continue;
      const a = Math.acos(clamp(v.dot(d) / L, -1, 1)) / D;
      if (a > deg + 30 / L) continue;
      if (!this.G.inSight(o, c)) continue;
      if (a + L * 3 < bs) {
        bs = a + L * 3;
        b = p;
      }
    }
    return b;
  },
  /** target under the reticle, for the red reticle and the name plate */
  lockOn() {
    const w = this.w,
      r = this.G.scan(this.me, this.cam.position, this.dir(), w.magnet * 0.7 + (w.cone || 0) * 0.5, 80);
    const seen = r.hit && !this.G.hazed(this.cam.position, chestOf(r.hit.p.s)); // smoke gives nobody away
    this.aim = seen ? { p: r.hit.p, crit: r.hit.crit && !r.hit.near, inR: r.hit.t < w.r1 * 0.92 } : null;
  },
  /** controller aim assist: friction near a target plus a share of its angular motion */
  assist(I) {
    const o = this.cam.position,
      d = this.dir();
    let b = null,
      ba = 5;
    for (const p of this.G.targets()) {
      if (!p.alive || p === this.me || !this.G.enemy(this.me, p)) continue;
      const c = chestOf(p.s),
        v = c.clone().sub(o),
        L = v.length();
      if (L > 45) continue;
      const a = Math.acos(clamp(v.dot(d) / L, -1, 1)) / D;
      if (a < Math.min(ba, 3 + 24 / L) && this.G.inSight(o, c)) {
        ba = a;
        b = { p, c, L, a };
      }
    }
    const r = { slow: 1, yaw: 0, pitch: 0 };
    if (b) {
      const y = Math.atan2(-(b.c.x - o.x), -(b.c.z - o.z)),
        p = Math.atan2(b.c.y - o.y, Math.hypot(b.c.x - o.x, b.c.z - o.z));
      r.slow = 0.55;
      if (this.aa?.p === b.p && (I.x || I.z || I.px || I.py)) {
        r.yaw = clamp(angDiff(this.aa.y, y), -0.05, 0.05) * 0.55;
        r.pitch = clamp(p - this.aa.q, -0.05, 0.05) * 0.4;
      }
      this.aa = { p: b.p, y, q: p };
    } else this.aa = null;
    return r;
  },
  /** enemy sniper scopes flash when they are aimed roughly at you */
  glints() {
    const o = this.cam.position,
      me = this.me;
    for (const p of this.G.players.values()) {
      if (!p.alive || p === me || !p.s.ads || !WEAPONS[p.s.weapon]?.glint || !this.G.enemy(me, p)) continue;
      const h = headOf(p.s),
        v = o.clone().sub(h),
        L = v.length();
      if (L < 9) continue;
      const f = dirFrom(p.s.yaw, p.s.pitch),
        c = v.dot(f) / L;
      if (c < 0.975 || !this.G.inSight(o, h)) continue;
      const k = smooth((c - 0.975) / 0.02) * (0.8 + 0.2 * Math.sin(this.t * 31 + p.id)),
        s = 1 / Math.sqrt(this.R.zoom); // a glint tells where somebody is, it must not blind through a scope
      h.addScaledVector(f, 0.35);
      this.fx.spawn({ p: h, once: 1, r: 10 * k, g: 12 * k, b: 14 * k, s0: (0.011 * L + 0.1) * s, fade: 0 });
      this.fx.spawn({
        p: h,
        d: V(0, 1, 0).cross(f).normalize(),
        once: 1,
        r: 4 * k,
        g: 5.2 * k,
        b: 6.4 * k,
        s0: (0.014 + L * 0.001) * s,
        len: (0.035 * L + 0.3) * s,
        k: 1,
        fade: 0
      });
    }
  }
};
