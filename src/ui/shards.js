// Headline made of splinters. The word is cut into triangles that fly apart when something hits them
// and spring back into place. Every menu screen reuses the same field, so headings break into one another.
import { clamp } from '../util.js';
import { FONT } from './dom.js';
import { LOGO, NAME, SPOKEN } from './logo.js';
const STIFF = 170,
  DAMP = 15;

export class Shards {
  constructor(canvas) {
    this.c = canvas;
    this.x = canvas.getContext('2d');
    this.src = document.createElement('canvas');
    this.word = '';
    this.cells = [];
    this.old = [];
    this.still = false;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  resize() {
    const r = this.c.getBoundingClientRect(),
      d = Math.min(2, devicePixelRatio || 1);
    if (!r.width || (this.w === r.width * d && this.h === r.height * d)) return;
    this.d = d;
    this.c.width = this.w = Math.round(r.width * d);
    this.c.height = this.h = Math.round(r.height * d);
    if (this.word) this.build(false);
  }
  /** shows a new word: the old splinters burst away, the new ones slam in. The first one stands already, the loading screen showed it */
  set(word) {
    if (word === this.word) return;
    const fly = !!this.word && !this.calm;
    this.word = word;
    this.c.setAttribute('aria-label', word === NAME ? SPOKEN : word);
    this.resize();
    if (!this.w) return;
    this.old = !fly
      ? []
      : this.cells.map(c => ({
          ...c,
          life: 1,
          vx: c.vx + (c.cx - this.w * 0.3) * 1.6,
          vy: c.vy + (Math.random() - 0.7) * 900,
          vr: (Math.random() - 0.5) * 14
        }));
    this.oldSrc = this.src;
    this.src = document.createElement('canvas');
    this.build(fly);
  }
  /** the name of the game, exactly where the loading screen has it. The field is wider than the logo by --fly, room for the splinters */
  logo(x) {
    const fly = +getComputedStyle(this.c).getPropertyValue('--fly');
    const k = Math.min((this.h * 0.756) / 1000, this.w / fly / LOGO.w);
    x.setTransform(k, 0, 0, k, 0, (this.h - 1000 * k) / 2);
    x.fill(new Path2D(LOGO.path));
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  /** any other word: as wide as the field allows, up to the full height of the letters */
  letters(x) {
    const { w, h } = this;
    let size = h * 1.12;
    x.font = `900 ${size}px ${FONT}`;
    size *= Math.min(1, (w * 0.985) / x.measureText(this.word).width);
    x.font = `900 ${size}px ${FONT}`;
    x.textBaseline = 'alphabetic';
    const cap = x.measureText('H').actualBoundingBoxAscent;
    x.fillText(this.word, 0, cap + (h - cap) * 0.5);
  }
  build(fly) {
    const { w, h, src } = this,
      x = src.getContext('2d', { willReadFrequently: true });
    src.width = w;
    src.height = h;
    x.fillStyle = '#f5f6f7';
    this.word === NAME ? this.logo(x) : this.letters(x);
    // jittered grid, every field split along one of its diagonals
    const step = Math.max(34 * this.d, w / 38),
      nx = Math.ceil(w / step),
      ny = Math.max(2, Math.round(h / step)),
      px = [],
      a = x.getImageData(0, 0, w, h).data;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const jx = i && i < nx ? (Math.random() - 0.5) * 0.75 : 0,
          jy = j && j < ny ? (Math.random() - 0.5) * 0.75 : 0;
        px.push([((i + jx) * w) / nx, ((j + jy) * h) / ny]);
      }
    const filled = pts => {
      for (let k = 0; k < 24; k++) {
        let u = Math.random(),
          v = Math.random();
        if (u + v > 1) ((u = 1 - u), (v = 1 - v));
        const X = pts[0][0] + (pts[1][0] - pts[0][0]) * u + (pts[2][0] - pts[0][0]) * v,
          Y = pts[0][1] + (pts[1][1] - pts[0][1]) * u + (pts[2][1] - pts[0][1]) * v;
        if (a[((Y | 0) * w + (X | 0)) * 4 + 3] > 40) return true;
      }
      return false;
    };
    this.cells = [];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const q = j * (nx + 1) + i,
          [A, B, C, D] = [px[q], px[q + 1], px[q + nx + 2], px[q + nx + 1]];
        for (const t of Math.random() < 0.5
          ? [
              [A, B, C],
              [A, C, D]
            ]
          : [
              [A, B, D],
              [B, C, D]
            ]) {
          if (!filled(t)) continue;
          const cx = (t[0][0] + t[1][0] + t[2][0]) / 3,
            cy = (t[0][1] + t[1][1] + t[2][1]) / 3,
            grow = 1 + 1.2 / Math.sqrt(step),
            c = { cx, cy, p: t.map(([X, Y]) => [(X - cx) * grow, (Y - cy) * grow]), ox: 0, oy: 0, r: 0, vx: 0, vy: 0, vr: 0, wait: 0 };
          if (fly) {
            c.ox = (Math.random() - 0.2) * w * 0.35;
            c.oy = -h * (0.6 + Math.random() * 1.2);
            c.r = (Math.random() - 0.5) * 5;
            c.wait = (cx / w) * 0.12;
          }
          this.cells.push(c);
        }
      }
    this.still = !fly;
    this.dirty = true;
  }
  /** a blow at a point of the page, in CSS pixels */
  hit(X, Y, force = 1) {
    if (this.calm) return;
    const r = this.c.getBoundingClientRect(),
      x = (X - r.left) * this.d,
      y = (Y - r.top) * this.d,
      R = 260 * this.d * Math.sqrt(force);
    for (const c of this.cells) {
      const dx = c.cx + c.ox - x,
        dy = c.cy + c.oy - y,
        L = Math.hypot(dx, dy) || 1,
        k = clamp(1 - L / R, 0, 1);
      if (!k) continue;
      c.vx += (dx / L) * k * k * 2600 * force * this.d;
      c.vy += (dy / L) * k * k * 2600 * force * this.d;
      c.vr += (Math.random() - 0.5) * 30 * k * force;
      this.still = false;
    }
  }
  piece(c, src, alpha) {
    const x = this.x,
      cos = Math.cos(c.r),
      sin = Math.sin(c.r);
    x.globalAlpha = alpha;
    x.setTransform(cos, sin, -sin, cos, c.cx + c.ox, c.cy + c.oy);
    x.save();
    x.beginPath();
    for (const p of c.p) x.lineTo(p[0], p[1]);
    x.closePath();
    x.clip();
    x.drawImage(src, -c.cx, -c.cy);
    x.restore();
  }
  draw(dt) {
    if (!this.w || (this.still && !this.dirty && !this.old.length)) return;
    const x = this.x;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.w, this.h);
    this.old = this.old.filter(c => (c.life -= dt * 3.2) > 0);
    for (const c of this.old) {
      c.vy += 2600 * dt;
      c.ox += c.vx * dt;
      c.oy += c.vy * dt;
      c.r += c.vr * dt;
      this.piece(c, this.oldSrc, Math.min(1, c.life * 1.6));
    }
    x.globalAlpha = 1;
    if (this.still) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(this.src, 0, 0);
      this.dirty = false;
      return;
    }
    let busy = false;
    const n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n;
    for (const c of this.cells) {
      if (c.wait > 0) {
        c.wait -= dt;
        busy = true;
        continue;
      }
      for (let i = 0; i < n; i++) {
        c.vx += (-STIFF * c.ox - DAMP * c.vx) * h;
        c.vy += (-STIFF * c.oy - DAMP * c.vy) * h;
        c.vr += (-STIFF * c.r - DAMP * c.vr) * h;
        c.ox += c.vx * h;
        c.oy += c.vy * h;
        c.r += c.vr * h;
      }
      if (Math.abs(c.ox) + Math.abs(c.oy) > 0.4 || Math.abs(c.vx) + Math.abs(c.vy) > 6 || Math.abs(c.r) > 0.004) busy = true;
      this.piece(c, this.src, 1);
    }
    x.globalAlpha = 1;
    if (!busy) {
      for (const c of this.cells) c.ox = c.oy = c.r = c.vx = c.vy = c.vr = 0;
      this.still = this.dirty = true;
    }
  }
}
