// What the match asks for: the three zones or the next weapon under the score and zone markers in the world.
import { V, clamp } from '../util.js';
import { WEAPONS } from '../weapons/data.js';
import { LADDER, nextGun } from '../game/gungame.js';
import { zoneView } from '../game/zones.js';
import { font } from './dom.js';
import { iconPath } from './icons.js';

/** slanted box like the ones around the scores */
function slab(x, cx, cy, w, h) {
  const s = h * 0.24;
  x.beginPath();
  x.moveTo(cx - w / 2 + s, cy - h / 2);
  x.lineTo(cx + w / 2 + s * 0.2, cy - h / 2);
  x.lineTo(cx + w / 2 - s, cy + h / 2);
  x.lineTo(cx - w / 2 - s * 0.2, cy + h / 2);
  x.closePath();
}
export class Objective {
  constructor(hud) {
    this.hud = hud;
  }
  /** DOM part, every frame */
  dom() {
    const { game: G } = this.hud,
      me = G.me,
      next = G.gunGame && me ? nextGun(me) : null;
    this.hud.cls('hud', 'gun', G.gunGame);
    this.hud.txt(
      'goal',
      G.gunGame && me
        ? `<b>${Math.min(me.score + 1, LADDER.length)}<i> / ${LADDER.length}</i></b>` +
            (next
              ? `<span>Next</span><img src="${this.hud.icons[next] || ''}" alt=""><span>${WEAPONS[next].name}</span>`
              : '<span>Last weapon</span>')
        : (G.phase === 'play' && G.ask('line')) || '',
      true
    );
  }
  /** canvas part: x context, view from the overlay */
  draw(x, view, o) {
    const { game: G } = this.hud;
    if (G.phase !== 'play') return;
    this.marks(x, view, o);
    this.task(x, view);
    if (!G.zones.length) return;
    const u = view.u,
      L = zoneView(G),
      under = G.ask('under');
    L.forEach((q, i) => this.chip(x, q, view.cx + (i - (L.length - 1) / 2) * 46 * u, 74 * u, 34 * u, 26 * u));
    if (under) this.below(x, under, view.cx, 105 * u, u);
    // the zone you stand in gets a large bar until it is yours
    const me = G.me,
      at = me?.alive && L.find(q => q.z.mine);
    if (at && !G.ms && (at.z.o !== me.team || at.z.x || at.k < 1)) this.bar(x, at, view, me);
    if (!me?.alive) return;
    for (const q of L) {
      if (q.z.mine) continue;
      const s = this.place(o, q.z.p, view);
      if (!s) continue;
      x.globalAlpha = s[2];
      this.chip(x, q, s[0], s[1], 28 * u, 22 * u);
      x.font = font(600, 12 * u);
      x.fillStyle = '#f5f6f7';
      x.shadowColor = 'rgba(0,0,0,.8)';
      x.shadowBlur = 4;
      x.fillText(Math.round(q.z.p.distanceTo(o.cam.position)) + ' m', s[0], s[1] + 25 * u);
      x.shadowBlur = 0;
      x.globalAlpha = 1;
    }
  }
  /** a text below the letters, with a sign in front of it if it has one */
  below(x, { icon, text }, cx, cy, u) {
    const size = (icon ? 16 : 13) * u,
      k = (0.75 * size) / 17;
    this.words(x, text, cx + (icon ? 11 * u : 0), cy, size);
    if (!icon) return;
    x.save();
    x.shadowColor = 'rgba(0,0,0,.8)';
    x.shadowBlur = 4;
    x.translate(cx - x.measureText(text).width / 2 - 11 * u, cy - 0.36 * size);
    x.scale(k, k);
    x.translate(-12, -12);
    x.fill(iconPath(icon), 'evenodd');
    x.restore();
  }
  words(x, text, cx, cy, size) {
    x.font = font(700, size);
    x.textAlign = 'center';
    x.fillStyle = '#f5f6f7';
    x.shadowColor = 'rgba(0,0,0,.8)';
    x.shadowBlur = 4;
    x.fillText(text, cx, cy);
    x.shadowBlur = 0;
  }
  /** what else the mode marks in the world: an icon or a letter on a plate, with the distance or a text below it */
  marks(x, view, o) {
    const { game: G } = this.hud,
      u = view.u;
    if (!G.me?.alive) return;
    for (const m of G.ask('marks') || []) {
      const s = this.place(o, m.p, view, m.up),
        far = m.p.distanceTo(o.cam.position),
        k = m.small ? 0.95 : 1;
      if (!s || (m.near && far < 9)) continue;
      x.globalAlpha = s[2];
      slab(x, s[0], s[1], 28 * u * k, 24 * u * k);
      x.fillStyle = 'rgba(0,0,0,.6)';
      x.fill();
      x.fillStyle = m.col || '#f5f6f7';
      if (m.icon) {
        x.save();
        x.translate(s[0], s[1]);
        x.scale(0.8 * u * k, 0.8 * u * k);
        x.translate(-12, -12);
        x.fill(iconPath(m.icon), 'evenodd');
        x.restore();
      } else {
        x.font = font(900, 17 * u);
        x.textAlign = 'center';
        x.fillText(m.letter, s[0], s[1] + 6 * u);
      }
      if (!m.small) this.words(x, m.text || `${Math.round(far)} m`, s[0], s[1] + 27 * u, 12 * u);
      x.globalAlpha = 1;
    }
  }
  /** what the hands are doing for the mode, or could do right here */
  task(x, view) {
    const { game: G, input } = this.hud,
      t = G.ask('task'),
      u = view.u;
    if (!t) return;
    const y = view.cy + 118 * u;
    this.words(x, t.key ? `Hold ${input.keys.name(input.keys.of(t.key), true)} ${t.text}` : t.text, view.cx, y - 9 * u, 16 * u);
    if (!t.key) this.fill(x, view.cx, y, u, clamp(t.k, 0, 1), t.col);
  }
  fill(x, cx, y, u, k, col) {
    const w = 220 * u,
      h = 7 * u;
    slab(x, cx, y, w, h);
    x.fillStyle = 'rgba(0,0,0,.55)';
    x.fill();
    x.save();
    x.clip();
    x.fillStyle = col;
    x.fillRect(cx - w / 2, y - h, w * k, h * 2);
    x.restore();
  }
  /** where a marker goes on the screen; faded near the crosshair, so that it never covers a target */
  place(o, p, view, up = 2.7) {
    const q = o.project(p.clone().add(V(0, up, 0)));
    if (!q || q[0] < 0 || q[0] > view.W) return null;
    const y = clamp(q[1], 120 * view.u, view.H - 60 * view.u),
      d = Math.hypot(q[0] - view.cx, y - view.cy) / view.u;
    return [q[0], y, clamp(d / 160, 0.25, 0.9)];
  }
  chip(x, { l, own, to, k, z }, cx, cy, w, h) {
    slab(x, cx, cy, w, h);
    x.fillStyle = 'rgba(0,0,0,.55)';
    x.fill();
    x.save();
    x.clip();
    x.globalAlpha *= z.o < 0 ? 0.75 : 1;
    x.fillStyle = z.o < 0 ? to : own;
    x.fillRect(cx - w, cy + h / 2 - h * k, w * 2, h);
    x.restore();
    if (z.x) {
      slab(x, cx, cy, w, h);
      x.strokeStyle = '#fff';
      x.lineWidth = h * 0.09;
      x.stroke();
    }
    x.font = font(900, h * 0.74);
    x.textAlign = 'center';
    x.fillStyle = '#fff';
    x.fillText(l, cx, cy + h * 0.27);
  }
  bar(x, { z, to, k, l }, view, me) {
    const u = view.u,
      y = view.cy + 118 * u,
      mine = z.o === me.team;
    this.words(x, z.x ? `${l} contested` : mine ? `Securing ${l}` : `Taking ${l}`, view.cx, y - 9 * u, 16 * u);
    this.fill(x, view.cx, y, u, k, z.x ? '#f5f6f7' : to);
  }
}
