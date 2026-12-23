// The soldier's armour: pieces merged per bone and material. Front is -z, limbs hang along -y from their joint.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wearMat } from '../weapons/materials.js';
import { rbox, solid } from '../weapons/builder.js';
import { gloveGeo } from '../weapons/hands.js';

/** gloves are a little larger than in the first person, to go with the thick sleeves */
export const HAND = 1.14;

/** a limb or torso from [radius, height] rings, squashed front to back; the surface faces outwards only if they go up */
const tube = (rings, depth = 1, x = 0, y = 0, z = 0, n = 18, arc = 0) => {
  if (rings[0][1] > rings.at(-1)[1]) rings = rings.toReversed();
  const c = new THREE.LatheGeometry(
    rings.map(q => new THREE.Vector2(q[0], q[1])),
    n,
    arc ? Math.PI + arc : 0,
    arc ? -2 * arc : Math.PI * 2
  );
  c.scale(1, 1, depth);
  c.computeVertexNormals();
  c.translate(x, y, z);
  return c;
};

/** all pieces, built once and shared by every soldier */
let GEO;
export function geos() {
  if (GEO) return GEO;
  const B = {},
    add = (bone, mat, ...g) => ((B[bone] ||= {})[mat] ||= []).push(...g.map(solid));
  // hips: trousers, belt, pouches
  add(
    'pelvis',
    'cloth',
    tube(
      [
        [0, -0.045],
        [0.08, -0.08],
        [0.128, -0.045],
        [0.152, 0.02],
        [0.152, 0.08],
        [0.112, 0.13],
        [0, 0.14]
      ],
      0.76
    )
  );
  add(
    'pelvis',
    'gear',
    tube(
      [
        [0.15, 0.05],
        [0.172, 0.052],
        [0.172, 0.098],
        [0.15, 0.1]
      ],
      0.78
    ),
    rbox(0.075, 0.1, 0.05, 0.016, -0.155, 0.03, 0.03, [0, 0.3, 0]),
    rbox(0.07, 0.09, 0.05, 0.016, 0.1, 0.03, 0.115),
    rbox(0.09, 0.085, 0.05, 0.018, -0.03, 0.035, 0.128)
  );
  add('pelvis', 'metal', rbox(0.05, 0.034, 0.014, 0.005, 0, 0.075, -0.136));
  // torso: shirt, plate carrier with magazines in front and a pack on the back
  add(
    'chest',
    'cloth',
    tube(
      [
        [0, -0.04],
        [0.135, -0.03],
        [0.142, 0.06],
        [0.17, 0.2],
        [0.182, 0.3],
        [0.165, 0.37],
        [0.1, 0.42],
        [0.066, 0.44],
        [0.062, 0.5],
        [0, 0.5]
      ],
      0.66,
      0,
      0,
      0,
      24
    )
  );
  add(
    'chest',
    'armor',
    rbox(0.28, 0.3, 0.075, 0.03, 0, 0.235, -0.112, [0.05, 0, 0]),
    rbox(0.3, 0.33, 0.07, 0.03, 0, 0.225, 0.108),
    rbox(0.33, 0.13, 0.19, 0.045, 0, 0.12, 0)
  );
  add(
    'chest',
    'gear',
    ...[-0.083, 0, 0.083].flatMap(x => [rbox(0.072, 0.125, 0.05, 0.012, x, 0.115, -0.148), rbox(0.076, 0.042, 0.056, 0.012, x, 0.17, -0.15)])
  );
  add(
    'chest',
    'gear',
    rbox(0.23, 0.3, 0.12, 0.04, 0, 0.23, 0.19),
    rbox(0.18, 0.1, 0.05, 0.02, 0, 0.16, 0.26),
    rbox(0.05, 0.13, 0.05, 0.014, 0.115, 0.3, 0.175)
  );
  for (const s of [-1, 1]) add('chest', 'gear', rbox(0.055, 0.045, 0.24, 0.016, s * 0.105, 0.392, -0.005, [0, 0, s * -0.18]));
  // a scarf fills the gap below the helmet
  add(
    'chest',
    'cloth',
    tube(
      [
        [0.07, 0.385],
        [0.105, 0.395],
        [0.112, 0.42],
        [0.098, 0.445],
        [0.092, 0.462],
        [0.066, 0.475]
      ],
      0.92,
      0,
      0,
      0.005,
      22
    )
  );
  add('chest', 'metal', new THREE.CylinderGeometry(0.0035, 0.0045, 0.26, 6).translate(0.12, 0.49, 0.185)); // antenna
  add('chest', 'team', rbox(0.12, 0.034, 0.012, 0.004, 0, 0.33, -0.153, [0.05, 0, 0]), rbox(0.16, 0.04, 0.02, 0.006, 0, 0.345, 0.246));
  // head: balaclava, helmet with rails, ear cups and a wide visor
  add(
    'head',
    'gear',
    tube(
      [
        [0, -0.15],
        [0.055, -0.145],
        [0.066, -0.1],
        [0.094, -0.07],
        [0.108, 0],
        [0.106, 0.06],
        [0, 0.14]
      ],
      1.08,
      0,
      0,
      0.004,
      22
    )
  );
  add(
    'head',
    'armor',
    tube(
      [
        [0.123, -0.012],
        [0.134, -0.006],
        [0.137, 0.03],
        [0.13, 0.085],
        [0.104, 0.13],
        [0.06, 0.156],
        [0, 0.163]
      ],
      1.14,
      0,
      0.012,
      0.012,
      28
    ),
    rbox(0.2, 0.075, 0.06, 0.026, 0, -0.012, 0.115),
    rbox(0.215, 0.024, 0.06, 0.01, 0, 0.034, -0.142, [0.16, 0, 0])
  );
  add('head', 'armor', rbox(0.13, 0.075, 0.05, 0.02, 0, -0.078, -0.088, [-0.1, 0, 0])); // jaw guard
  for (const s of [-1, 1])
    add('head', 'gear', rbox(0.034, 0.088, 0.078, 0.014, s * 0.125, -0.018, 0.02), rbox(0.02, 0.022, 0.13, 0.006, s * 0.136, 0.05, 0.006));
  add('head', 'gear', rbox(0.05, 0.05, 0.026, 0.008, 0, 0.082, -0.142, [-0.35, 0, 0]), rbox(0.09, 0.05, 0.03, 0.01, 0, 0.03, 0.16));
  add(
    'head',
    'glow',
    tube(
      [
        [0.111, -0.034],
        [0.119, -0.026],
        [0.119, 0.014],
        [0.111, 0.022]
      ],
      1.12,
      0,
      0,
      -0.004,
      40,
      -0.95
    )
  );
  add('head', 'team', rbox(0.04, 0.02, 0.24, 0.008, 0, 0.17, 0.02));
  for (const [n, s] of [
    ['L', -1],
    ['R', 1]
  ]) {
    // arms: sleeve, shoulder pad, elbow pad, glove
    add(
      'ua' + n,
      'cloth',
      tube(
        [
          [0, 0.06],
          [0.05, 0.045],
          [0.072, -0.02],
          [0.067, -0.12],
          [0.052, -0.24],
          [0.05, -0.29],
          [0, -0.3]
        ],
        1,
        0,
        0,
        0,
        16
      )
    );
    add(
      'ua' + n,
      'team',
      tube(
        [
          [0.0, 0.082],
          [0.05, 0.073],
          [0.079, 0.036],
          [0.085, -0.02],
          [0.081, -0.064],
          [0.066, -0.076]
        ],
        1.02,
        s * 0.006,
        0,
        0,
        20
      )
    );
    // strap that holds the pad
    add(
      'ua' + n,
      'gear',
      tube(
        [
          [0.06, -0.096],
          [0.0735, -0.098],
          [0.0725, -0.124],
          [0.058, -0.126]
        ],
        1,
        0,
        0,
        0,
        16
      )
    );
    add(
      'fa' + n,
      'cloth',
      tube(
        [
          [0, 0.03],
          [0.05, 0.02],
          [0.053, -0.05],
          [0.044, -0.15],
          [0.036, -0.22],
          [0, -0.23]
        ],
        1,
        0,
        0,
        0,
        16
      )
    );
    add('fa' + n, 'armor', rbox(0.08, 0.1, 0.05, 0.02, 0, 0.0, 0.04), rbox(0.066, 0.12, 0.03, 0.012, 0, -0.12, 0.037));
    add(
      'fa' + n,
      'gear',
      tube(
        [
          [0.034, -0.2],
          [0.044, -0.21],
          [0.042, -0.245],
          [0.032, -0.25]
        ],
        1,
        0,
        0,
        0,
        14
      )
    );
    add('hd' + n, 'glove', gloveGeo(s < 0).scale(HAND, HAND, HAND));
    // legs: trousers, knee pad, thigh rig, boots
    add(
      'th' + n,
      'cloth',
      tube(
        [
          [0, 0.1],
          [0.055, 0.085],
          [0.088, 0.04],
          [0.1, -0.03],
          [0.094, -0.16],
          [0.074, -0.32],
          [0.066, -0.43],
          [0, -0.46]
        ],
        1.04,
        0,
        0,
        0,
        18
      )
    );
    add(
      'sh' + n,
      'cloth',
      tube(
        [
          [0, 0.06],
          [0.064, 0.04],
          [0.07, -0.06],
          [0.066, -0.16],
          [0.056, -0.25],
          [0.058, -0.28],
          [0, -0.29]
        ],
        1.06,
        0,
        0,
        0.008,
        18
      )
    );
    add('sh' + n, 'armor', rbox(0.112, 0.135, 0.055, 0.026, 0, 0.0, -0.062), rbox(0.09, 0.05, 0.04, 0.016, 0, -0.085, -0.056));
    add(
      'sh' + n,
      'boot',
      tube(
        [
          [0.05, -0.22],
          [0.066, -0.23],
          [0.061, -0.3],
          [0.058, -0.37],
          [0.04, -0.41],
          [0, -0.42]
        ],
        1.08,
        0,
        0,
        0.004,
        16
      )
    );
    add(
      'ft' + n,
      'boot',
      rbox(0.098, 0.092, 0.15, 0.036, 0, -0.018, 0.0),
      rbox(0.1, 0.07, 0.17, 0.032, 0, -0.033, -0.095),
      rbox(0.108, 0.026, 0.262, 0.012, 0, -0.063, -0.05)
    );
  }
  add(
    'thR',
    'gear',
    rbox(0.045, 0.17, 0.085, 0.016, 0.1, -0.14, -0.005),
    rbox(0.03, 0.07, 0.05, 0.012, 0.112, -0.05, 0.03),
    tube(
      [
        [0.08, -0.13],
        [0.1, -0.132],
        [0.1, -0.152],
        [0.08, -0.154]
      ],
      1.04,
      0,
      0,
      0,
      18
    )
  );
  add('thL', 'gear', rbox(0.04, 0.13, 0.11, 0.018, -0.094, -0.17, 0));
  GEO = {};
  for (const b in B) {
    GEO[b] = {};
    for (const m in B[b]) GEO[b][m] = mergeGeometries(B[b][m]);
  }
  return GEO;
}
export function rimMat(o, u) {
  const m = wearMat(o, 0.7, 0.3),
    f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f(s, r);
    s.uniforms.rim = u.rim;
    s.uniforms.fl = u.fl;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rim,fl;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n{float q=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);totalEmissiveRadiance+=rim*q+fl;}'
      );
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}
