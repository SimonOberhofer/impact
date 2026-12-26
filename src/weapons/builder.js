// Small modelling kit for weapons: bevelled profiles, boxes and lathes, collected into named, animatable parts.
// Gun space: grip top at the origin, -z is forward. In the arguments "f" always means distance forward.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weld } from '../weld.js';
import { V } from '../util.js';
import { MAT } from './materials.js';

/** plain triangles without the zero-area ones that lathes leave at their tips (their normals are undefined) */
export function solid(g) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    W = g.attributes.edge?.array,
    p = [],
    n = [],
    e = [];
  for (let i = 0; i < P.length; i += 9) {
    const ux = P[i + 3] - P[i],
      uy = P[i + 4] - P[i + 1],
      uz = P[i + 5] - P[i + 2],
      vx = P[i + 6] - P[i],
      vy = P[i + 7] - P[i + 1],
      vz = P[i + 8] - P[i + 2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-10) continue;
    for (let k = i; k < i + 9; k++) (p.push(P[k]), n.push(N[k]));
    for (let k = i / 3; k < i / 3 + 3; k++) e.push(W ? W[k] : 0);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  r.setAttribute('edge', new THREE.Uint8BufferAttribute(e, 1, true)); // 1 where use rubs the finish off, see materials.js
  return r;
}
/** outline of a rectangle with rounded corners around x, y; `r` is one radius or [bottom, top] */
export function rounded(w, h, r, x = 0, y = 0, n = 6) {
  const [lo, hi] = Array.isArray(r) ? r : [r, r],
    out = [];
  for (const [sx, sy, a, k] of [
    [1, -1, -Math.PI / 2, lo],
    [1, 1, 0, hi],
    [-1, 1, Math.PI / 2, hi],
    [-1, -1, Math.PI, lo]
  ])
    for (let i = 0; i <= n; i++) {
      const b = a + (i / n) * (Math.PI / 2);
      out.push([x + sx * (w / 2 - k) + Math.cos(b) * k, y + sy * (h / 2 - k) + Math.sin(b) * k]);
    }
  return out;
}
/**
 * Rounds the shading of bevelled edges. Corners between faces less than about 48 degrees apart share one normal,
 * and large faces outweigh small ones, so flat sides stay flat and the bevel carries the whole curve.
 */
function soften(g) {
  if (g.index) g = g.toNonIndexed();
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    at = new Map(),
    faces = [],
    key = k => Math.round(P[k] * 2e4) * 73856093 + Math.round(P[k + 1] * 2e4) * 19349663 + Math.round(P[k + 2] * 2e4) * 83492791;
  for (let i = 0; i < P.length; i += 9) {
    const u = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]],
      v = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]],
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...n) || 1e-20,
      f = [n[0] / l, n[1] / l, n[2] / l, l];
    faces.push(f);
    for (let k = i; k < i + 9; k += 3) {
      const q = key(k),
        list = at.get(q);
      if (list) list.push(f);
      else at.set(q, [f]);
    }
  }
  for (let i = 0; i < P.length / 3; i++) {
    const f = faces[(i / 3) | 0];
    let x = 0,
      y = 0,
      z = 0;
    for (const o of at.get(key(i * 3)))
      if (o[0] * f[0] + o[1] * f[1] + o[2] * f[2] > 0.67) {
        x += o[0] * o[3];
        y += o[1] * o[3];
        z += o[2] * o[3];
      }
    const l = Math.hypot(x, y, z) || 1;
    N[i * 3] = x / l;
    N[i * 3 + 1] = y / l;
    N[i * 3 + 2] = z / l;
  }
  return g;
}
function outline(pts, holes = []) {
  const s = new THREE.Shape();
  pts.forEach(([x, y, cx, cy], i) => (i ? (cx !== undefined ? s.quadraticCurveTo(cx, cy, x, y) : s.lineTo(x, y)) : s.moveTo(x, y)));
  s.closePath();
  for (const h of holes) {
    const q = new THREE.Path();
    // counterclockwise, whichever way round it was written down: otherwise its walls look away from the hole and are not drawn
    const turn = THREE.ShapeUtils.isClockWise(h.map(([x, y]) => new THREE.Vector2(x, y)));
    (turn ? [...h].reverse() : h).forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
    q.closePath();
    s.holes.push(q);
  }
  return s;
}
/** closes both ends of a bent rod with `n` sides. rings: the number of the last ring, and which point is number i of a ring */
function closed(g, n, rings) {
  const P = g.attributes.position,
    at = (ring, i) => V().fromBufferAttribute(P, rings.of(ring, i)),
    list = [];
  for (const [ring, flip] of [
    [0, 0],
    [rings.last, 1]
  ])
    for (let i = 1; i < n - 1; i++) list.push(at(ring, 0), at(ring, i + flip), at(ring, i + 1 - flip));
  const c = new THREE.BufferGeometry().setFromPoints(list);
  c.computeVertexNormals();
  const whole = g.toNonIndexed();
  whole.deleteAttribute('uv');
  return mergeGeometries([whole, c]);
}
/** plate of thickness w with rounded edges, centred on z */
function extrude(s, w, bev, seg = 3) {
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(w - bev * 2, 0.0005),
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelOffset: -bev,
    bevelSegments: bev < 0.002 ? 2 : seg,
    curveSegments: 8
  });
  // the bevel is neither face nor side: that is where the finish wears off
  const N = g.attributes.normal,
    e = new Uint8Array(N.count);
  for (let i = 0; i < e.length; i++) {
    const z = N.getZ(i) ** 2;
    e[i] = bev > 0.0012 ? 255 * Math.min(1, 5 * z * (1 - z)) : 0;
  }
  g.setAttribute('edge', new THREE.BufferAttribute(e, 1, true));
  return g.translate(0, 0, -(w - bev * 2) / 2);
}
export class Build {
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
    const s = outline(pts, o.holes),
      g = extrude(s, w, bev, o.seg);
    g.rotateY(Math.PI / 2);
    g.translate(o.x || 0, 0, 0);
    return this.add(mat, soften(g));
  }
  /** an outline seen from the shooter, [x, y] points, drawn out along the barrel from f to f+l */
  frame(mat, pts, f, l, bev = 0.001, o = {}) {
    const g = extrude(outline(pts, o.holes), l, bev, o.seg);
    if (o.tilt) g.rotateX(o.tilt);
    g.translate(o.x || 0, o.y || 0, -f - l / 2);
    return this.add(mat, soften(g));
  }
  /** an outline seen from above, [x, f] points, drawn out upwards from y to y+h */
  plan(mat, pts, y, h, bev = 0.001, o = {}) {
    const g = extrude(outline(pts, o.holes), h, bev, o.seg).rotateX(-Math.PI / 2);
    if (o.r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.r)));
    g.translate(o.x || 0, y + h / 2, -(o.f || 0));
    return this.add(mat, soften(g));
  }
  box(mat, x, y, f, w, h, l, b = 0.002, r) {
    const a = w / 2,
      c = h / 2,
      g = extrude(
        outline([
          [-a, -c],
          [a, -c],
          [a, c],
          [-a, c]
        ]),
        l,
        b,
        2
      );
    if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])));
    g.translate(x, y, -f);
    return this.add(mat, b < 0.0015 ? g : soften(g));
  }
  /**
   * An upright slab that lies around a body, its hollow side towards the eyes. rows: [height, half its width] from the bottom to the top,
   * t: how thick it is, bend: radius of the body, 0 for a flat one, n: how many pieces the curve has
   */
  slab(mat, rows, t, bev, { x = 0, y = 0, f = 0, bend = 0, n = 10 } = {}) {
    const h = t / 2,
      b = Math.min(bev, h),
      [lo, hi] = [rows[0], rows.at(-1)],
      // [height, half its width, how far the edge is drawn in]
      rings = [[lo[0], lo[1], 1], [lo[0] + b * 0.3, lo[1], 0.3], [lo[0] + b, lo[1], 0], ...rows.slice(1, -1).map(q => [...q, 0]), [hi[0] - b, hi[1], 0], [hi[0] - b * 0.3, hi[1], 0.3], [hi[0], hi[1], 1]], // prettier-ignore
      pos = [],
      edge = [],
      idx = [];
    for (const [ry, rw, k] of rings) {
      const w = rw - k * b,
        d = h - k * b,
        c = b * (1 - 0.9 * k),
        half = [[-w, d - c, 0], [-w + c * 0.3, d - c * 0.3, 1]]; // prettier-ignore
      for (let i = 0; i <= n; i++) half.push([(w - c) * ((2 * i) / n - 1), d, 0]);
      half.push([w - c * 0.3, d - c * 0.3, 1], [w, d - c, 0]);
      for (const [px, pz, e] of [...half, ...half.map(([px, pz, e]) => [px, -pz, e]).reverse()]) {
        const a = bend ? (px + x) / bend : 0;
        pos.push(bend ? (bend - pz) * Math.sin(a) : px + x, ry + y, (bend ? bend - (bend - pz) * Math.cos(a) : pz) - f);
        edge.push(b > 0.0012 && (e || k === 0.3) ? 255 : 0);
      }
    }
    const m = pos.length / 3 / rings.length,
      top = (rings.length - 1) * m;
    for (let j = 0; j < top; j += m)
      for (let i = 0; i < m; i++) {
        const q = (i + 1) % m;
        idx.push(j + i, j + q, j + m + i, j + q, j + m + q, j + m + i);
      }
    for (let i = 0; i < m / 2 - 1; i++) {
      const [a, q, c, d] = [i, i + 1, m - 2 - i, m - 1 - i];
      idx.push(top + a, top + q, top + c, top + a, top + c, top + d, a, c, q, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('edge', new THREE.Uint8BufferAttribute(edge, 1, true));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(mat, soften(g));
  }
  /** cylinder along the barrel, from f to f+l; axis 'x' to the right, 'out' away from the middle, 'y' up; `tube` is the radius of a hole all the way through */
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
    if (o.tube) {
      p[0].x = p[5].x = o.tube;
      p.push(p[0].clone());
    }
    let g = solid(new THREE.LatheGeometry(p, n));
    g.computeVertexNormals();
    if (n > 10) this.smoothN(g);
    g.rotateX(-Math.PI / 2);
    if (o.axis === 'x' || (o.axis === 'out' && x > 0)) g.rotateY(-Math.PI / 2);
    else if (o.axis === 'out') g.rotateY(Math.PI / 2);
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
    const n = o.seg || 28;
    let g = new THREE.TorusGeometry(r, t, 8, n, o.arc || Math.PI * 2);
    if (o.arc) g = closed(g, 8, { last: n, of: (ring, i) => i * (n + 1) + ring });
    if (o.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
    g.translate(x, y, -f);
    return this.add(mat, g);
  }
  tube(mat, pts, r, seg = 16) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], -p[2]))), seg, r, 7);
    return this.add(mat, closed(g, 7, { last: seg, of: (ring, i) => ring * 8 + i }));
  }
  /** Picatinny rail on top of a surface */
  rail(y, f0, f1, w = 0.021) {
    this.box('dark', 0, y, (f0 + f1) / 2, w * 0.72, 0.006, f1 - f0, 0.001);
    for (let f = f0 + 0.006; f < f1 - 0.003; f += 0.0125) this.box('dark', 0, y + 0.0045, f, w, 0.0048, 0.0072, 0.0009);
    return this;
  }
  /** trigger guard and trigger; `dy` shifts both */
  trigger(dy = 0, mat = 'dark') {
    this.prof(
      mat,
      [
        [0.0565, 0.006 + dy],
        [0.068, 0.006 + dy],
        [0.0685, -0.012 + dy],
        [0.063, -0.03 + dy, 0.07, -0.024 + dy],
        [0.012, -0.036 + dy, 0.044, -0.037 + dy],
        [0.012, -0.0305 + dy],
        [0.0575, -0.0245 + dy, 0.044, -0.0305 + dy],
        [0.0615, -0.012 + dy, 0.0625, -0.018 + dy]
      ],
      0.009,
      0.0018
    );
    const keep = this.cur;
    this.part('trigger', [0, dy, 0.036]).prof(
      'dark',
      [
        [0.031, 0.008 + dy],
        [0.04, 0.008 + dy],
        [0.036, -0.012 + dy, 0.036, -0.004 + dy],
        [0.042, -0.024 + dy, 0.037, -0.019 + dy],
        [0.036, -0.024 + dy],
        [0.029, -0.008 + dy, 0.03, -0.018 + dy]
      ],
      0.006,
      0.0014
    );
    this.cur = keep;
    return this;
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
        const k = new THREE.Mesh(weld(mergeGeometries(L)), m === 'glow' ? this.glow : MAT[m]);
        k.castShadow = m !== 'lens';
        k.userData.label = m === 'lens'; // only for whoever holds the weapon, see bare()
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
        x.font = '700 48px Anybody';
        x.letterSpacing = '6px';
        const w = Math.ceil(x.measureText(L.text).width) + 8;
        c.width = w;
        c.height = 56;
        x.font = '700 48px Anybody';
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
    return { group: g, parts, glow: this.glow, ...meta };
  }
}
