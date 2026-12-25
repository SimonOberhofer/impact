// What a hand throws besides the frag grenade: sticky bomb, molotov, throwing knife, flashbang and smoke grenade. In metres, upright
// in the fist; only the knife points forward, along -z.
import * as THREE from 'three';
import { flameMesh } from '../blaze.js';
import { V } from '../util.js';
import { Build } from './builder.js';
import { hole } from './fittings.js';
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
/** a twisted strip of cloth along the points: [half its width, half its thickness] at both ends, torn at the last one */
function ragMesh(pts, from, to) {
  const N = 34,
    M = 28,
    P = [],
    I = [],
    path = new THREE.CatmullRomCurve3(pts.map(p => V(...p))),
    side = V();
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      c = path.getPoint(t),
      d = path.getTangent(t),
      wide = from[0] + (to[0] - from[0]) * t,
      thick = from[1] + (to[1] - from[1]) * t,
      twist = 0.5 * Math.sin(t * 4);
    side.set(0, 0, 1).addScaledVector(d, -d.z).normalize().applyAxisAngle(d, twist);
    const up = d.clone().cross(side);
    for (let j = 0; j < M; j++) {
      const a = (j / M) * 6.2832,
        fold = 1 + 0.3 * Math.sin(a * 4 + t * 3) + 0.14 * Math.sin(a * 7 - t * 5),
        q = c
          .clone()
          .addScaledVector(side, Math.cos(a) * wide * (0.9 + 0.1 * fold))
          .addScaledVector(up, Math.sin(a) * thick * fold);
      if (i === N) q.addScaledVector(d, 0.0025 * Math.sin(a * 5));
      P.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j,
        b = i * M + ((j + 1) % M);
      I.push(a, b, a + M, b, b + M, a + M);
    }
  for (let j = 1; j < M - 1; j++) I.push(0, j + 1, j, N * M, N * M + j, N * M + j + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** a plain green bottle with a long neck and petrol in it; a rag hangs out of its mouth and burns */
export function molotovMesh() {
  const b = new Build(glowMat(1, 1, 1)),
    fuel = [[0, -0.073], [0.027, -0.073], [0.0308, -0.069], [0.031, 0.026], [0.0295, 0.0335], [0, 0.0335]], // prettier-ignore
    glass = [
      [0, -0.0755], [0.027, -0.078], [0.0318, -0.0765], [0.0335, -0.0725], [0.0335, 0.027], [0.0326, 0.0345], [0.0298, 0.041], [0.0252, 0.0465],
      [0.0205, 0.0515], [0.0178, 0.0575], [0.0165, 0.066], [0.0136, 0.114], [0.0137, 0.1145], [0.0156, 0.1155], [0.0159, 0.1175], [0.0156, 0.1245],
      [0.0148, 0.1255], [0.0147, 0.129], [0.0138, 0.1305], [0.0112, 0.1305], [0.0108, 0.1265]
    ], // prettier-ignore
    rag = [[0, 0.1, 0], [0.0005, 0.125, 0], [0.004, 0.143, 0.001], [0.0165, 0.149, 0.003], [0.0275, 0.138, 0.005], [0.03, 0.115, 0.006], [0.0275, 0.092, 0.008], [0.0305, 0.07, 0.009]]; // prettier-ignore
  b.add('fuel', turned(fuel))
    .add('bottle', turned(glass, 48))
    .add('rag', ragMesh(rag, [0.0085, 0.0075], [0.0125, 0.0032]));
  const { group } = b.done({}),
    flames = new THREE.Group();
  flames.name = 'flames';
  group.add(flames);
  for (const [h, x, y, z] of [
    [0.085, 0.018, 0.143, 0.003],
    [0.06, 0.029, 0.082, 0.009]
  ]) {
    const flame = flameMesh(h);
    flame.position.set(x, y, z);
    flame.userData.h = h;
    flames.add(flame);
  }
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
  // ferrules hold the wrapping, a rivet through each of them; notches on both edges for the thumb
  for (const f of [-0.1045, -0.0135]) {
    b.box('dark', 0, 0, f, 0.0085, 0.0212, 0.0056, 0.0014);
    for (const s of [-1, 1]) b.cyl('steel', s * 0.0041, 0, f, 0.0018, 0.0009, { axis: 'out', b: 0.0003, seg: 20 });
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) b.box('black', 0, s * (0.0156 - i * 0.00018), 0.018 + i * 0.0052, 0.0046, 0.0018, 0.0022, 0.0004);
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
  for (const [k, y] of [-0.044, -0.028, 0.006, 0.022].entries())
    for (let i = 0; i < 8; i++) hole(b, 0.0215, y, ((i + (k % 2) / 2) / 8) * 6.283, 0.0039);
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
