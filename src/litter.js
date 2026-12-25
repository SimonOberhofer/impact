// Small things that fall down in the world, bounce, ring and lie there for a while: spent cases, and rubble after a blast.
import * as THREE from 'three';
import { V, rnd } from './util.js';
import { surfaceOf } from './theme.js';

/** what comes out of the ground when something hits it, by surfaceOf() */
export const RUBBLE = {
  stone: [0.4, 0.39, 0.37],
  metal: [0.17, 0.17, 0.18],
  wood: [0.34, 0.22, 0.12],
  soft: [0.17, 0.13, 0.085],
  glass: [0.62, 0.72, 0.78]
};
const BRASS = [0.95, 0.66, 0.24],
  STEEL = [0.75, 0.75, 0.74],
  RED = [0.62, 0.035, 0.03],
  /** outlines from the bottom up: [radius, height] in millimetres, and from which point on another colour begins. `ring` is its sound */
  SHAPES = {
    rifle: {
      line: [
        [4.8, 0],
        [4.8, 1.2],
        [4.1, 1.8],
        [4.8, 3],
        [4.55, 33],
        [3.2, 37],
        [3.2, 45],
        [2.6, 45],
        [2.6, 38]
      ],
      col: BRASS,
      ring: ['all.casing', 1]
    },
    pistol: {
      line: [
        [4.9, 0],
        [4.9, 1.2],
        [4.2, 1.8],
        [4.9, 3],
        [4.9, 19],
        [4.2, 19],
        [4.2, 6]
      ],
      col: BRASS,
      ring: ['all.casing', 1.18]
    },
    hull: {
      line: [
        [11, 0],
        [11, 2],
        [10, 2.4],
        [10, 14],
        [10, 14.2],
        [10, 58],
        [8.4, 61],
        [8.4, 30]
      ],
      col: BRASS,
      then: [4, RED],
      ring: ['r870.casing', 1]
    },
    can: {
      line: [
        [21.5, 0],
        [21.5, 2.5],
        [20.4, 3],
        [20.4, 46],
        [19, 46],
        [19, 8]
      ],
      col: STEEL,
      ring: ['m79.casing', 1]
    },
    chunk: { each: 110 }
  },
  EACH = 36,
  LIE = 16,
  q1 = new THREE.Quaternion(),
  m1 = new THREE.Matrix4(),
  s1 = V(),
  AXIS = V(0, 1, 0);

const geometry = {};
/** the case of that shape, lying around its middle */
export function caseShape(kind) {
  if (geometry[kind]) return geometry[kind];
  if (kind === 'chunk') {
    // a stone with corners, a little different on every side
    const g = new THREE.IcosahedronGeometry(0.03, 0),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)],
        k = 1 + 0.35 * Math.sin(x * 190 + y * 330) + 0.2 * Math.sin(z * 410);
      P.setXYZ(i, x * k, y * k * 0.7, z * k);
    }
    g.computeVertexNormals();
    g.userData.r = 0.02;
    return (geometry[kind] = g);
  }
  const { line, col, then = [99, col] } = SHAPES[kind],
    top = Math.max(...line.map(p => p[1])),
    g = new THREE.LatheGeometry(
      line.map(([r, y]) => new THREE.Vector2(r / 1000, (y - top / 2) / 1000)),
      9
    ),
    c = [];
  for (let i = 0; i < g.attributes.position.count; i++) c.push(...(i % line.length >= then[0] ? then[1] : col));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 3));
  g.userData.r = line[0][0] / 1000;
  return (geometry[kind] = g);
}
export const caseMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.36, side: THREE.DoubleSide });

export class Litter {
  constructor(scene, world, sound) {
    this.world = world;
    this.sound = sound;
    this.rang = 0;
    this.t = 0;
    const brass = caseMat(),
      stone = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    this.kinds = {};
    for (const k in SHAPES) {
      const mesh = new THREE.InstancedMesh(caseShape(k), k === 'chunk' ? stone : brass, SHAPES[k].each || EACH);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.receiveShadow = true;
      mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // from the start, or the first one stalls the game with another shader
      scene.add(mesh);
      this.kinds[k] = { mesh, L: [], next: 0, r: caseShape(k).userData.r };
    }
  }
  /** at p on its way with speed v; in the shade nothing shines */
  drop([kind, size], p, v, q, [r, g, b] = [1, 1, 1]) {
    const K = this.kinds[kind],
      c = (K.L[K.next] ||= { p: V(), v: V(), w: V(), q: new THREE.Quaternion() });
    c.i = K.next;
    c.p.copy(p);
    c.v.copy(v);
    c.w.set(rnd(-24, 24), rnd(-24, 24), rnd(-24, 24));
    if (q) c.q.copy(q);
    else c.q.setFromAxisAngle(s1.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), rnd(6));
    Object.assign(c, { t: 0, size, hops: 0, on: true, still: false });
    K.next = (K.next + 1) % K.mesh.instanceMatrix.count;
    K.mesh.count = K.L.length;
    const l = this.world.sunAt(p) ? 1 : 0.42;
    K.mesh.setColorAt(c.i, new THREE.Color(r * l, g * l, b * l));
    K.mesh.instanceColor.needsUpdate = true;
    this.place(K, c);
  }
  place(K, c) {
    K.mesh.setMatrixAt(c.i, m1.compose(c.p, c.q, s1.setScalar(c.size * Math.min(1, (LIE - c.t) * 2))));
    K.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (const K of Object.values(this.kinds)) {
      K.L = [];
      K.next = K.mesh.count = 0;
    }
  }
  update(dt) {
    this.t += dt;
    for (const kind in this.kinds) {
      const K = this.kinds[kind];
      for (const c of K.L) {
        if (!c.on) continue;
        c.t += dt;
        if (!c.still) this.fly(K, c, dt, SHAPES[kind].ring);
        else if (c.t < LIE - 0.5) continue;
        if (c.t >= LIE) c.on = false;
        this.place(K, c);
      }
    }
  }
  fly(K, c, dt, ring) {
    c.v.y -= 11 * dt;
    const L = c.v.length() * dt,
      h = L > 1e-5 && this.world.col.ray(c.p, s1.copy(c.v).normalize(), L + K.r * c.size);
    if (h) {
      const ground = surfaceOf(this.world.theme, h.mat),
        soft = ground === 'soft',
        hit = -c.v.dot(h.normal);
      if (!c.hops++ && ring) this.ring(c, ring, ground, hit);
      c.v.addScaledVector(h.normal, hit * (soft ? 1.1 : 1.42)).multiplyScalar(soft ? 0.3 : 0.62);
      c.p.copy(h.point).addScaledVector(h.normal, K.r * c.size);
      c.w.multiplyScalar(0.7);
      if (h.normal.y > 0.7 && (c.hops > 3 || c.v.length() < 0.5)) {
        // it comes to rest on its side
        c.still = true;
        c.q.setFromUnitVectors(AXIS, s1.set(rnd(-1, 1), 0, rnd(-1, 1)).projectOnPlane(h.normal).normalize());
        return;
      }
    } else c.p.addScaledVector(c.v, dt);
    const a = c.w.length();
    if (a > 0.01) c.q.premultiply(q1.setFromAxisAngle(s1.copy(c.w).divideScalar(a), a * dt));
    if (c.t > 4) c.on = c.still = false; // fell out of the world
    if (!c.on) c.t = LIE;
  }
  /** one of them rings at a time, otherwise a long burst drowns in brass */
  ring(c, [name, rate], ground, hit) {
    if (this.t - this.rang < 0.07) return;
    this.rang = this.t;
    const k = { soft: 0.16, wood: 0.6, metal: 1.2 }[ground] ?? 1;
    this.sound.play(name, {
      pos: c.p,
      vol: Math.min(1, 0.35 + hit * 0.13) * k,
      rate: rate / Math.sqrt(c.size),
      quiet: 9,
      ref: 2.2,
      vary: 0.12,
      wet: 0.2
    });
  }
}
