// The badges of the medals, drawn here and nowhere else: a plate with a metal rim, enamel in the colour of its family, a symbol on it,
// and splinters behind it for the rare ones. Everything lies on a square from -50 to 50. Each badge is drawn once per size and kept.
import { clamp } from '../util.js';
import { MEDALS } from '../game/medals.js';
import { SKULL, SKULL_CRACK, SKULL_FACE, SKULL_SHADE, iconPath } from './icons.js';

/** colour of the enamel [light, full, deep] and outline of the plate, half of it, from the top to the bottom */
const FAMILY = {
  aim: { col: ['#ff7466', '#e0232b', '#5a0710'], half: [[0, -46], [10, -39], [31, -39], [40, -27], [36, 14], [0, 47]] }, // prettier-ignore
  multi: { col: ['#ffd77a', '#f0901a', '#6b2f04'], half: [[0, -41], [27, -41], [47, 0], [27, 41], [0, 41]] }, // prettier-ignore
  streak: { col: ['#cfa6ff', '#7b3bea', '#260c5e'], half: [[0, -48], [15, -33], [41, -33], [35, 4], [40, 31], [14, 33], [0, 47]] }, // prettier-ignore
  rival: { col: ['#8ec5ff', '#2c6fe0', '#0a2459'], half: [[0, -36], [12, -42], [38, -38], [41, -8], [27, 26], [0, 46]] }, // prettier-ignore
  feat: { col: ['#86f2e6', '#109c9d', '#043c40'], half: [[0, -47], [11, -43], [43, -11], [43, 11], [11, 43], [0, 47]] }, // prettier-ignore
  blast: { col: ['#ffb784', '#e8541a', '#571a06'], half: [[0, -43], [19, -43], [43, -19], [43, 19], [19, 43], [0, 43]] }, // prettier-ignore
  steel: { col: ['#93a5b8', '#43566b', '#141c25'], half: [[0, -45], [28, -34], [40, -10], [30, 28], [0, 46]] } // prettier-ignore
};
/** metal of the rim by tier: in the dark and in the light */
const METAL = [null, [[62, 70, 80], [236, 242, 248]], [[112, 66, 14], [255, 232, 160]], [[126, 96, 60], [255, 250, 232]]]; // prettier-ignore
const LIGHT = [-0.5, -0.87];

const P = d => new Path2D(d);
// symbols that the icon set does not have, 24 px high like the icons
const KNIFE = P('M12 0L15.2 5.500V14.500H8.800V5.500zM6.500 15.500H17.500V18H13.900V24H10.100V18H6.500z'),
  DROP = P('M12 0.500L16 7 19.500 13V17.500L16 22 12 23.500 8 22 4.500 17.500V13L8 7zM8 14.500L7.500 17 10 20 11.500 20 9.500 17z'),
  GHOST = P('M12 1L18 3.500 20.500 9V22.500L16.800 19.500 14.400 22.500 12 19.500 9.600 22.500 7.200 19.500 3.500 22.500V9L6 3.500zM7.500 8.500V13L11 11.500V9.500zM16.500 8.500V13L13 11.500V9.500z'), // prettier-ignore
  HEART = P('M12 22.500L2 12V6L6 2H9.500L12 5 14.500 2H18L22 6V12zM3.500 11H8L10 7.500 12.500 15 14.500 11H20.500V9.300H13.500L12.600 11 10.200 4.500 7 9.300H3.500z'), // prettier-ignore
  POWER = P('M10.200 0.500H13.800V12H10.200zM7.500 3.500V7.800L5.500 11V15L9 18.800H15L18.500 15V11L16.500 7.800V3.500L20 5.800 22.500 10.200V16.500L16.800 22.800H7.200L1.500 16.500V10.200L4 5.800z'), // prettier-ignore
  TURN = P('M2 9L9 2V6H17L22 11V14H18V12L15.500 10H9V16zM22 15L15 22V18H7L2 13V11L6 11V12L8.500 14H15V9.500z'),
  RISE = P('M1 19.500L8 11.500 12 15.500 17 8.500 13.500 7 22.500 2 23 12.500 19.800 10.200 12.300 20.800 8 16.500 4 21.500z'),
  FLAME = P('M12.500 0L14 6 18 10.500 18.500 7.500 21 13V17.500L17.500 22 14.500 23.500 16 19.500 12 14 8.500 19.500 9.800 23.500 6.500 22 3 17.500V12.500L6.500 7.500 7.500 11z'), // prettier-ignore
  BOLT = P('M14.500 0L4 13.500H10.500L7.500 24 20 9.500H13z'),
  CROWN = P('M1 6L7 11.500 12 2 17 11.500 23 6 20.500 18H3.500zM3.500 19.500H20.500V22.500H3.500z'),
  FAR = P('M12 0.500L15.200 1 14.700 3.600A8.800 8.800 0 0 0 9.300 3.600L8.800 1zM11 5.500H13V9H11zM23.500 12L23 15.200 20.400 14.700A8.800 8.800 0 0 0 20.400 9.300L23 8.800zM18.500 11V13H15V11zM12 23.500L8.800 23 9.300 20.400A8.800 8.800 0 0 0 14.700 20.400L15.200 23zM13 18.500H11V15H13zM.500 12L1 8.800 3.600 9.300A8.800 8.800 0 0 0 3.600 14.700L1 15.200zM5.500 13V11H9V13zM12 10.200L13.800 12 12 13.800 10.200 12z'), // prettier-ignore
  HORNS = P('M-9 -8L-15 -11 -16.500 -19 -10.500 -14.500 -5 -13zM9 -8L15 -11 16.500 -19 10.500 -14.500 5 -13z');

/** a symbol with light from above and its shadow on the enamel; s: size, turn: degrees */
function sym(x, path, s = 2.2, { dx = 0, dy = 0, turn = 0, mid = 12, tint } = {}) {
  x.save();
  x.translate(dx, dy);
  x.rotate((turn * Math.PI) / 180);
  x.scale(s, s);
  x.translate(-mid, -mid);
  x.save();
  x.translate(0.5, 1.1);
  x.fillStyle = 'rgba(0,0,0,.5)';
  x.fill(path, 'evenodd');
  x.restore();
  const [u, v] = [Math.sin((turn * Math.PI) / 180) * 12, Math.cos((turn * Math.PI) / 180) * 12], // down, however it is turned
    g = x.createLinearGradient(mid - u, mid - v, mid + u, mid + v);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.5, tint || '#f0f3f6');
  g.addColorStop(0.52, tint || '#cfd6de');
  g.addColorStop(1, tint || '#aab4c0');
  x.fillStyle = g;
  x.fill(path, 'evenodd');
  x.restore();
}
/** the skull of this game, s: size; dark: what is dark in it */
function skull(x, s, dx, dy, dark, crack) {
  x.save();
  x.translate(dx, dy);
  x.scale(s, s);
  x.lineJoin = 'miter';
  x.strokeStyle = dark;
  x.lineWidth = 3;
  x.stroke(SKULL);
  x.fillStyle = '#fff';
  x.fill(SKULL);
  x.fillStyle = '#b4bdc8';
  x.fill(SKULL_SHADE);
  x.fillStyle = dark;
  x.fill(SKULL_FACE);
  if (crack) x.fill(SKULL_CRACK);
  x.restore();
}
const skulls = (s, at) => (x, dark) => at.forEach(([dx, dy, k = 1]) => skull(x, s * k, dx, dy, dark));
const own = (path, s, o) => (x, dark) => sym(x, typeof path === 'string' ? iconPath(path) : path, s, o);

/** every medal: its family and what is on it */
const LOOK = {
  multi2: ['multi', skulls(1.32, [[-15, 0], [15, 0]])], // prettier-ignore
  multi3: ['multi', skulls(1.2, [[-18, 8], [18, 8], [0, -8, 1.12]])], // prettier-ignore
  multi4: ['multi', skulls(1.02, [[0, -21], [-23, 0], [23, 0], [0, 17, 1.2]])], // prettier-ignore
  multi5: ['multi', skulls(0.94, [[-14, -20], [14, -20], [-25, 9], [25, 9], [0, 12, 1.42]])], // prettier-ignore
  multi6: ['multi', (x, dark) => (skulls(0.8, [[0, -27], [-24, -16], [24, -16], [-25, 14], [25, 14]])(x, dark), skull(x, 1.75, 0, 8, dark, true))], // prettier-ignore
  spree: ['streak', own(FLAME, 2.35)],
  unstoppable: ['streak', own(BOLT, 2.5)],
  untouchable: ['streak', own(CROWN, 2.35)],
  collateral: [
    'aim',
    (x, dark) => {
      skulls(1.3, [[-15, 1], [15, 1]])(x, dark); // prettier-ignore
      // the bullet, right through both
      for (const [fill, h] of [
        [dark, 5],
        ['#ffd77a', 2.2]
      ]) {
        // prettier-ignore
        trace(x, [[-36, -8 - h * 0.4], [22, -8 - h], [36, -8], [22, -8 + h], [-36, -8 + h * 0.4]]); // prettier-ignore
        x.fillStyle = fill;
        x.fill();
      }
    }
  ],
  noscope: ['aim', own('noscope', 2.25, { dy: -3 })],
  headshot: ['aim', (x, dark) => skull(x, 2, 0, -2, dark, true)],
  longshot: ['aim', own(FAR, 2.25, { dy: -3 })],
  first: ['aim', own(DROP, 2.3, { dy: -4 })],
  backstab: ['steel', own(KNIFE, 2.35, { turn: 180, dy: -2 })],
  blade: ['steel', own(KNIFE, 2.4, { turn: 40 })],
  knockout: ['steel', own('melee', 2.4)],
  airborne: ['feat', own('air', 2.2)],
  fall: ['feat', own('fall', 2.1)],
  afterlife: ['feat', own(GHOST, 2.25)],
  close: ['feat', own(HEART, 2.25, { dy: 2 })],
  comeback: ['feat', own(RISE, 2.2)],
  bullseye: ['steel', own('dagger', 2.3)],
  sentback: [
    'blast',
    (x, dark) => (
      sym(x, TURN, 2.5, { dy: 1 }),
      x.beginPath(),
      x.arc(0, 1, 12, 0, 7),
      (x.fillStyle = dark),
      x.fill(),
      sym(x, iconPath('grenade'), 0.95, { dy: 1 })
    )
  ],
  attached: ['blast', own('sticky', 2.2)],
  burnt: ['blast', own('fire', 2.25)],
  dazzled: ['feat', own('flash', 2.25)],
  slam: ['blast', own('slam', 2.25)],
  strike: ['blast', own('strike', 2.3)],
  crushed: ['blast', own('crate', 2.3)],
  shutdown: ['rival', own(POWER, 2.2, { dy: -1 })],
  shutdown2: ['rival', own(POWER, 2.2, { dy: -1 })],
  revenge: ['rival', (x, dark) => (sym(x, KNIFE, 2.2, { turn: 38, dy: -2 }), sym(x, KNIFE, 2.2, { turn: -38, dy: -2 }))],
  payback: ['rival', own(TURN, 2.15, { dy: -2 })],
  nemesis: ['rival', (x, dark) => (sym(x, HORNS, 1.75, { mid: 0, dy: 4 }), skull(x, 1.75, 0, 4, dark))],
  avenger: ['rival', (x, dark) => (sym(x, KNIFE, 2.3, { dy: -2 }), wings(x))]
};
/** two strokes on each side of the blade */
function wings(x) {
  x.fillStyle = '#dfe5ec';
  for (const s of [-1, 1])
    for (const [y, w] of [
      [-12, 17],
      [-2, 13]
    ]) {
      // prettier-ignore
      x.beginPath();
      for (const [px, py] of [[11, y + 8], [11 + w, y - 4], [11 + w - 2, y + 4], [11, y + 14]]) x.lineTo(px * s, py); // prettier-ignore
      x.fill();
    }
}

const outline = half => [...half, ...half.filter(([x]) => x).reverse().map(([x, y]) => [-x, y])], // prettier-ignore
  shrink = (L, k) => L.map(([x, y]) => [x * k, y * k]),
  trace = (x, L) => {
    x.beginPath();
    for (const [px, py] of L) x.lineTo(px, py);
    x.closePath();
  },
  mix = ([a, b], k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k))})`;

/** a rim out of one flat piece per edge, each as bright as it faces the light; dent: it leads inwards */
function rim(x, from, to, metal, dent) {
  from.forEach((a, i) => {
    const j = (i + 1) % from.length,
      b = from[j],
      n = [b[1] - a[1], a[0] - b[0]],
      l = Math.hypot(...n) || 1,
      k = ((n[0] * LIGHT[0] + n[1] * LIGHT[1]) / l) * (dent ? -1 : 1);
    trace(x, [a, b, to[j], to[i]]);
    x.fillStyle = x.strokeStyle = mix(metal, clamp(0.5 + 0.5 * k, 0, 1) ** 1.3);
    x.lineWidth = 0.4;
    x.fill();
    x.stroke();
  });
}
/** what sticks out behind the plate of a rare medal: splinters, more of them for an epic one */
function splinters(x, tier, metal, col) {
  const blades = tier > 2 ? [[-58, 36, 7], [-30, 43, 9], [-2, 45, 9], [26, 40, 8]] : [[-26, 38, 7], [2, 42, 8], [28, 36, 7]]; // prettier-ignore
  for (const s of [-1, 1])
    for (const [turn, len, w] of blades) {
      x.save();
      x.scale(s, 1);
      x.rotate((turn * Math.PI) / 180);
      const tip = [30 + len * (tier > 2 ? 0.95 : 0.72), -2];
      for (const [side, k] of [
        [-w, 0.95],
        [w, 0.35]
      ]) {
        // prettier-ignore
        trace(x, [[24, 0], [32, side], tip]); // prettier-ignore
        x.fillStyle = mix(metal, k);
        x.fill();
      }
      trace(x, [[40, 0], [44, -2.500], [tip[0] - 7, -1.500], [44, 1.500]]); // prettier-ignore
      x.fillStyle = col[1];
      x.fill();
      x.restore();
    }
}
/** the badge of a medal on a square from -50 to 50; the splinters reach out to 75 */
function draw(x, id) {
  const { tier } = MEDALS[id],
    [family, symbol] = LOOK[id],
    { col, half } = FAMILY[family],
    metal = METAL[tier],
    out = outline(half),
    dark = col[2];
  x.lineJoin = 'miter';
  if (tier > 1) splinters(x, tier, metal, col);
  trace(x, shrink(out, 1.06));
  x.fillStyle = '#0b0b0c';
  x.fill();
  rim(x, out, shrink(out, 0.91), metal);
  rim(x, shrink(out, 0.91), shrink(out, 0.84), metal, true);
  const field = shrink(out, 0.84);
  trace(x, field);
  const g = x.createRadialGradient(-8, -18, 4, 0, 0, 52);
  g.addColorStop(0, col[0]);
  g.addColorStop(0.42, col[1]);
  g.addColorStop(1, col[2]);
  x.fillStyle = g;
  x.fill();
  x.save();
  x.clip();
  // the two strokes of the logo in the enamel
  x.fillStyle = 'rgba(255,255,255,.13)';
  for (const [a, w] of [
    [-26, 13],
    [-6, 5]
  ]) {
    // prettier-ignore
    trace(x, [[a + 16, -50], [a + 16 + w, -50], [a - 16 + w, 50], [a - 16, 50]]); // prettier-ignore
    x.fill();
  }
  x.restore();
  symbol(x, dark);
}

/** half the width of a drawing, splinters included */
export const REACH = 76;
const kept = new Map();
/** the finished badge as a canvas, px: how many pixels the plate is high */
export function emblem(id, px) {
  const key = id + Math.round(px);
  if (!kept.has(key)) {
    if (kept.size > 90) kept.clear(); // the window has changed its size many times
    const c = document.createElement('canvas'),
      x = c.getContext('2d');
    c.width = c.height = Math.ceil((px * REACH * 2) / 100);
    x.scale(px / 100, px / 100);
    x.translate(REACH, REACH);
    draw(x, id);
    kept.set(key, c);
  }
  return kept.get(key);
}
/** the same for a page: a canvas of its own, as high as the text around it */
export function picture(id) {
  const c = document.createElement('canvas'),
    img = emblem(id, 96);
  c.width = c.height = img.width;
  c.getContext('2d').drawImage(img, 0, 0);
  c.className = 'medal';
  return c;
}
/** the colours of a medal, for its name and its light */
export const tints = id => FAMILY[LOOK[id][0]].col;
