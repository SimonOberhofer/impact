// The soldier: pieces merged per bone and material. Front is -z, limbs hang along -y from their joint.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wearMat } from '../weapons/materials.js';
import { gloveGeo, knuckleGeo } from '../weapons/hands.js';
import { band, box, cable, folds, loft, plate, sculpt, setDetail, strap, wrinkle } from './shape.js';
import { occlude } from './occlude.js';
import { clamp, smooth } from '../util.js';

/** gloves are a little larger than in the first person, to go with the thick sleeves */
export const HAND = 1.1;

/** what the pieces are made of: colour, roughness, metalness, 1 for woven cloth, 1 for camouflage. team... wears the colour of the player */
const STUFF = {
  camo: [0xffffff, 0.95, 0, 1, 1],
  vest: [0x59534a, 0.85, 0, 0.8],
  gear: [0x191b1e, 0.75, 0.05, 0.6],
  hard: [0x25282c, 0.5, 0.15, 0],
  mask: [0x26292d, 0.95, 0, 1],
  glove: [0x24262a, 0.85, 0, 0.6],
  boot: [0x2b2723, 0.8, 0, 0.3],
  sole: [0x0e0f10, 0.9, 0, 0],
  lace: [0x17181a, 0.9, 0, 1],
  metal: [0x9a9fa6, 0.35, 0.9, 0],
  team: [0xffffff, 0.5, 0.05, 0],
  teamShirt: [0x9c9c9c, 0.92, 0, 1],
  teamLens: [0xffffff, 0.09, 0.85, 0]
};
/** four greys that go with every player's colour */
const CAMO = [0x55565a, 0x3c3e43, 0x74736f, 0x1d1f22].map(c => new THREE.Color(c));

/** triangles without an area have no normal, and every piece brings along what it is made of */
function clean(g, mat) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    C = g.attributes.color?.array,
    [hex, rough, metal, weave, camo = 0] = STUFF[mat],
    surf = [rough, metal, weave, camo],
    tint = new THREE.Color(hex).toArray(),
    out = { position: [], normal: [], color: [], surf: [] },
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let i = 0; i < P.length; i += 9) {
    a.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]);
    b.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]);
    if (a.cross(b).length() < 1e-9) continue;
    for (let k = i; k < i + 9; k++) (out.position.push(P[k]), out.normal.push(N[k]), out.color.push((C ? C[k] : 1) * tint[k % 3]));
    out.surf.push(...surf, ...surf, ...surf);
  }
  const o = new THREE.BufferGeometry();
  for (const n in out) o.setAttribute(n, new THREE.Float32BufferAttribute(out[n], n === 'surf' ? 4 : 3));
  return o;
}

/** All pieces by bone, built once and shared by every soldier: `body`, and `team` in the colour of the player. far: the simple version */
const GEO = {};
export function geos(far = false) {
  if (GEO[far]) return GEO[far];
  const B = {},
    add = (bone, mat, ...g) => ((B[bone] ||= {})[mat.startsWith('team') ? 'team' : 'body'] ||= []).push(...g.map(q => clean(q, mat)));
  setDetail(far ? 0.5 : 1);
  hips(add);
  torso(add);
  head(add);
  for (const [n, s] of [
    ['L', -1],
    ['R', 1]
  ]) {
    arm(add, n, s);
    leg(add, n, s);
  }
  setDetail(1);
  for (const b in B) {
    for (const m in B[b]) B[b][m] = mergeGeometries(B[b][m]);
    occlude(Object.values(B[b]), far ? 6 : 10);
  }
  return (GEO[far] = B);
}

/** a pouch with a lid, at angle a (degrees, 0 in front) of the belt */
function pouch(add, a, w, h, d) {
  const r = (a * Math.PI) / 180,
    x = Math.sin(r) * (0.16 + d / 2),
    z = -Math.cos(r) * (0.12 + d / 2),
    turn = [0, -r, 0];
  add('pelvis', 'vest', box(w, h, d, 0.011, x, 0.042, z, turn), box(w * 1.06, h * 0.3, d * 1.1, 0.006, x, 0.042 + h * 0.36, z, turn));
  add('pelvis', 'gear', box(0.014, h * 0.26, d * 1.16, 0.003, x, 0.042 + h * 0.16, z, turn));
}
function hips(add) {
  add(
    'pelvis',
    'camo',
    loft(
      [
        [-0.13, 0.02, 0.035],
        [-0.11, 0.06, 0.062],
        [-0.075, 0.115, 0.096, 0, 0.002],
        [-0.03, 0.158, 0.118, 0, 0.006],
        [0.03, 0.162, 0.119, 0, 0.007],
        [0.1, 0.148, 0.107],
        [0.15, 0.126, 0.092]
      ],
      { n: 24, m: 16, sq: 2.35, fold: wrinkle(-0.05, 0.08, 0.008, 80) }
    )
  );
  add('pelvis', 'gear', band(0.078, 0.044, 0.155, 0.115, 0.01, 0, 0.003, { n: 26, sq: 2.35 }));
  add('pelvis', 'metal', box(0.05, 0.034, 0.012, 0.004, 0, 0.078, -0.124));
  pouch(add, -95, 0.085, 0.105, 0.055);
  pouch(add, 150, 0.1, 0.09, 0.055);
  pouch(add, -145, 0.075, 0.1, 0.05);
}

function torso(add) {
  add(
    'chest',
    'teamShirt',
    loft(
      [
        [-0.06, 0.1, 0.082],
        [-0.045, 0.136, 0.098],
        [0.03, 0.144, 0.104],
        [0.1, 0.153, 0.109],
        [0.17, 0.169, 0.115],
        [0.24, 0.185, 0.12],
        [0.3, 0.192, 0.117],
        [0.345, 0.178, 0.105, 0, 0.004],
        [0.38, 0.14, 0.09, 0, 0.008],
        [0.41, 0.098, 0.078, 0, 0.01]
      ],
      { n: 28, m: 22, sq: 2.35, fold: folds(wrinkle(0.02, 0.1, 0.01, 75), wrinkle(0.3, 0.12, 0.008, 60, 1)) }
    )
  );
  // the balaclava runs into the collar in loose turns
  add(
    'chest',
    'mask',
    loft(
      [
        [0.37, 0.08, 0.075],
        [0.375, 0.118, 0.102, 0, -0.004],
        [0.4, 0.122, 0.11, 0, -0.006],
        [0.428, 0.1, 0.098, 0, -0.002],
        [0.436, 0.106, 0.102, 0, -0.004],
        [0.462, 0.092, 0.09, 0, 0],
        [0.474, 0.06, 0.06]
      ],
      { n: 26, m: 18, fold: (a, y) => 0.006 * Math.sin(a * 2.2 + y * 130) + 0.003 * Math.sin(a * 5 - y * 90) }
    )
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
  for (const y of [0.222, 0.246])
    add('chest', 'gear', plate([y - 0.006, y + 0.006].map(h => [h, 0.18, 0.121, 0, 0, -36, 36]), { t: 0.0385, bevel: 0.002, n: 10, m: 1, sq: 2.6 })); // prettier-ignore
  // badges in front and behind, radio with its aerial
  add('chest', 'team', box(0.1, 0.036, 0.009, 0.003, 0, 0.292, -0.158, [0.05, 0, 0]), box(0.18, 0.05, 0.009, 0.003, 0, 0.302, 0.155, [-0.02, 0, 0]));
  add('chest', 'hard', box(0.046, 0.088, 0.034, 0.007, -0.16, 0.235, -0.088, [0, 0.95, 0]));
  add('chest', 'gear', new THREE.CylinderGeometry(0.004, 0.0055, 0.15, 6).translate(-0.17, 0.35, -0.08));
  // flat pack
  add('chest', 'vest', box(0.2, 0.22, 0.06, 0.022, 0, 0.15, 0.176), box(0.15, 0.1, 0.035, 0.014, 0, 0.115, 0.215), box(0.155, 0.03, 0.04, 0.008, 0, 0.16, 0.215)); // prettier-ignore
  add('chest', 'gear', ...[-0.06, 0.06].map(x => box(0.018, 0.2, 0.008, 0.003, x, 0.15, 0.206)));
}

function head(add) {
  // balaclava: brow, nose and chin show through the cloth
  const bell = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  add(
    'head',
    'mask',
    sculpt(
      loft(
        [
          [-0.17, 0.06, 0.064, 0, 0.022],
          [-0.142, 0.062, 0.07, 0, 0.012],
          [-0.128, 0.056, 0.092, 0, -0.004],
          [-0.105, 0.069, 0.104, 0, -0.002],
          [-0.057, 0.081, 0.108],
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
    )
  );
  // helmet: cut high over the ears, down to the neck at the back
  const shell = (d, keys, o) =>
    sculpt(loft(keys.map(([y, w, z]) => [y, w + d, z + d, 0, 0.01]), { n: 36, m: 20, sq: 2.15, ...o }), p => {
      const a = Math.atan2(Math.abs(p.x), -p.z),
        low = clamp((0.085 - p.y) / 0.045, 0, 1);
      p.y -= low * (0.05 * smooth((a - 1.85) / 0.5) - 0.012 * bell(a - 1.4, 0.35));
    }); // prettier-ignore
  add('head', 'camo', shell(0, [[0.038, 0.09, 0.112], [0.04, 0.114, 0.137], [0.07, 0.1165, 0.14], [0.1, 0.11, 0.132], [0.135, 0.084, 0.102], [0.156, 0.045, 0.056], [0.163, 0.003, 0.004]])); // prettier-ignore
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
  const belt = [0.056, 0.07, 0.084].map(y => [y, 0.1165, 0.14, 0, 0.01, 66, 294]);
  add('head', 'team', plate(belt, { t: 0.005, bevel: 0.002, n: 26, m: 2, sq: 2.15 }));
  for (const s of [-1, 1]) add('head', 'team', strap([[0.094, 0.004, -0.068, 1, 0.1, -0.6], [0.105, 0.035, -0.058, 1, 0, -0.6], [0.113, 0.07, -0.044, 1, 0, -0.5]], 0.026, 0.006, { side: s, n: 8 })); // prettier-ignore
}

function arm(add, n, s) {
  const o = { side: s };
  add(
    'ua' + n,
    'teamShirt',
    loft(
      [
        [-0.316, 0.03, 0.03],
        [-0.312, 0.046, 0.05],
        [-0.25, 0.051, 0.055, 0, -0.001],
        [-0.195, 0.056, 0.061, 0, -0.002],
        [-0.09, 0.062, 0.068, 0.002, 0],
        [-0.03, 0.067, 0.074, 0.001, 0],
        [0.02, 0.064, 0.071, -0.004, 0],
        [0.055, 0.048, 0.056, -0.012, 0],
        [0.075, 0.016, 0.02, -0.02, 0]
      ],
      { ...o, n: 18, m: 26, fold: folds(wrinkle(-0.25, 0.1, 0.012, 100), wrinkle(-0.08, 0.09, 0.009, 75)) }
    )
  );
  add(
    'fa' + n,
    'teamShirt',
    loft(
      [
        [-0.232, 0.022, 0.024],
        [-0.226, 0.036, 0.038],
        [-0.205, 0.038, 0.041],
        [-0.16, 0.042, 0.046],
        [-0.1, 0.048, 0.053],
        [-0.045, 0.052, 0.056],
        [0.0, 0.049, 0.054],
        [0.03, 0.034, 0.04],
        [0.045, 0.008, 0.01]
      ],
      { ...o, n: 18, m: 24, fold: folds(wrinkle(-0.03, 0.09, 0.012, 100), wrinkle(-0.18, 0.08, 0.01, 105)) }
    )
  );
  // elbow pad, pocket with a flap below the shoulder
  add(
    'fa' + n,
    'hard',
    plate(
      [
        [-0.055, 0.053, 0.058, 0, 0.001, 145, 215],
        [-0.015, 0.053, 0.059, 0, 0.002, 125, 235],
        [0.035, 0.038, 0.045, 0, 0.002, 142, 218]
      ],
      { ...o, t: 0.013, bevel: 0.008, n: 8, m: 5, sq: 2.3 }
    )
  );
  add('fa' + n, 'gear', band(-0.03, 0.016, 0.054, 0.059, 0.006));
  add(
    'ua' + n,
    'vest',
    plate(
      [
        [-0.15, 0.06, 0.066, 0.002, 0, 62, 118],
        [-0.075, 0.064, 0.0705, 0.002, 0, 60, 120]
      ],
      { ...o, t: 0.01, bevel: 0.005, n: 6, m: 4 }
    )
  );
  add('ua' + n, 'team', plate([[-0.135, 0.071, 0.077, 0.002, 0, 72, 108], [-0.095, 0.074, 0.08, 0.002, 0, 72, 108]], { ...o, t: 0.0035, bevel: 0.002, n: 4, m: 2 })); // prettier-ignore
  add('hd' + n, 'glove', gloveGeo(s < 0).scale(HAND, HAND, HAND));
  add('hd' + n, 'hard', knuckleGeo(s < 0).scale(HAND, HAND, HAND));
  add('fa' + n, 'gear', band(-0.226, 0.034, 0.031, 0.031, 0.008));
}

function leg(add, n, s) {
  const o = { side: s };
  add(
    'th' + n,
    'camo',
    loft(
      [
        [-0.485, 0.02, 0.02],
        [-0.465, 0.055, 0.058],
        [-0.42, 0.065, 0.07, 0, -0.002],
        [-0.36, 0.068, 0.074, 0, -0.004],
        [-0.27, 0.078, 0.086, 0.002, -0.006],
        [-0.15, 0.09, 0.1, 0.003, -0.004],
        [-0.04, 0.096, 0.108, 0.002, 0.003],
        [0.03, 0.086, 0.1, 0, 0.007],
        [0.09, 0.03, 0.04]
      ],
      { ...o, n: 20, m: 40, fold: folds(wrinkle(-0.41, 0.08, 0.011, 85), wrinkle(-0.02, 0.1, 0.0095, 65), wrinkle(-0.22, 0.13, 0.005, 42, 1)) }
    ),
    // cargo pocket with its flap
    plate(
      [
        [-0.285, 0.079, 0.086, 0.002, -0.005, 50, 118],
        [-0.2, 0.087, 0.096, 0.002, -0.005, 48, 122],
        [-0.13, 0.092, 0.101, 0.002, -0.004, 50, 120]
      ],
      { ...o, t: 0.013, bevel: 0.008, n: 8, m: 5 }
    ),
    plate(
      [
        [-0.158, 0.09, 0.099, 0.002, -0.004, 47, 123],
        [-0.122, 0.092, 0.102, 0.002, -0.004, 47, 123]
      ],
      { ...o, t: 0.018, bevel: 0.005, n: 8, m: 2 }
    )
  );
  // trousers bloused over the boots
  add(
    'sh' + n,
    'camo',
    loft(
      [
        [-0.268, 0.04, 0.044, 0, 0.006],
        [-0.262, 0.061, 0.068, 0, 0.008],
        [-0.234, 0.067, 0.075, 0, 0.011],
        [-0.176, 0.064, 0.074, 0, 0.016],
        [-0.09, 0.065, 0.078, 0, 0.015],
        [-0.02, 0.063, 0.071, 0, 0.004],
        [0.035, 0.057, 0.062],
        [0.06, 0.02, 0.02]
      ],
      { ...o, n: 20, m: 30, fold: folds(wrinkle(-0.212, 0.08, 0.0135, 90), wrinkle(-0.02, 0.06, 0.0095, 95)) }
    )
  );
  // knee pad: cup, cap and straps
  add(
    'sh' + n,
    'hard',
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
  );
  add('sh' + n, 'gear', band(-0.05, 0.016, 0.066, 0.076, 0.004, 0, 0.008), band(0.022, 0.016, 0.061, 0.068, 0.005, 0, 0.002));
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
      band(-0.205, 0.02, 0.086, 0.095, 0.005, 0.002, -0.005),
      band(-0.1, 0.02, 0.093, 0.103, 0.005, 0.002, -0.002)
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

const PATTERN = `
if(vSurf.w>.5){vec3 c=vOp*vec3(13.,25.,13.);c+=(n3(c*2.7)-.5)*.8;
float a=n3(c+3.7),b=n3(c*1.35+19.),d=n3(c*vec3(2.,3.4,2.)+41.),e=.025;
vec3 k=mix(camo[0],camo[1],smoothstep(.52-e,.52+e,a));k=mix(k,camo[2],smoothstep(.6-e,.6+e,b));k=mix(k,camo[3],smoothstep(.72-e,.72+e,d));diffuseColor.rgb*=k;}`;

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
    s.uniforms.camo = { value: CAMO };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surf;varying vec4 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf;');
    let q = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rim,fl,camo[4];varying vec4 vSurf;');
    q = put(q, 'vOp*60.0', 'vOp*mix(18.,84.,vSurf.z)');
    // camouflage lies in lying blotches of four colours
    q = put(q, '(wn-.5)*0.44;', '(wn-.5)*mix(.44,.12,step(.5,vSurf.w)*step(vSurf.w,1.5));');
    q = put(q, '#include <color_fragment>', '#include <color_fragment>' + PATTERN);
    q = put(q, 'clamp(roughness+', 'clamp(vSurf.x+');
    q = put(q, '#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;');
    q = put(
      q,
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor;{float q=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);totalEmissiveRadiance+=rim*q+fl*(.45+1.3*q);}'
    );
    s.fragmentShader = q;
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}
