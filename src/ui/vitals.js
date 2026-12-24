// Health on the canvas: one number for both and one bar of slanted plates, 200 when full. The left half is the health, the
// right one, a little blue, the shield, which goes first.
// Plates crack off when hit and slam back in when healed,
// plus red splinters driving in from the side of the screen the damage came from.
import { angDiff, clamp, damp, smooth } from '../util.js';
import { RED, SHIELD, WHITE, font } from './dom.js';
const PLATES = 20,
  HALF = PLATES / 2,
  FULL = 200,
  EACH = FULL / PLATES,
  SLANT = 0.25;

export class Vitals {
  constructor(sound) {
    this.sound = sound;
    this.bits = []; // pieces falling off the bar
    this.splinters = [];
    this.reset();
  }
  reset() {
    this.real = 0; // health and shield together
    this.part = [0, 0]; // and each on its own
    this.trail = [0, 0]; // follows a loss with a delay
    this.shown = 0; // the number, counting along
    this.pop = new Float32Array(PLATES);
    this.hold = this.jolt = 0;
    this.rest = 1;
    this.still = 0; // seconds since the shield last grew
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
    const part = [clamp(me.hp, 0, 100), clamp(me.sh, 0, 100)],
      now = part[0] + part[1],
      gain = now - this.real;
    if (this.fresh) {
      this.trail = [...part];
      this.shown = now;
      this.fresh = false;
    } else {
      // small steps are the slow regeneration, a jump is the shield after a kill
      if (gain > 12) this.sound.play('heal', { vol: 0.55, vary: 0, rate: 0.85 + now / 700 });
      this.still += dt;
      if (part[1] > this.part[1]) {
        // once, when it begins to charge
        if (this.still > 1 && gain <= 12) this.sound.play('shieldup', { vol: 0.6, vary: 0, wet: 0.1 });
        this.still = 0;
      }
      for (let i = 0; i < PLATES; i++) {
        const half = +(i >= HALF),
          edge = (i - half * HALF + 0.5) * EACH,
          was = this.part[half] > edge,
          is = part[half] > edge;
        if (was && !is) this.crack(i, box);
        // after a kill one after the other
        if (!was && is) this.pop[i] = gain > 12 ? 1 + (i - half * HALF) * 0.12 : 1;
      }
      if (gain < -1) this.hold = 0.22;
    }
    this.real = now;
    this.part = part;
    this.hold -= dt;
    this.trail = this.trail.map((t, i) => (t < part[i] ? part[i] : this.hold > 0 ? t : damp(t, part[i], 9, dt)));
    this.shown = Math.abs(this.shown - now) < 1 ? now : damp(this.shown, now, 22, dt);
    for (let i = 0; i < PLATES; i++) this.pop[i] = Math.max(0, this.pop[i] - dt * 4);
    this.jolt = damp(this.jolt, 0, 9, dt);
    this.rest = damp(this.rest, now > FULL - 1 ? 0.6 : 1, now > FULL - 1 ? 2 : 20, dt);
  }
  get low() {
    return this.part[0] <= 50;
  }
  /** geometry of a plate: left edge, top, width, height; a wider gap marks the half */
  plate(i, { x, y, w, u }) {
    const half = 7 * u,
      pw = (w - half) / PLATES,
      h = 17 * u;
    return [x + i * pw + (i >= HALF ? half : 0), y - h, pw - 3 * u, h];
  }
  crack(i, box) {
    const [px, py, w, h] = this.plate(i, box),
      u = box.u;
    for (let k = 0; k < 4; k++) {
      const s = () => (Math.random() - 0.5) * w;
      this.bits.push({
        x: px + w * Math.random(),
        y: py + h * Math.random(),
        vx: (Math.random() - 0.5) * 210 * u,
        vy: (-60 - Math.random() * 170) * u,
        r: 0,
        vr: (Math.random() - 0.5) * 16,
        p: [s(), s(), s(), s(), s(), s()],
        t: 0,
        c: i < HALF ? RED : SHIELD
      });
    }
  }
  /** foot: the lower edge of the bar, as in the match unless given */
  draw(x, view, me, dt, foot = view.H - 44 * view.u) {
    const { cx, u } = view,
      box = { w: 340 * u, u };
    box.x = cx - box.w / 2 + (Math.random() - 0.5) * 9 * this.jolt * u;
    box.y = foot + (Math.random() - 0.5) * 7 * this.jolt * u;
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
    const colour = this.low ? RED : WHITE,
      // below a quarter it beats
      pulse = this.real < FULL / 4 ? 0.72 + 0.28 * Math.sin(performance.now() / 95) : 1;
    x.globalAlpha = this.rest;
    for (let i = 0; i < PLATES; i++) {
      const [px, py, w, h] = this.plate(i, box),
        half = +(i >= HALF),
        lit = v => clamp(v[half] / EACH - i + half * HALF, 0, 1),
        k = this.pop[i],
        full = k > 1 ? 0 : lit(this.part), // its turn comes in a moment
        gone = lit(this.trail);
      slab(px, py, w, h, 'rgba(0,0,0,.5)');
      if (gone > full && k <= 1) slab(px, py, w * gone, h, !half && this.low ? WHITE : RED); // what was just lost stands out from the rest
      if (full <= 0) continue;
      const z = k * k * 11 * u; // healed plates arrive oversized
      x.globalAlpha = this.rest * pulse;
      slab(px - z / 2, py - z, w * full + z, h + z * 2, half ? SHIELD : colour);
      x.globalAlpha = this.rest;
    }
    x.font = font(900, 27 * u);
    x.textAlign = 'right';
    x.lineJoin = 'round';
    x.lineWidth = 4 * u;
    x.strokeStyle = 'rgba(0,0,0,.55)';
    x.fillStyle = this.part[1] > 0 ? WHITE : colour;
    const n = Math.ceil(this.shown),
      [tx, ty] = [box.x - 14 * u, box.y + 1 * u];
    x.strokeText(n, tx, ty);
    x.fillText(n, tx, ty);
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
  drawSplinters(x, { H, cx, cy }, dt) {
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
