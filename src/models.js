// Weapon and hand models, built from bevelled profiles. Gun space: grip top at the origin, -z is forward, "f" means forward distance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from './util.js';

const OBJN = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** Standard material with object-space wear so bare primitives read as machined, used metal. */
export function wearMat(o, wear = 1, scale = 1) {
  const m = new THREE.MeshStandardMaterial(o);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOp;float wn;${OBJN}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n{vec3 q=vOp*${(60 * scale).toFixed(1)};wn=n3(q)*.5+n3(q*3.1)*.3+n3(q*vec3(14.,14.,2.))*.2;diffuseColor.rgb*=1.+(wn-.5)*${(0.55 * wear).toFixed(2)};}`
      )
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(wn-.5)*${(0.5 * wear).toFixed(2)},.08,1.);`);
  };
  m.customProgramCacheKey = () => 'wear' + wear + '_' + scale;
  return m;
}
export const MAT = {
  steel: wearMat({ color: 0x9aa0a6, metalness: 1, roughness: 0.42 }),
  dark: wearMat({ color: 0x2b2e33, metalness: 0.85, roughness: 0.42 }),
  black: wearMat({ color: 0x0d0e10, metalness: 0.3, roughness: 0.6 }),
  brass: wearMat({ color: 0xd99a4e, metalness: 1, roughness: 0.28 }),
  grip: wearMat({ color: 0x4a2617, metalness: 0, roughness: 0.62 }, 1.4),
  rubber: wearMat({ color: 0x1b1c1f, metalness: 0, roughness: 0.85 }, 1.2),
  bone: wearMat({ color: 0xcabfa8, metalness: 0.05, roughness: 0.42 }, 0.6),
  rust: wearMat({ color: 0xc4472a, metalness: 0.25, roughness: 0.42 }, 0.8),
  teal: wearMat({ color: 0x1b5c66, metalness: 0.35, roughness: 0.4 }, 0.8),
  navy: wearMat({ color: 0x2c3e58, metalness: 0.4, roughness: 0.4 }, 0.8),
  wine: wearMat({ color: 0x6e1a26, metalness: 0.35, roughness: 0.36 }, 0.8),
  ochre: wearMat({ color: 0xd98a1f, metalness: 0.2, roughness: 0.45 }, 0.8),
  olive: wearMat({ color: 0x5b6440, metalness: 0.2, roughness: 0.55 }, 0.9),
  glove: wearMat({ color: 0x2a2523, metalness: 0, roughness: 0.78 }, 1.5, 2.2),
  cloth: wearMat({ color: 0x54473c, metalness: 0, roughness: 0.95 }, 1.6, 2),
  plate: wearMat({ color: 0xd9d0bf, metalness: 0.15, roughness: 0.4 }, 0.7),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a1a1e, metalness: 1, roughness: 0.05 })
};
export const glowMat = (r, g, b) => {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  m.userData.base = m.color.clone();
  return m;
};

/** plain triangles without the zero-area ones that lathes leave at their tips (their normals are undefined) */
export function solid(g) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    p = [],
    n = [];
  for (let i = 0; i < P.length; i += 9) {
    const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-10) continue;
    for (let k = i; k < i + 9; k++) (p.push(P[k]), n.push(N[k]));
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return r;
}
class Build {
  constructor(glow) {
    this.parts = {};
    this.glow = glow;
    this.cur = null;
    this.part('body');
  }
  part(name, piv = [0, 0, 0], parent = 'body') {
    this.cur = this.parts[name] ||= { piv: V(piv[0], piv[1], -piv[2]), geo: {}, parent: name === 'body' ? null : parent };
    return this;
  }
  add(mat, g) {
    g = solid(g);
    const p = this.cur.piv;
    g.translate(-p.x, -p.y, -p.z);
    (this.cur.geo[mat] ||= []).push(g);
    return this;
  }
  prof(mat, pts, w, bev = 0.003, o = {}) {
    const s = new THREE.Shape();
    pts.forEach(([x, y, cx, cy], i) => (i ? (cx !== undefined ? s.quadraticCurveTo(cx, cy, x, y) : s.lineTo(x, y)) : s.moveTo(x, y)));
    s.closePath();
    for (const h of o.holes || []) {
      const q = new THREE.Path();
      h.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
      q.closePath();
      s.holes.push(q);
    }
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(w - bev * 2, 0.0005),
      bevelEnabled: true,
      bevelThickness: bev,
      bevelSize: bev,
      bevelOffset: -bev,
      bevelSegments: 2,
      curveSegments: 8
    });
    g.translate(0, 0, -(w - bev * 2) / 2);
    g.rotateY(Math.PI / 2);
    g.translate(o.x || 0, 0, 0);
    return this.add(mat, g);
  }
  box(mat, x, y, f, w, h, l, b = 0.002, r) {
    const s = new THREE.Shape(),
      a = w / 2 - b,
      c = h / 2 - b;
    s.moveTo(-a, -c);
    s.lineTo(a, -c);
    s.lineTo(a, c);
    s.lineTo(-a, c);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: l - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    g.translate(0, 0, -(l - 2 * b) / 2);
    if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])));
    g.translate(x, y, -f);
    return this.add(mat, g);
  }
  /** cylinder along the barrel, from f to f+l */
  cyl(mat, x, y, f, r, l, o = {}) {
    const n = o.seg || 24,
      b = Math.min(o.b ?? 0.0015, r * 0.4, l * 0.3),
      r2 = o.r2 ?? r;
    const p = [
      [0, 0],
      [r - b, 0],
      [r, b],
      [r2, l - b],
      [r2 - b, l],
      [0, l]
    ].map(q => new THREE.Vector2(q[0], q[1]));
    if (o.bore) {
      p[4].x = r2 - b;
      p.splice(5, 1, new THREE.Vector2(o.bore, l), new THREE.Vector2(o.bore, l - (o.deep || 0.03)), new THREE.Vector2(0, l - (o.deep || 0.03)));
    }
    let g = solid(new THREE.LatheGeometry(p, n));
    g.computeVertexNormals();
    if (n > 10) this.smoothN(g);
    g.rotateX(-Math.PI / 2);
    if (o.axis === 'x') g.rotateY(-Math.PI / 2);
    if (o.axis === 'y') g.rotateX(Math.PI / 2);
    g.translate(x, y, -f);
    return this.add(mat, g);
  }
  smoothN(g) {
    const P = g.attributes.position,
      N = g.attributes.normal,
      m = new Map(),
      k = i => Math.round(P.getX(i) * 2e4) + '_' + Math.round(P.getY(i) * 2e4) + '_' + Math.round(P.getZ(i) * 2e4);
    const a = V(),
      b = V();
    for (let i = 0; i < P.count; i++) {
      const q = k(i);
      (m.get(q) || m.set(q, []).get(q)).push(i);
    }
    const src = N.array.slice();
    for (const L of m.values())
      for (const i of L) {
        a.fromArray(src, i * 3);
        const s = V();
        for (const j of L) {
          b.fromArray(src, j * 3);
          if (a.dot(b) > 0.8) s.add(b);
        }
        s.normalize();
        N.setXYZ(i, s.x, s.y, s.z);
      }
  }
  tor(mat, x, y, f, r, t, o = {}) {
    const g = new THREE.TorusGeometry(r, t, 8, o.seg || 28, o.arc || Math.PI * 2);
    if (o.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
    g.translate(x, y, -f);
    return this.add(mat, g);
  }
  tube(mat, pts, r, seg = 16) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], -p[2]))), seg, r, 7);
    return this.add(mat, g);
  }
  label(text, x, y, f, h, col = '#e9dcc3', side = -1) {
    (this.labels ||= []).push({ text, x, y, f, h, col, side });
    return this;
  }
  done(meta) {
    const g = new THREE.Group(),
      parts = {};
    for (const [n, p] of Object.entries(this.parts)) {
      const o = new THREE.Group();
      o.name = n;
      for (const [m, L] of Object.entries(p.geo)) {
        const k = new THREE.Mesh(mergeGeometries(L), m === 'glow' ? this.glow : MAT[m]);
        k.castShadow = true;
        o.add(k);
      }
      parts[n] = o;
      o.userData.rest = p.parent && p.parent !== 'body' ? p.piv.clone().sub(this.parts[p.parent].piv) : p.piv.clone();
      o.position.copy(o.userData.rest);
    }
    for (const [n, p] of Object.entries(this.parts)) (p.parent ? parts[p.parent] : g).add(parts[n]);
    if (typeof document !== 'undefined')
      for (const L of this.labels || []) {
        const c = document.createElement('canvas'),
          x = c.getContext('2d');
        x.font = '700 48px "Barlow Condensed",sans-serif';
        x.letterSpacing = '6px';
        const w = Math.ceil(x.measureText(L.text).width) + 8;
        c.width = w;
        c.height = 56;
        x.font = '700 48px "Barlow Condensed",sans-serif';
        x.letterSpacing = '6px';
        x.fillStyle = L.col;
        x.fillText(L.text, 4, 44);
        const t = new THREE.CanvasTexture(c);
        t.anisotropy = 8;
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry((L.h * w) / 56, L.h),
          new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 })
        );
        m.position.set(L.x, L.y, -L.f);
        m.rotation.y = (L.side * Math.PI) / 2;
        m.userData.label = true;
        g.add(m);
      }
    g.userData.parts = parts;
    return { group: g, parts, glow: this.glow, ...meta };
  }
}
const mir = f => {
  for (const s of [-1, 1]) f(s);
};
const gripProf = (k = 1) => [
  [0.016, 0.004],
  [0.022, -0.03 * k, 0.014, -0.012],
  [0.012, -0.075 * k, 0.03, -0.05 * k],
  [0.004, -0.112 * k],
  [-0.044, -0.118 * k],
  [-0.04, -0.07 * k],
  [-0.03, -0.03 * k, -0.026, -0.05 * k],
  [-0.044, 0.006, -0.032, -0.01]
];
// hand anchors: [x, y, f, basis, rx, ry, rz]; basis 'R' = right hand on a pistol grip, 'U' = left palm under a handguard, 'M' = left hand around a vertical magazine
export const MODELS = {
  sonntag() {
    const b = new Build(glowMat(4.5, 1.6, 0.4));
    b.prof('grip', gripProf(), 0.034, 0.008).box('brass', 0, -0.118, -0.022, 0.036, 0.012, 0.052, 0.004, [-0.1, 0, 0]);
    mir(s =>
      b.cyl('brass', s * 0.0165, -0.055, -0.012, 0.009, 0.003, { axis: 'x' }).cyl('brass', s * 0.017, 0.012, 0.1, 0.004, 0.002, { axis: 'x' })
    );
    b.prof(
      'steel',
      [
        [-0.05, -0.004],
        [-0.062, 0.024, -0.05, 0.012],
        [-0.05, 0.05],
        [-0.03, 0.064],
        [0.018, 0.064],
        [0.018, 0.008],
        [0.094, 0.004],
        [0.094, -0.004],
        [0.03, -0.008],
        [0.016, -0.004]
      ],
      0.034,
      0.004
    );
    b.prof(
      'steel',
      [
        [-0.03, 0.064],
        [-0.026, 0.074],
        [0.094, 0.078],
        [0.094, 0.066],
        [0.018, 0.064]
      ],
      0.026,
      0.003
    );
    b.prof(
      'dark',
      [
        [0.03, -0.008],
        [0.062, -0.012],
        [0.058, -0.036, 0.066, -0.03],
        [0.024, -0.036, 0.04, -0.044],
        [0.02, -0.03],
        [0.052, -0.028],
        [0.055, -0.012],
        [0.03, -0.004]
      ],
      0.008,
      0.002
    ); // guard
    b.prof(
      'bone',
      [
        [0.094, 0.0],
        [0.094, 0.078],
        [0.27, 0.078],
        [0.292, 0.07],
        [0.292, 0.044],
        [0.278, 0.03],
        [0.17, 0.028],
        [0.15, 0.012],
        [0.12, 0.002]
      ],
      0.036,
      0.005,
      {
        holes: [
          [
            [0.125, 0.06],
            [0.165, 0.06],
            [0.158, 0.05],
            [0.118, 0.05]
          ],
          [
            [0.18, 0.06],
            [0.22, 0.06],
            [0.213, 0.05],
            [0.173, 0.05]
          ]
        ]
      }
    );
    b.box('dark', 0, 0.055, 0.17, 0.026, 0.016, 0.12, 0.002)
      .cyl('dark', 0, 0.057, 0.284, 0.0145, 0.02, { bore: 0.008 })
      .box('brass', 0, 0.081, 0.19, 0.012, 0.006, 0.17, 0.002);
    b.box('steel', 0, 0.0215, 0.215, 0.02, 0.014, 0.11, 0.004)
      .box('glow', 0.0186, 0.036, 0.16, 0.0015, 0.004, 0.05, 0.0005)
      .box('glow', -0.0186, 0.036, 0.16, 0.0015, 0.004, 0.05, 0.0005);
    mir(s => b.box('dark', s * 0.0095, 0.088, -0.022, 0.006, 0.014, 0.014, 0.0015));
    b.box('dark', 0, 0.081, -0.022, 0.024, 0.006, 0.016, 0.001);
    b.box('dark', 0, 0.0885, 0.264, 0.004, 0.013, 0.02, 0.001).box('glow', 0, 0.0935, 0.2535, 0.0034, 0.0034, 0.002, 0.0005);
    b.label('SONNTAGSRUHE', -0.0186, 0.0405, 0.232, 0.0085, '#3a2a20');
    b.part('hammer', [0, 0.05, -0.044]).prof(
      'dark',
      [
        [-0.04, 0.044],
        [-0.05, 0.05],
        [-0.066, 0.078],
        [-0.076, 0.08],
        [-0.074, 0.068],
        [-0.06, 0.046]
      ],
      0.01,
      0.002
    );
    b.part('trigger', [0, -0.006, 0.034]).prof(
      'brass',
      [
        [0.028, -0.004],
        [0.038, -0.004],
        [0.034, -0.018],
        [0.042, -0.028],
        [0.036, -0.029],
        [0.028, -0.016]
      ],
      0.006,
      0.0015
    );
    b.part('crane', [-0.004, 0.012, 0.06]).box('steel', -0.004, 0.014, 0.088, 0.012, 0.012, 0.012, 0.002);
    b.part('drum', [0, 0.037, 0.056], 'crane').cyl('steel', 0, 0.037, 0.022, 0.0275, 0.068, { seg: 36, b: 0.003 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + 0.52;
      b.cyl('black', Math.cos(a) * 0.0222, 0.037 + Math.sin(a) * 0.0222, 0.044, 0.0068, 0.05, { seg: 12 });
      b.cyl('brass', Math.cos(a - 0.52) * 0.0175, 0.037 + Math.sin(a - 0.52) * 0.0175, 0.0195, 0.0066, 0.004, { seg: 14 });
    }
    b.part('loader', [0, 0.037, 0.02]).cyl('dark', 0, 0.037, -0.012, 0.02, 0.012).cyl('brass', 0, 0.037, -0.03, 0.008, 0.018);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      b.cyl('brass', Math.cos(a) * 0.0165, 0.037 + Math.sin(a) * 0.0165, 0, 0.0062, 0.024, { seg: 12 });
      b.cyl('rust', Math.cos(a) * 0.0165, 0.037 + Math.sin(a) * 0.0165, 0.024, 0.006, 0.012, { seg: 12, r2: 0.003 });
    }
    return b.done({
      muzzle: V(0, 0.057, -0.305),
      sight: V(0, 0.0935, 0),
      eject: V(-0.03, 0.03, -0.05),
      R: [0, -0.045, -0.006, 'R', 0, 0, -14],
      L: [-0.012, -0.07, 0.004, 'H', 0, 0, -14],
      Lm: [0, 0.035, -0.03, 'P', 0, 0, 0],
      hip: [0.15, -0.142, -0.41],
      ads: 0.33,
      len: 0.36
    });
  },
  dauer() {
    const b = new Build(glowMat(0.5, 3.2, 2.8));
    b.prof('rubber', gripProf(0.95), 0.033, 0.008);
    b.prof(
      'bone',
      [
        [-0.05, 0.006],
        [-0.07, 0.03],
        [-0.075, 0.07],
        [-0.03, 0.088],
        [0.2, 0.088],
        [0.235, 0.078],
        [0.235, 0.03],
        [0.2, 0.016],
        [0.13, 0.01],
        [0.12, -0.004],
        [0.055, -0.004],
        [0.05, 0.004]
      ],
      0.046,
      0.006,
      {
        holes: [
          [
            [0.02, 0.062],
            [0.1, 0.062],
            [0.1, 0.04],
            [0.02, 0.04]
          ]
        ]
      }
    );
    b.box('dark', 0, 0.051, 0.06, 0.036, 0.024, 0.085, 0.001);
    b.prof(
      'teal',
      [
        [0.215, 0.084],
        [0.4, 0.078],
        [0.43, 0.066],
        [0.43, 0.044],
        [0.4, 0.028],
        [0.25, 0.024],
        [0.215, 0.032]
      ],
      0.042,
      0.007,
      {
        holes: [0, 1, 2, 3].map(i => [
          [0.255 + i * 0.036, 0.066],
          [0.279 + i * 0.036, 0.066],
          [0.271 + i * 0.036, 0.044],
          [0.247 + i * 0.036, 0.044]
        ])
      }
    );
    b.cyl('dark', 0, 0.055, 0.23, 0.0145, 0.19)
      .cyl('steel', 0, 0.055, 0.42, 0.0105, 0.06)
      .cyl('dark', 0, 0.055, 0.47, 0.0165, 0.062, { seg: 8, bore: 0.008 });
    for (let i = 0; i < 3; i++) b.box('glow', 0, 0.055, 0.488 + i * 0.014, 0.034, 0.0026, 0.005, 0.0005);
    b.prof(
      'dark',
      [
        [-0.07, 0.066],
        [-0.2, 0.066],
        [-0.245, 0.056],
        [-0.25, -0.024],
        [-0.225, -0.03],
        [-0.21, 0.01],
        [-0.12, 0.026],
        [-0.07, 0.034]
      ],
      0.03,
      0.006,
      {
        holes: [
          [
            [-0.19, 0.05],
            [-0.11, 0.052],
            [-0.11, 0.036],
            [-0.185, 0.024]
          ]
        ]
      }
    ).box('rubber', 0, 0.012, -0.25, 0.034, 0.09, 0.016, 0.005);
    b.box('dark', 0, 0.094, 0.09, 0.022, 0.012, 0.26, 0.002);
    for (let i = 0; i < 10; i++) b.box('black', 0, 0.1, -0.02 + i * 0.024, 0.024, 0.004, 0.01, 0.001);
    mir(s => b.box('dark', s * 0.0185, 0.119, 0.022, 0.004, 0.036, 0.046, 0.0015));
    b.box('dark', 0, 0.138, 0.022, 0.042, 0.005, 0.05, 0.002).box('dark', 0, 0.1015, 0.022, 0.04, 0.005, 0.05, 0.002);
    b.prof(
      'dark',
      [
        [0.03, -0.004],
        [0.066, -0.006],
        [0.06, -0.034, 0.07, -0.028],
        [0.022, -0.034, 0.04, -0.042],
        [0.02, -0.028],
        [0.053, -0.026],
        [0.057, -0.006]
      ],
      0.008,
      0.002
    );
    mir(s => b.box('glow', s * 0.0232, 0.024, 0.155, 0.0014, 0.003, 0.07, 0.0005).cyl('steel', s * 0.023, 0.074, 0.2, 0.005, 0.002, { axis: 'x' }));
    b.label('DAUERWELLE', -0.0237, 0.0745, 0.1, 0.011, '#1c4b48');
    b.part('trigger', [0, -0.002, 0.034]).prof(
      'steel',
      [
        [0.028, -0.002],
        [0.037, -0.002],
        [0.034, -0.016],
        [0.041, -0.026],
        [0.035, -0.027],
        [0.028, -0.014]
      ],
      0.006,
      0.0015
    );
    b.part('mag', [0, 0.0, 0.09])
      .prof(
        'dark',
        [
          [0.062, 0.02],
          [0.116, 0.02],
          [0.122, -0.05, 0.114, -0.02],
          [0.146, -0.128, 0.13, -0.09],
          [0.096, -0.14],
          [0.07, -0.06, 0.078, -0.1],
          [0.062, 0.0, 0.062, -0.03]
        ],
        0.026,
        0.004
      )
      .box('teal', 0, -0.134, 0.121, 0.03, 0.012, 0.054, 0.004, [-0.24, 0, 0]);
    for (let i = 0; i < 3; i++) b.box('glow', -0.0132, -0.03 - i * 0.026, 0.094 + i * 0.006, 0.001, 0.012, 0.02, 0.0004, [-0.15, 0, 0]);
    b.part('bolt', [0.024, 0.051, 0.05])
      .box('steel', 0.0215, 0.051, 0.05, 0.006, 0.018, 0.06, 0.0015)
      .box('steel', 0.032, 0.054, 0.07, 0.018, 0.01, 0.012, 0.003);
    b.part('dot', [0, 0.119, 0.022]);
    return b.done({
      dot: [0, 0.119, 0.03, 1],
      muzzle: V(0, 0.055, -0.545),
      sight: V(0, 0.119, 0),
      eject: V(0.03, 0.055, -0.05),
      R: [0, -0.045, -0.006, 'R', 0, 0, -12],
      L: [0, 0.03, 0.31, 'U', 0, 0, 0],
      Lm: [0, -0.07, 0.1, 'M', -12, 0, 0],
      Lb: [-0.03, 0.05, 0.05, 'P', 0, 0, 0],
      hip: [0.15, -0.185, -0.33],
      ads: 0.24,
      len: 0.62
    });
  },
  amts() {
    const b = new Build(glowMat(3.8, 0.9, 0.35));
    b.prof('rubber', gripProf(0.95), 0.033, 0.008);
    b.prof(
      'navy',
      [
        [-0.3, -0.03],
        [-0.305, 0.06],
        [-0.27, 0.078],
        [-0.05, 0.084],
        [0.16, 0.084],
        [0.19, 0.07],
        [0.19, 0.03],
        [0.15, 0.01],
        [0.06, 0.002],
        [-0.04, 0.002],
        [-0.07, -0.012],
        [-0.09, -0.006],
        [-0.17, -0.004],
        [-0.21, -0.03]
      ],
      0.044,
      0.006
    );
    b.box('rubber', 0, 0.016, -0.309, 0.04, 0.1, 0.016, 0.005)
      .prof(
        'bone',
        [
          [-0.26, 0.05],
          [-0.25, 0.068],
          [-0.12, 0.072],
          [-0.1, 0.05],
          [-0.14, 0.034],
          [-0.24, 0.034]
        ],
        0.049,
        0.004
      )
      .prof(
        'bone',
        [
          [0.02, 0.03],
          [0.03, 0.064],
          [0.13, 0.068],
          [0.15, 0.05],
          [0.13, 0.03]
        ],
        0.049,
        0.004
      );
    b.prof(
      'dark',
      [
        [0.18, 0.078],
        [0.36, 0.07],
        [0.385, 0.06],
        [0.385, 0.04],
        [0.36, 0.028],
        [0.18, 0.022]
      ],
      0.036,
      0.006,
      {
        holes: [0, 1, 2].map(i => [
          [0.21 + i * 0.05, 0.058],
          [0.245 + i * 0.05, 0.058],
          [0.235 + i * 0.05, 0.04],
          [0.2 + i * 0.05, 0.04]
        ])
      }
    );
    b.cyl('steel', 0, 0.05, 0.2, 0.012, 0.28)
      .cyl('steel', 0, 0.05, 0.3, 0.0085, 0.3)
      .cyl('dark', 0, 0.05, 0.54, 0.0145, 0.075, { bore: 0.0075, seg: 6 })
      .box('dark', 0, 0.073, 0.5, 0.008, 0.05, 0.02, 0.002)
      .cyl('dark', 0, 0.05, 0.492, 0.017, 0.016);
    b.box('glow', 0, 0.0505, 0.3, 0.0385, 0.003, 0.14, 0.0005);
    // scope
    b.box('dark', 0, 0.092, 0.03, 0.02, 0.018, 0.1, 0.003)
      .cyl('dark', 0, 0.121, -0.04, 0.0215, 0.03, { bore: 0.017, deep: 0.01, r2: 0.018 })
      .cyl('dark', 0, 0.121, -0.055, 0.0215, 0.02, {})
      .cyl('dark', 0, 0.121, -0.012, 0.016, 0.1)
      .cyl('dark', 0, 0.121, 0.08, 0.018, 0.05, { r2: 0.025, bore: 0.021, deep: 0.008 })
      .cyl('glass', 0, 0.121, 0.119, 0.021, 0.003)
      .cyl('brass', 0, 0.121, 0.078, 0.0185, 0.006)
      .cyl('dark', 0, 0.137, 0.03, 0.008, 0.012, { axis: 'y' })
      .cyl('brass', 0.014, 0.121, 0.03, 0.008, 0.012, { axis: 'x' });
    b.prof(
      'dark',
      [
        [0.03, 0.002],
        [0.066, 0.0],
        [0.06, -0.032, 0.07, -0.026],
        [0.022, -0.032, 0.04, -0.04],
        [0.02, -0.026],
        [0.053, -0.024],
        [0.057, 0.0]
      ],
      0.008,
      0.002
    );
    b.label('AMTSSCHIMMEL', -0.0227, 0.016, -0.02, 0.012, '#d9c9a5');
    b.part('trigger', [0, 0.002, 0.034]).prof(
      'brass',
      [
        [0.028, 0.002],
        [0.037, 0.002],
        [0.034, -0.012],
        [0.041, -0.022],
        [0.035, -0.023],
        [0.028, -0.01]
      ],
      0.006,
      0.0015
    );
    b.part('mag', [0, -0.02, -0.13])
      .prof(
        'dark',
        [
          [-0.158, 0.01],
          [-0.1, 0.01],
          [-0.098, -0.1],
          [-0.094, -0.118],
          [-0.152, -0.13],
          [-0.158, -0.05]
        ],
        0.028,
        0.004
      )
      .box('rust', 0, -0.126, -0.123, 0.032, 0.014, 0.064, 0.004, [0.2, 0, 0]);
    for (let i = 0; i < 4; i++) b.box('steel', 0, -0.03 - i * 0.02, -0.128, 0.031, 0.004, 0.05, 0.001);
    b.part('bolt', [-0.022, 0.06, -0.02])
      .box('steel', -0.022, 0.062, -0.02, 0.005, 0.01, 0.05, 0.0015)
      .box('steel', -0.034, 0.064, -0.002, 0.02, 0.009, 0.012, 0.003);
    return b.done({
      muzzle: V(0, 0.05, -0.63),
      sight: V(0, 0.121, 0),
      scope: { r: 0.0168, f: -0.052 },
      eject: V(0.03, 0.055, 0.1),
      R: [0, -0.043, -0.006, 'R', 0, 0, -12],
      L: [0, 0.034, 0.27, 'U', 0, 0, 0],
      Lm: [0, -0.075, -0.128, 'M', 0, 0, 0],
      Lb: [-0.045, 0.062, 0, 'P', 0, 0, 0],
      hip: [0.15, -0.19, -0.3],
      ads: 0.16,
      len: 0.75
    });
  },
  tuer() {
    const b = new Build(glowMat(4.8, 1.0, 0.3));
    b.prof('grip', gripProf(), 0.036, 0.009)
      .prof(
        'grip',
        [
          [-0.03, 0.02],
          [-0.05, 0.046],
          [-0.12, 0.044],
          [-0.29, 0.034],
          [-0.305, 0.02],
          [-0.31, -0.08],
          [-0.29, -0.088],
          [-0.2, -0.052, -0.24, -0.074],
          [-0.09, -0.006, -0.14, -0.03]
        ],
        0.036,
        0.009
      )
      .box('brass', 0, -0.026, -0.312, 0.04, 0.118, 0.012, 0.004, [0.04, 0, 0]);
    b.prof(
      'steel',
      [
        [-0.05, 0.0],
        [-0.062, 0.03],
        [-0.04, 0.074],
        [0.02, 0.086],
        [0.17, 0.086],
        [0.18, 0.07],
        [0.18, 0.004],
        [0.05, -0.002]
      ],
      0.046,
      0.006
    );
    mir(s =>
      b.prof(
        'brass',
        [
          [-0.02, 0.02],
          [-0.01, 0.05],
          [0.09, 0.054],
          [0.11, 0.036],
          [0.09, 0.018]
        ],
        0.002,
        0.0008,
        { x: s * 0.0236 }
      )
    );
    b.box('black', 0.0225, 0.062, 0.115, 0.004, 0.022, 0.07, 0.001);
    b.cyl('dark', 0, 0.068, 0.17, 0.0165, 0.36, { bore: 0.0125, deep: 0.06 })
      .cyl('dark', 0, 0.034, 0.17, 0.0135, 0.29)
      .cyl('brass', 0, 0.034, 0.455, 0.015, 0.014)
      .box('dark', 0, 0.051, 0.47, 0.034, 0.05, 0.018, 0.004)
      .cyl('steel', 0, 0.068, 0.505, 0.021, 0.032, { bore: 0.0125, deep: 0.04 });
    b.box('dark', 0, 0.088, 0.34, 0.009, 0.006, 0.34, 0.001);
    for (let i = 0; i < 12; i++) b.box('steel', 0, 0.0925, 0.19 + i * 0.027, 0.01, 0.004, 0.016, 0.001);
    b.cyl('glow', 0, 0.098, 0.5, 0.0032, 0.008).box('dark', 0, 0.093, 0.5, 0.004, 0.008, 0.014, 0.001);
    mir(s => b.box('dark', s * 0.008, 0.094, 0.0, 0.005, 0.012, 0.012, 0.001));
    b.prof(
      'dark',
      [
        [0.03, -0.002],
        [0.07, -0.004],
        [0.064, -0.036, 0.074, -0.03],
        [0.022, -0.036, 0.04, -0.044],
        [0.02, -0.03],
        [0.057, -0.028],
        [0.061, -0.004]
      ],
      0.009,
      0.002
    );
    b.label('TÜRSTEHER', -0.0252, 0.036, 0.04, 0.0115, '#4b2413');
    for (let i = 0; i < 4; i++) {
      b.cyl('rust', -0.029, 0.018 + i * 0.0165 - 0.002, 0.1, 0.0072, 0.045, { seg: 14 });
      b.cyl('brass', -0.029, 0.018 + i * 0.0165 - 0.002, 0.092, 0.0077, 0.012, { seg: 14 });
    }
    b.part('trigger', [0, -0.002, 0.036]).prof(
      'brass',
      [
        [0.03, -0.002],
        [0.039, -0.002],
        [0.036, -0.017],
        [0.043, -0.027],
        [0.037, -0.028],
        [0.03, -0.015]
      ],
      0.006,
      0.0015
    );
    b.part('pump', [0, 0.034, 0.33]).prof(
      'grip',
      [
        [0.25, 0.052],
        [0.4, 0.052],
        [0.408, 0.04],
        [0.4, 0.014],
        [0.38, 0.008],
        [0.27, 0.008],
        [0.25, 0.016]
      ],
      0.044,
      0.009
    );
    for (let i = 0; i < 6; i++) b.box('black', 0, 0.03, 0.275 + i * 0.02, 0.0452, 0.034, 0.005, 0.001);
    b.part('shell', [0, 0, 0.1]).cyl('rust', 0, 0.0, 0.09, 0.0095, 0.045, { seg: 16 }).cyl('brass', 0, 0.0, 0.08, 0.0102, 0.014, { seg: 16 });
    return b.done({
      muzzle: V(0, 0.068, -0.545),
      sight: V(0, 0.1005, 0),
      eject: V(0.035, 0.062, -0.11),
      R: [0, -0.045, -0.006, 'R', 0, 0, -14],
      L: [0, 0.026, 0.33, 'U', 0, 0, 0],
      Lm: [-0.004, -0.01, 0.1, 'S', 0, 0, 0],
      hip: [0.155, -0.18, -0.33],
      ads: 0.3,
      len: 0.6
    });
  },
  gluh() {
    const b = new Build(glowMat(6, 1.7, 0.3));
    b.prof('rubber', gripProf(0.95), 0.034, 0.008);
    b.prof(
      'wine',
      [
        [-0.24, -0.02],
        [-0.25, 0.05],
        [-0.21, 0.082],
        [-0.05, 0.094],
        [0.1, 0.094],
        [0.14, 0.078],
        [0.14, 0.006],
        [0.05, 0.0],
        [-0.05, 0.002],
        [-0.1, 0.012],
        [-0.16, -0.012]
      ],
      0.05,
      0.008,
      {
        holes: [
          [
            [-0.2, 0.056],
            [-0.12, 0.066],
            [-0.1, 0.044],
            [-0.16, 0.02],
            [-0.205, 0.018]
          ]
        ]
      }
    );
    b.prof(
      'brass',
      [
        [-0.02, 0.09],
        [0.0, 0.102],
        [0.09, 0.102],
        [0.11, 0.09]
      ],
      0.034,
      0.004
    ).box('rubber', 0, 0.016, -0.248, 0.044, 0.08, 0.014, 0.005);
    mir(s =>
      b
        .prof(
          'dark',
          [
            [0.13, 0.092],
            [0.4, 0.08],
            [0.44, 0.062],
            [0.44, 0.05],
            [0.4, 0.056],
            [0.14, 0.066]
          ],
          0.012,
          0.003,
          { x: s * 0.014 }
        )
        .prof(
          'dark',
          [
            [0.13, 0.008],
            [0.38, 0.016],
            [0.44, 0.034],
            [0.44, 0.046],
            [0.4, 0.04],
            [0.14, 0.034]
          ],
          0.012,
          0.003,
          { x: s * 0.014 }
        )
        .box('glow', s * 0.0265, 0.03, 0.02, 0.0015, 0.004, 0.12, 0.0005)
    );
    b.cyl('glow', 0, 0.05, 0.13, 0.0095, 0.27);
    for (let i = 0; i < 8; i++) b.tor('brass', 0, 0.05, 0.155 + i * 0.031, 0.0185 - i * 0.0004, 0.0035);
    b.cyl('steel', 0, 0.05, 0.4, 0.02, 0.05, { bore: 0.012, deep: 0.05, seg: 8 }).tor('brass', 0, 0.05, 0.448, 0.019, 0.004);
    b.prof(
      'wine',
      [
        [0.15, 0.012],
        [0.3, 0.016],
        [0.32, 0.004],
        [0.3, -0.014],
        [0.17, -0.018],
        [0.14, -0.004]
      ],
      0.038,
      0.008
    );
    mir(s => b.box('dark', s * 0.013, 0.118, 0.015, 0.004, 0.03, 0.02, 0.001));
    b.box('dark', 0, 0.134, 0.015, 0.03, 0.004, 0.02, 0.001).box('dark', 0, 0.096, 0.34, 0.003, 0.024, 0.008, 0.001);
    b.prof(
      'dark',
      [
        [0.03, 0.0],
        [0.066, -0.002],
        [0.06, -0.034, 0.07, -0.028],
        [0.022, -0.034, 0.04, -0.042],
        [0.02, -0.028],
        [0.053, -0.026],
        [0.057, -0.002]
      ],
      0.008,
      0.002
    );
    b.label('GLÜHWEIN', -0.0257, 0.073, 0.045, 0.013, '#f0c98c');
    b.part('trigger', [0, 0.0, 0.034]).prof(
      'brass',
      [
        [0.028, 0.0],
        [0.037, 0.0],
        [0.034, -0.014],
        [0.041, -0.024],
        [0.035, -0.025],
        [0.028, -0.012]
      ],
      0.006,
      0.0015
    );
    b.part('mag', [-0.012, 0.05, 0.06])
      .cyl('steel', -0.018, 0.05, 0.02, 0.0155, 0.085, { seg: 20 })
      .cyl('glow', -0.0185, 0.05, 0.034, 0.0158, 0.05, { seg: 20 })
      .cyl('brass', -0.018, 0.05, 0.01, 0.013, 0.014, { seg: 20 });
    b.part('vent', [0.026, 0.07, 0.06]).prof(
      'dark',
      [
        [0.02, 0.04],
        [0.02, 0.078],
        [0.1, 0.078],
        [0.1, 0.04]
      ],
      0.006,
      0.002,
      { x: 0.026 }
    );
    for (let i = 0; i < 4; i++) b.box('glow', 0.0298, 0.06, 0.034 + i * 0.017, 0.001, 0.024, 0.005, 0.0004);
    return b.done({
      dot: [0, 0.118, 0.015, 0],
      muzzle: V(0, 0.05, -0.455),
      sight: V(0, 0.118, 0),
      eject: V(0.03, 0.055, -0.05),
      R: [0, -0.045, -0.006, 'R', 0, 0, -12],
      L: [0, 0.0, 0.235, 'U', 0, 0, 0],
      Lm: [-0.04, 0.05, 0.05, 'P', 0, 0, 0],
      hip: [0.15, -0.185, -0.33],
      ads: 0.25,
      len: 0.6
    });
  },
  fern() {
    const b = new Build(glowMat(0.6, 2.6, 3.6));
    b.prof('grip', gripProf(), 0.034, 0.008)
      .prof(
        'teal',
        [
          [-0.02, 0.03],
          [-0.05, 0.062],
          [-0.17, 0.066],
          [-0.31, 0.056],
          [-0.325, 0.04],
          [-0.33, -0.05],
          [-0.31, -0.058],
          [-0.22, -0.04],
          [-0.15, 0.006],
          [-0.06, 0.012]
        ],
        0.038,
        0.007,
        {
          holes: [
            [
              [-0.27, 0.02],
              [-0.18, 0.034],
              [-0.16, 0.02],
              [-0.21, -0.014],
              [-0.27, -0.02]
            ]
          ]
        }
      )
      .box('bone', 0, 0.07, -0.2, 0.034, 0.014, 0.13, 0.005)
      .box('rubber', 0, 0.0, -0.332, 0.038, 0.104, 0.014, 0.005);
    b.prof(
      'steel',
      [
        [-0.05, 0.008],
        [-0.055, 0.05],
        [-0.035, 0.078],
        [0.2, 0.08],
        [0.22, 0.066],
        [0.22, 0.03],
        [0.18, 0.012],
        [0.06, 0.004]
      ],
      0.04,
      0.006
    ).prof(
      'teal',
      [
        [0.17, 0.058],
        [0.4, 0.054],
        [0.43, 0.046],
        [0.42, 0.024],
        [0.2, 0.012],
        [0.17, 0.02]
      ],
      0.042,
      0.008,
      {
        holes: [0, 1, 2].map(i => [
          [0.23 + i * 0.055, 0.044],
          [0.262 + i * 0.055, 0.044],
          [0.255 + i * 0.055, 0.03],
          [0.223 + i * 0.055, 0.03]
        ])
      }
    );
    b.cyl('dark', 0, 0.058, 0.21, 0.0135, 0.5, { r2: 0.0105 }).cyl('dark', 0, 0.058, 0.7, 0.0175, 0.085, { bore: 0.007, seg: 8, deep: 0.05 });
    for (let i = 0; i < 3; i++) b.box('black', 0, 0.058, 0.72 + i * 0.02, 0.036, 0.012, 0.008, 0.001);
    b.tor('brass', 0, 0.058, 0.43, 0.0135, 0.004).tor('brass', 0, 0.058, 0.69, 0.012, 0.004);
    b.box('black', 0.019, 0.06, 0.06, 0.005, 0.022, 0.085, 0.001);
    for (const f of [0.0, 0.11]) b.box('dark', 0, 0.092, f, 0.02, 0.026, 0.018, 0.003).tor('dark', 0, 0.124, f, 0.0195, 0.005);
    b.cyl('dark', 0, 0.124, -0.06, 0.017, 0.2)
      .cyl('dark', 0, 0.124, -0.105, 0.023, 0.05, { r2: 0.02 })
      .cyl('dark', 0, 0.124, 0.13, 0.018, 0.075, { r2: 0.031, bore: 0.027, deep: 0.01 })
      .cyl('glass', 0, 0.124, 0.19, 0.0265, 0.004)
      .cyl('glass', 0, 0.124, -0.107, 0.019, 0.003)
      .cyl('brass', 0, 0.14, 0.055, 0.0095, 0.016, { axis: 'y' })
      .cyl('brass', 0.016, 0.124, 0.055, 0.009, 0.014, { axis: 'x' })
      .tor('glow', 0, 0.124, 0.13, 0.0215, 0.0012);
    b.prof(
      'dark',
      [
        [0.03, 0.004],
        [0.066, 0.002],
        [0.06, -0.03, 0.07, -0.024],
        [0.022, -0.03, 0.04, -0.038],
        [0.02, -0.024],
        [0.053, -0.022],
        [0.057, 0.002]
      ],
      0.008,
      0.002
    );
    b.label('FERNWEH', -0.0207, 0.052, 0.13, 0.013, '#25403d');
    mir(s => b.box('dark', s * 0.017, 0.02, 0.4, 0.008, 0.01, 0.14, 0.002));
    b.part('trigger', [0, 0.004, 0.034]).prof(
      'brass',
      [
        [0.028, 0.004],
        [0.037, 0.004],
        [0.034, -0.01],
        [0.041, -0.02],
        [0.035, -0.021],
        [0.028, -0.008]
      ],
      0.006,
      0.0015
    );
    b.part('mag', [0, 0.0, 0.11])
      .prof(
        'dark',
        [
          [0.07, 0.02],
          [0.15, 0.02],
          [0.152, -0.052],
          [0.076, -0.06]
        ],
        0.028,
        0.004
      )
      .box('brass', 0, -0.056, 0.113, 0.032, 0.01, 0.08, 0.003, [0.1, 0, 0]);
    b.part('bolt', [0, 0.06, -0.02])
      .cyl('steel', 0, 0.06, -0.075, 0.0085, 0.13)
      .cyl('steel', 0.008, 0.058, -0.03, 0.005, 0.034, { axis: 'x' })
      .cyl('black', 0.038, 0.054, -0.03, 0.0095, 0.02, { axis: 'x', b: 0.004 });
    return b.done({
      muzzle: V(0, 0.058, -0.8),
      sight: V(0, 0.124, 0),
      eject: V(0.03, 0.06, -0.06),
      R: [0, -0.045, -0.006, 'R', 0, 0, -12],
      L: [0, 0.026, 0.3, 'U', 0, 0, 0],
      Lm: [0, -0.035, 0.11, 'M', 0, 0, 0],
      Rb: [0.055, 0.05, -0.03, 'B', 0, 0, 0],
      hip: [0.155, -0.19, -0.31],
      ads: 0.2,
      len: 0.95
    });
  },
  polter() {
    const b = new Build(glowMat(5.5, 1.3, 0.3));
    b.prof('rubber', gripProf(0.95), 0.034, 0.008);
    b.cyl('olive', 0, 0.085, -0.3, 0.052, 0.72, { seg: 10, b: 0.004 })
      .cyl('dark', 0, 0.085, -0.35, 0.064, 0.06, { seg: 10, b: 0.006, r2: 0.054 })
      .cyl('dark', 0, 0.085, 0.4, 0.056, 0.05, { seg: 10, r2: 0.066, b: 0.005 })
      .cyl('black', 0, 0.085, 0.448, 0.058, 0.004, { seg: 10 });
    for (const f of [-0.18, 0.02, 0.2, 0.34]) b.cyl('brass', 0, 0.085, f, 0.055, 0.014, { seg: 10 });
    b.prof(
      'dark',
      [
        [-0.06, 0.0],
        [-0.07, 0.04],
        [0.1, 0.04],
        [0.11, 0.012],
        [0.07, -0.002]
      ],
      0.04,
      0.006
    )
      .prof(
        'ochre',
        [
          [-0.12, 0.13],
          [-0.1, 0.15],
          [0.12, 0.15],
          [0.14, 0.13]
        ],
        0.05,
        0.005
      )
      .prof(
        'grip',
        [
          [0.18, 0.036],
          [0.32, 0.036],
          [0.31, 0.0],
          [0.2, -0.006]
        ],
        0.036,
        0.008
      );
    mir(s => {
      b.box('glow', s * 0.0535, 0.085, 0.11, 0.002, 0.008, 0.12, 0.0005);
      b.prof(
        'bone',
        [
          [-0.26, 0.11],
          [-0.2, 0.115],
          [-0.2, 0.055],
          [-0.26, 0.06]
        ],
        0.002,
        0.0008,
        { x: s * 0.0525 }
      );
    });
    b.box('dark', -0.066, 0.13, 0.04, 0.03, 0.012, 0.05, 0.003)
      .prof(
        'dark',
        [
          [0.03, 0.13],
          [0.032, 0.19],
          [0.052, 0.19],
          [0.054, 0.13]
        ],
        0.006,
        0.002,
        { x: -0.082 }
      )
      .prof(
        'dark',
        [
          [0.03, 0.13],
          [0.032, 0.19],
          [0.052, 0.19],
          [0.054, 0.13]
        ],
        0.006,
        0.002,
        { x: -0.042 }
      )
      .box('dark', -0.062, 0.19, 0.042, 0.046, 0.006, 0.022, 0.002)
      .box('dark', -0.062, 0.134, 0.042, 0.046, 0.006, 0.022, 0.002);
    b.prof(
      'dark',
      [
        [0.03, 0.0],
        [0.066, -0.002],
        [0.06, -0.034, 0.07, -0.028],
        [0.022, -0.034, 0.04, -0.042],
        [0.02, -0.028],
        [0.053, -0.026],
        [0.057, -0.002]
      ],
      0.008,
      0.002
    );
    b.label('POLTERABEND', -0.0515, 0.104, 0.08, 0.02, '#e9dcc3');
    b.part('trigger', [0, 0.0, 0.034]).prof(
      'brass',
      [
        [0.028, 0.0],
        [0.037, 0.0],
        [0.034, -0.014],
        [0.041, -0.024],
        [0.035, -0.025],
        [0.028, -0.012]
      ],
      0.006,
      0.0015
    );
    b.part('mag', [0, 0.085, 0.4])
      .cyl('dark', 0, 0.085, 0.37, 0.036, 0.05, { seg: 12 })
      .cyl('rust', 0, 0.085, 0.415, 0.04, 0.06, { seg: 16, r2: 0.026 })
      .cyl('brass', 0, 0.085, 0.474, 0.026, 0.03, { seg: 16, r2: 0.006 })
      .tor('glow', 0, 0.085, 0.416, 0.0405, 0.003);
    return b.done({
      dot: [-0.062, 0.162, 0.042, 0],
      muzzle: V(0, 0.085, -0.5),
      sight: V(-0.062, 0.162, 0),
      eject: V(0, 0.085, 0.35),
      R: [0, -0.045, -0.006, 'R', 0, 0, -12],
      L: [0, 0.014, 0.25, 'U', 0, 0, 0],
      Lm: [0, 0.06, 0.43, 'U', 0, 0, 0],
      hip: [0.17, -0.22, -0.3],
      ads: 0.26,
      len: 0.85
    });
  }
};

/** Glove in a posed grip around a vertical post at the origin. Right hand; mirror for left. curl: 0 open .. 1 closed. */
export function buildHand(left, pose = 'grip') {
  const s = left ? -1 : 1,
    g = {},
    add = (m, geo) => {
      if (geo.index) geo = geo.toNonIndexed();
      geo.deleteAttribute('uv');
      (g[m] ||= []).push(geo);
    };
  const bone = (m, a, b, r0, r1) => {
    const A = V(a[0] * s, a[1], a[2]),
      B = V(b[0] * s, b[1], b[2]),
      d = B.clone().sub(A),
      L = d.length();
    const c = new THREE.CapsuleGeometry(1, L / ((r0 + r1) / 2), 5, 10);
    c.scale((r0 + r1) / 2, (r0 + r1) / 2, (r0 + r1) / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    c.applyQuaternion(q);
    const M = A.add(B).multiplyScalar(0.5);
    c.translate(M.x, M.y, M.z);
    add(m, c);
  };
  const rb = (m, x, y, z, w, h, d, b, r = [0, 0, 0]) => {
    const c = new THREE.BoxGeometry(w, h, d, 4, 4, 4),
      P = c.attributes.position,
      v = V(),
      H = V(w / 2 - b, h / 2 - b, d / 2 - b);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const k = v.clone().clamp(H.clone().negate(), H);
      v.sub(k);
      const l = v.length();
      if (l > 0) v.multiplyScalar(b / l);
      v.add(k);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    c.computeVertexNormals();
    c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1] * s, r[2] * s)));
    c.translate(x * s, y, z);
    add(m, c);
  };
  rb('glove', 0.03, -0.006, 0.03, 0.032, 0.086, 0.074, 0.014, [0, 0.28, 0]);
  rb('glove', 0.024, 0.008, 0.052, 0.038, 0.062, 0.05, 0.016, [0, 0.2, 0]);
  rb('plate', 0.0465, -0.004, 0.026, 0.008, 0.06, 0.046, 0.0038, [0, 0.28, 0]);
  const Y = [0.03, 0.0085, -0.013, -0.034],
    R = [0.0108, 0.0112, 0.0106, 0.0094],
    c = pose === 'pinch' ? 0.55 : pose === 'open' ? 0.25 : 1;
  for (let i = 0; i < 4; i++) {
    const y = Y[i],
      r = R[i],
      idx = i === 0 && !left && pose === 'grip';
    if (idx) continue;
    const k0 = [0.037, y, -0.004],
      a1 = Math.PI / 2 + 0.25 * c,
      l = 0.034 - Math.abs(i - 1.2) * 0.002,
      k1 = [k0[0] - Math.cos(a1 - Math.PI / 2 + 0.1) * 0 - 0.012 * c, y, k0[2] - l * (1 - 0.1 * c)],
      ang = 1.5 * c,
      k2 = [k1[0] - Math.sin(ang) * l * 0.95, y, k1[2] - Math.cos(ang) * l * 0.95 + 0.001],
      ang2 = 2.75 * c,
      k3 = [k2[0] - Math.sin(ang2) * l * 0.72, y, k2[2] - Math.cos(ang2) * l * 0.72];
    bone('glove', k0, k1, r * 1.05, r);
    bone('glove', k1, k2, r, r * 0.95);
    bone('glove', k2, k3, r * 0.92, r * 0.85);
    rb('plate', k0[0] + 0.0085, y, (k0[2] + k1[2]) / 2 + 0.002, 0.006, r * 1.5, l * 0.62, 0.0028, [0, 0.3 * c, 0]);
  }
  bone('glove', [0.012, 0.03, 0.052], [-0.012, 0.036, 0.03], 0.0145, 0.013);
  if (pose === 'pinch') bone('glove', [-0.012, 0.036, 0.03], [-0.006, 0.03, -0.012], 0.0125, 0.011);
  else bone('glove', [-0.012, 0.036, 0.03], [-0.024, 0.03, -0.004], 0.0125, 0.011);
  const grp = new THREE.Group();
  const wrist = V(0.02 * s, -0.004, 0.078);
  // cuff and forearm hang off the wrist and are aimed at the elbow each frame
  const arm = new THREE.Group();
  arm.position.copy(wrist);
  const ag = {},
    aa = (m, q) => (ag[m] ||= []).push(q.toNonIndexed());
  const lathe = (m, pts) => {
    const q = new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])),
      18
    );
    q.rotateX(Math.PI / 2);
    q.deleteAttribute('uv');
    aa(m, q);
  };
  lathe('glove', [
    [0.0, -0.03],
    [0.024, -0.028],
    [0.027, -0.01],
    [0.0275, 0.02],
    [0.033, 0.034],
    [0.034, 0.05],
    [0.03, 0.052]
  ]);
  lathe('cloth', [
    [0.029, 0.04],
    [0.034, 0.06],
    [0.041, 0.1],
    [0.044, 0.16],
    [0.05, 0.24],
    [0.056, 0.42],
    [0.0, 0.42]
  ]);
  for (const [a, w] of [[0, 1.5]]) {
    const q = new THREE.CylinderGeometry(0.056, 0.043, 0.2, 18, 1, false, -w / 2, w);
    const pr = q.toNonIndexed();
    pr.rotateX(Math.PI / 2);
    pr.rotateZ(Math.PI + a);
    pr.scale(1, 1, 1);
    pr.translate(0, 0.001, 0.17);
    pr.deleteAttribute('uv');
    aa('plate', pr);
    const t = new THREE.TorusGeometry(0.0445, 0.004, 6, 22);
    t.translate(0, 0, 0.075);
    t.deleteAttribute('uv');
    aa('brass', t);
  }
  for (const [m, L] of Object.entries(ag)) arm.add(new THREE.Mesh(mergeGeometries(L), m === 'plate' ? HANDPLATE : MAT[m]));
  for (const [m, L] of Object.entries(g)) grp.add(new THREE.Mesh(mergeGeometries(L), m === 'plate' ? HANDPLATE : MAT[m]));
  grp.add(arm);
  grp.userData.arm = arm;
  if (!left && pose === 'grip') {
    const ix = new THREE.Group();
    ix.position.set(0.037, 0.03, -0.004);
    const f = {},
      t = g;
    for (const k in g) delete g[k];
    bone('glove', [0, 0, 0], [-0.004, 0.002, -0.034], 0.0112, 0.0108);
    bone('glove', [-0.004, 0.002, -0.034], [-0.017, -0.002, -0.056], 0.0106, 0.01);
    bone('glove', [-0.017, -0.002, -0.056], [-0.034, -0.006, -0.058], 0.0098, 0.009);
    for (const [m, L] of Object.entries(g)) ix.add(new THREE.Mesh(mergeGeometries(L), MAT[m]));
    grp.add(ix);
    grp.userData.index = ix;
  }
  return grp;
}
export const HANDPLATE = wearMat({ color: 0xd9d0bf, metalness: 0.15, roughness: 0.4 }, 0.7);
const B = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
/** Hand bases: how the grip post (local y) and wrist direction (local z) sit in gun space. */
export const BASIS = {
  R: B([1, 0, 0], [0, 1, 0], [0, 0, 1]),
  U: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]), // left palm below, fingers up the right side
  M: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.7, 0)), // left hand around a magazine, wrist to the left/back
  H: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.55, 0)), // support hand over the right hand
  P: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, -1.0, 0.5)), // pinch from the left
  S: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
  B: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.5, -0.3))
};
export function anchor(a, out = {}) {
  const q = BASIS[a[3]].clone(),
    e = new THREE.Quaternion().setFromEuler(new THREE.Euler((a[4] * Math.PI) / 180, (a[5] * Math.PI) / 180, 0));
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (((a[3] === 'R' || a[3] === 'H' ? -a[6] : 0) * Math.PI) / 180) * -1)).premultiply(
    e
  );
  out.p = V(a[0], a[1], -a[2]);
  out.q = q;
  return out;
}
