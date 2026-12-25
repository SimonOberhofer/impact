// The pictures on the phones a streak is called with. Each is one small canvas that everybody's copy of the phone shares; it is drawn
// only while the own hand holds that phone. The remote also shows what the drone sees, a real picture of the match.
import * as THREE from 'three';
import { clamp, smooth } from '../util.js';

/** size of the glass in metres, and of its picture in pixels */
export const SCREENS = {
  uav: { size: [0.072, 0.146], px: [180, 365] },
  jam: { size: [0.074, 0.136], px: [185, 340] },
  drone: { size: [0.136, 0.08], px: [272, 160] }
};
const made = {},
  ICE = '#8fd0ff',
  RED = '#ff4a3d',
  font = s => `700 ${s}px Anybody, sans-serif`;
/** what the drone sees, see inset() in render.js */
export const VIEW = new THREE.WebGLRenderTarget(256, 150, { type: THREE.HalfFloatType });

function screen(name) {
  if (made[name]) return made[name];
  const live = name === 'drone',
    m = new THREE.MeshBasicMaterial({ transparent: live, depthWrite: !live }),
    s = (made[name] = { mats: [m], glass: m });
  if (typeof document === 'undefined') return s; // grips.mjs only wants the shape
  const c = document.createElement('canvas');
  [c.width, c.height] = SCREENS[name].px;
  s.x = c.getContext('2d');
  m.map = s.tex = new THREE.CanvasTexture(c);
  s.tex.colorSpace = THREE.SRGBColorSpace;
  s.tex.anisotropy = 4;
  if (live) s.mats.unshift((s.view = new THREE.MeshBasicMaterial({ map: VIEW.texture })));
  paint(name, -1);
  return s;
}
/** the materials of a screen, from the back to the front */
export const screenMat = name => screen(name).mats;

/** the ground people can walk on, seen from above: a small picture with 3 pixels per metre, made once for every map */
const plans = new WeakMap();
export function planOf(nav, { x: X, z: Z }) {
  if (plans.has(nav)) return plans.get(nav);
  const K = 3,
    c = document.createElement('canvas');
  c.width = (2 * X + 1) * K;
  c.height = (2 * Z + 1) * K;
  const g = c.getContext('2d'),
    on = nav.N.filter(n => nav.ok[n.id]).sort((a, b) => a.y - b.y),
    low = on[0]?.y ?? 0,
    high = Math.max(low + 4, on.at(-1)?.y ?? 0);
  for (const n of on) {
    g.fillStyle = `hsl(205 60% ${24 + (34 * (n.y - low)) / (high - low)}%)`;
    g.fillRect((n.x + X) * K, (n.z + Z) * K, K, K);
  }
  const plan = { c, X, Z };
  plans.set(nav, plan);
  return plan;
}
/** the map with everybody on it inside of w x h around the middle: the long side of the map goes along the long side of the glass */
function map(x, w, h, { plan, me, foes = [] }, seen) {
  if (!plan) return;
  const { c, X, Z } = plan,
    across = X > Z !== w > h,
    k = across ? Math.min(w / (2 * Z + 1), h / (2 * X + 1)) : Math.min(w / (2 * X + 1), h / (2 * Z + 1));
  x.save();
  if (across) x.rotate(Math.PI / 2);
  x.scale(k, k);
  x.imageSmoothingEnabled = false;
  x.drawImage(c, -X - 0.5, -Z - 0.5, 2 * X + 1, 2 * Z + 1);
  const r = 4.6 / k;
  x.fillStyle = RED;
  for (const p of foes) {
    // how far down the screen this one is, from 0 to 1
    const down = 0.5 + ((across ? p.x : p.z) * k) / h;
    if (down > seen) continue;
    x.globalAlpha = 1;
    x.beginPath();
    x.arc(p.x, p.z, r, 0, 7);
    x.fill();
    x.globalAlpha = 0.35 * (1 - clamp((seen - down) * 2, 0, 1));
    x.beginPath();
    x.arc(p.x, p.z, r * (1 + (seen - down) * 9), 0, 7);
    x.fill();
  }
  x.globalAlpha = 1;
  if (me) {
    x.translate(me.p.x, me.p.z);
    x.rotate(-me.yaw);
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -r * 1.7);
    x.lineTo(r * 1.1, r * 1.2);
    x.lineTo(0, r * 0.6);
    x.lineTo(-r * 1.1, r * 1.2);
    x.fill();
  }
  x.restore();
}
/** the button a thumb presses, and the ring that runs away from it */
function button(x, X, Y, r, t, col) {
  x.strokeStyle = x.fillStyle = col;
  x.lineWidth = r * 0.12;
  x.globalAlpha = t < 0 ? 1 : 0.35;
  x.beginPath();
  x.arc(X, Y, r, 0, 7);
  x.stroke();
  x.globalAlpha *= t < 0 ? 0.3 : 1;
  x.beginPath();
  x.arc(X, Y, r * 0.78, 0, 7);
  x.fill();
  if (t > 0 && t < 0.35) {
    x.globalAlpha = 1 - t / 0.35;
    x.beginPath();
    x.arc(X, Y, r * (1 + t * 9), 0, 7);
    x.stroke();
  }
  x.globalAlpha = 1;
}
const PAINT = {
  uav(x, W, H, t, d) {
    const on = smooth(t / 0.12),
      sweep = clamp(t / 0.45, 0, 1);
    x.fillStyle = t < 0 ? '#050a10' : '#0a1826';
    x.fillRect(0, 0, W, H);
    x.save();
    x.translate(W / 2, H * 0.4);
    x.globalAlpha = 1;
    map(x, W * 0.92, H * 0.58, d, t < 0 ? -1 : sweep * 1.1);
    x.restore();
    if (on < 1) {
      x.fillStyle = `rgba(3,7,12,${0.62 * (1 - on)})`;
      x.fillRect(0, 0, W, H);
    }
    if (t > 0 && sweep < 1) {
      const y = H * (0.11 + 0.58 * sweep),
        g = x.createLinearGradient(0, y - H * 0.16, 0, y);
      g.addColorStop(0, 'rgba(143,208,255,0)');
      g.addColorStop(1, 'rgba(143,208,255,.5)');
      x.fillStyle = g;
      x.fillRect(0, y - H * 0.16, W, H * 0.16);
      x.fillStyle = '#e8f6ff';
      x.fillRect(0, y, W, 2.5);
    }
    x.fillStyle = ICE;
    x.textAlign = 'center';
    x.font = font(W * 0.15);
    x.fillText('UAV', W / 2, H * 0.075);
    button(x, W * 0.67, H * 0.81, W * 0.12, t, ICE);
    x.fillStyle = '#fff';
    x.font = font(W * 0.12);
    x.fillText(t < 0 ? 'CALL' : 'ONLINE', W * 0.67, H * 0.95);
  },
  jam(x, W, H, t) {
    x.fillStyle = t < 0 ? '#0b0605' : '#260806';
    x.fillRect(0, 0, W, H);
    // the signal of the others, torn to pieces by the push of the button
    const loud = t < 0 ? 0.16 : 0.35 + 0.65 * Math.exp(-t * 2.5),
      n = 23;
    for (let row = 0; row < 3; row++) {
      const Y = H * (0.21 + row * 0.15);
      x.strokeStyle = t < 0 ? 'rgba(255,190,170,.75)' : row === 1 ? '#fff' : RED;
      x.lineWidth = 3;
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = i / n,
          rough =
            t < 0 ? Math.sin(i * 1.1 + row * 2) : Math.sin(i * 12.9 + Math.floor(t * 30) * 7.3 + row * 5) * (0.5 + 0.5 * Math.sin(i * 3.7 + t * 40));
        x.lineTo(W * (0.08 + 0.84 * a), Y + rough * loud * H * 0.085 * Math.sin(a * Math.PI));
      }
      x.stroke();
    }
    x.fillStyle = RED;
    x.textAlign = 'center';
    x.font = font(W * 0.13);
    x.fillText('JAMMER', W / 2, H * 0.1);
    button(x, W * 0.635, H * 0.72, W * 0.14, t, RED);
    x.fillStyle = '#fff';
    x.font = font(W * 0.13);
    x.fillText(t < 0 ? 'READY' : 'ACTIVE', W * 0.635, H * 0.92);
  },
  drone(x, W, H, t) {
    x.clearRect(0, 0, W, H);
    const dark = 1 - smooth((t + 0.45) / 0.12); // the camera comes on before the start
    if (dark > 0) {
      x.fillStyle = `rgba(4,7,10,${dark})`;
      x.fillRect(0, 0, W, H);
    }
    x.strokeStyle = x.fillStyle = 'rgba(255,255,255,.92)';
    x.lineWidth = 2;
    const cx = W / 2,
      cy = H / 2,
      a = H * 0.13;
    x.beginPath();
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) (x.moveTo(cx + i * a * 0.45, cy + j * a * 0.45), x.lineTo(cx + i * a, cy + j * a)); // prettier-ignore
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = cx + i * W * 0.33,
        Y = cy + j * H * 0.38;
      x.moveTo(X - i * a * 0.8, Y);
      x.lineTo(X, Y);
      x.lineTo(X, Y - j * a * 0.8);
    } // prettier-ignore
    x.stroke();
    x.font = font(H * 0.105);
    x.textAlign = 'left';
    x.fillText(t < 0 ? 'READY' : 'HUNTING', W * 0.23, H * 0.855);
    if (t > 0 && t % 0.4 < 0.25) {
      x.fillStyle = RED;
      x.beginPath();
      x.arc(W * 0.93, H * 0.09, H * 0.035, 0, 7);
      x.fill();
    }
  }
};
/** how bright the glass is: it lights up when the call goes out */
const BRIGHT = { uav: [0.75, 1.7], jam: [0.8, 1.7], drone: [1.2, 1.3] };
/** draws a screen; t: seconds since the button was pressed, below 0 before that. d: { plan, me: { p, yaw }, foes: [places] } */
export function paint(name, t, d = {}) {
  const s = screen(name);
  if (!s.x) return;
  const [W, H] = SCREENS[name].px,
    [dim, bright] = BRIGHT[name];
  s.x.globalAlpha = 1;
  PAINT[name](s.x, W, H, t, d);
  s.glass.color.setScalar(t < 0 ? dim : bright * (1 + 0.9 * Math.exp(-t * 7)));
  s.tex.needsUpdate = true;
}
