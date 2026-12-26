// Grass on the ground and leaves on trees and bushes. Which materials grow something is in MATERIALS (`grows`); the plants are sown over the
// finished map when it is loaded, take light and colour from where they are rooted, and nothing in the game knows about them.
import * as THREE from 'three';
import { MATERIALS, MATS } from './theme.js';
import { V, rng } from './util.js';

/** plants per square metre, the reach of one beyond its root, and the metres over which it shrinks into the ground, for grass and what lies there */
export const SORTS = {
  blades: { per: 15, size: 0.4, fade: [30, 42], least: 0.8 },
  leaves: { per: 13, size: 1.1, least: -2 },
  fallen: { size: 0.1, fade: [24, 38] } // what lies on the ground below the leaves
};
/**
 * By graphics quality: the share of all plants that is drawn, from how many metres on they get fewer and how quickly, and how much further than
 * `fade` they are seen. The ones that stay grow by as much as the others leave open.
 */
const SHOWN = {
  high: { share: 1, near: 14, thin: 0.11, reach: 1.5 },
  medium: { share: 0.6, near: 6, thin: 0.24, reach: 1.2 },
  low: { share: 0.25, near: 6, thin: 0.24, reach: 1 }
};
/** Which plant goes when is its `rank`. This share of the ones that are left is on its way: shrinking to nothing instead of popping in and out */
export const BAND = 0.35;
/** one leaf in so many has a fallen one below it, scattered a bit wider than the crown */
const FALLEN = 7,
  /** edge of the squares that are drawn or left out as one */
  PLOT = 11,
  DOWN = V(0, -1, 0),
  /** how far grass keeps away from the edge of a path, metres: its blades lean over */
  EDGE = 0.07,
  AROUND = [
    [0, 0],
    [EDGE, 0],
    [-EDGE, 0],
    [0, EDGE],
    [0, -EDGE]
  ];

/** one tuft: five blades that lean outwards, a triangle each */
function tuft() {
  const pos = [],
    uv = [],
    r = rng(3);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + r(),
      d = 0.02 + r() * 0.07,
      h = 0.11 + r() * 0.09,
      w = 0.011 + r() * 0.006,
      [c, s] = [Math.cos(a), Math.sin(a)],
      lean = 0.03 + r() * 0.05;
    pos.push(c * d - s * w, 0, s * d + c * w, c * d + s * w, 0, s * d - c * w, c * (d + lean), h, s * (d + lean));
    uv.push(0, 0, 1, 0, 0.5, 1);
  }
  return [pos, uv];
}
/** one sprig: three pointed leaves, folded along the middle */
function sprig() {
  const pos = [],
    uv = [],
    idx = [];
  for (const [a, l, w] of [
    [0, 0.22, 0.065],
    [0.95, 0.175, 0.053],
    [-0.95, 0.175, 0.053]
  ]) {
    const [c, s] = [Math.cos(a), Math.sin(a)],
      at = (x, y, z) => [x * c + y * s, y * c - x * s, z],
      [foot, left, right, tip] = [at(0, 0, 0), at(-w, l * 0.45, 0.03), at(w, l * 0.45, 0.03), at(0, l, -0.02)];
    idx.push(...[0, 1, 2, 0, 2, 3].map(i => i + pos.length / 3)); // corners shared by both halves, there are very many leaves
    pos.push(...foot, ...right, ...tip, ...left);
    uv.push(0, 0, 1, 0.45, 0.5, 1, 0, 0.45);
  }
  return [pos, uv, idx];
}
/** one leaf flat on the ground, bent a little */
function leaf() {
  const [a, b, c, d] = [
    [0, 0.012, -0.07],
    [0.038, 0.022, 0],
    [0, 0.012, 0.07],
    [-0.038, 0.022, 0]
  ];
  return [
    [...a, ...c, ...b, ...a, ...d, ...c],
    [0.5, 0, 0.5, 1, 1, 0.5, 0.5, 0, 0, 0.5, 0.5, 1]
  ];
}
const SHAPES = { blades: tuft, leaves: sprig, fallen: leaf };

export class Flora {
  constructor() {
    this.plots = [];
    this.parted = []; // what part() has moved: [roots, number, where it was]
  }
  /** bit by bit; world: { theme, map, col } */
  static *parts(world) {
    const flora = new Flora();
    for (const slot of MATS) {
      const grows = MATERIALS[world.theme.tex[slot]]?.grows;
      if (grows && world.map.visual[slot]) yield* flora.sow(world, world.map, slot, grows);
    }
    return flora;
  }
  /** puts all of it into the scene */
  root({ surf, group }) {
    for (const { mesh, slot, sort } of this.plots) {
      mesh.material = surf.plant(slot, sort);
      group.add(mesh);
    }
  }
  /** plants all over the surface of one material */
  *sow(world, { visual, pads }, slot, grows) {
    const { col, theme } = world,
      { horizon, mid } = theme.sky,
      // about what the bake gives a floor under a tree, in the way it is stored
      shade = mid.map((c, i) => Math.min(1, Math.sqrt((0.32 * (c + horizon[i])) / 1.6))),
      g = visual[slot],
      P = g.attributes.position,
      N = g.attributes.normal,
      L = g.attributes.gi,
      I = g.index.array,
      { per, least } = SORTS[grows],
      r = rng(17),
      plants = [],
      fallen = [],
      // a path or a slab, solid or only drawn, on which nothing grows
      lid = (x, y, z) => {
        const from = u.set(x, y + 0.25, z);
        for (let h; (h = col.skin.ray(from, DOWN, from.y - y - 0.003)); from.y = h.point.y - 0.001)
          if (!MATERIALS[theme.tex[MATS[h.own]]]?.grows) return true; // else a heap of leaves, look below it
        return false;
      },
      [a, b, c] = [V(), V(), V()],
      [p, n, u, v] = [V(), V(), V(), V()];
    let left = 0; // small triangles save up until there is enough for a plant
    for (let t = 0; t < I.length; t += 3) {
      if (!(t % 96)) yield;
      const [i, j, k] = [I[t], I[t + 1], I[t + 2]];
      if ((N.getY(i) + N.getY(j) + N.getY(k)) / 3 < least) continue;
      a.fromBufferAttribute(P, i);
      b.fromBufferAttribute(P, j);
      c.fromBufferAttribute(P, k);
      left += (u.subVectors(b, a).cross(v.subVectors(c, a)).length() / 2) * per;
      for (; left >= 1; left--) {
        let [f, h] = [r(), r()];
        if (f + h > 1) [f, h] = [1 - f, 1 - h];
        const e = 1 - f - h,
          mix = (A, q) => A.getComponent(i, q) * e + A.getComponent(j, q) * f + A.getComponent(k, q) * h;
        p.set(mix(P, 0), mix(P, 1), mix(P, 2));
        n.set(mix(N, 0), mix(N, 1), mix(N, 2)).normalize();
        // no grass through what stands or lies on the ground, in the water and on a launch pad
        if (
          grows === 'blades' &&
          (col.depth(p) > 0 ||
            col.ray(u.copy(p).setY(p.y + 0.6), DOWN, 0.588) ||
            AROUND.some(([x, z]) => lid(p.x + x, p.y, p.z + z)) ||
            pads.some(q => Math.hypot(q.a.x - p.x, q.a.z - p.z) < 1.35 && Math.abs(q.a.y - p.y) < 1))
        )
          continue;
        plants.push({ p: p.toArray(), n: n.toArray(), luck: [r(), r(), r(), r()], light: [mix(L, 0), mix(L, 1), mix(L, 2)], order: r() });
        if (grows !== 'leaves' || plants.length % FALLEN) continue;
        const d = 2.6 * Math.sqrt(r()),
          turn = r() * 6.28,
          hit = col.ray(u.set(p.x + d * Math.cos(turn), p.y, p.z + d * Math.sin(turn)), DOWN, 14);
        if (!hit || hit.back || hit.normal.y < 0.8 || col.depth(hit.point) > 0) continue;
        fallen.push({ p: hit.point.toArray(), n: hit.normal.toArray(), luck: [r(), r(), r(), r()], light: shade, order: r() });
      }
    }
    yield* this.plant(slot, grows, plants);
    yield* this.plant(slot, 'fallen', fallen);
  }
  /** sorts them into plots, a mesh each */
  *plant(slot, sort, list) {
    const plots = new Map(),
      [pos, uv, idx] = SHAPES[sort](),
      { size, fade } = SORTS[sort];
    for (const q of list) {
      const id = `${Math.floor(q.p[0] / PLOT)},${Math.floor(q.p[2] / PLOT)}`;
      if (!plots.has(id)) plots.set(id, []);
      plots.get(id).push(q);
    }
    for (const some of plots.values()) {
      some.sort((q, w) => q.order - w.order); // mixed, so that any share of them is spread evenly
      const G = new THREE.InstancedBufferGeometry(),
        box = new THREE.Box3(),
        pack = (Type, k, n, scale) => {
          const a = new Type(some.length * n);
          some.forEach((q, i) => {
            for (let j = 0; j < n; j++) a[i * n + j] = scale ? Math.round(q[k][j] * scale) : q[k][j];
          });
          return new THREE.InstancedBufferAttribute(a, n, !!scale);
        };
      G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      G.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
      G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (idx) G.setIndex(idx);
      G.setAttribute('root', pack(Float32Array, 'p', 3));
      G.setAttribute('up', pack(Int8Array, 'n', 3, 127));
      G.setAttribute('luck', pack(Uint8Array, 'luck', 4, 255));
      G.setAttribute(
        'rank',
        new THREE.InstancedBufferAttribute(
          Uint16Array.from(some, (_, i) => (i / some.length) * 65535),
          1,
          true
        )
      );
      G.setAttribute('gi', pack(Uint8Array, 'light', 3, 255));
      G.boundingSphere = box.setFromBufferAttribute(G.attributes.root).expandByScalar(size).getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(G);
      mesh.renderOrder = -5; // before the ground and the crowns, much of which they hide
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.plots.push({ mesh, slot, sort, m: some.length, far: fade?.[1] ?? Infinity });
      yield;
    }
  }
  /** Something stands on the grass, see put() in space.js: the tufts under it move to its edge, where grass is always longest. null: it is gone */
  part(stand) {
    for (const [root, i, was] of this.parted.splice(0)) (root.set(was, i * 3), (root.needsUpdate = true));
    if (!stand) return;
    const p = V(),
      c = V();
    for (const { mesh, sort, m } of this.plots) {
      const { root } = mesh.geometry.attributes,
        { center, radius } = mesh.geometry.boundingSphere;
      if (sort !== 'blades' || !stand.solids.some(b => b.distanceToPoint(c.copy(center).applyMatrix4(stand.home)) < radius)) continue;
      for (let i = 0; i < m; i++) {
        p.fromBufferAttribute(root, i).applyMatrix4(stand.home);
        const b = stand.solids.find(({ min, max }) => p.x > min.x - EDGE && p.x < max.x + EDGE && p.z > min.z - EDGE && p.z < max.z + EDGE);
        if (!b) continue;
        this.parted.push([root, i, root.array.slice(i * 3, i * 3 + 3)]);
        // to the side it is closest to
        b.getCenter(c);
        const [x, z] = ['x', 'z'].map(k => (p[k] - c[k]) / (b.max[k] - c[k])),
          k = Math.abs(x) > Math.abs(z) ? 'x' : 'z';
        p[k] = p[k] > c[k] ? b.max[k] + EDGE : b.min[k] - EDGE;
        p.applyMatrix4(stand.at).toArray(root.array, i * 3);
        root.needsUpdate = true;
      }
    }
  }
  /** only plots close enough to see, and of each only the plants that the shader (surfaces.js) has not shrunk to nothing. sown: tells it the quality */
  show(cam, quality, sown) {
    const { share, near, thin, reach } = SHOWN[quality];
    sown.set(share, near, thin, reach);
    for (const { mesh, m, far } of this.plots) {
      const s = mesh.geometry.boundingSphere,
        d = Math.max(0, s.center.distanceTo(cam.position) - s.radius);
      mesh.visible = d < far * reach;
      mesh.geometry.instanceCount = Math.min(m, 1 + Math.floor(m * share * Math.min(1, (1 + BAND) / (1 + Math.max(0, d - near) * thin))));
    }
  }
}
