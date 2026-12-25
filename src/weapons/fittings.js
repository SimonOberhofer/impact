// Pieces that several weapons share: grips, barrels, screws, magazines and sights. See builder.js for the kit they are made of.
import * as THREE from 'three';
import { rounded } from './builder.js';

export const mirror = f => { for (const s of [-1, 1]) f(s); };
export const RED = [6, 0.5, 0.35];
/** raked pistol grip: a bump below the trigger, a swell for the palm and a web that catches the hand */
const GRIP = [[0.021, 0.004], [0.0125, -0.022, 0.014, -0.008], [0.0165, -0.034, 0.0165, -0.029], [0.007, -0.052, 0.0145, -0.043], [-0.0135, -0.106, 0.0, -0.075], [-0.05, -0.109, -0.032, -0.115], [-0.0425, -0.062, -0.0505, -0.088], [-0.032, -0.02, -0.034, -0.04], [-0.045, 0.006, -0.036, -0.006]];
export const grip = (b, mat = 'poly', w = 0.031) => {
  b.prof(mat, GRIP, w, 0.0105);
  // fine grooves on the sides, a screw and a cap at the bottom
  mirror(s => { for (let i = 0; i < 9; i++) b.box(mat, (s * w) / 2, -0.032 - i * 0.0068, -0.0165 - i * 0.0024, 0.0016, 0.0031, 0.019 - Math.abs(i - 4) * 0.0014, 0.0006, [-0.28, 0, 0]); });
  return b.box('rubber', 0, -0.1085, -0.0315, w * 0.74, 0.004, 0.031, 0.0015, [-0.05, 0, 0]);
};
export const barrel = (b, y, f0, f1, r, mat = 'blued') => b.cyl(mat, 0, y, f0, r, f1 - f0, { bore: r * 0.5 });
/** loop for a sling under a stock or handguard, y is the surface above it */
export const swivel = (b, y, f) => b.box('steel', 0, y - 0.002, f, 0.011, 0.008, 0.008, 0.0015).tor('steel', 0, y - 0.0125, f, 0.0085, 0.0016, { seg: 20, rot: [0, Math.PI / 2, 0] });
/** slotted screw heads at [f, y], on both sides or only on side `s`; x is the surface they sit on */
export const screws = (b, x, at, { r = 0.0034, s: side } = {}) => {
  for (const s of side ? [side] : [-1, 1]) at.forEach(([f, y], i) => b.cyl('steel', s * (x - 0.0004), y, f, r, 0.0016, { axis: 'out', seg: 16 }).box('black', s * (x + 0.0011), y, f, 0.0005, r * 1.3, r * 0.34, 0.0001, [0.6 + i * 1.1, 0, 0]));
  return b;
};
/** raised rim on both sides of a housing: the outline and the same one drawn in by `t` */
export const rim = (b, mat, x, pts, t = 0.0035) => {
  const n = pts.length, cx = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n;
  const hole = pts.map(([f, y]) => [f - Math.sign(f - cx) * t, y - Math.sign(y - cy) * t]);
  mirror(s => b.prof(mat, pts, 0.0026, 0.0007, { x: s * x, holes: [hole] }));
  return b;
};
/** receiver set shared by the M4A1 and the M16A4 */
export function ar15(b, furniture) {
  b.prof('dark', [[-0.078, 0.046], [-0.08, 0.03], [-0.058, 0.004, -0.076, 0.008], [0.024, 0.002], [0.056, 0.004], [0.06, -0.026], [0.128, -0.02], [0.136, 0.046]], 0.031, 0.004);
  b.prof('dark', [[-0.08, 0.046], [-0.08, 0.074], [-0.064, 0.087], [0.134, 0.087], [0.142, 0.08], [0.142, 0.05], [0.136, 0.046]], 0.035, 0.006);
  b.box('black', 0.0165, 0.063, 0.058, 0.004, 0.02, 0.066, 0.001).box('steel', 0.0172, 0.064, 0.055, 0.004, 0.012, 0.05, 0.001);
  b.box('dark', 0.0185, 0.049, 0.06, 0.004, 0.006, 0.07, 0.001).prof('dark', [[0.004, 0.056], [0.02, 0.056], [0.018, 0.076], [0.008, 0.076]], 0.011, 0.002, { x: 0.017 });
  b.cyl('dark', 0.012, 0.068, -0.05, 0.008, 0.03).cyl('dark', 0.012, 0.068, -0.058, 0.0062, 0.012);
  mirror(s => b.cyl('steel', s * 0.0155, 0.026, -0.05, 0.0034, 0.002, { axis: 'out' }).cyl('steel', s * 0.0155, 0.026, 0.116, 0.0034, 0.002, { axis: 'out' }));
  b.box('dark', -0.017, 0.024, 0.008, 0.005, 0.005, 0.02, 0.001).cyl('dark', -0.0185, 0.024, 0.0, 0.0055, 0.004, { axis: 'x' }).box('dark', -0.0175, 0.036, 0.062, 0.004, 0.024, 0.009, 0.001).cyl('dark', 0.0155, 0.022, 0.05, 0.005, 0.004, { axis: 'x' });
  mirror(s => b.box('black', s * 0.0168, 0.0462, 0.03, 0.0012, 0.0011, 0.19, 0.0003));
  rim(b, 'dark', 0.0153, [[0.0665, -0.017], [0.0645, 0.034], [0.128, 0.034], [0.1215, -0.0125]]);
  b.cyl('dark', -0.0158, 0.0275, 0.062, 0.0052, 0.0026, { axis: 'out' }).box('dark', -0.0166, 0.043, 0.0665, 0.0036, 0.006, 0.014, 0.001);
  b.box('red', -0.0157, 0.0325, -0.0015, 0.0008, 0.0022, 0.0022, 0.0002).box('white', -0.0157, 0.024, 0.0215, 0.0008, 0.0022, 0.0022, 0.0002);
  grip(b, furniture, 0.0325).trigger(0);
  b.part('charge', [0, 0.083, -0.078]).box('dark', 0, 0.081, -0.082, 0.04, 0.007, 0.012, 0.002).box('dark', -0.02, 0.081, -0.076, 0.008, 0.007, 0.018, 0.002).part('body');
  b.part('bolt', [0.018, 0.064, 0.055]).box('steel', 0.0186, 0.064, 0.055, 0.0024, 0.011, 0.046, 0.0008).part('body');
  return b;
}
export const stanag = (b, mat = 'dark') => {
  b.part('mag', [0, 0, 0.094]).prof(mat, [[0.064, 0.022], [0.124, 0.022], [0.126, -0.05, 0.124, -0.02], [0.143, -0.128, 0.132, -0.09], [0.083, -0.138], [0.066, -0.06, 0.071, -0.1]], 0.023, 0.003);
  b.box(mat, 0, -0.135, 0.1135, 0.027, 0.008, 0.066, 0.002, [0.17, 0, 0]);
  mirror(s => { for (const [f, y] of [[0.082, -0.07], [0.098, -0.072], [0.114, -0.074]]) b.box(mat, s * 0.0118, y, f, 0.002, 0.09, 0.005, 0.0008, [0.13, 0, 0]); });
  return b.part('body');
};
/** A2 style front sight tower on the barrel */
export const frontTower = (b, f, y0, y1) => {
  b.prof('dark', [[f - 0.016, y0], [f + 0.004, y1], [f + 0.014, y1], [f + 0.026, y0]], 0.011, 0.002, { holes: [[[f - 0.004, y0 + 0.012], [f + 0.012, y0 + 0.012], [f + 0.009, y1 - 0.014], [f + 0.004, y1 - 0.014]]] });
  mirror(s => b.box('dark', s * 0.0065, y1 + 0.004, f + 0.009, 0.0024, 0.016, 0.01, 0.0008));
  return b.cyl('dark', 0, y0 - 0.008, f - 0.014, 0.0135, 0.036).box('dark', 0, y1 + 0.002, f + 0.009, 0.0024, 0.012, 0.0024, 0.0006);
};
export const birdcage = (b, y, f) => {
  b.cyl('dark', 0, y, f, 0.0118, 0.044, { bore: 0.0062 }).cyl('dark', 0, y, f - 0.006, 0.0105, 0.008);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 1.57; b.box('black', Math.cos(a) * 0.0106, y + Math.sin(a) * 0.0106, f + 0.022, 0.0034, 0.0034, 0.02, 0.0006); }
  return b;
};
/** holographic sight on a rail; returns where its reticle floats: [x, y, f] */
export function holo(b, y, f) {
  const c = y + 0.0385;
  // battery and electronics below, with the two buttons facing the shooter and the clamp on the right
  b.prof('black', [[f - 0.05, y + 0.001], [f - 0.05, y + 0.012], [f - 0.045, y + 0.018], [f + 0.046, y + 0.018], [f + 0.05, y + 0.012], [f + 0.05, y + 0.001]], 0.037, 0.0035);
  mirror(s => b.box('rubber', s * 0.0085, y + 0.0098, f - 0.0505, 0.011, 0.0062, 0.003, 0.0012));
  b.box('dark', 0.0205, y + 0.006, f - 0.012, 0.006, 0.009, 0.026, 0.002).cyl('dark', 0.0225, y + 0.006, f - 0.022, 0.0048, 0.004, { axis: 'x' });
  // thin hood around a wide window
  const hole = rounded(0.0445, 0.0325, [0.0025, 0.0065], 0, c, 5);
  b.frame('black', rounded(0.0505, 0.0405, [0.003, 0.0095], 0, c - 0.001), f - 0.006, 0.036, 0.0012, { holes: [hole] });
  b.frame('lens', rounded(0.044, 0.032, [0.0025, 0.006], 0, c, 4), f + 0.018, 0.0012, 0.0002);
  mirror(s => b.cyl('dark', s * 0.0252, c - 0.014, f + 0.012, 0.0028, 0.0016, { axis: 'out' }));
  return [0, c, f + 0.018];
}
/** folded-down back-up sight on a rail */
export const folded = (b, y, f) => b.box('dark', 0, y + 0.004, f, 0.022, 0.007, 0.03, 0.002).box('dark', 0, y + 0.0085, f + 0.003, 0.012, 0.004, 0.022, 0.0015);
/** upright post with a glowing tip that ends exactly at height y */
export const post = (b, x, y, f, low, w = 0.0044) => b.box('dark', x, (y - 0.0035 + low) / 2, f, w, y - 0.0035 - low, 0.0044, 0.0005).box('glow', x, y - 0.0019, f, w * 0.86, 0.0038, 0.004, 0.0005);
/** small open reflex sight on a rail; returns where its dot floats: [x, y, f] */
export function reflex(b, y, f) {
  const c = y + 0.0285;
  b.prof('black', [[f - 0.03, y + 0.001], [f - 0.03, y + 0.009], [f - 0.026, y + 0.0125], [f + 0.018, y + 0.0125], [f + 0.022, y + 0.009], [f + 0.022, y + 0.001]], 0.029, 0.0025);
  b.box('dark', 0.0165, y + 0.005, f - 0.004, 0.005, 0.008, 0.02, 0.0015).cyl('rubber', -0.0145, y + 0.0068, f - 0.014, 0.0036, 0.0022, { axis: 'out' });
  b.frame('black', rounded(0.037, 0.034, [0.003, 0.0125], 0, c - 0.001), f + 0.008, 0.009, 0.0012, { holes: [rounded(0.0315, 0.0275, [0.002, 0.0098], 0, c, 6)] });
  b.frame('lens', rounded(0.031, 0.027, [0.002, 0.0095], 0, c, 5), f + 0.012, 0.0012, 0.0002);
  return [0, c, f + 0.012];
}
/** upright plate with a U-shaped notch whose edge ends at height y */
export const notch = (b, y, f, low) => {
  const r = 0.0038, U = [];
  for (let i = 1; i < 8; i++) U.push([-Math.cos((i / 8) * Math.PI) * r, y - 0.0048 - Math.sin((i / 8) * Math.PI) * r]);
  return b.frame('dark', [[-0.0085, y - 0.001], [-0.0075, y], [-r, y], [-r, y - 0.0048], ...U, [r, y - 0.0048], [r, y], [0.0075, y], [0.0085, y - 0.001], [0.0085, low], [-0.0085, low]], f, 0.004, 0.0006);
};

/** round hole in the side of a can that stands upright: r of the can, y, a around it, h of the hole */
export const hole = (b, r, y, a, h) => b.add('black', new THREE.CylinderGeometry(h, h, 0.0024, 20).rotateX(Math.PI / 2).translate(0, y, r - 0.0009).rotateY(a));
/** toggle latch on a face that looks ahead or back, f is that face; k: its size, 1 is right for a small box */
export const latch = (b, x, y, f, k = 1, s = Math.sign(f)) =>
  b.box('dark', x, y + 0.013 * k, f + s * 0.002 * k, 0.036 * k, 0.02 * k, 0.01 * k, 0.002 * k).box('steel', x, y - 0.011 * k, f + s * 0.003 * k, 0.026 * k, 0.04 * k, 0.0098 * k, 0.002 * k).cyl('dark', x - 0.019 * k, y + 0.007 * k, f + s * 0.008 * k, 0.0042 * k, 0.038 * k, { axis: 'x', b: 0.001 * k });
/** dark caps on the eight corners of a box around x, y, f; `out` is how far they stand out */
export const corners = (b, [x, y, f], [w, h, l], size, out, bev = 0.004) => {
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) b.box('dark', x + i * (w / 2 - size / 2 + out), y + j * (h / 2 - size / 2 + out), f + k * (l / 2 - size / 2 + out), size, size, size, bev);
  return b;
};
/** olive ammunition can around x, y, f as the soldiers know it: raised panels, lid with a lip, hinge behind, latch in front. k: its size */
export const can = (b, x, y, f, k = 1) => {
  b.box('olive', x, y, f, 0.162 * k, 0.186 * k, 0.312 * k, 0.008 * k).box('dark', x, y + 0.089 * k, f, 0.165 * k, 0.005 * k, 0.315 * k, 0.001 * k).box('olive', x, y + 0.105 * k, f, 0.178 * k, 0.028 * k, 0.328 * k, 0.006 * k).box('olive', x, y + 0.119 * k, f, 0.13 * k, 0.008 * k, 0.26 * k, 0.003 * k);
  mirror(s => {
    b.prof('olive', rounded(0.25 * k, 0.13 * k, 0.016 * k, f, y - 0.012 * k), 0.007 * k, 0.002 * k, { x: x + s * 0.0815 * k, holes: [rounded(0.226 * k, 0.106 * k, 0.009 * k, f, y - 0.012 * k)] });
    b.box('olive', x, y - 0.012 * k, f + s * 0.156 * k, 0.1 * k, 0.12 * k, 0.006 * k, 0.002 * k);
  });
  b.cyl('dark', x - 0.06 * k, y + 0.092 * k, f - 0.164 * k, 0.0062 * k, 0.12 * k, { axis: 'x', b: 0.001 * k });
  return latch(b, x, y + 0.082 * k, f + 0.162 * k, 1.35 * k, 1);
};
/** PG-7 warhead, the same on the launcher and in the air; it begins at f and is 0.245 long */
export const warhead = (b, y, f) =>
  b.cyl('olive', 0, y, f, 0.02, 0.05, { seg: 28, r2: 0.043, b: 0.001 }).cyl('olive', 0, y, f + 0.05, 0.043, 0.04, { seg: 28, r2: 0.044, b: 0.001 }).cyl('olive', 0, y, f + 0.09, 0.044, 0.12, { seg: 28, r2: 0.012, b: 0.001 }).cyl('steel', 0, y, f + 0.21, 0.0105, 0.035, { seg: 20, r2: 0.006 }).cyl('brass', 0, y, f + 0.064, 0.0452, 0.008, { seg: 28 });
