// Health on the canvas: a bar of slanted plates that crack off when hit and slam back in when healed,
// plus red splinters driving in from the side of the screen the damage came from.
import { angDiff, clamp, damp, smooth } from '../util.js';
import { GREY, RED, WHITE } from './dom.js';
const PLATES = 10,
  SLANT = 0.25;

export class Vitals {
  constructor(sound) {
    this.sound = sound;
    this.bits = []; // pieces falling off the bar
    this.splinters = [];
    this.reset();
  }
  reset() {
    this.real = [0, 0]; // shield, health
    this.trail = [0, 0]; // follows a loss with a delay
    this.pop = [new Float32Array(PLATES), new Float32Array(PLATES)];
    this.hold = this.jolt = 0;
    this.rest = 1;
    this.fresh = true;
    this.bits.length = this.splinters.length = 0;
  }
  /** d: damage, angle: where it came from relative to the view, null for falls and own grenades */
  hurt(d, angle) {
    const force = clamp(d / 70, 0.35, 1.3),
      n = Math.round(4 + force * 6);
    this.jolt = Math.min(1.4, this.jolt + force);
    for (let i = 0; i < n; i++)
      this.splinters.push({
        a: angle === null ? Math.random() * 6.283 : angle + (Math.random() - 0.5) * 0.85,
        len: (0.1 + Math.random() * 0.16) * (0.6 + force * 0.7),
        w: 0.012 + Math.random() * 0.03,
        lean: (Math.random() - 0.5) * 0.5,
        t: -Math.random() * 0.03,
        T: 0.45 + force * 0.35
      });
    if (this.splinters.length > 70) this.splinters.splice(0, this.splinters.length - 70);
  }
  step(me, dt, box) {
    const now = [clamp(me.sh, 0, 100), clamp(me.hp, 0, 100)],
      gain = now[0] + now[1] - this.real[0] - this.real[1];
    if (this.fresh) {
      this.trail = [...now];
      this.fresh = false;
    } else {
      // small steps are the slow regeneration, a jump is healing after a kill
      if (gain > 12) this.sound.play('heal', { vol: 0.55, vary: 0, rate: 0.85 + (now[0] + now[1]) / 700 });
      for (const r of [0, 1])
        for (let i = 0; i < PLATES; i++) {
          const edge = (i + 0.5) * (100 / PLATES),
            was = this.real[r] > edge,
            is = now[r] > edge;
          if (was && !is) this.crack(r, i, box);
          if (!was && is) this.pop[r][i] = 1;
        }
      if (gain < -1) this.hold = 0.22;
    }
    this.real = now;
    this.hold -= dt;
    for (const r of [0, 1]) {
      this.trail[r] = this.trail[r] < now[r] ? now[r] : this.hold > 0 ? this.trail[r] : damp(this.trail[r], now[r], 9, dt);
      for (let i = 0; i < PLATES; i++) this.pop[r][i] = Math.max(0, this.pop[r][i] - dt * 4);
    }
    this.jolt = damp(this.jolt, 0, 9, dt);
    this.low = damp(this.low ?? 0, now[0] <= 0 ? 1 : 0, 14, dt);
    this.rest = damp(this.rest, now[0] + now[1] > 199 ? 0.4 : 1, now[0] + now[1] > 199 ? 2 : 20, dt);
  }
  /** geometry of a plate: left edge, top, width, height */
  plate(r, i, { x, y, w, u }) {
    const pw = w / PLATES,
      h = (r ? 7 + 9 * (this.low || 0) : 17 - 9 * (this.low || 0)) * u,
      top = r ? y - h : y - (7 + 9 * (this.low || 0) + 4) * u - h;
    return [x + i * pw, top, pw - 3.5 * u, h];
  }
  crack(r, i, box) {
    const [px, py, w, h] = this.plate(r, i, box),
      u = box.u;
    for (let k = 0; k < 4; k++) {
      const s = () => (Math.random() - 0.5) * w * 0.75;
      this.bits.push({
        x: px + w * Math.random(),
        y: py + h * Math.random(),
        vx: (Math.random() - 0.5) * 210 * u,
        vy: (-60 - Math.random() * 170) * u,
        r: 0,
        vr: (Math.random() - 0.5) * 16,
        p: [s(), s(), s(), s(), s(), s()],
        t: 0,
        c: r ? RED : WHITE
      });
    }
  }
  draw(x, view, me, dt) {
    const { cx, H, u } = view,
      box = { w: 330 * u, u };
    box.x = cx - box.w / 2 + (Math.random() - 0.5) * 9 * this.jolt * u;
    box.y = H - 44 * u + (Math.random() - 0.5) * 7 * this.jolt * u;
    this.step(me, dt, box);
    const slab = (X, Y, w, h, c) => {
      const s = h * SLANT;
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(X + s, Y);
      x.lineTo(X + w + s, Y);
      x.lineTo(X + w - s, Y + h);
      x.lineTo(X - s, Y + h);
      x.fill();
    };
    x.globalAlpha = this.rest;
    const pulse = 0.72 + 0.28 * Math.sin(performance.now() / 95);
    for (const r of [0, 1])
      for (let i = 0; i < PLATES; i++) {
        const [px, py, w, h] = this.plate(r, i, box),
          part = v => clamp(v / (100 / PLATES) - i, 0, 1),
          full = part(this.real[r]),
          gone = part(this.trail[r]),
          k = this.pop[r][i];
        slab(px, py, w, h, 'rgba(0,0,0,.5)');
        if (gone > full) slab(px, py, w * gone, h, RED);
        if (full > 0) {
          const z = k * k * 11 * u; // healed plates arrive oversized
          if (r && this.low > 0.5 && this.real[1] < 45) x.globalAlpha = this.rest * pulse;
          slab(px - z / 2, py - z, w * full + z, h + z * 2, r ? (this.low > 0.5 ? RED : GREY) : WHITE);
          x.globalAlpha = this.rest;
        }
      }
    for (const b of this.bits) {
      b.t += dt;
      b.vy += 1150 * u * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      x.save();
      x.globalAlpha = Math.max(0, 1 - b.t / 0.6);
      x.translate(b.x, b.y);
      x.rotate(b.r);
      x.fillStyle = b.c;
      x.beginPath();
      x.moveTo(b.p[0], b.p[1]);
      x.lineTo(b.p[2], b.p[3]);
      x.lineTo(b.p[4], b.p[5]);
      x.fill();
      x.restore();
    }
    this.bits = this.bits.filter(b => b.t < 0.6);
    x.globalAlpha = 1;
  }
  /** also drawn while dying, on top of everything */
  drawSplinters(x, { W, H, cx, cy }, dt) {
    for (const s of this.splinters) {
      s.t += dt;
      if (s.t < 0) continue;
      const c = -Math.sin(s.a), // straight ahead is the top edge, right is the right edge
        d = -Math.cos(s.a),
        k = Math.min(cx / Math.max(1e-3, Math.abs(c)), cy / Math.max(1e-3, Math.abs(d))),
        ex = cx + c * k,
        ey = cy + d * k,
        slam = 1 - Math.pow(1 - Math.min(1, s.t / 0.07), 3),
        a = 1 - smooth((s.t - 0.12) / (s.T - 0.12)),
        L = H * s.len * slam,
        w = H * s.w,
        ix = -c + -d * s.lean,
        iy = -d + c * s.lean;
      x.globalAlpha = a * 0.85;
      x.fillStyle = RED;
      x.beginPath();
      x.moveTo(ex + -d * w - ix * 20, ey + c * w - iy * 20);
      x.lineTo(ex + d * w - ix * 20, ey - c * w - iy * 20);
      x.lineTo(ex + ix * L, ey + iy * L);
      x.fill();
    }
    this.splinters = this.splinters.filter(s => s.t < s.T);
    x.globalAlpha = 1;
  }
}
export const angleTo = (yaw, from, to) => angDiff(yaw, Math.atan2(-(to.x - from.x), -(to.z - from.z)));
