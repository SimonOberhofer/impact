// What a hand throws besides the frag grenade: sticky bomb, molotov, throwing knife, flashbang and smoke grenade. In metres, upright
// in the fist; only the knife points forward, along -z.
import * as THREE from 'three';
import { flameMesh } from '../blaze.js';
import { V } from '../util.js';
import { Build } from './builder.js';
import { glowMat } from './materials.js';
import { fragOn } from './projectiles.js';

/** the skin of the frag grenade from the middle of its bottom up to the neck: [radius, height] */
const SKIN = [[0, -0.064], [0.028, -0.064], [0.0405, -0.05], [0.0415, -0.03], [0.0415, 0], [0.041, 0.022], [0.034, 0.033], [0.024, 0.044], [0.0175, 0.05]]; // prettier-ignore
/**
 * Paste smeared around a body by hand: thick in some places, wiped thin in others, and where there is none it runs below the skin,
 * so that its edge is a line of its own. u: 0 to 1 around, v: 0 to 1 from the bottom up
 */
function paste() {
  const N = 96,
    M = 56,
    line = new THREE.SplineCurve(SKIN.map(([r, y]) => new THREE.Vector2(r, y))),
    P = [],
    I = [];
  for (let j = 0; j <= M; j++) {
    const v = j / M,
      c = line.getPointAt(v),
      d = line.getTangentAt(v);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 6.2832,
        s = Math.sin,
        // where a hand has put it: a wide smear at a slant around the body, one across it, the strokes of the fingers and small knobs
        smear = s(a + v * 5.2 + 0.4) + 0.75 * s(a * 2 - v * 7.5 + 1.1) + 0.35 * s(a * 3 + v * 12),
        strokes = s(a * 2 + v * 38 + 1.8 * s(a + 0.6)),
        knobs = s(a * 9 + v * 13) * s(v * 41 - a * 4),
        much = 0.55 + smear * 0.75 + strokes * 0.16 + knobs * 0.14 - 9 * Math.max(0, v - 0.9 - 0.05 * s(a * 5)),
        // it rises steeply from its edge and is flat on top
        h = much > 0 ? 0.0042 * (1 - Math.exp(-much * 2.6)) + 0.0011 * much + 0.0006 * strokes * Math.min(1, much) : Math.max(-0.003, much * 0.012),
        r = Math.max(0, c.x + h * d.y * (j ? 1 : 0)),
        y = c.y - h * d.x;
      P.push(s(a) * r, y, Math.cos(a) * r);
      if (j < M) {
        const n = (i + 1) % N;
        I.push(j * N + i, j * N + n, (j + 1) * N + i, j * N + n, (j + 1) * N + n, (j + 1) * N + i);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** a frag grenade that somebody has smeared with thick glue */
export const stickyMesh = () =>
  fragOn(new Build(glowMat(7, 0.4, 0.3)))
    .add('paste', paste())
    .done({}).group;
/** something turned on a lathe around y: [radius, height] from the bottom up, `arc` radians of it from `from` on */
const turned = (pts, seg = 40, from = 0, arc = 6.2832) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
    from,
    arc
  );
/** a rag stuffed into a neck of radius r that ends at the height y: a tuft on top, and one side of it hangs down for `long` metres */
function ragMesh(r, y, long) {
  const N = 22,
    M = 36,
    P = [],
    I = [];
  // a sack of cloth from the rim up to the tuft; on the side of x it falls over the rim instead
  for (let i = 0; i <= N; i++)
    for (let j = 0; j < M; j++) {
      const t = i / N,
        a = (j / M) * 6.2832,
        fold = Math.sin(a * 5 + t * 2) * 0.5 + Math.sin(a * 8 + 1 - t * 3) * 0.3;
      const wide = r * (1.12 - 0.15 * t) * Math.sqrt(1 - t ** 3) * (1 + 0.16 * fold * (0.3 + t));
      P.push(Math.cos(a) * wide + 0.004 * t * t, y - 0.004 + 0.024 * t + 0.0015 * fold * t, Math.sin(a) * wide);
    }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j,
        b = i * M + ((j + 1) % M);
      I.push(a, a + M, b, b, a + M, b + M);
    }
  // the piece that hangs down: out of the mouth, over the rim and close to the neck, a front and a back
  const at = P.length / 3,
    path = new THREE.CatmullRomCurve3([
      V(0.002, y + 0.013),
      V(r + 0.002, y + 0.011),
      V(r + 0.0065, y),
      V(r + 0.0062, y - long * 0.5),
      V(r + 0.009, y - long)
    ]),
    K = 14;
  for (const back of [0, 1])
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        c = path.getPoint(t),
        d = path.getTangent(t);
      for (let j = 0; j <= K; j++) {
        const q = (j / K) * 2 - 1,
          turn = q * (0.75 + 0.2 * t), // it lies around the neck
          out = c.x + Math.sin(q * 5 + t * 2) * 0.0009 * (0.3 + t) - back * 0.0012,
          end = i === N ? 0.0025 * Math.sin(q * 6) : 0;
        P.push(Math.cos(turn) * out - back * d.y * 0.0002, c.y - back * 0.0012 * Math.max(0, d.x) + end, Math.sin(turn) * Math.max(out, r));
      }
    }
  const W = K + 1,
    S = (N + 1) * W,
    quad = (a, b, c, d) => I.push(a, b, c, b, d, c);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < K; j++) {
      const a = at + i * W + j;
      quad(a, a + 1, a + W, a + W + 1);
      quad(a + S + 1, a + S, a + S + W + 1, a + S + W);
    }
    const l = at + i * W,
      e = l + K;
    quad(l + S, l, l + S + W, l + W);
    quad(e, e + S, e + W, e + S + W);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** a plain bottle of clear glass, nearly full of petrol, with a burning rag in its neck */
export function molotovMesh() {
  const b = new Build(glowMat(1, 1, 1)),
    fuel = [[0, -0.073], [0.027, -0.073], [0.0308, -0.069], [0.031, 0.013], [0.0296, 0.02], [0.0262, 0.0275], [0.0215, 0.034], [0, 0.034]], // prettier-ignore
    glass = [
      [0, -0.0755], [0.027, -0.078], [0.0318, -0.0765], [0.0335, -0.0725], [0.0335, 0.013], [0.0324, 0.021], [0.029, 0.0295], [0.0235, 0.0375],
      [0.0175, 0.045], [0.0145, 0.053], [0.0132, 0.063], [0.0126, 0.092], [0.0127, 0.0925], [0.0148, 0.0935], [0.0152, 0.096], [0.0152, 0.101],
      [0.0144, 0.103], [0.0112, 0.103], [0.0108, 0.099]
    ]; // prettier-ignore
  b.add('fuel', turned(fuel))
    .add('bottle', turned(glass, 48))
    .cyl('rag', 0, 0.076, 0, 0.0102, 0.03, { axis: 'y', b: 0.003 })
    .add('rag', ragMesh(0.0112, 0.103, 0.036));
  const { group } = b.done({}),
    flame = flameMesh(0.095);
  flame.position.y = 0.117;
  group.add(flame);
  return group;
}
/** one piece of steel, both edges ground, with cord around the grip */
export function daggerMesh() {
  const b = new Build(glowMat(1, 1, 1));
  b.prof(
    'steel',
    [
      [-0.118, -0.009],
      [-0.126, 0],
      [-0.118, 0.009],
      [-0.01, 0.0095],
      [0, 0.017],
      [0.012, 0.0155],
      [0.088, 0.0125],
      [0.142, 0],
      [0.088, -0.0125],
      [0.012, -0.0155],
      [0, -0.017],
      [-0.01, -0.0095]
    ],
    0.0042,
    0.0016
  ) // prettier-ignore
    .prof(
      'dark',
      [
        [0.016, 0.0055],
        [0.078, 0.004],
        [0.1, 0],
        [0.078, -0.004],
        [0.016, -0.0055]
      ],
      0.0052,
      0.0008
    ) // prettier-ignore
    .tor('dark', 0, 0, 0.114, 0.0052, 0.0014, { rot: [0, Math.PI / 2, 0], seg: 20 });
  for (let i = 0; i < 9; i++) b.box('rubber', 0, 0, -0.096 + i * 0.0092, 0.0095, 0.0215, 0.0078, 0.0026);
  return b.done({}).group;
}
/** the top of a grenade with its lever and the ring of the pin, at the height y */
const fuze = (b, y) =>
  b
    .cyl('dark', 0, y, 0, 0.0145, 0.014, { axis: 'y' })
    .prof(
      'steel',
      [
        [-0.02, y + 0.012],
        [-0.02, y + 0.024],
        [0.014, y + 0.026],
        [0.027, y + 0.018],
        [0.0305, y - 0.012],
        [0.0305, y - 0.075],
        [0.0275, y - 0.075],
        [0.0275, y - 0.012],
        [0.021, y + 0.012]
      ],
      0.013,
      0.0012
    ) // prettier-ignore
    .tor('steel', 0.024, y + 0.014, 0.018, 0.0165, 0.0017, { rot: [0, 0.6, 0], seg: 28 });
/** a steel tube with holes all around, where the light comes out */
export function flashMesh() {
  const b = new Build(glowMat(3, 4, 6));
  b.cyl('dark', 0, -0.068, 0, 0.0265, 0.012, { axis: 'y', b: 0.002, seg: 6 })
    .cyl('steel', 0, -0.056, 0, 0.0215, 0.09, { axis: 'y', seg: 28 })
    .cyl('dark', 0, 0.034, 0, 0.0265, 0.012, { axis: 'y', b: 0.002, seg: 6 })
    .cyl('white', 0, -0.014, 0, 0.0222, 0.008, { axis: 'y', b: 0.0006, seg: 28 });
  for (const y of [-0.042, -0.026, 0.004, 0.02])
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * 6.283;
      b.box('black', Math.cos(a) * 0.0205, y, Math.sin(a) * 0.0205, 0.0085, 0.0085, 0.0085, 0.0035);
    }
  return fuze(b, 0.046).done({}).group;
}
/** a plain can in grey with a light band */
export function smokeMesh() {
  const b = new Build(glowMat(2, 2, 2));
  b.cyl('grey', 0, -0.07, 0, 0.029, 0.108, { axis: 'y', b: 0.003, seg: 32 })
    .cyl('white', 0, 0.012, 0, 0.0294, 0.012, { axis: 'y', b: 0.0006, seg: 32 })
    .cyl('grey', 0, 0.038, 0, 0.0295, 0.006, { axis: 'y', b: 0.0015, seg: 32 });
  for (const y of [-0.066, -0.05]) b.cyl('dark', 0, y, 0, 0.0296, 0.003, { axis: 'y', b: 0.0006, seg: 32 });
  for (let i = 0; i < 4; i++)
    b.cyl('black', Math.cos(i * 1.571 + 0.8) * 0.019, 0.0435, Math.sin(i * 1.571 + 0.8) * 0.019, 0.0035, 0.0012, { axis: 'y', seg: 12 });
  return fuze(b, 0.044).done({}).group;
}
