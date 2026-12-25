// Grass on the ground and leaves on trees and bushes. Which materials grow something is in MATERIALS (`grows`); the plants are sown over the
// finished map when it is loaded, take light and colour from where they are rooted, and nothing in the game knows about them.
import * as THREE from 'three';
import { MATERIALS, MATS } from './theme.js';
import { V, rng } from './util.js';

/** plants per square metre, share of them by graphics quality, and the reach of one beyond its root */
const SORTS = { blades: { per: 15, size: 0.3, far: 44, least: 0.8 }, leaves: { per: 13, size: 0.4, far: Infinity, least: -2 } },
  SHARE = { high: 1, medium: 0.6, low: 0.25 },
  /** edge of the squares that are drawn or left out as one */
  PLOT = 11,
  /** how quickly plants get fewer with the distance; `grown` in surfaces.js makes up for it */
  THIN = 0.07,
  DOWN = V(0, -1, 0);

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
    uv = [];
  for (const [a, l, w] of [
    [0, 0.26, 0.075],
    [0.95, 0.2, 0.06],
    [-0.95, 0.2, 0.06]
  ]) {
    const [c, s] = [Math.cos(a), Math.sin(a)],
      at = (x, y, z) => [x * c + y * s, y * c - x * s, z],
      [foot, left, right, tip] = [at(0, 0, 0), at(-w, l * 0.45, 0.03), at(w, l * 0.45, 0.03), at(0, l, -0.02)];
    pos.push(...foot, ...right, ...tip, ...foot, ...tip, ...left);
    uv.push(0, 0, 1, 0.45, 0.5, 1, 0, 0, 0.5, 1, 0, 0.45);
  }
  return [pos, uv];
}
const SHAPES = { blades: tuft, leaves: sprig };

export class Flora {
  constructor(world, map) {
    this.plots = [];
    for (const slot of MATS) {
      const grows = MATERIALS[world.theme.tex[slot]]?.grows;
      if (grows && map.visual[slot]) this.sow(world, map, slot, grows);
    }
  }
  /** plants all over the surface of one material, sorted into plots */
  sow({ surf, group, col }, { visual, pads }, slot, grows) {
    const g = visual[slot],
      P = g.attributes.position,
      N = g.attributes.normal,
      L = g.attributes.gi,
      I = g.index.array,
      { per, least, size, far } = SORTS[grows],
      r = rng(17),
      plots = new Map(),
      [a, b, c] = [V(), V(), V()],
      [p, n, u, v] = [V(), V(), V(), V()];
    let left = 0; // small triangles save up until there is enough for a plant
    for (let t = 0; t < I.length; t += 3) {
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
        const luck = [r(), r(), r(), r()];
        // not through what stands or lies on the ground, not in the water and not on a launch pad
        if (
          grows === 'blades' &&
          (col.depth(p) > 0 ||
            col.ray(u.copy(p).setY(p.y + 0.6), DOWN, 0.588) ||
            pads.some(q => Math.hypot(q.a.x - p.x, q.a.z - p.z) < 1.35 && Math.abs(q.a.y - p.y) < 1))
        )
          continue;
        const id = `${Math.floor(p.x / PLOT)},${Math.floor(p.z / PLOT)}`;
        if (!plots.has(id)) plots.set(id, []);
        plots.get(id).push([p.toArray(), n.toArray(), luck, [mix(L, 0), mix(L, 1), mix(L, 2)], r()]);
      }
    }
    const [pos, uv] = SHAPES[grows](),
      mat = surf.plant(slot, grows);
    for (const list of plots.values()) {
      list.sort((q, w) => q[4] - w[4]); // in no order, so that any share of them is spread evenly
      const G = new THREE.InstancedBufferGeometry(),
        m = list.length,
        root = new Float32Array(m * 3),
        up = new Int8Array(m * 3),
        luck = new Uint8Array(m * 4),
        gi = new Uint8Array(m * 3),
        box = new THREE.Box3();
      list.forEach(([p, n, l, light], i) => {
        root.set(p, i * 3);
        up.set(
          n.map(x => Math.round(x * 127)),
          i * 3
        );
        luck.set(
          l.map(x => x * 255),
          i * 4
        );
        gi.set(
          light.map(x => Math.round(x * 255)),
          i * 3
        );
        box.expandByPoint(V(...p));
      });
      G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      G.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
      G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      G.setAttribute('root', new THREE.InstancedBufferAttribute(root, 3));
      G.setAttribute('up', new THREE.InstancedBufferAttribute(up, 3, true));
      G.setAttribute('luck', new THREE.InstancedBufferAttribute(luck, 4, true));
      G.setAttribute('gi', new THREE.InstancedBufferAttribute(gi, 3, true));
      G.instanceCount = m;
      G.boundingSphere = box.expandByScalar(size).getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(G, mat);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      this.plots.push({ mesh, m, far });
    }
  }
  /** only plots close enough to see, and fewer plants far away, where the shader makes them larger, and on slower machines */
  show(cam, quality = 'high') {
    for (const { mesh, m, far } of this.plots) {
      const s = mesh.geometry.boundingSphere,
        d = Math.max(0, s.center.distanceTo(cam.position) - s.radius);
      mesh.visible = d < far;
      mesh.geometry.instanceCount = Math.ceil((m * SHARE[quality]) / (1 + Math.max(0, d - 6) * THIN));
    }
  }
}
