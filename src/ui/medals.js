// Medals on the screen: at the top in the middle, below the score. One after the other they slam in with their name beside them, a glint runs
// over the metal, and the next one pushes them down into a row of small ones. The best one of a kill comes last and stays the longest.
import { clamp, damp, lerp, smooth } from '../util.js';
import { emblem, tints, REACH } from './emblems.js';
import { WHITE, font } from './dom.js';

/** seconds: from the kill to its first medal, until one has landed, how long it stays when another one waits and when it is the last, the
 *  pause between two, and until everything has faded. The kill has its own moment first, and every medal is read before the next one comes */
const FIRST = 0.5,
  SLAM = 0.13,
  NEXT = [1, 0.8], // the second one while many wait
  PAUSE = 0.2,
  STAY = 2.1,
  FADE = 0.35;
/** all in units of the HUD: height of a plate, of a small one, of the name and the line below it */
const SIZE = [0, 88, 96, 108],
  SMALL = 36,
  NAME = [0, 33, 36, 41],
  WHY = 16,
  GAP = 16;
/** more than this many never wait: ordinary ones go straight to the row */
const MOST = 4;
/** how the sound of the badge changes with its tier: [volume, rate] */
const SOUND = [null, [0.34, 1], [0.48, 1.12], [0.6, 1.26]];
const out = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export class MedalShow {
  constructor(sound) {
    this.sound = sound;
    this.scratch = document.createElement('canvas');
    this.clear();
  }
  clear() {
    this.queue = [];
    this.row = []; // the ones already shown, small
    this.now = null;
    this.sparks = [];
    this.gone = 0; // seconds since the last one had its time
    this.t = this.wait = 0; // the clock, and when the next one may come
  }
  end = 0; // where they end, in units of the HUD
  get busy() {
    return !!this.now || this.queue.length > 0;
  }
  /** L: medals of a kill, the best first; why: a line for each, or '' */
  add(L, why) {
    this.queue.push(...L.map(m => ({ m, why: why(m), from: this.t + FIRST })).reverse());
    while (this.queue.length > MOST) {
      const i = this.queue.findIndex(q => q.m.tier === 1);
      this.toRow(this.queue.splice(Math.max(0, i), 1)[0], null);
    }
    if (this.now && this.gone) this.gone = 0; // it was about to go
  }
  toRow(q, from) {
    // straight from the kill it waits like all the others
    this.row.push({ m: q.m, t: from ? 0 : Math.min(0, this.t - q.from), from, x: null });
    if (this.row.length > 8) this.row.shift();
  }
  step(dt) {
    const { now, queue } = this;
    this.dt = dt;
    this.t += dt;
    for (const r of this.row) r.t += dt;
    if (now) {
      now.t += dt;
      if (!now.landed && now.t >= SLAM) this.land(now);
      const hold = queue.length ? NEXT[+(queue.length > 2)] : STAY;
      if (now.t > hold && queue.length) {
        // it only makes room when the next one is about to come
        if (this.t >= queue[0].from - PAUSE) {
          this.toRow(now, true);
          this.now = null;
          this.wait = this.t + PAUSE;
        }
      } else if (now.t > hold) {
        this.gone += dt;
        if (this.gone > FADE) this.clear();
      }
    }
    if (!this.now && queue.length && this.t >= Math.max(this.wait, queue[0].from)) {
      this.now = Object.assign(queue.shift(), { t: 0 });
      this.gone = 0;
    }
    for (const s of this.sparks) {
      s.t += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 260 * dt;
    }
    this.sparks = this.sparks.filter(s => s.t < s.T);
  }
  land(q) {
    q.landed = true;
    const { tier, id } = q.m,
      [vol, rate] = SOUND[tier];
    // the kill itself already says that it was the head
    if (id !== 'headshot') this.sound.play('medal', { vol, rate, wet: 0.2, vary: 0 });
    for (let i = 0; i < tier * tier * 4; i++) {
      const a = Math.random() * 6.283,
        v = 90 + Math.random() * 170;
      this.sparks.push({
        x: Math.cos(a) * 40,
        y: Math.sin(a) * 40,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        t: 0,
        T: 0.3 + Math.random() * 0.35
      });
    }
  }
  /** the name with the line below it, drawn once per medal */
  lettering(q, u, d) {
    if (q.text?.u === u) return q.text;
    const { m, why } = q,
      size = NAME[m.tier] * u,
      c = document.createElement('canvas'),
      x = c.getContext('2d'),
      F = font(900, size),
      P = font(800, size * 0.62),
      W = font(600, WHY * u),
      pad = 8 * u,
      points = '+' + m.points;
    x.font = F;
    const wide = x.measureText(m.name).width;
    x.font = P;
    const more = x.measureText(points).width + 11 * u;
    x.font = W;
    const w = Math.max(wide + more, why ? x.measureText(why).width : 0) + pad * 2 + size * 0.25,
      h = size * 1.12 + (why ? WHY * u * 1.35 : 0) + pad * 2;
    c.width = Math.ceil(w * d);
    c.height = Math.ceil(h * d);
    x.scale(d, d);
    x.lineJoin = 'round';
    const [light, full] = tints(m.id),
      base = pad + size * 0.86,
      write = (t, px, f, fill, line) => {
        x.font = f;
        x.strokeStyle = 'rgba(6,6,8,.88)';
        x.lineWidth = line * u;
        x.strokeText(t, px, base);
        x.fillStyle = fill;
        x.fillText(t, px, base);
      },
      metal = x.createLinearGradient(0, base - size * 0.74, 0, base);
    metal.addColorStop(0, '#ffffff');
    metal.addColorStop(0.5, '#ffffff');
    metal.addColorStop(0.54, light);
    metal.addColorStop(1, m.tier > 1 ? full : light);
    x.save();
    x.transform(1, 0, -0.17, 1, base * 0.17, 0); // leans like everything else here
    write(m.name, pad, F, metal, 5);
    write(points, pad + wide + 11 * u, P, WHITE, 4);
    x.restore();
    if (why) {
      x.font = W;
      x.lineWidth = 3.4 * u;
      x.strokeStyle = 'rgba(6,6,8,.85)';
      x.strokeText(why, pad, base + WHY * u * 1.4);
      x.fillStyle = '#e3e7eb';
      x.fillText(why, pad, base + WHY * u * 1.4);
    }
    // with a line below it, the two together stand level with the badge
    return (q.text = { u, c, w: c.width / d, h: c.height / d, pad });
  }
  /** a picture with a band of light across it (k: from 0 to 1), as if the metal were turned */
  glint(x, img, px, py, w, h, k, a = 0.85) {
    if (k <= 0 || k >= 1) return;
    const c = this.scratch,
      s = c.getContext('2d');
    if (c.width < img.width || c.height < img.height) {
      c.width = Math.max(c.width, img.width);
      c.height = Math.max(c.height, img.height);
    }
    s.globalCompositeOperation = 'copy';
    s.drawImage(img, 0, 0);
    s.globalCompositeOperation = 'source-in';
    const W = img.width,
      H = img.height,
      band = H * 0.3,
      at = lerp(-band - H * 0.3, W + band + H * 0.3, k),
      g = s.createLinearGradient(at - band, 0, at + band, H * 0.3);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(255,255,255,${a})`);
    g.addColorStop(0.7, 'rgba(255,255,255,0)');
    g.addColorStop(0.78, `rgba(255,255,255,${a * 0.5})`);
    g.addColorStop(0.86, 'rgba(255,255,255,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, W, H);
    x.drawImage(c, 0, 0, W, H, px, py, w, h);
  }
  /** x: canvas of the HUD, d: its pixels per CSS pixel, top: where the free space begins */
  draw(x, { cx, u }, d, top) {
    const { now } = this;
    this.end = top / u + 156;
    this.prepare(u, d);
    if (!now && !this.row.length) return;
    const fade = 1 - smooth(this.gone / FADE),
      cy = top + 50 * u;
    x.save();
    if (now) this.hero(x, now, cx, cy, u, d, fade);
    // the small ones: a row in the middle, where each comes down to from its great moment
    const gap = 45 * u,
      y = cy + 76 * u;
    this.row.forEach((r, i) => {
      const to = cx + (i - (this.row.length - 1) / 2) * gap,
        k = r.from ? out(r.t / 0.22) : 1;
      r.x = r.x === null ? to : damp(r.x, to, 16, this.dt);
      const px = lerp(r.from ? (this.heroX ?? cx) : to, r.x, k),
        py = lerp(r.from ? cy : y, y, k),
        size = lerp(r.from ? SIZE[r.m.tier] : SMALL, SMALL, k) * u;
      x.globalAlpha = fade * (r.from ? 1 : clamp(r.t / 0.1, 0, 1)) * 0.96;
      this.badge(x, r.m, px, py, size, k < 1 ? SIZE[r.m.tier] * u : size, d);
    });
    x.restore();
  }
  /** draws what waits ahead of its time, one a picture, so that none of them holds up the game */
  prepare(u, d) {
    const q = this.queue.find(q => !q.text);
    if (!q) return;
    this.lettering(q, u, d);
    emblem(q.m.id, SIZE[q.m.tier] * u * d);
    emblem(q.m.id, SMALL * u * d);
  }
  badge(x, m, cx, cy, size, drawn, d) {
    const img = emblem(m.id, drawn * d),
      w = (size * REACH * 2) / 100;
    x.drawImage(img, cx - w / 2, cy - w / 2, w, w);
    return [img, cx - w / 2, cy - w / 2, w, w];
  }
  hero(x, q, cx, cy, u, d, fade) {
    const { m, t } = q,
      { tier } = m,
      [light, full] = tints(m.id),
      size = SIZE[tier] * u,
      T = this.lettering(q, u, d),
      wing = tier > 1 ? size * 0.16 : 0, // the splinters take their place
      all = size + wing + GAP * u + T.w - T.pad * 2,
      bx = cx - all / 2 + size / 2 + wing / 2,
      since = t - SLAM,
      hit = since < 0 ? 0 : Math.exp(-since * 11);
    this.heroX = bx;
    // light behind it, and rays that turn slowly for the epic ones
    if (since > 0) {
      const r = size * (0.95 + 0.25 * tier) * (1 + 0.5 * hit),
        g = x.createRadialGradient(bx, cy, 0, bx, cy, r);
      g.addColorStop(0, full);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = fade * (0.16 + 0.1 * tier + 0.5 * hit);
      x.fillStyle = g;
      x.fillRect(bx - r, cy - r, r * 2, r * 2);
      if (tier > 2) {
        x.globalAlpha = fade * 0.3 * out(since / 0.3);
        x.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = t * 0.5 + (i * 6.283) / 9;
          x.moveTo(bx, cy);
          x.lineTo(bx + Math.cos(a - 0.1) * r, cy + Math.sin(a - 0.1) * r);
          x.lineTo(bx + Math.cos(a + 0.1) * r, cy + Math.sin(a + 0.1) * r);
        }
        x.fill();
      }
      // a ring runs outwards from where it hit
      const w = clamp(since / 0.32, 0, 1);
      if (w < 1) {
        x.globalAlpha = fade * (1 - w);
        x.strokeStyle = light;
        x.lineWidth = (1 - w) * 5 * tier * u;
        x.beginPath();
        x.arc(bx, cy, size * (0.45 + 0.55 * out(w)), 0, 7);
        x.stroke();
      }
      x.globalCompositeOperation = 'source-over';
    }
    // the name comes out from behind the badge
    const k = out((since + 0.02) / 0.2),
      left = bx + size / 2 + wing + GAP * u - T.pad,
      ty = cy - T.h / 2;
    if (k > 0) {
      x.save();
      x.beginPath();
      x.rect(left, ty - 9, T.w * k + 1, T.h + 18);
      x.clip();
      x.globalAlpha = fade * k;
      const px = left - (1 - k) * 26 * u;
      x.drawImage(T.c, px, ty, T.w, T.h);
      this.glint(x, T.c, px, ty, T.w, T.h, (since - 0.34) / 0.55, 0.75);
      x.restore();
    }
    // in from large, a little too far, and back
    const far = since < 0 ? lerp(2.7, 0.9, Math.pow(clamp(t / SLAM, 0, 1), 1.6)) : 1 - 0.1 * hit * Math.cos(since * 30);
    x.globalAlpha = fade * clamp(t / 0.06, 0, 1);
    const at = this.badge(x, m, bx, cy, size * far, size, d);
    if (since > 0 && hit > 0.05) this.white(x, at, hit * 0.8);
    this.glint(x, ...at, (since - 0.22) / 0.5);
    if (tier > 1) this.glint(x, ...at, (since - 1.05) / 0.5);
    if (this.sparks.length) {
      x.globalCompositeOperation = 'lighter';
      x.strokeStyle = light;
      x.lineCap = 'butt';
      for (const s of this.sparks) {
        x.globalAlpha = fade * (1 - s.t / s.T);
        x.lineWidth = 2.2 * u;
        x.beginPath();
        x.moveTo(bx + s.x * u, cy + s.y * u);
        x.lineTo(bx + (s.x - s.vx * 0.045) * u, cy + (s.y - s.vy * 0.045) * u);
        x.stroke();
      }
      x.globalCompositeOperation = 'source-over';
    }
  }
  /** the badge flashes as it lands */
  white(x, at, a) {
    const alpha = x.globalAlpha;
    x.globalCompositeOperation = 'lighter';
    x.globalAlpha = alpha * a;
    x.drawImage(...at);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = alpha;
  }
}
