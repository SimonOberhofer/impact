// The soldier: everything fitted onto the bones of skeleton.js. Front is -z, limbs hang along -y from their joint.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wearMat } from '../weapons/materials.js';
import { WRIST, plain } from '../weapons/handshape.js';
import { band, box, cable, folds, loft, plate, sculpt, setDetail, strap, wrinkle } from './shape.js';
import { occlude } from './occlude.js';
import { BONES, FIT, FORE, SIDES, UPPER } from './skeleton.js';
import { weld } from '../weld.js';
import { clamp, lerp, smooth } from '../util.js';

/** gloves are a little larger than in the first person, to go with the thick sleeves */
export const HAND = 1.1;

/** what the pieces are made of: colour, roughness, metalness, 1 for woven cloth. team... wears the colour of the player */
const STUFF = {
  trousers: [0x373a40, 0.95, 0, 1],
  shirt: [0x3a3e44, 0.95, 0, 1],
  shell: [0x2a2d31, 0.7, 0.05, 0.3],
  vest: [0x202226, 0.85, 0, 0.8],
  gear: [0x191b1e, 0.75, 0.05, 0.6],
  hard: [0x25282c, 0.5, 0.15, 0],
  mask: [0x26292d, 0.95, 0, 1],
  glove: [0x30333a, 0.85, 0, 0.6],
  boot: [0x17181a, 0.8, 0, 0.3],
  sole: [0x0e0f10, 0.9, 0, 0],
  lace: [0x17181a, 0.9, 0, 1],
  metal: [0x9a9fa6, 0.35, 0.9, 0],
  team: [0xffffff, 0.5, 0.05, 0],
  teamCloth: [0xb0b0b0, 0.92, 0, 1],
  teamLens: [0xffffff, 0.09, 0.85, 0]
};

/** triangles without an area have no normal, and every piece brings along what it is made of */
function clean(g, mat) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    C = g.attributes.color?.array,
    H = g.attributes.hold?.array,
    [hex, ...surf] = STUFF[mat],
    tint = new THREE.Color(hex).toArray(),
    out = { position: [], normal: [], color: [], surf: [], ...(H && { hold: [] }) },
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let i = 0; i < P.length; i += 9) {
    a.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]);
    b.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]);
    if (a.cross(b).length() < 1e-9) continue;
    for (let k = i; k < i + 9; k++) (out.position.push(P[k]), out.normal.push(N[k]), out.color.push((C ? C[k] : 1) * tint[k % 3]));
    out.surf.push(...surf, ...surf, ...surf);
    if (H) out.hold.push(...H.slice((i / 3) * 4, (i / 3) * 4 + 12));
  }
  const o = new THREE.BufferGeometry();
  for (const n in out) o.setAttribute(n, new THREE.Float32BufferAttribute(out[n], n === 'hold' ? 4 : 3));
  return o;
}

/**
 * Hangs a piece on bones: hold(p) tells how much each of them moves the point p, [[bone, share], ...].
 * With `torn` every triangle belongs to a single bone, so that the soldier can fall apart.
 */
function attach(g, hold) {
  const P = g.attributes.position,
    p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    index = [],
    weight = [],
    torn = [];
  for (let i = 0; i < P.count; i += 3) {
    q.set(0, 0, 0);
    for (let k = i; k < i + 3; k++) {
      p.fromBufferAttribute(P, k);
      q.addScaledVector(p, 1 / 3);
      const L = [...hold(p), [BONES[0], 0]].slice(0, 2);
      index.push(...L.map(l => BONES.indexOf(l[0])), 0, 0);
      weight.push(...L.map(l => l[1]), 0, 0);
    }
    const [most] = hold(q).sort((a, b) => b[1] - a[1])[0];
    for (let k = 0; k < 3; k++) torn.push(BONES.indexOf(most), 0, 0, 0);
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  g.setAttribute('torn', new THREE.Uint16BufferAttribute(torn, 4));
  return g;
}
/** the same for a hand: its corners know which fingers hold them */
function attachHand(g, n) {
  const H = g.attributes.hold.array,
    bone = k => BONES.indexOf('hd' + n + (k || '')),
    index = [],
    weight = [],
    torn = [];
  for (let i = 0; i < H.length; i += 4) {
    index.push(bone(H[i]), bone(H[i + 2]), 0, 0);
    weight.push(H[i + 1], H[i + 3], 0, 0);
    torn.push(bone(H[i - (i % 12)]), 0, 0, 0);
  }
  g.deleteAttribute('hold');
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  g.setAttribute('torn', new THREE.Uint16BufferAttribute(torn, 4));
  return g;
}
/** shares of two bones that meet: all of `a` from place `from` on, all of `b` from `to` on */
const blend = (x, from, to, a, b) => {
  const k = smooth((x - from) / (to - from));
  return [
    [a, 1 - k],
    [b, k]
  ];
};

/** All pieces, built once and shared by every soldier: `body`, and `team` in the colour of the player. far: the simple version */
const GEO = {};
export function geos(far = false) {
  if (GEO[far]) return GEO[far];
  const B = { body: [], team: [] },
    group = mat => B[mat.startsWith('team') ? 'team' : 'body'],
    // stiff things sit on one bone, in its own coordinates; cloth lies over several and comes in place, with its own hold()
    add = (bone, mat, ...L) => {
      for (const g of L) group(mat).push(attach(clean(g, mat).applyMatrix4(FIT[bone].matrix), () => [[bone, 1]]));
    },
    cloth = (mat, g, hold) => group(mat).push(attach(clean(g, mat), hold));
  const hand = (n, left) => {
    const { skin, pads } = plain(left, far);
    for (const [mat, g] of [
      ['glove', skin],
      ['hard', pads]
    ])
      // prettier-ignore
      if (g) B.body.push(attachHand(clean(g.scale(HAND, HAND, HAND), mat).applyMatrix4(FIT['hd' + n].matrix), n));
  };
  setDetail(far ? 0.5 : 1);
  hips(add);
  torso(add, cloth);
  head(add, cloth);
  for (const [n, s] of SIDES) {
    sleeve(cloth, n, s);
    arm(add, hand, n, s);
    trouser(cloth, n, s);
    leg(add, cloth, n, s);
  }
  setDetail(1);
  for (const m in B) B[m] = mergeGeometries(B[m]);
  occlude(Object.values(B), far ? 6 : 8);
  for (const m in B) {
    const whole = weld(B[m]),
      torn = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color', 'surf']) torn.setAttribute(n, whole.attributes[n]);
    torn.setIndex(whole.index);
    torn.setAttribute('skinIndex', whole.attributes.torn);
    torn.setAttribute(
      'skinWeight',
      new THREE.Float32BufferAttribute(
        Array.from({ length: whole.attributes.position.count * 4 }, (_, i) => +!(i % 4)),
        4
      )
    );
    whole.deleteAttribute('torn');
    B[m] = { whole, torn };
  }
  return (GEO[far] = B);
}

function hips(add) {
  // the belt; the trousers below it belong to the legs
  add('pelvis', 'gear', band(0.078, 0.044, 0.155, 0.115, 0.015, 0, 0.003, { n: 26, sq: 2.35 }));
  add('pelvis', 'metal', box(0.05, 0.034, 0.012, 0.004, 0, 0.078, -0.129));
}

function torso(add, cloth) {
  // the shirt follows the hips at the bottom
  cloth(
    'shirt',
    loft(
      [
        [-0.06, 0.1, 0.082],
        [-0.045, 0.142, 0.103],
        [0.03, 0.146, 0.106],
        [0.1, 0.153, 0.109],
        [0.17, 0.169, 0.115],
        [0.24, 0.185, 0.12],
        [0.3, 0.188, 0.117],
        [0.345, 0.172, 0.105, 0, 0.004],
        [0.385, 0.138, 0.09, 0, 0.008],
        [0.415, 0.098, 0.078, 0, 0.01]
      ],
      { n: 28, m: 24, sq: 2.35, fold: folds(wrinkle(0.02, 0.1, 0.01, 75), wrinkle(0.3, 0.12, 0.008, 60, 1)) }
    ).translate(0, 1.01, 0.02),
    p => blend(p.y, 0.97, 1.08, 'pelvis', 'chest')
  );
  // the balaclava runs into the collar in loose turns; both bend with the neck, the collar below and the balaclava above
  cloth(
    'mask',
    loft(
      [
        [0.37, 0.08, 0.075],
        [0.375, 0.124, 0.108, 0, -0.002],
        [0.4, 0.125, 0.114, 0, -0.004],
        [0.428, 0.1, 0.098, 0, -0.002],
        [0.436, 0.106, 0.102, 0, -0.004],
        [0.462, 0.092, 0.09, 0, 0],
        [0.474, 0.06, 0.06]
      ],
      { n: 26, m: 18, fold: (a, y) => 0.006 * Math.sin(a * 2.2 + y * 130) + 0.003 * Math.sin(a * 5 - y * 90) }
    ).applyMatrix4(FIT.chest.matrix),
    p => blend(p.y, 1.385, 1.465, 'chest', 'neck')
  );
  // plate carrier: plates with cut corners, a wide belt that joins them, straps over the shoulders
  const front = [
      [0.035, 0.158, 0.114, 0, 0, -44, 44],
      [0.07, 0.161, 0.116, 0, 0, -52, 52],
      [0.21, 0.179, 0.121, 0, 0, -50, 50],
      [0.28, 0.187, 0.119, 0, 0, -41, 41],
      [0.345, 0.172, 0.107, 0, 0, -29, 29]
    ],
    back = front.map(q => [q[0], q[1], q[2], 0, 0, q[5] + 180, q[6] + 180]);
  add(
    'chest',
    'vest',
    plate(front, { t: 0.034, bevel: 0.016, n: 12, m: 12, sq: 2.6 }),
    plate(back, { t: 0.03, bevel: 0.015, n: 10, m: 8, sq: 2.6 }),
    band(0.115, 0.115, 0.164, 0.112, 0.014, 0, 0, { n: 26, sq: 2.5 })
  );
  add('chest', 'gear', ...[-0.034, 0, 0.034].map(d => band(0.115 + d, 0.013, 0.177, 0.125, 0.0035, 0, 0, { n: 26, m: 2, sq: 2.5 })));
  for (const s of [-1, 1]) {
    add(
      'chest',
      'vest',
      strap(
        [
          [0.093, 0.32, -0.142, 0, 0.1, -1],
          [0.098, 0.362, -0.112, 0.15, 0.6, -0.8],
          [0.102, 0.398, -0.056, 0.45, 1, -0.3],
          [0.104, 0.405, 0.012, 0.5, 1, 0.1],
          [0.102, 0.378, 0.078, 0.35, 0.8, 0.6],
          [0.095, 0.3, 0.138, 0, 0.05, 1]
        ],
        0.062,
        0.02,
        { side: s, n: 14 }
      )
    );
    add('chest', 'gear', box(0.05, 0.012, 0.008, 0.003, s * 0.094, 0.322, -0.152, [-0.25, 0, 0]));
  }
  // three magazines in their pouches, webbing above
  for (const x of [-0.076, 0, 0.076]) {
    const z = -0.158 + x * x * 1.6,
      turn = [0.03, -x * 2.2, 0];
    add('chest', 'vest', box(0.069, 0.098, 0.036, 0.009, x, 0.105, z, turn));
    add('chest', 'hard', box(0.053, 0.06, 0.022, 0.005, x, 0.167, z + 0.002, turn), box(0.057, 0.012, 0.026, 0.004, x, 0.197, z + 0.002, turn));
    add('chest', 'gear', box(0.014, 0.075, 0.041, 0.003, x, 0.117, z, turn));
  }
  for (const [y, a] of [[0.222, 0], [0.246, 0], [0.1, 180], [0.14, 180], [0.18, 180]]) // prettier-ignore
    add('chest', 'gear', plate([y - 0.006, y + 0.006].map(h => [h, 0.18, 0.121, 0, 0, a - 36, a + 36]), { t: a ? 0.032 : 0.0385, bevel: 0.002, n: 10, m: 1, sq: 2.6 })); // prettier-ignore
  // badges in front and behind, radio with its aerial
  add('chest', 'team', box(0.1, 0.036, 0.009, 0.003, 0, 0.292, -0.158, [0.05, 0, 0]), box(0.2, 0.062, 0.009, 0.003, 0, 0.27, 0.156, [-0.02, 0, 0]));
  add('chest', 'hard', box(0.046, 0.088, 0.034, 0.007, -0.16, 0.235, -0.088, [0, 0.95, 0]));
  add('chest', 'gear', new THREE.CylinderGeometry(0.004, 0.0055, 0.15, 6).translate(-0.17, 0.35, -0.08));
}

function head(add, cloth) {
  // balaclava: brow, nose and chin show through the cloth
  const bell = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  cloth(
    'mask',
    sculpt(
      loft(
        [
          [-0.19, 0.066, 0.068, 0, 0.02],
          [-0.16, 0.06, 0.063, 0, 0.018],
          [-0.135, 0.057, 0.064, 0, 0.008],
          [-0.12, 0.058, 0.08, 0, -0.012],
          [-0.1, 0.067, 0.092, 0, -0.014],
          [-0.055, 0.08, 0.103, 0, -0.005],
          [0.0, 0.087, 0.109, 0, 0.002],
          [0.05, 0.087, 0.109, 0, 0.004],
          [0.09, 0.05, 0.06, 0, 0.006]
        ],
        { n: 32, m: 34, sq: 2.1, fold: wrinkle(-0.13, 0.05, 0.004, 120) }
      ),
      p => {
        if (p.z > -0.03) return;
        const down = smooth((0.01 - p.y) / 0.055) * smooth((p.y + 0.068) / 0.014);
        p.z -=
          0.024 * down * bell(p.x, 0.0125) + 0.007 * bell(p.x, 0.022) * bell(p.y + 0.114, 0.011) + 0.004 * bell(p.x, 0.03) * bell(p.y + 0.082, 0.009);
      }
    ).applyMatrix4(FIT.head.matrix),
    p => blend(p.y, 1.435, 1.53, 'neck', 'head')
  );
  // helmet: cut high over the ears, down to the neck at the back
  const shell = (d, keys, o) =>
    sculpt(loft(keys.map(([y, w, z]) => [y, w + d, z + d, 0, 0.01]), { n: 36, m: 20, sq: 2.15, ...o }), p => {
      const a = Math.atan2(Math.abs(p.x), -p.z),
        low = clamp((0.085 - p.y) / 0.045, 0, 1);
      p.y -= low * (0.05 * smooth((a - 1.85) / 0.5) - 0.012 * bell(a - 1.4, 0.35));
    }); // prettier-ignore
  add('head', 'shell', shell(0, [[0.038, 0.09, 0.112], [0.04, 0.114, 0.137], [0.07, 0.1165, 0.14], [0.1, 0.11, 0.132], [0.135, 0.084, 0.102], [0.156, 0.045, 0.056], [0.163, 0.003, 0.004]])); // prettier-ignore
  add('head', 'gear', shell(0.0015, [[0.036, 0.09, 0.112], [0.036, 0.1145, 0.1375], [0.046, 0.1165, 0.1395], [0.048, 0.1, 0.12]], { m: 4 })); // prettier-ignore
  // mount for night vision in front, battery behind
  add(
    'head',
    'hard',
    box(0.05, 0.05, 0.016, 0.006, 0, 0.09, -0.13, [-0.3, 0, 0]),
    box(0.03, 0.022, 0.026, 0.005, 0, 0.083, -0.141, [-0.3, 0, 0]),
    box(0.078, 0.04, 0.026, 0.008, 0, 0.05, 0.152, [0.1, 0, 0])
  );
  for (const s of [-1, 1]) {
    const cup = (r0, r1, h, x) => new THREE.CylinderGeometry(r0, r1, h, 16).rotateZ((s * -Math.PI) / 2).scale(1, 1.18, 0.95).translate(s * x, -0.014, 0.016); // prettier-ignore
    add('head', 'gear', cup(0.037, 0.034, 0.022, 0.099), box(0.009, 0.05, 0.014, 0.003, s * 0.112, 0.036, 0.016, [0, 0, s * 0.06]));
    add('head', 'hard', cup(0.028, 0.036, 0.018, 0.118), box(0.012, 0.022, 0.115, 0.004, s * 0.1185, 0.069, 0.012, [0.05, s * 0.03, s * 0.12]));
    // chin strap
    add('head', 'gear', strap([[0.1, 0.045, -0.03, 1, 0, -0.3], [0.088, -0.045, -0.045, 1, 0, -0.5], [0.062, -0.1, -0.068, 0.8, -0.3, -0.6], [0.0, -0.137, -0.076, 0, -1, -0.3]], 0.014, 0.005, { side: s, n: 10 })); // prettier-ignore
  }
  add('head', 'gear', cable([[-0.111, -0.034, -0.01], [-0.095, -0.066, -0.055], [-0.069, -0.088, -0.105], [-0.036, -0.092, -0.124]], 0.003, 1, 10), box(0.024, 0.013, 0.013, 0.004, -0.032, -0.092, -0.126, [0, -0.3, 0])); // prettier-ignore
  // goggles: soft frame, one mirrored lens, a strap around the helmet
  const rows = (d, a) => [
    [-0.043 + d, 0.085, 0.113, 0, 0, 24 - a, a - 24],
    [-0.031 + d, 0.0865, 0.1155, 0, 0, 2 - a, a - 2],
    [0.0, 0.088, 0.117, 0, 0, -a, a],
    [0.028 - d, 0.089, 0.1165, 0, 0, 2 - a, a - 2],
    [0.039 - d, 0.089, 0.115, 0, 0, 12 - a, a - 12]
  ];
  add('head', 'gear', plate(rows(0, 62), { t: 0.019, bevel: 0.007, n: 20, m: 10, sq: 2.25 }));
  add('head', 'teamLens', plate(rows(0.0085, 53), { t: 0.0245, bevel: 0.009, n: 20, m: 10, sq: 2.25, crease: 1 }));
  // it follows the helmet, which already curves in here
  const belt = [[0.056, 0.1155, 0.1385], [0.07, 0.1155, 0.139], [0.084, 0.1135, 0.1365]].map(q => [...q, 0, 0.01, 66, 294]); // prettier-ignore
  add('head', 'team', plate(belt, { t: 0.005, bevel: 0.002, n: 26, m: 2, sq: 2.15 }));
  for (const s of [-1, 1]) add('head', 'team', strap([[0.094, 0.004, -0.068, 1, 0.1, -0.6], [0.105, 0.035, -0.058, 1, 0, -0.6], [0.113, 0.07, -0.044, 1, 0, -0.5]], 0.026, 0.006, { side: s, n: 8 })); // prettier-ignore
}

/** one sleeve from the neck over the shoulder and the elbow to the wrist, so that no joint shows a seam */
function sleeve(cloth, n, s) {
  const A = FIT['ua' + n],
    B = FIT['fa' + n],
    ALL = UPPER + FORE,
    // three straight stretches with their directions, bent softly into each other. x counts from the shoulder down the arm
    neck = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(0.32, s * 0.95, 0), new THREE.Vector3(s * -0.95, 0.32, 0), new THREE.Vector3(0, 0, 1))
    ),
    q = new THREE.Quaternion(),
    c = new THREE.Vector3(),
    v = new THREE.Vector3(),
    // the way along the middle of the arm, as a sum of small steps in the direction it has there
    turn = (x, out) => {
      if (x < 0.1) return out.copy(neck).slerp(A.quaternion, smooth((x + 0.075) / 0.15));
      return out.copy(A.quaternion).slerp(B.quaternion, smooth((x - UPPER + 0.06) / 0.12));
    },
    STEP = 0.004,
    line = [];
  const walk = (from, to, x0, start) => {
    c.copy(start);
    const d = Math.sign(to - from) * STEP;
    for (let x = from; d > 0 ? x <= to : x >= to; x += d) {
      line[Math.round((x - x0) / STEP)] = c.clone();
      c.addScaledVector(v.set(0, -d, 0).applyQuaternion(turn(x + d / 2, q)), 1);
    }
  };
  const x0 = -0.2;
  walk(0.12, ALL + 0.02, x0, v.set(0, -0.12, 0).applyQuaternion(A.quaternion).add(A.position).clone());
  walk(0.12, x0, x0, v.set(0, -0.12, 0).applyQuaternion(A.quaternion).add(A.position).clone());
  const g = loft(
    [
      [-0.24, 0.036, 0.04],
      [-0.205, 0.039, 0.043],
      [-0.15, 0.044, 0.048],
      [-0.08, 0.052, 0.057],
      [-0.02, 0.055, 0.06],
      [0.03, 0.054, 0.059],
      [0.09, 0.056, 0.062],
      [0.16, 0.061, 0.067],
      [0.22, 0.067, 0.074],
      [0.265, 0.07, 0.08],
      [0.31, 0.067, 0.082, 0.002],
      [0.36, 0.055, 0.076, 0.004],
      [0.42, 0.038, 0.062, 0.004],
      [0.47, 0.02, 0.04, 0.002]
    ].map(([y, ...o]) => [y - UPPER, ...o]),
    {
      side: s,
      n: 22,
      m: 64,
      fold: folds(wrinkle(-UPPER - 0.01, 0.12, 0.011, 90), wrinkle(-0.1, 0.09, 0.007, 75), wrinkle(-UPPER - 0.19, 0.07, 0.009, 105))
    }
  );
  // from a straight sleeve to the bent one
  const onArm = p => {
    const x = clamp(-p.y, x0 + 0.001, ALL + 0.015),
      k = (x - x0) / STEP,
      i = Math.min(Math.floor(k), line.length - 2);
    v.set(p.x, 0, p.z).applyQuaternion(turn(x, q));
    p.copy(line[i])
      .lerp(line[i + 1], k - i)
      .add(v);
  };
  sculpt(g, onArm);
  // how far down the arm a point sits decides who moves it
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0).applyQuaternion(A.quaternion),
    low = new THREE.Vector3(0, 1, 0).applyQuaternion(B.quaternion),
    mid = up.clone().add(low).normalize();
  const hold = p => {
    const elbow = b.copy(p).sub(B.position).dot(mid);
    if (elbow < 0.075) return blend(elbow, -0.05, 0.05, 'fa' + n, 'ua' + n);
    return blend(-a.copy(p).sub(A.position).dot(up), -0.05, 0.085, 'chest', 'ua' + n);
  };
  cloth('shirt', g, hold);
  // the elbow pad bends with the cloth; it is mirrored after bending, so it is bent on the other side
  const pad = [
    [-0.35, 0.0535, 0.0585, 0, 0, 148, 212],
    [-0.305, 0.055, 0.06, 0, 0, 128, 232],
    [-0.25, 0.055, 0.0605, 0, 0, 144, 216]
  ];
  cloth(
    'hard',
    plate(pad, { t: 0.013, bevel: 0.008, n: 8, m: 8, sq: 2.1, side: s, bend: p => (s < 0 && (p.x *= -1), onArm(p), s < 0 && (p.x *= -1)) }),
    hold
  );
}
function arm(add, hand, n, s) {
  const o = { side: s };
  // a band around the upper arm in the colour of the player
  const y = -0.135;
  add('ua' + n, 'teamCloth', loft([[y - 0.034, 0.05, 0.055], [y - 0.033, 0.066, 0.072], [y, 0.0685, 0.075], [y + 0.033, 0.069, 0.076], [y + 0.034, 0.055, 0.06]], { ...o, n: 20, m: 8 })); // prettier-ignore
  // the glove goes over the joint and its lining reaches into the sleeve, so that no bend of the wrist opens a gap
  const wrist = loft([[0.05, 0.01, 0.02, 0.0205, 0.002], [0.07, 0.0148, 0.0255, 0.0205, 0.002], [0.088, 0.0162, 0.0268, 0.0205, 0.002], [0.107, 0.012, 0.013, WRIST.x, 0.004]], { ...o, n: 16, m: 8 }).rotateX(Math.PI / 2); // prettier-ignore
  add('hd' + n, 'glove', wrist.scale(HAND, HAND, HAND));
  hand(n, s < 0);
  add('fa' + n, 'gear', loft([[-0.279, 0.012, 0.013], [-0.275, 0.0345, 0.0365], [-0.263, 0.0385, 0.0405], [-0.24, 0.042, 0.044], [-0.21, 0.048, 0.05], [-0.202, 0.047, 0.049], [-0.199, 0.038, 0.04]], { ...o, n: 18, m: 9 })); // prettier-ignore
}

/** one leg of the trousers: half of the hips from the belt to the crotch, then a tube down to the boot */
function trouser(cloth, n, s) {
  const g = loft(
    [
      [0.152, 0.04, 0.044, 0.1, 0.006],
      [0.158, 0.06, 0.067, 0.1, 0.008],
      [0.186, 0.068, 0.076, 0.1, 0.011],
      [0.245, 0.064, 0.074, 0.1, 0.015],
      [0.33, 0.065, 0.077, 0.1, 0.014],
      [0.4, 0.064, 0.072, 0.1, 0.004],
      [0.44, 0.065, 0.071, 0.1, 0],
      [0.5, 0.068, 0.075, 0.1, -0.003],
      [0.58, 0.077, 0.086, 0.102, -0.003],
      [0.67, 0.088, 0.099, 0.101, 0.001],
      [0.75, 0.095, 0.109, 0.097, 0.005],
      [0.8, 0.1, 0.115, 0.088, 0.008],
      [0.845, 0.115, 0.119, 0.066, 0.01],
      [0.89, 0.138, 0.119, 0.03, 0.009],
      [0.93, 0.157, 0.117, 0.004, 0.007],
      [0.965, 0.157, 0.116, 0, 0.004],
      [1.0, 0.15, 0.11, 0, 0.002],
      [1.02, 0.13, 0.095, 0, 0]
    ],
    {
      side: s,
      n: 28,
      m: 84,
      sq: 2.15,
      fold: folds(
        wrinkle(0.22, 0.08, 0.0125, 90),
        wrinkle(0.43, 0.11, 0.0105, 85),
        wrinkle(0.64, 0.13, 0.005, 42, 1),
        (a, y) => 0.006 * Math.sin((y - 0.84) * 95 + Math.sin(a) * 2.6) * Math.exp(-(((y - 0.83) / 0.05) ** 2)) * Math.max(0, Math.cos(a))
      )
    }
  );
  // both legs meet in the middle of the body and overlap a little, without a seam in front and behind
  const P = g.attributes.position,
    inner = [];
  for (let i = 0; i < P.count; i++) if (P.getX(i) * s < 0.001 && P.getY(i) > 0.8) (P.setX(i, -0.0012 * s), inner.push(i));
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (const i of inner) {
    const z = N.getZ(i),
      y = N.getY(i),
      L = Math.hypot(y, z);
    if (L > 0.05) N.setXYZ(i, 0, y / L, z / L);
  }
  // the wall between them is never seen, only its edge would shine through as a line
  const wall = new Set(inner),
    I = [...g.index.array];
  g.setIndex(I.filter((_, i) => !I.slice(i - (i % 3), i - (i % 3) + 3).every(k => wall.has(k))));
  g.translate(0, 0, 0.02);
  // the crotch stays with the hips while the thighs swing, otherwise a gap opens between the legs
  const hip = p => {
    const k = smooth((p.x * s) / 0.075);
    return blend(p.y, lerp(0.71, 0.74, k), lerp(0.795, 0.93, k), 'th' + n, 'pelvis');
  };
  cloth('trousers', g, p => (p.y > 0.6 ? hip(p) : blend(p.y, 0.37, 0.48, 'sh' + n, 'th' + n)));
}
function leg(add, cloth, n, s) {
  const o = { side: s };
  // knee pad: cup and cap stay in front of the knee, halfway between both bones, on a strap below
  for (const g of [
    plate(
      [
        [-0.075, 0.066, 0.073, 0, 0, -36, 36],
        [-0.035, 0.068, 0.076, 0, 0, -58, 58],
        [0.03, 0.065, 0.072, 0, 0, -58, 58],
        [0.07, 0.058, 0.065, 0, 0, -36, 36]
      ],
      { t: 0.016, bevel: 0.01, n: 10, m: 7, sq: 2.3 }
    ),
    plate(
      [
        [-0.045, 0.081, 0.089, 0, 0, -18, 18],
        [-0.01, 0.082, 0.091, 0, 0, -32, 32],
        [0.035, 0.078, 0.086, 0, 0, -20, 20]
      ],
      { t: 0.009, bevel: 0.008, n: 6, m: 5, sq: 2.3 }
    )
  ])
    cloth('hard', g.applyMatrix4(FIT['sh' + n].matrix), () => [
      ['sh' + n, 0.62],
      ['th' + n, 0.38]
    ]);
  add('sh' + n, 'gear', band(-0.055, 0.02, 0.066, 0.076, 0.012, 0, 0.012));
  boot(add, n, o);
  if (s > 0) {
    // pistol in a holster on its plate
    add(
      'th' + n,
      'gear',
      plate(
        [
          [-0.25, 0.08, 0.088, 0, -0.004, 62, 118],
          [-0.19, 0.088, 0.096, 0, -0.004, 48, 132],
          [-0.05, 0.096, 0.106, 0, 0, 56, 124]
        ],
        { t: 0.011, bevel: 0.006, n: 6, m: 5 }
      ),
      band(-0.205, 0.022, 0.087, 0.098, 0.01, 0, 0),
      band(-0.115, 0.022, 0.094, 0.107, 0.01, -0.002, 0.004)
    );
    add(
      'th' + n,
      'hard',
      box(0.034, 0.145, 0.06, 0.01, 0.119, -0.158, 0, [0.08, 0, 0.05]),
      box(0.026, 0.066, 0.034, 0.008, 0.122, -0.06, 0.026, [0.38, 0, 0.05])
    );
  }
}
/** laced boot on a sole with a heel */
function boot(add, n, o) {
  add(
    'sh' + n,
    'boot',
    loft(
      [
        [-0.43, 0.02, 0.02, 0, 0.006],
        [-0.415, 0.041, 0.05, 0, 0.002],
        [-0.36, 0.044, 0.051, 0, 0.004],
        [-0.29, 0.05, 0.057, 0, 0.007],
        [-0.245, 0.054, 0.061, 0, 0.008],
        [-0.235, 0.046, 0.05, 0, 0.008]
      ],
      { ...o, n: 16, m: 11, fold: wrinkle(-0.37, 0.05, 0.0061, 110) }
    )
  );
  // [z, half width, half height, middle unless it stands on the ground]
  const foot = (keys, m, sq) => loft(keys.map(([z, w, h, y = h - 0.06]) => [-z, w, h, 0, y]), { n: 16, m, sq }).rotateX(-Math.PI / 2); // prettier-ignore
  add('ft' + n, 'boot', foot([[0.082, 0.012, 0.014, -0.03], [0.074, 0.034, 0.038], [0.03, 0.042, 0.056], [-0.03, 0.041, 0.047], [-0.085, 0.046, 0.033], [-0.135, 0.047, 0.027], [-0.168, 0.035, 0.022], [-0.177, 0.01, 0.01, -0.042]], 16, 2.6)); // prettier-ignore
  add('ft' + n, 'sole', foot([[0.087, 0.024, 0.015, -0.062], [0.081, 0.039, 0.0155, -0.0605], [0.02, 0.044, 0.0155, -0.0605], [0.012, 0.041, 0.012, -0.058], [-0.02, 0.043, 0.012, -0.058], [-0.03, 0.046, 0.0155, -0.0605], [-0.12, 0.052, 0.0155, -0.0605], [-0.165, 0.043, 0.014, -0.059], [-0.186, 0.018, 0.011, -0.056]], 16, 3)); // prettier-ignore
  add(
    'ft' + n,
    'lace',
    ...[0, 1, 2, 3].map(i => box(0.05 - i * 0.002, 0.0065, 0.009, 0.0025, 0, 0.038 - i * 0.0128, -0.046 - i * 0.02, [-0.62, 0, 0]))
  );
  add(
    'sh' + n,
    'lace',
    ...[0, 1, 2, 3, 4].map(i => box(0.048, 0.0065, 0.009, 0.0025, 0, -0.39 + i * 0.03, -0.05 - i * 0.0012, [0, 0, i % 2 ? 0.16 : -0.16]))
  );
}

/** the surface of a soldier: colour, roughness and weave come with the geometry; u holds the light around the outline and the flash of a hit */
export function rimMat(o, u) {
  const m = wearMat({ vertexColors: true, ...o }, 0.8, 1),
    f = m.onBeforeCompile,
    put = (s, from, to) => {
      if (!s.includes(from)) console.warn('soldier shader: missing ' + from);
      return s.replace(from, to);
    };
  m.onBeforeCompile = (s, r) => {
    f(s, r);
    s.uniforms.rim = u.rim;
    s.uniforms.fl = u.fl;
    s.uniforms.at = u.at;
    s.uniforms.gone = u.gone;
    s.uniforms.burn = u.burn;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 surf;varying vec3 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf;');
    let q = s.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nuniform vec3 rim,fl;uniform vec4 at;uniform float gone;uniform vec3 burn;varying vec3 vSurf;'
    );
    q = put(q, 'vOp*wearK.x', 'vOp*mix(18.,84.,vSurf.z)');
    q = put(q, 'clamp(roughness+', 'clamp(vSurf.x+');
    q = put(q, '#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;');
    q = put(
      q,
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor;{vec3 sp=(viewMatrix*vec4(at.xyz,1.)).xyz+vViewPosition;float e=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),q=pow(e,2.6);totalEmissiveRadiance+=rim*pow(e,3.2)*mix(.5,1.,smoothstep(4.,14.,length(vViewPosition)))+fl*(.45+1.3*q)*mix(1.,.3+2.4*exp(-14.*dot(sp,sp)),at.w);if(gone>0.){float e=n3(vOp*26.)*.7+n3(vOp*75.)*.3-gone*1.05;if(e<0.)discard;totalEmissiveRadiance+=burn*smoothstep(.09,0.,e);}}'
    );
    s.fragmentShader = q;
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}
