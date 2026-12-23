// Crosshairs, one drawing per reticle type in the weapon data, and the two scope views.
import { clamp, damp, lerp, smooth } from '../util.js';
import { hipSpread } from '../weapons/data.js';
import { RED, WHITE, font } from './dom.js';
const PI = Math.PI,
  SHADE = 'rgba(0,0,0,.5)';

/** drawing helpers around the centre of the screen, every stroke with a dark edge all the way round. The square ends give the
 *  edge its corners, so every line starts and stops half its width early */
function pen(x, cx, cy, u, col) {
  const twice = (W, fn) => {
    x.lineCap = 'square';
    for (const [w, c] of [
      [W + 2, SHADE],
      [W, col]
    ]) {
      x.strokeStyle = c;
      x.lineWidth = w * u;
      x.beginPath();
      fn();
      x.stroke();
    }
    x.lineCap = 'butt';
  };
  return {
    lines: (pts, W = 2) =>
      twice(W, () => {
        for (const [x0, y0, x1, y1] of pts) {
          const k = W / 2 / Math.hypot(x1 - x0, y1 - y0),
            dx = (x1 - x0) * k,
            dy = (y1 - y0) * k;
          x.moveTo(cx + (x0 + dx) * u, cy + (y0 + dy) * u);
          x.lineTo(cx + (x1 - dx) * u, cy + (y1 - dy) * u);
        }
      }),
    arc: (r, a0, a1, W = 2) => twice(W, () => x.arc(cx, cy, r * u, a0 + W / 2 / r, Math.max(a0 + W / 2 / r, a1 - W / 2 / r))),
    dot: r => {
      for (const [q, c] of [
        [r + 1, SHADE],
        [r, col]
      ]) {
        x.fillStyle = c;
        x.beginPath();
        x.arc(cx, cy, q * u, 0, 7);
        x.fill();
      }
    }
  };
}

/** s: hip factor 1..0, spread in px, cone radius in px, charge 0..1, heat 0..1 */
const HIP = {
  cross(p, s) {
    s.fade(s.hip);
    const g = 4 + s.spread;
    p.lines([
      [-g - 8, 0, -g, 0],
      [g, 0, g + 8, 0],
      [0, g, 0, g + 8],
      [0, -g - 8, 0, -g]
    ]);
    if (s.hip > 0.4) p.dot(1.3);
  },
  chevron(p, s) {
    s.fade(s.hip);
    const g = 5 + s.spread;
    p.lines([
      [-g - 9, g * 0.3, -g, 0],
      [g, 0, g + 9, g * 0.3],
      [0, g, 0, g + 8]
    ]);
    p.dot(1.4);
  },
  ring(p, s) {
    if (s.hip > 0.05) {
      s.fade(s.hip);
      p.arc(6 + s.spread, 0, 7);
    }
    s.fade(1);
    p.dot(1.7);
  },
  spread(p, s) {
    for (let i = 0; i < 4; i++) p.arc(s.cone, (i * PI) / 2 + 0.35, ((i + 1) * PI) / 2 - 0.35, 2.2);
    p.dot(1.3);
  },
  dot(p, s) {
    s.fade(s.hip * 0.8);
    p.dot(1.8);
  },
  /** the knife: two short curves that close in when somebody is within reach */
  blade(p, s) {
    const r = s.near ? 11 : 15 + s.spread * 0.4;
    p.arc(r, -0.55, 0.55, 2.2);
    p.arc(r, PI - 0.55, PI + 0.55, 2.2);
    p.dot(1.5);
  },
  /** drop marks for lobbed grenades */
  arc(p) {
    p.arc(20, PI * 1.15, PI * 1.85);
    p.lines([
      [-7, 14, 7, 14],
      [-5, 24, 5, 24],
      [-3, 34, 3, 34]
    ]);
    p.dot(1.6);
  },
  charge(p, s) {
    const r = Math.max(9, s.cone);
    p.arc(r + 3, PI * 0.72, PI * 1.28, 2.2);
    p.arc(r + 3, -PI * 0.28, PI * 0.28, 2.2);
    if (s.hip > 0.5) p.dot(1.4);
    if (s.charge > 0) p.arc(r + 9, PI / 2 - PI * s.charge, PI / 2 + PI * s.charge, 3);
  },
  /** the brackets close in while the beam heats up */
  beam(p, s) {
    const g = lerp(17, 8, s.heat) + s.spread * 0.4;
    for (const k of [-1, 1])
      p.lines(
        [
          [k * g, -6, k * (g + 5), 0],
          [k * g, 6, k * (g + 5), 0]
        ],
        2 + s.heat
      );
    p.dot(1.4 + s.heat);
  },
  corners(p) {
    const g = 20;
    for (const s of [-1, 1])
      p.lines([
        [s * g, -g, s * g, -g * 0.45],
        [s * g, g, s * g, g * 0.45],
        [s * g, -g, s * g * 0.5, -g],
        [s * g, g, s * g * 0.5, g]
      ]);
    p.dot(1.6);
  }
};

/** the crosshair stands at this share of the farthest a shot can stray: most of them land inside */
const SHOWN = 0.7;
/** closer than this in metres, the shot goes into your own cover */
const BLOCKED = 1.3;
const recoil = L => Math.min(18, Math.abs(L.rec[0]) * 260);
/** the lines jump apart with the recoil and close again when the next shot will sit */
function sniperScope(p, x, cx, cy, u, col, L, H) {
  const R = (H * 0.41 * (0.5 + 0.5 * L.scoped)) / u, // grows with the eyepiece
    g = 26 + recoil(L);
  p.lines(
    [
      [-R, 0, -g, 0],
      [g, 0, R, 0],
      [0, g, 0, R]
    ],
    1.6
  );
  for (let i = 1; i < 5; i++) p.lines([[-6, 26 + i * 26, 6, 26 + i * 26]], 1.4);
  p.dot(1.7);
  p.arc(g, 0.2, PI - 0.2, 1.4);
  x.font = font(600, 14 * u);
  x.textAlign = 'left';
  x.fillStyle = col;
  x.fillText(`${Math.round(Math.min(999, L.range || 0))} m`, cx + 36 * u, cy + 34 * u);
  for (let i = 0; i < L.it.mag; i++) x.fillRect(cx - (36 + i * 8 + 4) * u, cy + 23 * u, 4 * u, 11 * u);
}
function combatScope(p, L) {
  const g = recoil(L) * 1.6;
  p.lines(
    [
      [-9, 13, 0, 0],
      [9, 13, 0, 0]
    ],
    2.4
  );
  p.lines(
    [
      [-60 - g, 0, -24 - g, 0],
      [24 + g, 0, 60 + g, 0]
    ],
    1.6
  );
  p.arc(92, PI * 0.8, PI * 1.2, 1.4);
  p.arc(92, -PI * 0.2, PI * 0.2, 1.4);
}

export class Reticle {
  spread = 0;
  /** show: 0 while a kill marker takes its place */
  draw(x, view, L, cam, dt, show = 1) {
    const { cx, cy, u, H } = view,
      w = L.w,
      a = smooth(L.ads),
      col = L.aim && L.aim.inR ? RED : WHITE,
      p = pen(x, cx, cy, u, col),
      toPx = deg => ((Math.tan((deg * PI) / 180) / Math.tan((cam.fov * PI) / 360)) * H) / 2 / u;
    this.spread = damp(this.spread, toPx(hipSpread(w, L)) * SHOWN, 26, dt);
    x.lineCap = 'butt';
    if (L.scoped > 0.5) {
      // the lines of the sniper scope stay clear of the middle
      x.globalAlpha = L.scoped * (w.fullScope ? 1 : show);
      if (w.fullScope) sniperScope(p, x, cx, cy, u, col, L, H);
      else combatScope(p, L);
      if (L.range < BLOCKED) {
        x.font = font(700, 14 * u);
        x.fillStyle = RED;
        x.textAlign = 'center';
        x.fillText('Blocked', cx, cy - 34 * u);
      }
      x.globalAlpha = 1;
      return;
    }
    if (L.vm.sprint > 0.5) return;
    x.globalAlpha = show;
    HIP[w.reticle](p, {
      hip: 1 - a,
      spread: this.spread,
      cone: w.cone ? toPx(lerp(w.cone, w.adsCone, a)) : 0,
      charge: w.charge ? clamp(L.charge / w.charge, 0, 1) : 0,
      heat: L.heat || 0,
      near: L.aim?.inR,
      fade: k => (x.globalAlpha = k * show)
    });
    x.globalAlpha = 1;
    const empty = L.it?.mag === 0 && L.it.res <= 0;
    if (!empty && !(L.low && a < 0.5)) return;
    x.font = font(700, 14 * u);
    x.fillStyle = empty ? RED : WHITE;
    x.textAlign = 'center';
    x.fillText(empty ? 'Empty' : 'Reload', cx, cy + 46 * u);
  }
}
