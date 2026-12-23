// Soft shadows where pieces of a soldier touch, worked out once in the fitting pose and kept in the colour of the corners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { smooth } from '../util.js';

const REACH = 0.11;
/** set: all geometries; rays: how many directions are tried from every corner */
export function occlude(set, rays) {
  const all = mergeGeometries(set.map(g => new THREE.BufferGeometry().setAttribute('position', g.attributes.position.clone()))),
    bvh = new MeshBVH(all),
    ray = new THREE.Ray(),
    n = new THREE.Vector3(),
    u = new THREE.Vector3(),
    v = new THREE.Vector3(),
    dirs = Array.from({ length: rays }, (_, i) => {
      const r = Math.sqrt((i + 0.5) / rays),
        a = i * 2.39996;
      return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
    }),
    known = new Map();
  for (const g of set) {
    const P = g.attributes.position,
      N = g.attributes.normal,
      C = g.attributes.color,
      W = g.attributes.skinWeight;
    for (let i = 0; i < P.count; i++) {
      n.fromBufferAttribute(N, i);
      const key = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x * 200)) + '|' + n.toArray().map(x => Math.round(x * 4));
      let k = known.get(key);
      if (k === undefined) {
        u.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0)
          .cross(n)
          .normalize();
        v.crossVectors(n, u);
        let sum = 0;
        for (const [x, y, z] of dirs) {
          ray.origin.fromBufferAttribute(P, i).addScaledVector(n, 0.0015);
          ray.direction.set(0, 0, 0).addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, z);
          const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, REACH);
          if (h) sum += 1 - (h.distance / REACH) ** 2;
        }
        k = Math.pow(1 - sum / rays, 1.25) * 0.88 + 0.12;
        known.set(key, k);
      }
      // where cloth bends, what lies on it now will not lie there later: only a light shadow
      k = Math.max(k, 0.6 * smooth(4 * W.getX(i) * W.getY(i)));
      C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k);
    }
  }
}
