// What a player calls a streak with: two phones, the remote with the picture of the drone, a laser pointer, a flare, the case of the
// Sentry Gun and a pouch full of magazines, and the plate for the armour. In metres, -z is forward; whatever has a screen shows it to the back, towards the eyes.
import * as THREE from 'three';
import { flameMesh } from '../blaze.js';
import { Build, rounded } from './builder.js';
import { screws } from './fittings.js';
import { glowMat } from './materials.js';
import { SCREENS, screenMat } from './screens.js';

/** outline of a rectangle with round corners, for Build.frame() */
const round = (w, h, r) => {
  const a = w / 2,
    b = h / 2;
  return [
    [-a + r, -b],
    [a - r, -b],
    [a, -b + r, a, -b],
    [a, b - r],
    [a - r, b, a, b],
    [-a + r, b],
    [-a, b - r, -a, b],
    [-a, -b + r],
    [-a + r, -b, -a, -b]
  ];
};
/** a flat thing with a screen, W x H and D thick, lying around the origin; `skin` of the shell, `inset` frame around the screen */
function slab(skin, glow, [W, H, D], [w, h], x = 0) {
  const b = new Build(glow);
  b.frame(skin, round(W, H, 0.012), -D / 2, D, 0.0022)
    .frame('black', round(W - 0.007, H - 0.007, 0.009), -D / 2 - 0.0006, 0.002, 0.0004)
    .frame('dark', round(w + 0.0024, h + 0.0024, 0.004), -D / 2 - 0.0009, 0.001, 0.0002);
  b.screen = [w, h, x, D / 2 + 0.0012];
  return b;
}
/** puts the shining pictures of a screen in front of a finished model */
function lit(b, name) {
  const { group } = b.done({}),
    [w, h, x, z] = b.screen;
  screenMat(name).forEach((mat, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, 0, z + i * 0.0002);
    m.renderOrder = i;
    group.add(m);
  });
  return group;
}
/** screw heads on the back of something, which lies at f */
const bolts = (b, f, at, r = 0.0025) => {
  for (const [x, y] of at)
    b.cyl('steel', x, y, f - 0.0004, r, 0.0011, { b: 0.0003, seg: 20 }).box('black', x, y, f + 0.0007, r * 1.3, r * 0.34, 0.0003, 0.0001);
  return b;
};
const square = (x, y) => [[-x, -y], [x, -y], [-x, y], [x, y]]; // prettier-ignore
/** the phone that calls a UAV: slim, with the corners in rubber and a stub of an aerial */
export function phoneMesh(glow) {
  const [w, h] = SCREENS.uav.size,
    b = slab('poly', glow, [0.08, 0.156, 0.011], [w, h]);
  for (const x of [-1, 1])
    for (const y of [-1, 1]) b.frame('rubber', round(0.02, 0.026, 0.006), -0.0066, 0.0132, 0.002, { x: x * 0.0315, y: y * 0.0665 });
  // back: the battery under its cover, the camera with its lamp
  b.frame('black', round(0.05, 0.078, 0.006), 0.0048, 0.0014, 0.0006, { y: -0.018 })
    .box('dark', 0, -0.049, 0.0062, 0.016, 0.005, 0.0014, 0.0005)
    .frame('black', round(0.032, 0.018, 0.005), 0.0048, 0.0022, 0.0008, { y: 0.049 })
    .cyl('dark', -0.006, 0.049, 0.0062, 0.0062, 0.0018, { b: 0.0005 })
    .cyl('glass', -0.006, 0.049, 0.0076, 0.0046, 0.0008, { b: 0.0002 })
    .cyl('glow', 0.0085, 0.049, 0.0066, 0.0014, 0.0008, { b: 0.0002 });
  bolts(b, 0.0055, square(0.0305, 0.04), 0.0021);
  b.cyl('rubber', 0.031, 0.076, 0, 0.0045, 0.024, { axis: 'y' }).cyl('dark', 0.031, 0.077, 0, 0.0056, 0.005, { axis: 'y', b: 0.001 });
  return lit(b.box('dark', -0.0405, 0.03, 0, 0.002, 0.022, 0.005, 0.0006).box('dark', -0.0405, 0.006, 0, 0.002, 0.011, 0.005, 0.0006), 'uav');
}
/** the jammer: a thick box in grey with two long aerials and red lamps */
export function jammerMesh() {
  const [w, h] = SCREENS.jam.size,
    b = slab('grey', glowMat(7, 0.5, 0.4), [0.086, 0.15, 0.02], [w, h]);
  for (const s of [-1, 1]) {
    b.cyl('dark', s * 0.029, 0.072, 0, 0.0075, 0.014, { axis: 'y' })
      .cyl('rubber', s * 0.029, 0.084, 0, 0.0052, 0.062, { axis: 'y', r2: 0.0036 })
      .cyl('dark', s * 0.029, 0.142, 0, 0.0042, 0.005, { axis: 'y', b: 0.001 })
      .cyl('glow', s * 0.029, 0.146, 0, 0.0028, 0.003, { axis: 'y' })
      .box('dark', s * 0.044, -0.01, 0, 0.004, 0.1, 0.014, 0.001);
    for (let i = 0; i < 6; i++) b.box('rubber', s * 0.0457, -0.05 + i * 0.016, 0, 0.002, 0.006, 0.012, 0.0008);
  }
  // back: ribs that lead the heat away, below them the battery
  for (let i = 0; i < 7; i++) b.box('dark', 0, 0.052 - i * 0.0085, 0.0105, 0.058, 0.0036, 0.0036, 0.0008);
  b.frame('black', round(0.06, 0.046, 0.005), 0.009, 0.0024, 0.0009, { y: -0.04 }).box('dark', 0, -0.0215, 0.0112, 0.018, 0.005, 0.0022, 0.0006);
  bolts(b, 0.01, square(0.0355, 0.0655));
  return lit(b.box('dark', 0, 0.078, 0, 0.026, 0.008, 0.012, 0.002).cyl('steel', 0, 0.081, 0, 0.0045, 0.0035, { axis: 'y', b: 0.001 }), 'jam');
}
/** the remote of the drone: a phone lying on its side between two grips */
export function remoteMesh(glow) {
  const [w, h] = SCREENS.drone.size,
    b = slab('black', glow, [0.178, 0.09, 0.013], [w, h]);
  for (const s of [-1, 1]) {
    b.box('poly', s * 0.081, 0, 0.003, 0.022, 0.094, 0.021, 0.0055)
      .cyl('dark', s * 0.081, 0.024, -0.0155, 0.0066, 0.009, { b: 0.001 })
      .cyl('rubber', s * 0.081, 0.024, -0.0195, 0.0052, 0.005, { b: 0.001 })
      .box('glow', s * 0.081, -0.006, -0.0078, 0.007, 0.0018, 0.001, 0.0004)
      .cyl('dark', s * 0.081, 0.045, 0.004, 0.0036, 0.022, { axis: 'y' })
      .cyl('steel', s * 0.081, 0.0445, 0.004, 0.0052, 0.004, { axis: 'y', b: 0.001 })
      .cyl('dark', s * 0.081, -0.024, -0.009, 0.0034, 0.0022, { b: 0.0006 });
    for (let i = 0; i < 6; i++) b.box('rubber', s * 0.081, -0.03 + i * 0.0085, 0.0134, 0.015, 0.0034, 0.0016, 0.0006);
  }
  // back: slots for the air and the battery
  b.frame('dark', round(0.07, 0.05, 0.005), 0.0055, 0.0022, 0.0008, { x: -0.022 }).box('dark', -0.022, 0.029, 0.0068, 0.02, 0.005, 0.002, 0.0006);
  for (let i = 0; i < 6; i++) b.box('dark', 0.044, 0.02 - i * 0.008, 0.0066, 0.03, 0.0032, 0.0012, 0.0004);
  return lit(bolts(b, 0.0065, square(0.0635, 0.0385)), 'drone');
}
/** the pointer that shows the shells the way: a grip for the fist with a button for the thumb, on top of it the laser */
export function pointerMesh() {
  const b = new Build(glowMat(9, 0.5, 0.3));
  b.box('black', 0, -0.012, 0, 0.031, 0.108, 0.037, 0.009)
    .box('rubber', 0, -0.014, 0.0165, 0.024, 0.08, 0.008, 0.003)
    .box('dark', 0, -0.069, 0, 0.035, 0.01, 0.041, 0.003)
    .prof(
      'olive',
      [
        [-0.037, 0.039],
        [-0.037, 0.064],
        [-0.029, 0.073],
        [0.053, 0.073],
        [0.061, 0.066],
        [0.061, 0.039]
      ],
      0.037,
      0.0045
    ) // prettier-ignore
    .cyl('dark', 0, 0.056, 0.058, 0.0162, 0.0265, { b: 0.002, bore: 0.0122, deep: 0.006, seg: 32 })
    .cyl('steel', 0, 0.056, 0.0772, 0.0172, 0.005, { b: 0.0015, seg: 32, tube: 0.0138 })
    .cyl('glass', 0, 0.056, 0.0772, 0.0122, 0.0018, { b: 0.0004, seg: 32 })
    .cyl('glow', 0, 0.056, 0.0784, 0.0038, 0.0018, { b: 0.0004 })
    .box('dark', 0, 0.0735, 0.004, 0.02, 0.004, 0.03, 0.0015)
    // the button is where the thumb comes to lie by itself, on the inside of the grip
    .box('dark', 0.0155, 0.027, 0.004, 0.004, 0.02, 0.024, 0.0015)
    .cyl('red', 0.0178, 0.027, 0.004, 0.0062, 0.004, { axis: 'x', b: 0.001 })
    .box('glow', 0, 0.074, 0.03, 0.004, 0.003, 0.004, 0.0006);
  // where the fingers lie, and the plates over the works
  for (let i = 0; i < 4; i++) b.box('rubber', 0, 0.012 - i * 0.019, 0.0188, 0.02, 0.008, 0.004, 0.0015);
  b.box('black', 0, 0.056, 0.008, 0.0394, 0.018, 0.062, 0.001).box('dark', 0, 0.056, 0.012, 0.012, 0.03, 0.08, 0); // the works inside, or grips.mjs puts the thumb in there
  screws(b, 0.0197, [[-0.017, 0.056], [0.033, 0.056]], { r: 0.0026 }); // prettier-ignore
  for (let i = 0; i < 3; i++) b.box('dark', 0, 0.05 + i * 0.006, -0.0372, 0.02, 0.0028, 0.0014, 0.0005);
  return b.done({}).group;
}
/** a hand flare; `burning` has lost its cap and shines at the top */
function flare(burning) {
  const b = new Build(glowMat(14, 2.2, 0.9));
  b.cyl('red', 0, -0.075, 0, 0.0145, 0.15, { axis: 'y', b: 0.0015 })
    .cyl('black', 0, -0.082, 0, 0.0158, 0.022, { axis: 'y', b: 0.002 })
    .cyl('white', 0, 0.028, 0, 0.0149, 0.012, { axis: 'y', b: 0.0005 })
    .cyl('white', 0, 0.048, 0, 0.0149, 0.005, { axis: 'y', b: 0.0005 })
    .cyl('dark', 0, -0.057, 0, 0.0152, 0.003, { axis: 'y', b: 0.0008 });
  // ribs of the caps
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283,
      [x, f] = [Math.sin(a) * 0.0158, Math.cos(a) * 0.0158];
    b.box('black', x, -0.071, f, 0.003, 0.014, 0.003, 0.0008, [0, -a, 0]);
    if (!burning) b.box('black', x * 1.02, 0.083, f * 1.02, 0.003, 0.024, 0.003, 0.0008, [0, -a, 0]);
  }
  if (burning) b.cyl('dark', 0, 0.074, 0, 0.0125, 0.008, { axis: 'y' }).cyl('glow', 0, 0.081, 0, 0.0105, 0.01, { axis: 'y', r2: 0.006 });
  else b.cyl('black', 0, 0.066, 0, 0.0162, 0.036, { axis: 'y', b: 0.003 }).tor('steel', 0, 0.107, 0, 0.0085, 0.0013);
  const { group } = b.done({});
  if (burning) {
    const f = flameMesh(0.09, [2.6, 0.75, 0.9]);
    f.position.y = 0.086;
    group.add(f);
  }
  return group;
}
export const flareMesh = () => flare(false);
export const torchMesh = () => flare(true);

const CASE = [0.52, 0.34, 0.16],
  /** from its handle down to the lid: there is room for fingers in between */
  BAR = 0.066;
/**
 * the case of the Sentry Gun, standing under its handle, which lies at the origin along x. The front half is the part `lid`: it
 * turns around the lower edge until the case lies open on the ground
 */
export function caseMesh(glow) {
  const [W, H, D] = CASE,
    b = new Build(glow),
    y = -H / 2 - BAR;
  const half = f => {
    const s = Math.sign(f),
      at = (w, h, r) => rounded(w, h, r, 0, y - 0.012);
    b.box('olive', 0, y, f, W, H, D / 2 - 0.004, 0.014);
    // a raised frame as on the crate, feet and corners
    b.frame('olive', at(0.36, 0.2, 0.03), s * (D / 2 - 0.0015) - 0.004, 0.008, 0.0025, { holes: [at(0.33, 0.17, 0.02)] });
    for (const x of [-1, 1]) {
      b.box('olive', x * 0.212, y, f + s * 0.038, 0.026, H - 0.13, 0.008, 0.003).box(
        'rubber',
        x * 0.15,
        y - H / 2 - 0.001,
        f,
        0.07,
        0.008,
        0.05,
        0.003
      );
      for (const q of [-1, 1]) b.box('dark', x * (W / 2 - 0.026), y + q * (H / 2 - 0.026), f, 0.06, 0.06, D / 2 + 0.002, 0.008);
    }
  };
  half(-D / 4);
  b.tube('rubber', [[-0.094, -0.067, 0], [-0.088, 0, 0], [0.088, 0, 0], [0.094, -0.067, 0]], 0.0125, 28).box('dark', 0, y, 0, W - 0.03, H - 0.03, 0.02, 0.002); // prettier-ignore
  for (const x of [-0.094, 0.094]) b.box('dark', x, -BAR + 0.002, -0.019, 0.042, 0.012, 0.034, 0.003);
  b.part('lid', [0, -H - BAR, 0]);
  half(D / 4);
  // two latches over the edge, and the lamp
  for (const x of [-0.17, 0.17])
    b.box('dark', x, -BAR + 0.001, 0.012, 0.044, 0.008, 0.05, 0.002).box('steel', x, -BAR + 0.0055, 0.006, 0.03, 0.006, 0.05, 0.002);
  b.box('dark', 0, y + 0.112, D / 2 + 0.0005, 0.12, 0.018, 0.005, 0.002).box('glow', 0, y + 0.112, D / 2 + 0.0035, 0.1, 0.006, 0.003, 0.001);
  return b.done({}).group;
}
/** a pouch with its flap thrown back, magazines looking out */
export function pouchMesh() {
  const b = new Build(glowMat(0.5, 3, 1.2));
  b.box('cloth', 0, -0.02, 0, 0.15, 0.13, 0.058, 0.014)
    .box('cloth', 0, -0.045, -0.033, 0.118, 0.066, 0.014, 0.006)
    .box('cloth', 0, -0.017, -0.036, 0.122, 0.02, 0.014, 0.005)
    .box('strap', 0, 0.0366, 0, 0.154, 0.018, 0.062, 0.004)
    .box('cloth', 0, 0.075, 0.031, 0.142, 0.085, 0.008, 0.0035, [0.2, 0, 0])
    .box('strap', 0, 0.079, 0.0265, 0.09, 0.03, 0.004, 0.0015, [0.2, 0, 0])
    .box('glow', 0, 0.0375, -0.0315, 0.04, 0.004, 0.002, 0.0006)
    // the snap of the front pocket
    .box('strap', 0, -0.022, -0.043, 0.022, 0.034, 0.003, 0.001)
    .cyl('steel', 0, -0.03, -0.0465, 0.0055, 0.0025, { b: 0.0008 });
  for (const s of [-1, 1])
    b.box('strap', s * 0.05, -0.02, 0, 0.018, 0.134, 0.062, 0.003).box('dark', s * 0.05, 0.012, -0.0315, 0.026, 0.014, 0.004, 0.0014);
  for (let i = 0; i < 4; i++) {
    const x = -0.051 + i * 0.034;
    b.box('dark', x, 0.056, 0.002, 0.0245, 0.05, 0.042, 0.003);
    for (const f of [-0.01, 0.002, 0.014]) b.box('dark', x, 0.053, f, 0.0268, 0.05, 0.005, 0.0009);
    b.box('black', x, 0.0815, 0.002, 0.0225, 0.008, 0.04, 0.0015);
    for (const [q, y] of [[-0.0045, 0.0895], [0.0045, 0.0865]]) b.cyl('brass', x + q, y, -0.014, 0.0042, 0.026, { b: 0.0008 }).cyl('brass', x + q, y, 0.012, 0.0036, 0.004, { r2: 0.0028, b: 0.0002 }).cyl('steel', x + q, y, 0.016, 0.0028, 0.007, { r2: 0.0008 }); // prettier-ignore
  }
  return b.done({}).group;
}
/** how round the chest is that plate and vest lie around */
const CHEST = 0.24;
/**
 * A plate for the vest, bent to the chest. In front the tiles of ceramic that stop a bullet, towards the body pads that soften the
 * blow, all in an olive shell with its edge bound in tape; over the top a strap to pull it out by
 */
export function plateMesh(glow) {
  const b = new Build(glow),
    [W, H, T] = [0.172, 0.216, 0.017],
    cut = 0.044,
    on = o => ({ bend: CHEST, ...o }),
    // its outline between two heights, drawn in by k all around
    part = (k, from = -1, to = 1) => {
      const wide = y => W / 2 - k - Math.max(0, y - (H / 2 - cut) + k * 0.41),
        lo = Math.max(from, -H / 2 + k),
        hi = Math.min(to, H / 2 - k),
        y = H / 2 - cut - k * 0.41;
      return [lo, ...(y > lo + 0.004 && y < hi - 0.004 ? [y] : []), hi].map(q => [q, wide(q)]);
    },
    back = f => -T / 2 - f;
  b.slab('olive', part(0), T, 0.0045, on()).slab('strap', part(-0.0014), 0.0075, 0.0014, on());
  // three pads with room for air in between, in the lower gap the line that says whose side it is on
  for (const [from, to] of [[-0.094, -0.036], [-0.029, 0.026], [0.033, 0.079]]) b.slab('poly', part(0.0135, from, to), 0.006, 0.0022, on({ f: back(0.0018) })); // prettier-ignore
  b.slab('glow', [[-0.0342, 0.026], [-0.0308, 0.026]], 0.002, 0.0006, on({ f: back(0.0006), n: 4 })); // prettier-ignore
  // what it is, for whoever packs it
  b.slab('white', [[-0.082, 0.021], [-0.058, 0.021]], 0.001, 0.0003, on({ x: 0.043, f: back(0.005), n: 3 })); // prettier-ignore
  for (const [x, y, w] of [[0.043, -0.0635, 0.0165], [0.0365, -0.0705, 0.01], [0.04, -0.0765, 0.0135]])
    b.slab('black', [[y - 0.0014, w], [y + 0.0014, w]], 0.0006, 0.0002, on({ x, f: back(0.0056), n: 2 })); // prettier-ignore
  // the tiles, those at the corners are left out
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 4; i++) {
      if (j === 4 && i % 3 === 0) continue;
      const y = -0.076 + j * 0.036;
      b.slab('dark', [[y - 0.0171, 0.0171], [y + 0.0171, 0.0171]], 0.005, 0.0016, on({ x: (i - 1.5) * 0.036, f: T / 2 + 0.0012, n: 2 })); // prettier-ignore
    }
  // the strap: up one side, over the top, down the other, sewn on
  for (const s of [-1, 1]) {
    b.slab('strap', [[0.071, 0.019], [H / 2 + 0.0015, 0.019]], 0.0024, 0.0008, on({ f: s * (T / 2 + 0.0048), n: 4 })); // prettier-ignore
    for (const x of [-0.0135, 0.0135]) b.cyl('steel', x, 0.079, s * (T / 2 + 0.0052) - 0.0015, 0.0034, 0.003, { b: 0.0008, seg: 20 });
  }
  b.slab('strap', [[H / 2 - 0.0006, 0.019], [H / 2 + 0.0024, 0.019]], T + 0.012, 0.001, on({ n: 4 })); // prettier-ignore
  return b.done({}).group;
}
/** the upper edge of one's own vest while a plate goes in: two layers of cloth with a pocket between them, bound with tape */
export function vestMesh(glow) {
  const b = new Build(glow),
    gap = 0.0225,
    on = o => ({ bend: CHEST, n: 16, ...o });
  for (const s of [-1, 1]) {
    const w = s < 0 ? 0.118 : 0.126,
      top = s < 0 ? 0 : 0.012;
    b.slab('strap', [[-0.2, w], [top - 0.02, w], [top, w - 0.02]], 0.007, 0.002, on({ f: s * gap })); // prettier-ignore
    b.slab('cuff', [[top - 0.011, w - 0.008], [top + 0.0016, w - 0.019]], 0.0102, 0.0026, on({ f: s * gap })); // prettier-ignore
    // closed at the sides
    b.slab('strap', [[-0.2, 0.004], [-0.024, 0.004]], gap * 2, 0.002, on({ x: s * 0.114, n: 1 })); // prettier-ignore
  }
  // the strip that holds the pocket shut
  b.slab('rubber', [[-0.03, 0.07], [-0.007, 0.07]], 0.0016, 0.0005, on({ f: gap - 0.0042 })); // prettier-ignore
  // webbing on the side of the body, sewn down
  for (const y of [-0.034, -0.066]) b.slab('cuff', [[y - 0.01, 0.116], [y + 0.01, 0.116]], 0.003, 0.001, on({ f: -gap - 0.0042 })); // prettier-ignore
  for (const x of [-0.08, -0.04, 0, 0.04, 0.08]) for (const y of [-0.034, -0.066]) b.slab('strap', [[y - 0.008, 0.0016], [y + 0.008, 0.0016]], 0.0016, 0.0005, on({ x, f: -gap - 0.006, n: 1 })); // prettier-ignore
  return b.done({}).group;
}
