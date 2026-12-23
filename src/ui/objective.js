// What the match asks for: the three zones or the next weapon under the score, zone markers in the world, and the hint at a rope.
import { V, clamp } from '../util.js';
import { WEAPONS } from '../weapons/data.js';
import { LADDER, nextGun } from '../game/gungame.js';
import { zoneView } from '../game/zones.js';
import { font } from './dom.js';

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
    const { game: G, local: L, input: I } = this.hud,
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
        : '',
      true
    );
    this.hud.txt('hint', me?.alive && G.phase === 'play' && L.mv.grounded && L.mv.ropeNear() ? I.hint('jump') + ' Ride' : '', true);
  }
  /** canvas part: x context, view from the overlay */
  draw(x, view, o) {
    const { game: G } = this.hud;
    if (!G.zones.length || G.phase !== 'play') return;
    const u = view.u,
      L = zoneView(G);
    L.forEach((q, i) => this.chip(x, q, view.cx + (i - 1) * 46 * u, 74 * u, 34 * u, 26 * u));
    // the zone you stand in gets a large bar until it is yours
    const me = G.me,
      at = me?.alive && L.find(q => q.z.mine);
    if (at && (at.z.o !== me.team || at.z.x || at.k < 1)) this.bar(x, at, view, me);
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
  /** where a marker goes on the screen; faded near the crosshair, so that it never covers a target */
  place(o, p, view) {
    const q = o.project(p.clone().add(V(0, 2.7, 0)));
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
      w = 220 * u,
      h = 7 * u,
      y = view.cy + 118 * u,
      mine = z.o === me.team;
    x.font = font(800, 16 * u);
    x.textAlign = 'center';
    x.fillStyle = '#f5f6f7';
    x.shadowColor = 'rgba(0,0,0,.8)';
    x.shadowBlur = 4;
    x.fillText(z.x ? `${l} contested` : mine ? `Securing ${l}` : `Taking ${l}`, view.cx, y - 9 * u);
    x.shadowBlur = 0;
    slab(x, view.cx, y, w, h);
    x.fillStyle = 'rgba(0,0,0,.55)';
    x.fill();
    x.save();
    x.clip();
    x.fillStyle = z.x ? '#f5f6f7' : to;
    x.fillRect(view.cx - w / 2, y - h, w * k, h * 2);
    x.restore();
  }
}
