// Health on the canvas: one long bar for the health, above it a short stroke for every plate, and one number for both together.
// A damaged plate gets shorter and leaves its empty outline, the next one fills while it is put in by hand, and strokes that
// only a kill can fill are crossed out. What is hit cracks off, what comes back slams in,
// plus red splinters driving in from the side of the screen the damage came from.
import { angDiff, clamp, damp, smooth } from '../util.js';
import { PLATES } from '../weapons/data.js';
import { RED, SHIELD, WHITE, font } from './dom.js';
const HEALTH = 100,
  WIDTH = 340,
  /** height of the bar and of the strokes, and the gaps between them, in units of the view */
  BAR = 14,
  STROKE = 8,
  GAP = 6,
  SLANT = 0.25,
  /** health falls off the bar in pieces of this much */
  CHIP = 9;

export class Vitals {
  constructor(sound) {
    this.sound = sound;
    this.bits = []; // pieces falling off the bar
    this.splinters = [];
    this.reset();
  }
  reset() {
    this.hp = this.sh = 0;
    this.trail = [0, 0]; // health and shield, following a loss with a delay
    this.shown = 0; // the number, counting along
    this.pop = new Float32Array(8);
    this.hold = this.jolt = 0;
    this.rest = 1;
    this.byHand = 0; // seconds for which a plate that comes in was put in by hand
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
  step({ hp, sh, traits }, going, dt, box) {
    const now = hp + sh,
      full = HEALTH + traits.plates * PLATES.hp,
      won = sh - this.sh;
    this.byHand = going > 0 ? 0.6 : this.byHand - dt;
    if (this.fresh) {
      this.trail = [hp, sh];
      this.shown = now;
      this.fresh = false;
    } else {
      // plates that come by themselves have a sound here, one put in by hand has its own in the clip
      if (won > 12 && this.byHand <= 0) this.sound.play('heal', { vol: 0.55, vary: 0, rate: 0.85 + now / 700 });
      for (let i = 0; i < traits.plates; i++) {
        const edge = i * PLATES.hp,
          top = edge + PLATES.hp;
        if (this.sh > edge && sh <= edge) this.crack(this.stroke(i, box), SHIELD, 6);
        // several arrive one after the other
        if (won > 12 && sh > edge && this.sh < top - 0.5) this.pop[i] = 1 + Math.max(0, i - Math.floor(this.sh / PLATES.hp)) * 0.3;
      }
      const lost = this.hp - hp;
      if (lost >= 1) {
        const [x, y, w, h] = this.bar(box);
        this.crack([x + (w * hp) / HEALTH, y, (w * lost) / HEALTH, h], RED, Math.min(14, Math.ceil(lost / CHIP) * 2));
      }
      if (now < this.hp + this.sh - 1) this.hold = 0.22;
    }
    this.hp = hp;
    this.sh = sh;
    this.hold -= dt;
    this.trail = [hp, sh].map((v, i) => (this.trail[i] < v ? v : this.hold > 0 ? this.trail[i] : damp(this.trail[i], v, 9, dt)));
    this.shown = Math.abs(this.shown - now) < 1 ? now : damp(this.shown, now, 22, dt);
    for (let i = 0; i < this.pop.length; i++) this.pop[i] = Math.max(0, this.pop[i] - dt * 4);
    this.jolt = damp(this.jolt, 0, 9, dt);
    this.rest = damp(this.rest, now > full - 1 ? 0.6 : 1, now > full - 1 ? 2 : 20, dt);
  }
  get low() {
    return this.hp <= HEALTH / 2;
  }
  /** left edge, top, width and height of the bar, and of stroke i above it */
  bar({ x, y, w, u }) {
    return [x, y - BAR * u, w, BAR * u];
  }
  stroke(i, { x, y, w, u, n }) {
    const each = (w - (n - 1) * GAP * u) / n,
      h = STROKE * u,
      up = (BAR + GAP) * u + h;
    return [x + i * (each + GAP * u) + up * SLANT, y - up, each, h];
  }
  crack([px, py, w, h], c, n) {
    for (let k = 0; k < n; k++) {
      const s = () => (Math.random() - 0.5) * h * 1.1;
      this.bits.push({
        x: px + w * Math.random(),
        y: py + h * Math.random(),
        vx: (Math.random() - 0.5) * 14 * h,
        vy: (-4 - Math.random() * 11) * h,
        vr: (Math.random() - 0.5) * 16,
        r: 0,
        p: [s(), s(), s(), s(), s(), s()],
        t: 0,
        c
      });
    }
  }
  /** going: how far the plate in the hand is, from 0 to 1. foot: the lower edge of the bar, as in the match unless given */
  draw(x, view, me, dt, going = 0, foot = view.H - 44 * view.u) {
    const { cx, u } = view,
      { traits } = me,
      box = { w: WIDTH * u, u, n: traits.plates };
    box.x = cx - box.w / 2 + (Math.random() - 0.5) * 9 * this.jolt * u;
    box.y = foot + (Math.random() - 0.5) * 7 * this.jolt * u;
    this.step(me, going, dt, box);
    const path = (X, Y, w, h) => {
        const s = h * SLANT;
        x.beginPath();
        x.moveTo(X + s, Y);
        x.lineTo(X + w + s, Y);
        x.lineTo(X + w - s, Y + h);
        x.lineTo(X - s, Y + h);
        x.closePath();
      },
      slab = (X, Y, w, h, c) => {
        if (w <= 0) return;
        x.fillStyle = c;
        path(X, Y, w, h);
        x.fill();
      },
      colour = this.low ? RED : WHITE,
      // when there is not much left it beats
      pulse = this.hp + this.sh < 50 ? 0.72 + 0.28 * Math.sin(performance.now() / 95) : 1;
    x.globalAlpha = this.rest;
    const [bx, by, bw, bh] = this.bar(box);
    slab(bx, by, bw, bh, 'rgba(0,0,0,.5)');
    slab(bx, by, (bw * this.trail[0]) / HEALTH, bh, this.low ? WHITE : RED); // what was just lost stands out from the rest
    x.globalAlpha = this.rest * pulse;
    slab(bx, by, (bw * this.hp) / HEALTH, bh, colour);
    x.globalAlpha = this.rest;
    x.lineWidth = 1.5 * u;
    for (let i = 0; i < box.n; i++) {
      const [px, py, w, h] = this.stroke(i, box),
        part = v => clamp(v / PLATES.hp - i, 0, 1),
        k = this.pop[i],
        z = Math.min(1, k * k) * 7 * u, // they arrive oversized, as soon as it is their turn
        full = k > 1 ? 0 : part(this.sh);
      slab(px, py, w, h, 'rgba(0,0,0,.5)');
      if (k <= 1) slab(px, py, w * part(this.trail[1]), h, RED);
      if (going > 0) {
        x.globalAlpha = 0.55 + 0.25 * going;
        slab(px, py, w * part(this.sh + going * PLATES.hp), h, WHITE);
        x.globalAlpha = this.rest;
      }
      slab(px - (full && z / 2), py - (full && z / 2), w * full + (full && z), h + (full && z), SHIELD);
      if (full >= 1) continue;
      x.globalAlpha = this.rest * (traits.hand ? 0.75 : 0.4);
      x.strokeStyle = SHIELD;
      path(px, py, w, h);
      x.stroke();
      if (!traits.hand && !full) {
        path(px, py + h / 2 - 0.5 * u, w, u); // crossed out: no hand can fill it
        x.stroke();
      }
      x.globalAlpha = this.rest;
    }
    x.font = font(900, 27 * u);
    x.textAlign = 'right';
    x.lineJoin = 'round';
    x.lineWidth = 4 * u;
    x.strokeStyle = 'rgba(0,0,0,.55)';
    x.fillStyle = this.sh > 0 ? WHITE : colour;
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
