// The knife: its model and all its animations. It sits in the fist like a pistol grip with a blade on top,
// so the hands, the sprint and the view of others work as for every other weapon.
import * as THREE from 'three';
import { V, lerp } from '../util.js';
import { Build } from './builder.js';
import { glowMat } from './materials.js';

/** how far the blade leans forward out of the fist */
const LEAN = 0.62;
/** where it is held at rest, the last three are angles */
const HIP = [0.16, -0.145, -0.37, -4, 36, 10];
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
      b.cyl('brass', s * 0.0108, y, f, 0.0036, 0.0022, { axis: 'out', seg: 14 });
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
    hip: HIP,
    guard: [-0.215, -0.195, -0.35, 26, -34, 24],
    ads: 0.3,
    len: 0.36,
    turn: LEAN - Math.PI / 2 // lays it flat for pictures from the side
  });
}

const Z = [0, 0, 0, 0, 0, 0];
/**
 * Knife work is easier to think of as places and directions than as angles: `hand` is where the fist is in front of the
 * camera, `tip` where the blade points and `edge` where it cuts (x right, y up, -z ahead). Returns keys for a clip.
 */
const swing = (...keys) => {
  const frame = (d, e) => {
      const y = V(...d).normalize(),
        x = V(...e).cross(y).normalize();
      return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y));
    },
    own = frame([0, C, -S], [0, -S, -C]).invert(),
    turn = new THREE.Euler(0, 0, 0, 'YXZ'),
    rest = [HIP[3], HIP[4] + 1.6, HIP[5]];
  let last = Z.slice(3);
  return keys.map(k => {
    if (typeof k === 'number') return ((last = Z.slice(3)), [k, ...Z]);
    const [t, hand, tip, edge, ease] = k,
      e = turn.setFromRotationMatrix(frame(tip, edge).multiply(own));
    // of the two ways to say the same turn, the one closer to where it comes from
    const [a, b] = [
      [e.x, e.y, e.z],
      [Math.PI - e.x, e.y + Math.PI, e.z + Math.PI]
    ].map(r => r.map((v, i) => { v = (v * 180) / Math.PI - rest[i]; return v - 360 * Math.round((v - last[i]) / 360); })); // prettier-ignore
    const far = r => r.reduce((s, v, i) => s + Math.abs(v - last[i]), 0);
    last = far(a) <= far(b) ? a : b;
    return [t, ...hand.map((v, i) => v - HIP[i]), ...last, ease];
  });
};
/** `cut` is the moment it can hit. The follow-through is longer than the pause between two slashes: the next one starts out of it. */
export const KNIFE_CLIPS = {
  draw: { // out of the sheath with a spin around the finger
    gun: [[0, .06, -.3, .08, -60, 0, -30], [.3, .05, -.26, .06, -50, 0, -30], [.62, -.035, .035, -.02, 12, 12, 16, 'o'], [.8, -.01, .004, 0, -4, 2, 2], [1, ...Z]],
    sp: [[0, 0, 0, 0, -330, 0, 0], [.3, 0, 0, 0, -330, 0, 0], [.74, ...Z, 'o'], [1, ...Z]],
    ev: [[.02, 's', 'cloth'], [.36, 's', 'unsheath', .7], [.74, 'k', .3]] },
  slash: { dur: .66, // forehand, from the upper right down to the left, and back up from below
    gun: swing(0, [.085, [.21, -.05, -.33], [.4, .85, -.3], [-.35, -.15, -.9]], [.19, [.03, -.045, -.42], [-.35, .62, -.7], [-.85, -.45, .05]], [.265, [-.14, -.09, -.38], [-.8, .12, -.6], [-.5, -.8, .3]], [.37, [-.21, -.16, -.34], [-.95, -.1, -.3], [-.2, -.9, .3], 'o'], [.5, [-.17, -.23, -.33], [-.85, .2, -.5], [-.4, -.8, -.1]], [.68, [.03, -.23, -.34], [-.6, .6, -.6], [-.5, -.5, -.6]], 1),
    view: [[0, 0], [.1, -.5], [.27, 1.6], [.5, .9], [1, 0]],
    ev: [[.08, 's', 'slash', .8], [.19, 'cut']] },
  slash2: { dur: .66, // backhand, the other way
    gun: swing(0, [.1, [-.16, -.08, -.34], [-.65, .7, -.3], [.35, .1, -.9]], [.2, [.02, -.075, -.41], [-.12, .92, -.4], [.92, 0, -.35]], [.275, [.18, -.09, -.38], [.55, .65, -.5], [.75, -.6, .15]], [.38, [.27, -.15, -.34], [.9, .15, -.4], [.15, -.95, .1], 'o'], [.52, [.27, -.22, -.33], [.55, .6, -.55], [.2, -.7, -.6]], 1),
    view: [[0, 0], [.1, .5], [.28, -1.6], [.5, -.9], [1, 0]],
    ev: [[.09, 's', 'slash', .8], [.2, 'cut']] },
  stab: { dur: .95, // drawn back to the shoulder, driven home, a twist, and out again
    gun: swing(0, [.15, [.2, -.13, -.26], [-.2, .5, -.85], [-.15, -.85, -.5]], [.25, [.205, -.125, -.23], [-.22, .42, -.9], [-.15, -.9, -.4]], [.34, [.05, -.135, -.5], [-.3, .5, -.8], [-.25, -.83, -.45], 'i'], [.4, [.045, -.13, -.515], [-.28, .48, -.82], [-.65, -.7, -.2], 'o'], [.52, [.055, -.135, -.5], [-.26, .5, -.82], [-.9, -.45, 0]], [.72, [.16, -.18, -.34], [-.35, .65, -.7], [-.4, -.6, -.55]], 1),
    view: [[0, 0], [.2, .7], [.36, -1.4], [.6, -.6], [1, 0]],
    ev: [[.02, 's', 'cloth', .6], [.25, 's', 'slash', 1], [.34, 'cut']] },
  inspect: { dur: 4.4, // the flat in the light, a look along the edge, a spin on the ring, a toss
    gun: [[0, ...Z], [.08, -.1, .07, .02, -16, 32, -8, 'o'], [.2, -.105, .078, .02, -12, 48, -14], [.27, -.115, .03, 0, 34, 4, -10], [.37, -.115, .036, 0, 38, -58, -8],
      [.42, -.07, .035, 0, -10, 0, 0], [.555, -.07, .045, 0, -8, 4, 0], [.585, -.08, 0, 0, 4, 6, 0, 'i'], [.61, -.085, .045, 0, 10, 6, 0, 'o'], [.71, -.085, .03, 0, 4, 6, 0], [.735, -.085, 0, 0, -6, 6, 0, 'i'],
      [.8, -.115, .06, .03, -34, 44, 30, 'o'], [.91, -.115, .064, .03, -32, 52, 34], [1, ...Z]],
    sp: [[0, ...Z], [.41, ...Z], [.55, 0, 0, 0, -720, 0, 0, 's'], [1, 0, 0, 0, -720, 0, 0]],
    parts: { body: [[0, ...Z], [.6, ...Z], [.665, 0, .16, 0, 270, 0, 0, 'o'], [.73, 0, 0, 0, 540, 0, 0, 'i'], [.7301, ...Z], [1, ...Z]] },
    open: [.595, .722],
    ev: [[.02, 's', 'cloth'], [.22, 's', 'cloth', .6], [.43, 's', 'slash', .3], [.49, 's', 'slash', .3], [.6, 's', 'slash', .45], [.73, 's', 'thunk', .6], [.735, 'k', .45], [.84, 's', 'unsheath', .3]] }
};
