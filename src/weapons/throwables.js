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
/** a strip of cloth along the points, w wide, with folds along it; it faces away from the axis of the bottle */
function strip(pts, w, folds, seed) {
  const N = 18,
    M = 9,
    curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))),
    P = [],
    I = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      c = curve.getPoint(t),
      along = curve.getTangent(t),
      out = V(c.x, 0.004, c.z).normalize(),
      side = V().crossVectors(along, out).normalize(),
      up = V().crossVectors(side, along).normalize(),
      wide = w * (0.62 + 0.5 * t + 0.07 * Math.sin(t * 9 + seed));
    for (let j = 0; j < 2 * M; j++) {
      const front = j < M,
        a = (front ? j : 2 * M - 1 - j) / (M - 1) - 0.5,
        fold = Math.sin(a * folds + seed + t * 1.6) * 0.0021 * (0.4 + t),
        q = c
          .clone()
          .addScaledVector(side, a * wide)
          .addScaledVector(up, fold - a * a * 0.012 + (front ? 0.0007 : -0.0007));
      if (i === N) q.addScaledVector(along, 0.003 * Math.sin(a * 23 + seed)); // a torn end
      P.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < 2 * M; j++) {
      const a = i * 2 * M + j,
        b = i * 2 * M + ((j + 1) % (2 * M));
      I.push(a, b, a + 2 * M, b, b + 2 * M, a + 2 * M);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** a glass bottle two thirds full of petrol, a rag tied into its neck, and that burns */
export function molotovMesh() {
  const b = new Build(glowMat(1, 1, 1)),
    // what is in it moves the light through the glass: petrol up to 5 mm below the shoulder, then its flat surface
    fuel = [[0, -0.0725], [0.026, -0.0725], [0.0304, -0.069], [0.0306, 0.0015], [0.0298, 0.0027], [0, 0.002]], // prettier-ignore
    glass = [
      [0, -0.0755], [0.012, -0.0762], [0.027, -0.078], [0.0318, -0.0765], [0.0335, -0.0725], [0.0335, 0.01], [0.0326, 0.0185], [0.0295, 0.0275],
      [0.0245, 0.0365], [0.0195, 0.0445], [0.016, 0.053], [0.0142, 0.063], [0.0134, 0.081], [0.0136, 0.0815], [0.0164, 0.0825], [0.017, 0.085],
      [0.0168, 0.09], [0.0158, 0.092], [0.0122, 0.092], [0.0118, 0.088]
    ]; // prettier-ignore
  b.add('fuel', turned(fuel))
    .add('bottle', turned(glass, 48))
    // what is left of the label, and a ring where the glass is thick
    .add('paper', turned([[0.0338, -0.05], [0.03395, -0.0498], [0.03395, -0.0142], [0.0338, -0.014]], 40, 0.5, 4.3)) // prettier-ignore
    .add('red', turned([[0.03405, -0.0425], [0.0341, -0.042], [0.0341, -0.036], [0.03405, -0.0355]], 40, 0.55, 4.2)) // prettier-ignore
    .add('red', turned([[0.03405, -0.0225], [0.0341, -0.022], [0.0341, -0.0205], [0.03405, -0.02]], 40, 0.55, 4.2)) // prettier-ignore
    .cyl('rag', 0, 0.07, 0, 0.0108, 0.024, { axis: 'y', b: 0.002 })
    .add('rag', strip([[0.004, 0.092, 0.002], [0.0125, 0.0985, 0.003], [0.0185, 0.09, 0.004], [0.0182, 0.074, 0.005], [0.022, 0.052, 0.007], [0.03, 0.036, 0.009]], 0.021, 15, 1)) // prettier-ignore
    .add('rag', strip([[-0.003, 0.092, 0.002], [-0.0105, 0.0975, -0.005], [-0.0165, 0.089, -0.008], [-0.0165, 0.075, -0.0085], [-0.0195, 0.06, -0.011]], 0.019, 13, 4)); // prettier-ignore
  // the wick: crumpled cloth, burnt black at the top
  for (const [mat, r, y] of [
    ['rag', 0.0125, 0.0965],
    ['char', 0.0105, 0.1035]
  ]) {
    const g = new THREE.IcosahedronGeometry(r, 3),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const [x, h, z] = [P.getX(i), P.getY(i), P.getZ(i)],
        k = 1 + 0.17 * Math.sin(x * 620 + y * 900) * Math.sin(z * 540 + 1) + 0.12 * Math.sin(h * 700 + x * 300);
      P.setXYZ(i, x * k, h * k * 0.8 + y, z * k);
    }
    g.computeVertexNormals();
    b.add(mat, g);
  }
  // cord around the neck that holds the rag
  for (const [y, tilt] of [[0.0705, 0.05], [0.0735, -0.06], [0.0762, 0.03]]) b.tor('strap', 0, y, 0, 0.0184, 0.0015, { rot: [Math.PI / 2 + tilt, 0, 0] }); // prettier-ignore
  const { group } = b.done({}),
    flame = flameMesh(0.105);
  flame.position.y = 0.1;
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
