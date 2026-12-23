// The soldier: pieces merged per bone and material. Front is -z, limbs hang along -y from their joint.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wearMat } from '../weapons/materials.js';
import { gloveGeo } from '../weapons/hands.js';
import { box, loft, plate, wrinkle, folds, setDetail } from './shape.js';

/** gloves are a little larger than in the first person, to go with the thick sleeves */
export const HAND = 1.1;

/** what the pieces are made of: colour, roughness, metalness, and 1 for woven cloth */
const STUFF = {
  cloth: [0x43474c, 0.95, 0, 1],
  armor: [0x2c2f34, 0.5, 0.15, 0],
  gear: [0x1e2023, 0.75, 0.05, 0.6],
  glove: [0x34373b, 0.85, 0, 0.6],
  boot: [0x141517, 0.6, 0.05, 0],
  metal: [0x9a9fa6, 0.35, 0.9, 0]
};
/** a ring around a limb: a belt, strap or cuff */
const band = (y, h, rx, rz, t, x = 0, z = 0, o = {}) =>
  loft(
    [
      [y - h / 2, rx - 0.004, rz - 0.004, x, z],
      [y - h / 2, rx + t, rz + t, x, z],
      [y + h / 2, rx + t, rz + t, x, z],
      [y + h / 2, rx - 0.004, rz - 0.004, x, z]
    ],
    { n: 18, m: 3, ...o }
  );
/** triangles without an area have no normal, and every piece brings along what it is made of */
function clean(g, mat) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    C = g.attributes.color?.array,
    [hex, ...surf] = STUFF[mat] || [0xffffff, 0.45, 0.1, 0],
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
  for (const n in out) o.setAttribute(n, new THREE.Float32BufferAttribute(out[n], 3));
  return o;
}
/** paints a piece in one shade */
const shade = (k, g) => {
  g = g.index ? g.toNonIndexed() : g;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(k), 3));
  return g;
};

/**
 * All pieces by bone, built once and shared by every soldier: everything with a surface in one mesh (`body`), apart from
 * what wears the colour of the player (`team`) and what shines (`glow`). far: the simple version for the distance
 */
const GEO = {};
export function geos(far = false) {
  if (GEO[far]) return GEO[far];
  const B = {},
    add = (bone, mat, ...g) => ((B[bone] ||= {})[mat in STUFF ? 'body' : mat] ||= []).push(...g.map(q => clean(q, mat)));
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
  for (const b in B) for (const m in B[b]) B[b][m] = mergeGeometries(B[b][m]);
  return (GEO[far] = B);
}

function hips(add) {
  add(
    'pelvis',
    'cloth',
    loft(
      [
        [-0.105, 0.03, 0.04],
        [-0.085, 0.085, 0.07],
        [-0.03, 0.148, 0.112, 0, 0.004],
        [0.03, 0.156, 0.116, 0, 0.006],
        [0.1, 0.14, 0.102],
        [0.15, 0.12, 0.09]
      ],
      { n: 20, m: 12, sq: 2.3, fold: wrinkle(-0.03, 0.08, 0.0081, 80) }
    )
  );
  // belt with a buckle and pouches all around
  add('pelvis', 'gear', band(0.075, 0.046, 0.15, 0.112, 0.012, 0, 0.003, { n: 24, sq: 2.3 }));
  add('pelvis', 'metal', box(0.052, 0.036, 0.012, 0.004, 0, 0.075, -0.125));
  add(
    'pelvis',
    'gear',
    box(0.05, 0.095, 0.07, 0.012, -0.168, 0.035, 0.0, [0, 0.1, 0.05]),
    box(0.054, 0.03, 0.074, 0.008, -0.17, 0.078, 0.0, [0, 0.1, 0.05]),
    box(0.075, 0.085, 0.05, 0.014, 0.095, 0.03, 0.125, [0, 0.35, 0]),
    box(0.1, 0.08, 0.055, 0.016, -0.045, 0.034, 0.138, [0, -0.1, 0]),
    box(0.104, 0.026, 0.06, 0.008, -0.045, 0.07, 0.138, [0, -0.1, 0])
  );
}

function torso(add) {
  // jacket
  add(
    'chest',
    'cloth',
    loft(
      [
        [-0.06, 0.1, 0.08],
        [-0.04, 0.134, 0.098],
        [0.04, 0.136, 0.098],
        [0.14, 0.152, 0.106],
        [0.25, 0.176, 0.112],
        [0.33, 0.178, 0.106],
        [0.385, 0.13, 0.088, 0, 0.008],
        [0.42, 0.078, 0.07, 0, 0.012],
        [0.5, 0.058, 0.06, 0, 0.0]
      ],
      { n: 24, m: 18, sq: 2.35, fold: wrinkle(0.03, 0.09, 0.009, 75) }
    ),
    // shemagh around the neck, two loose turns
    loft(
      [
        [0.38, 0.06, 0.06],
        [0.385, 0.115, 0.1, 0, 0.0],
        [0.41, 0.124, 0.112, 0, -0.004],
        [0.437, 0.106, 0.1, 0, -0.002],
        [0.445, 0.112, 0.104, 0, -0.004],
        [0.468, 0.1, 0.096, 0, 0],
        [0.482, 0.06, 0.06]
      ],
      { n: 22, m: 14, fold: (a, y) => 0.006 * Math.sin(a * 2.2 + y * 130) + 0.003 * Math.sin(a * 5 - y * 90) }
    )
  );
  // plate carrier: plates with cut corners, a wide belt that joins them, straps over the shoulders
  const front = [
      [0.055, 0.144, 0.106, 0, 0, -52, 52],
      [0.09, 0.148, 0.108, 0, 0, -56, 56],
      [0.24, 0.168, 0.116, 0, 0, -50, 50],
      [0.31, 0.17, 0.112, 0, 0, -40, 40],
      [0.37, 0.15, 0.1, 0, 0, -31, 31]
    ],
    back = front.map(k => [k[0], k[1], k[2], 0, 0, k[5] + 180, k[6] + 180]);
  add(
    'chest',
    'armor',
    plate(front, { t: 0.034, bevel: 0.014, n: 10, m: 10, sq: 2.6 }),
    plate(back, { t: 0.026, bevel: 0.012, n: 8, m: 6, sq: 2.6 })
  );
  add(
    'chest',
    'gear',
    band(0.125, 0.11, 0.156, 0.112, 0.013, 0, 0, { n: 26, sq: 2.5 }),
    ...[-0.028, 0, 0.028].map(d => shade(0.55, band(0.125 + d, 0.006, 0.166, 0.122, 0.006, 0, 0, { n: 26, sq: 2.5 })))
  );
  for (const s of [-1, 1]) {
    add(
      'chest',
      'armor',
      box(0.058, 0.03, 0.1, 0.012, s * 0.098, 0.392, -0.062, [-0.42, 0, s * -0.24]),
      box(0.06, 0.032, 0.1, 0.012, s * 0.1, 0.402, 0.022, [0.08, 0, s * -0.24]),
      box(0.056, 0.03, 0.08, 0.012, s * 0.096, 0.37, 0.09, [0.85, 0, s * -0.2])
    );
    add('chest', 'gear', box(0.03, 0.018, 0.012, 0.004, s * 0.093, 0.352, -0.133, [-0.3, 0, 0])); // buckles
  }
  // three magazines in their pouches, webbing above
  for (const x of [-0.078, 0, 0.078]) {
    const z = -0.158 + Math.abs(x) * 0.13,
      turn = [0.02, -x * 2.2, 0];
    add('chest', 'gear', box(0.066, 0.1, 0.034, 0.008, x, 0.118, z, turn), shade(0.6, box(0.012, 0.11, 0.038, 0.004, x, 0.122, z - 0.001, turn)));
    add('chest', 'armor', box(0.052, 0.05, 0.022, 0.005, x, 0.178, z + 0.003, turn));
  }
  for (const y of [0.222, 0.248])
    add(
      'chest',
      'gear',
      shade(
        0.7,
        plate(
          front.map(([, ...k]) => k).map((k, i) => [y - 0.006 + i * 0.003, 0.198 - (y - 0.222) * 0, 0.147, 0, 0, -34, 34]),
          { t: 0.004, bevel: 0.002, n: 8, m: 1, sq: 2.6 }
        )
      )
    );
  add('chest', 'team', box(0.1, 0.032, 0.012, 0.004, 0, 0.296, -0.147, [0.1, 0, 0]));
  // radio on the left side of the chest, with a lead to the ear
  add('chest', 'gear', box(0.046, 0.09, 0.034, 0.008, -0.142, 0.27, -0.108, [0, 0.55, 0]), box(0.012, 0.05, 0.012, 0.004, -0.152, 0.335, -0.1));
  // pack: body, lid, side pouches, straps, a rolled mat below
  add(
    'chest',
    'gear',
    loft(
      [
        [0.07, 0.09, 0.05, 0, 0.18],
        [0.085, 0.122, 0.07, 0, 0.182],
        [0.2, 0.128, 0.078, 0, 0.188],
        [0.33, 0.115, 0.064, 0, 0.18],
        [0.35, 0.08, 0.04, 0, 0.175]
      ],
      { n: 20, m: 10, sq: 4, fold: wrinkle(0.2, 0.15, 0.005, 60) }
    ),
    box(0.22, 0.05, 0.14, 0.022, 0, 0.352, 0.185, [-0.12, 0, 0]),
    box(0.15, 0.11, 0.04, 0.016, 0, 0.17, 0.268),
    box(0.154, 0.03, 0.044, 0.01, 0, 0.222, 0.268),
    box(0.045, 0.13, 0.08, 0.016, 0.138, 0.17, 0.18),
    box(0.045, 0.13, 0.08, 0.016, -0.138, 0.17, 0.18),
    ...[-0.06, 0.06].map(x => shade(0.55, box(0.016, 0.27, 0.012, 0.004, x, 0.21, 0.268)))
  );
  add('chest', 'cloth', shade(0.8, new THREE.CapsuleGeometry(0.044, 0.18, 4, 12).rotateZ(Math.PI / 2).translate(0, 0.045, 0.19)));
  add('chest', 'gear', ...[-0.07, 0.07].map(x => new THREE.TorusGeometry(0.047, 0.005, 4, 14).rotateY(Math.PI / 2).translate(x, 0.045, 0.19)));
  add('chest', 'metal', new THREE.CylinderGeometry(0.0025, 0.0045, 0.26, 5).translate(0.115, 0.49, 0.2)); // antenna
  add('chest', 'team', box(0.13, 0.034, 0.014, 0.005, 0, 0.362, 0.253, [-0.12, 0, 0]));
}

function head(add) {
  // balaclava and neck
  add(
    'head',
    'gear',
    loft(
      [
        [-0.16, 0.054, 0.056, 0, 0.012],
        [-0.12, 0.058, 0.064, 0, 0.004],
        [-0.09, 0.08, 0.096, 0, -0.008],
        [-0.03, 0.1, 0.114, 0, 0],
        [0.05, 0.104, 0.116],
        [0.12, 0.05, 0.05]
      ],
      { n: 18, m: 9 }
    )
  );
  // helmet: high over the ears, down to the neck at the back
  const shell = [
    [-0.012, 0.127, 0.146, 0, 0.014],
    [0.03, 0.133, 0.153, 0, 0.012],
    [0.08, 0.126, 0.146, 0, 0.012],
    [0.125, 0.1, 0.118, 0, 0.012],
    [0.155, 0.058, 0.07, 0, 0.012],
    [0.166, 0.004, 0.004, 0, 0.012]
  ];
  add(
    'head',
    'armor',
    loft([[-0.004, 0.112, 0.13, 0, 0.012], ...shell.slice(1)], { n: 26, m: 14, sq: 2.15 }),
    plate(
      [
        [-0.06, 0.112, 0.13, 0, 0.014, 118, 242],
        [-0.02, 0.12, 0.138, 0, 0.014, 108, 252],
        [0.03, 0.13, 0.149, 0, 0.012, 100, 260]
      ],
      { t: 0.008, bevel: 0.005, n: 12, m: 4, sq: 2.15 }
    ),
    // brow with a cut edge
    plate(
      [
        [0.022, 0.13, 0.152, 0, 0.012, -58, 58],
        [0.04, 0.132, 0.153, 0, 0.012, -64, 64],
        [0.062, 0.13, 0.15, 0, 0.012, -46, 46]
      ],
      { t: 0.013, bevel: 0.007, n: 12, m: 3, sq: 2.15 }
    )
  );
  for (const s of [-1, 1]) {
    // rail, ear cup with its arm, chin strap
    add(
      'head',
      'gear',
      box(0.012, 0.024, 0.12, 0.004, s * 0.136, 0.052, 0.01, [0.06, s * 0.04, s * 0.06]),
      new THREE.CylinderGeometry(0.036, 0.042, 0.03, 14).rotateZ((s * -Math.PI) / 2).translate(s * 0.121, -0.028, 0.016),
      box(0.01, 0.06, 0.018, 0.004, s * 0.132, 0.012, 0.016),
      box(0.008, 0.085, 0.014, 0.003, s * 0.09, -0.082, -0.028, [-0.45, 0, s * 0.42])
    );
    add('head', 'armor', new THREE.CylinderGeometry(0.022, 0.028, 0.012, 14).rotateZ((s * -Math.PI) / 2).translate(s * 0.14, -0.028, 0.016));
    // filters of the mask
    add(
      'head',
      'gear',
      new THREE.CylinderGeometry(0.021, 0.021, 0.03, 12)
        .rotateX(Math.PI / 2)
        .rotateY(s * -0.75)
        .translate(s * 0.055, -0.09, -0.103)
    );
    add(
      'head',
      'metal',
      new THREE.CylinderGeometry(0.014, 0.014, 0.004, 10)
        .rotateX(Math.PI / 2)
        .rotateY(s * -0.75)
        .translate(s * 0.066, -0.09, -0.114)
    );
  }
  // mask, narrower towards the chin
  add(
    'head',
    'armor',
    plate(
      [
        [-0.142, 0.062, 0.082, 0, -0.006, -40, 40],
        [-0.11, 0.08, 0.1, 0, -0.006, -52, 52],
        [-0.05, 0.1, 0.116, 0, -0.002, -66, 66],
        [-0.036, 0.102, 0.117, 0, -0.002, -40, 40]
      ],
      { t: 0.014, bevel: 0.008, n: 10, m: 6, sq: 2.1 }
    )
  );
  // the visor glows inside a dark frame
  add(
    'head',
    'gear',
    plate(
      [
        [-0.048, 0.104, 0.12, 0, 0, -66, 66],
        [-0.01, 0.108, 0.123, 0, 0, -76, 76],
        [0.03, 0.108, 0.123, 0, 0, -72, 72]
      ],
      { t: 0.014, bevel: 0.006, n: 14, m: 3, sq: 2.1 }
    )
  );
  add(
    'head',
    'glow',
    plate(
      [
        [-0.034, 0.116, 0.132, 0, 0, -44, 44],
        [-0.012, 0.118, 0.133, 0, 0, -62, 62],
        [0.016, 0.118, 0.133, 0, 0, -60, 60]
      ],
      { t: 0.007, bevel: 0.003, n: 16, m: 3, sq: 2.1 }
    )
  );
  // mount in front, battery behind, stripe over the top
  add(
    'head',
    'gear',
    box(0.046, 0.044, 0.02, 0.006, 0, 0.094, -0.138, [-0.42, 0, 0]),
    box(0.03, 0.02, 0.026, 0.005, 0, 0.082, -0.152, [-0.42, 0, 0]),
    box(0.075, 0.046, 0.026, 0.008, 0, 0.055, 0.17, [0.15, 0, 0])
  );
  add(
    'head',
    'team',
    ...[-0.05, -0.005, 0.04, 0.085].map((z, i) =>
      box(0.03, 0.01, 0.042, 0.003, 0, [0.156, 0.17, 0.167, 0.145][i], z, [[-0.42, -0.1, 0.2, 0.6][i], 0, 0])
    ),
    ...[-1, 1].map(s => box(0.004, 0.02, 0.05, 0.0015, s * 0.139, 0.086, 0.012, [0, 0, s * 0.3]))
  );
}

function arm(add, n, s) {
  const o = { side: s };
  add(
    'ua' + n,
    'cloth',
    loft(
      [
        [-0.318, 0.012, 0.012],
        [-0.3, 0.04, 0.043],
        [-0.25, 0.046, 0.049],
        [-0.17, 0.054, 0.058, 0, -0.002],
        [-0.09, 0.06, 0.065, 0.002, 0],
        [-0.02, 0.064, 0.069, 0.002, 0],
        [0.035, 0.054, 0.058],
        [0.07, 0.012, 0.012]
      ],
      { ...o, n: 16, m: 26, fold: folds(wrinkle(-0.25, 0.08, 0.0081, 110), wrinkle(-0.1, 0.06, 0.0061, 90)) }
    )
  );
  // shoulder: a dark plate with a coloured one on top, and a second one that slides out below
  add(
    'ua' + n,
    'armor',
    plate(
      [
        [-0.115, 0.066, 0.07, 0.004, 0, 35, 145],
        [-0.075, 0.07, 0.074, 0.004, 0, 18, 162],
        [-0.03, 0.073, 0.077, 0.003, 0, 12, 168]
      ],
      { ...o, t: 0.009, bevel: 0.005, n: 10, m: 3 }
    ),
    plate(
      [
        [-0.066, 0.071, 0.07, 0.004, 0, 34, 146],
        [-0.03, 0.073, 0.077, 0.003, 0, 12, 168],
        [0.03, 0.066, 0.074, 0.002, 0, -4, 184],
        [0.066, 0.042, 0.056, 0, 0, -6, 186],
        [0.082, 0.02, 0.036, 0, 0, 0, 180]
      ],
      { ...o, t: 0.011, bevel: 0.006, n: 12, m: 7, sq: 2.9, crease: 0.4 }
    )
  );
  add(
    'ua' + n,
    'team',
    plate(
      [
        [-0.046, 0.082, 0.084, 0.004, 0, 58, 122],
        [-0.022, 0.0835, 0.0875, 0.003, 0, 38, 142],
        [0.028, 0.0775, 0.085, 0.002, 0, 30, 150],
        [0.062, 0.056, 0.069, 0, 0, 42, 138]
      ],
      { ...o, t: 0.007, bevel: 0.004, n: 10, m: 6, sq: 2.9, crease: 0.4 }
    )
  );
  add('ua' + n, 'gear', band(-0.145, 0.022, 0.056, 0.061, 0.005));
  // forearm: rolled sleeve, elbow pad, bracer on the outside, cuff
  add(
    'fa' + n,
    'cloth',
    loft(
      [
        [-0.235, 0.012, 0.012],
        [-0.225, 0.033, 0.035],
        [-0.17, 0.037, 0.041],
        [-0.1, 0.046, 0.05],
        [-0.045, 0.05, 0.053],
        [0.0, 0.046, 0.05],
        [0.03, 0.03, 0.034],
        [0.045, 0.008, 0.008]
      ],
      { ...o, n: 16, m: 22, fold: folds(wrinkle(-0.02, 0.06, 0.0081, 110), wrinkle(-0.19, 0.05, 0.0061, 120)) }
    )
  );
  add(
    'fa' + n,
    'armor',
    plate(
      [
        [-0.052, 0.049, 0.054, 0, 0.001, 138, 222],
        [-0.02, 0.05, 0.056, 0, 0.002, 118, 242],
        [0.018, 0.045, 0.052, 0, 0.002, 118, 242],
        [0.045, 0.03, 0.04, 0, 0.002, 140, 220]
      ],
      { ...o, t: 0.014, bevel: 0.008, n: 8, m: 5, sq: 2.3 }
    ),
    plate(
      [
        [-0.205, 0.036, 0.039, 0, 0, 82, 190],
        [-0.17, 0.039, 0.043, 0, 0, 62, 205],
        [-0.085, 0.049, 0.053, 0, 0, 62, 205],
        [-0.068, 0.05, 0.054, 0, 0, 90, 180]
      ],
      { ...o, t: 0.009, bevel: 0.005, n: 9, m: 5, sq: 2.3 }
    )
  );
  add(
    'fa' + n,
    'gear',
    band(-0.222, 0.036, 0.034, 0.036, 0.006),
    band(-0.112, 0.014, 0.047, 0.051, 0.0115),
    band(-0.008, 0.016, 0.047, 0.051, 0.004)
  );
  add('hd' + n, 'glove', gloveGeo(s < 0).scale(HAND, HAND, HAND));
}

function leg(add, n, s) {
  const o = { side: s };
  add(
    'th' + n,
    'cloth',
    loft(
      [
        [-0.475, 0.02, 0.02],
        [-0.45, 0.056, 0.06],
        [-0.38, 0.063, 0.068, 0, -0.003],
        [-0.28, 0.074, 0.081, 0, -0.005],
        [-0.15, 0.088, 0.096, 0.002, -0.004],
        [-0.03, 0.093, 0.104, 0.002, 0.002],
        [0.04, 0.08, 0.095, 0, 0.006],
        [0.09, 0.03, 0.04]
      ],
      { ...o, n: 18, m: 40, fold: folds(wrinkle(-0.38, 0.09, 0.0112, 85), wrinkle(-0.03, 0.09, 0.009, 70), wrinkle(-0.2, 0.12, 0.0041, 45, 1)) }
    )
  );
  // trousers over the boots
  add(
    'sh' + n,
    'cloth',
    loft(
      [
        [-0.262, 0.04, 0.044],
        [-0.256, 0.06, 0.066, 0, 0.008],
        [-0.232, 0.066, 0.073, 0, 0.01],
        [-0.17, 0.06, 0.07, 0, 0.014],
        [-0.09, 0.062, 0.075, 0, 0.014],
        [-0.02, 0.06, 0.068, 0, 0.004],
        [0.035, 0.055, 0.06],
        [0.06, 0.02, 0.02]
      ],
      { ...o, n: 18, m: 28, fold: folds(wrinkle(-0.22, 0.07, 0.0121, 95), wrinkle(-0.02, 0.05, 0.0081, 95)) }
    )
  );
  // knee pad in two layers, shin guard, straps
  add(
    'sh' + n,
    'armor',
    plate(
      [
        [-0.072, 0.063, 0.07, 0, 0, -40, 40],
        [-0.03, 0.065, 0.073, 0, 0, -62, 62],
        [0.03, 0.062, 0.069, 0, 0, -62, 62],
        [0.068, 0.055, 0.062, 0, 0, -42, 42]
      ],
      { t: 0.014, bevel: 0.008, n: 8, m: 6, sq: 2.4 }
    ),
    plate(
      [
        [-0.05, 0.075, 0.084, 0, 0, -16, 16],
        [-0.02, 0.076, 0.086, 0, 0, -34, 34],
        [0.02, 0.074, 0.083, 0, 0, -34, 34],
        [0.05, 0.068, 0.077, 0, 0, -20, 20]
      ],
      { t: 0.01, bevel: 0.007, n: 6, m: 5, sq: 2.4 }
    ),
    plate(
      [
        [-0.232, 0.066, 0.064, 0, 0.004, -24, 24],
        [-0.19, 0.064, 0.063, 0, 0.004, -44, 44],
        [-0.105, 0.064, 0.064, 0, 0.004, -48, 48],
        [-0.088, 0.064, 0.064, 0, 0.004, -30, 30]
      ],
      { t: 0.011, bevel: 0.006, n: 7, m: 5, sq: 2.3 }
    )
  );
  add('sh' + n, 'gear', band(-0.035, 0.014, 0.063, 0.072, 0.004, 0, 0.006), band(-0.145, 0.014, 0.062, 0.073, 0.004, 0, 0.013));
  // boot: shaft with laces, foot, sole with a heel
  add(
    'sh' + n,
    'boot',
    loft(
      [
        [-0.43, 0.02, 0.02, 0, 0.006],
        [-0.415, 0.044, 0.05, 0, 0.004],
        [-0.36, 0.045, 0.051, 0, 0.004],
        [-0.29, 0.049, 0.056, 0, 0.007],
        [-0.252, 0.053, 0.06, 0, 0.008],
        [-0.244, 0.046, 0.05, 0, 0.008]
      ],
      { ...o, n: 16, m: 10, fold: wrinkle(-0.37, 0.05, 0.0061, 110) }
    )
  );
  const foot = (keys, m) =>
    loft(
      keys.map(([z, w, h, y = h - 0.06]) => [-z, w, h, 0, y]),
      { n: 14, m, sq: 2.7 }
    ).rotateX(-Math.PI / 2);
  add(
    'ft' + n,
    'boot',
    // [z, half width, half height, middle unless it stands on the sole]: heel, ankle, instep, ball, toe cap
    foot(
      [
        [0.083, 0.012, 0.014, -0.03],
        [0.076, 0.035, 0.038],
        [0.03, 0.043, 0.056],
        [-0.03, 0.043, 0.046],
        [-0.085, 0.048, 0.032],
        [-0.135, 0.049, 0.027],
        [-0.168, 0.036, 0.022],
        [-0.178, 0.01, 0.01, -0.042]
      ],
      14
    )
  );
  add(
    'ft' + n,
    'gear',
    // tread: heel and front apart
    shade(
      0.8,
      foot(
        [
          [0.088, 0.024, 0.013, -0.063],
          [0.082, 0.04, 0.0135, -0.0625],
          [0.024, 0.045, 0.0135, -0.0625],
          [0.012, 0.043, 0.012, -0.061]
        ],
        5
      )
    ),
    shade(
      0.8,
      foot(
        [
          [0.02, 0.041, 0.008, -0.06],
          [-0.03, 0.046, 0.0135, -0.0625],
          [-0.12, 0.054, 0.0135, -0.0625],
          [-0.165, 0.044, 0.012, -0.061],
          [-0.186, 0.018, 0.01, -0.057]
        ],
        8
      )
    ),
    ...[0, 1, 2, 3].map(i => shade(1.6, box(0.05 - i * 0.002, 0.007, 0.011, 0.0025, 0, 0.032 - i * 0.0125, -0.047 - i * 0.02, [-0.62, 0, 0])))
  );
  if (s > 0)
    // holster on its plate
    add(
      'th' + n,
      'gear',
      plate(
        [
          [-0.26, 0.078, 0.086, 0, -0.004, 62, 118],
          [-0.2, 0.084, 0.092, 0, -0.004, 48, 132],
          [-0.06, 0.092, 0.101, 0, 0, 52, 128]
        ],
        { t: 0.01, bevel: 0.006, n: 6, m: 5 }
      ),
      box(0.034, 0.13, 0.062, 0.01, 0.113, -0.165, 0.002, [0.08, 0, 0.05]),
      box(0.028, 0.06, 0.036, 0.008, 0.119, -0.075, 0.026, [0.35, 0, 0.05]),
      band(-0.205, 0.018, 0.084, 0.092, 0.005, 0, -0.004),
      band(-0.1, 0.018, 0.091, 0.1, 0.005, 0, -0.002)
    );
  else
    add(
      'th' + n,
      'gear',
      box(0.036, 0.11, 0.1, 0.012, -0.102, -0.17, -0.002, [0, 0, -0.05]),
      box(0.04, 0.032, 0.104, 0.008, -0.105, -0.125, -0.002, [0, 0, -0.05]),
      band(-0.16, 0.018, 0.088, 0.096, 0.005, 0, -0.003)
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
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 surf;varying vec3 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf;');
    let q = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rim,fl;varying vec3 vSurf;');
    q = put(q, 'vOp*60.0', 'vOp*mix(18.,84.,vSurf.z)');
    q = put(q, 'clamp(roughness+', 'clamp(vSurf.x+');
    q = put(q, '#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;');
    q = put(
      q,
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n{float q=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);totalEmissiveRadiance+=rim*q+fl*(.45+1.3*q);}'
    );
    s.fragmentShader = q;
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}
