// The knife: its model and all its animations. It sits in the fist like a pistol grip with a blade on top,
// so the hands, the sprint and the view of others work as for every other weapon.
import * as THREE from 'three';
import { V, lerp } from '../util.js';
import { Build } from './builder.js';
import { glowMat } from './materials.js';

/** how far the blade leans forward out of the fist */
const LEAN = 0.62;
const S = Math.sin(LEAN),
  C = Math.cos(LEAN);
/** from the knife's own plane, u along the blade and v towards the edge, to [f, y] of the modelling kit */
const at = (u, v) => [0.006 + u * S + v * C, u * C - v * S];
const outline = pts => pts.map(p => (p.length > 2 ? [...at(p[0], p[1]), ...at(p[2], p[3])] : at(...p)));

/** a clip-point blade with a flat along the spine and a hollow grind down to the edge */
function blade(b) {
  const N = 34,
    from = 0.012,
    to = 0.202,
    line = u => {
      const k = (u - from) / (to - from),
        tip = Math.max(0, (k - 0.62) / 0.38),
        belly = Math.max(0, (k - 0.6) / 0.4);
      return {
        spine: -0.0145 + 0.0165 * Math.pow(tip, 1.35),
        edge: lerp(0.0195, 0.002, belly * belly * (1.6 - 0.6 * belly)),
        thick: 0.0024 * (1 - 0.8 * tip)
      };
    },
    flat = [],
    grind = [],
    quad = (to, a, b, c, d) => to.push(...a, ...b, ...c, ...a, ...c, ...d),
    point = (u, v, x) => {
      const [f, y] = at(u, v);
      return [x, y, -f];
    };
  for (let i = 0; i < N; i++) {
    const u0 = lerp(from, to, i / N),
      u1 = lerp(from, to, (i + 1) / N),
      a = line(u0),
      c = line(u1);
    // the ground part starts a finger's width in front of the guard
    const start = u => Math.min(1, Math.max(0, (u - 0.024) / 0.012)),
      mid = (q, u) => lerp(q.edge, lerp(q.spine, q.edge, 0.42), start(u));
    const m0 = mid(a, u0),
      m1 = mid(c, u1);
    for (const s of [1, -1]) {
      const q = (into, p) => (s > 0 ? quad(into, ...p) : quad(into, ...p.reverse()));
      q(flat, [point(u0, a.spine, s * a.thick), point(u0, m0, s * a.thick), point(u1, m1, s * c.thick), point(u1, c.spine, s * c.thick)]);
      q(grind, [point(u0, m0, s * a.thick), point(u0, a.edge, s * 0.0002), point(u1, c.edge, s * 0.0002), point(u1, m1, s * c.thick)]);
    }
    quad(flat, point(u0, a.spine, a.thick), point(u1, c.spine, c.thick), point(u1, c.spine, -c.thick), point(u0, a.spine, -a.thick));
  }
  for (const [mat, p] of [
    ['dark', flat],
    ['steel', grind]
  ]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    b.add(mat, g);
  }
}

export function knifeModel() {
  const b = new Build(glowMat(6, 0.5, 0.35)),
    turn = [LEAN, 0, 0],
    box = (mat, u, v, x, len, w, t, bev = 0.0012) => {
      const [f, y] = at(u, v);
      b.box(mat, x, y, f, t, len, w, bev, [-LEAN, 0, 0]);
    };
  blade(b);
  // a groove on both sides and a row of notches for the thumb
  for (const s of [-1, 1]) box('black', 0.088, -0.0072, s * 0.0022, 0.085, 0.0042, 0.0008, 0.0003);
  for (let i = 0; i < 5; i++) box('black', 0.02 + i * 0.0062, -0.0147, 0, 0.0026, 0.0018, 0.0046, 0.0004);
  // guard with a swept lower horn
  b.prof(
    'steel',
    outline([
      [0.006, -0.02],
      [0.013, -0.019],
      [0.0145, 0.006],
      [0.019, 0.026],
      [0.012, 0.029],
      [0.005, 0.02]
    ]),
    0.017,
    0.0022
  );
  // handle: two scales over the tang, finger grooves towards the edge, screws
  b.prof(
    'steel',
    outline([
      [0.008, -0.0125],
      [0.008, 0.0125],
      [-0.106, 0.0115],
      [-0.106, -0.0115]
    ]),
    0.006,
    0.0008
  );
  b.prof(
    'poly',
    outline([
      [0.006, -0.0135],
      [0.006, 0.014],
      [-0.012, 0.0125, 0.0, 0.016],
      [-0.032, 0.0125, -0.022, 0.0165],
      [-0.053, 0.0125, -0.0425, 0.0165],
      [-0.074, 0.0125, -0.0635, 0.0165],
      [-0.102, 0.0165, -0.088, 0.013],
      [-0.102, -0.0135],
      [-0.05, -0.0165, -0.075, -0.0165]
    ]),
    0.0225,
    0.0055
  );
  for (const s of [-1, 1]) {
    for (const u of [-0.012, -0.086]) {
      const [f, y] = at(u, 0);
      b.cyl('brass', s * 0.0108, y, f, 0.0036, 0.0022, { axis: 'x', seg: 14 });
    }
    for (let i = 0; i < 6; i++) box('rubber', -0.026 - i * 0.0088, 0, s * 0.0112, 0.0036, 0.017, 0.0014, 0.0005);
  }
  // ring at the end, for the finger that spins it
  const [rf, ry] = at(-0.121, 0.001);
  b.tor('steel', 0, ry, rf, 0.0125, 0.0036, { seg: 32, rot: [0, Math.PI / 2, 0] });
  const [tf, ty] = at(0.2, 0),
    grip = at(-0.047, 0);
  return b.done({
    muzzle: V(0, ty, -tf),
    sight: V(0, 0.1, 0),
    eject: V(0, 0, 0),
    R: [0, grip[1], grip[0], 'R', 0, 0, (-LEAN * 180) / Math.PI],
    L: [-0.2, -0.02, 0.05, 'M', 0, 0, 0],
    Lm: [0, 0.05, 0.05, 'P', 0, 0, 0],
    hip: [0.16, -0.145, -0.37, -4, 36, 10],
    guard: [-0.215, -0.195, -0.35, 26, -34, 24],
    ads: 0.3,
    len: 0.36,
    turn: LEAN - Math.PI / 2 // lays it flat for pictures from the side
  });
}

const Z = [0, 0, 0, 0, 0, 0];
/** `cut` is the moment it can hit. Slashes chain: each one starts where the other ended up. */
export const KNIFE_CLIPS = {
  draw: { // out of the sheath with a spin around the finger
    gun: [[0, .06, -.3, .08, -60, 0, -30], [.3, .05, -.26, .06, -50, 0, -30], [.62, -.035, .035, -.02, 12, 12, 16, 'o'], [.8, -.01, .004, 0, -4, 2, 2], [1, ...Z]],
    sp: [[0, 0, 0, 0, -330, 0, 0], [.3, 0, 0, 0, -330, 0, 0], [.74, ...Z, 'o'], [1, ...Z]],
    ev: [[.02, 's', 'cloth'], [.36, 's', 'unsheath', .7], [.74, 'k', .3]] },
  slash: { dur: .42, // from the right to the left
    gun: [[0, ...Z], [.17, .07, .07, .04, 16, -40, -34, 'o'], [.34, -.15, .1, -.14, -30, 0, 42, 'i'], [.47, -.3, .05, -.1, -22, 26, 66, 'o'], [.62, -.31, .02, -.07, -16, 24, 62], [1, ...Z]],
    view: [[0, 0], [.16, -.5, 0, 0, 0, 0, 0, 'o'], [.4, 1.5, 0, 0, 0, 0, 0, 'i'], [1, 0]],
    ev: [[.13, 's', 'slash', .8], [.3, 'cut']] },
  slash2: { dur: .42, // and back
    gun: [[0, ...Z], [.18, -.29, .07, -.05, -10, 30, 66, 'o'], [.36, -.1, .1, -.17, -20, -8, 8, 'i'], [.5, .05, .05, -.13, 16, -26, -64, 'o'], [.64, .06, .01, -.08, 14, -24, -58], [1, ...Z]],
    view: [[0, 0], [.18, .5, 0, 0, 0, 0, 0, 'o'], [.42, -1.5, 0, 0, 0, 0, 0, 'i'], [1, 0]],
    ev: [[.15, 's', 'slash', .8], [.32, 'cut']] },
  stab: { dur: .95,
    gun: [[0, ...Z], [.2, 0, .07, .13, -22, -14, -4, 'o'], [.26, .002, .075, .14, -24, -14, -4], [.36, -.125, .045, -.25, -30, -18, -6, 'i3'], [.5, -.12, .04, -.235, -29, -18, -3, 'o'], [.72, -.05, -.03, .03, -20, -6, -2], [1, ...Z]],
    view: [[0, 0], [.22, .6, 0, 0, 0, 0, 0, 'o'], [.36, -1.2, 0, 0, 0, 0, 0, 'i'], [1, 0]],
    ev: [[.02, 's', 'cloth', .6], [.26, 's', 'slash', 1], [.34, 'cut']] },
  inspect: { dur: 4.4, // the flat in the light, a look along the edge, a spin on the ring, a toss
    gun: [[0, ...Z], [.08, -.1, .07, .02, -16, 32, -8, 'o'], [.2, -.105, .078, .02, -12, 48, -14], [.27, -.115, .03, 0, 34, 4, -10], [.37, -.115, .036, 0, 38, -58, -8],
      [.42, -.07, .035, 0, -10, 0, 0], [.555, -.07, .045, 0, -8, 4, 0], [.585, -.08, 0, 0, 4, 6, 0, 'i'], [.61, -.085, .045, 0, 10, 6, 0, 'o'], [.71, -.085, .03, 0, 4, 6, 0], [.735, -.085, 0, 0, -6, 6, 0, 'i'],
      [.8, -.115, .06, .03, -34, 44, 30, 'o'], [.91, -.115, .064, .03, -32, 52, 34], [1, ...Z]],
    sp: [[0, ...Z], [.41, ...Z], [.55, 0, 0, 0, -720, 0, 0, 's'], [1, 0, 0, 0, -720, 0, 0]],
    parts: { body: [[0, ...Z], [.6, ...Z], [.665, 0, .16, 0, 270, 0, 0, 'o'], [.73, 0, 0, 0, 540, 0, 0, 'i'], [.7301, ...Z], [1, ...Z]] },
    open: [.595, .722],
    ev: [[.02, 's', 'cloth'], [.22, 's', 'cloth', .6], [.43, 's', 'slash', .3], [.49, 's', 'slash', .3], [.6, 's', 'slash', .45], [.73, 's', 'thunk', .6], [.735, 'k', .45], [.84, 's', 'unsheath', .3]] }
};
