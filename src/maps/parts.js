// Building blocks shared by the maps. Everything is made from the kit, so light bake and collision work as usual.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rng } from '../util.js';
export const parts = kit => {
  const { box, cyl, glow, add, xf } = kit,
    deco = { solid: false };
  /** waist-high cover with a metal cap, h is the total height */
  const cover = (x, z, w, d, h = 1.15, y = 0, o = {}) => {
    box(x, y, z, w, h - 0.1, d, o.mat || 'stone', { b: 0.07, seg: 0.6, ...o });
    box(x, y + h - 0.12, z, w + 0.1, 0.12, d + 0.1, o.cap || 'copper', { b: 0.03, seg: 0.8, ...o });
  };
  /** square pillar with foot and head */
  const pillar = (x, z, y, h, w = 0.9, o = {}) => {
    box(x, y, z, w, h, w, o.mat || 'stone', { b: 0.09, seg: 0.7, ...o });
    box(x, y, z, w + 0.35, 0.3, w + 0.35, 'dark', { b: 0.05, seg: 1, ...o, ...deco });
    box(x, y + h - 0.34, z, w + 0.3, 0.26, w + 0.3, 'copper', { b: 0.05, seg: 1, ...o, ...deco });
  };
  /** straight wall along x or z with openings: doors = [[from, to, height]] in world coordinates of the running axis */
  const wall = (axis, at, a, b, y, h, t, doors = [], o = {}) => {
    const seg = (p, q, y0, hh) => {
      if (q - p < 0.02 || hh < 0.02) return;
      const c = (p + q) / 2,
        L = q - p;
      axis === 'x'
        ? box(c, y0, at, L, hh, t, o.mat || 'stone', { b: 0.05, seg: 0.8, ...o })
        : box(at, y0, c, t, hh, L, o.mat || 'stone', { b: 0.05, seg: 0.8, ...o });
    };
    let p = a;
    for (const [d0, d1, dh] of [...doors].sort((m, n) => m[0] - n[0])) {
      seg(p, d0, y, h);
      seg(d0, d1, y + dh, h - dh);
      for (const e of [d0 - 0.11, d1 + 0.11])
        axis === 'x'
          ? box(e, y, at, 0.22, dh + 0.12, t + 0.14, 'copper', { b: 0.03, seg: 1, ...o, ...deco })
          : box(at, y, e, t + 0.14, dh + 0.12, 0.22, 'copper', { b: 0.03, seg: 1, ...o, ...deco });
      const c = (d0 + d1) / 2,
        L = d1 - d0 + 0.44;
      axis === 'x'
        ? box(c, y + dh - 0.02, at, L, 0.22, t + 0.18, 'copper', { b: 0.03, seg: 1, ...o, ...deco })
        : box(at, y + dh - 0.02, c, t + 0.18, 0.22, L, 'copper', { b: 0.03, seg: 1, ...o, ...deco });
      p = d1;
    }
    seg(p, b, y, h);
  };
  /** half ring on two posts, scenery with collision */
  const arch = (x, z, r, ry, y = 0, post = 5.5, th = 0.42, o = {}) => {
    const g = new THREE.TorusGeometry(r, th, 6, 22, Math.PI);
    g.scale(1, 1, 1.4);
    add(xf(g, x, y + post, z, ry), o.mat || 'stone', o);
    for (const s of [-1, 1])
      box(x + Math.cos(ry) * r * s, y, z - Math.sin(ry) * r * s, th * 2.3, post + 0.1, th * 2.9, o.mat || 'stone', { b: 0.1, ...o, ry });
    const k = new THREE.TorusGeometry(r - th - 0.05, 0.05, 5, 30, Math.PI);
    add(xf(k, x, y + post, z, ry), 'glow', { ...o, ...deco });
  };
  const dome = (x, y, z, r, mat = 'copper', o = {}) => {
    const g = new THREE.SphereGeometry(r, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2);
    g.deleteAttribute('uv');
    add(xf(g, x, y, z), mat, o);
    cyl(x, y + r - 0.1, z, 0.09, 0.03, r * 0.55, 12, 'trim', { ...o, ...deco });
  };
  /** irregular floating rock with a flat top */
  const rk = rng(11);
  const rock = (x, y, z, sx, sy, sz, solid = false, top = 0.25) => {
    let g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position,
      o = [rk() * 9, rk() * 9, rk() * 9];
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i),
        n =
          Math.sin(v.x * 5 + o[0]) * Math.sin(v.y * 4 + o[1]) * Math.sin(v.z * 5 + o[2]) * 0.24 +
          Math.sin(v.x * 11 + o[1]) * Math.sin(v.z * 12 + o[0]) * 0.1,
        low = v.y < 0 ? 1 + 0.45 * v.y : 1;
      v.multiplyScalar(1 + n);
      if (v.y > top) v.y = top;
      p.setXYZ(i, x + v.x * sx * low, y + v.y * sy, z + v.z * sz * low);
    }
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g);
    g.computeVertexNormals();
    add(g, 'rock', { sym: false, solid });
  };
  return { cover, pillar, wall, arch, dome, rock };
};
/** [x, y, z, yaw, team] -> spawn entries; mirrored copies go to the other team */
export const spawns = (list, mirror) =>
  (mirror ? list.flatMap(s => [s, [-s[0], s[1], -s[2], s[3] + Math.PI, 1 - (s[4] ?? 0)]]) : list).map(s => ({
    p: V(s[0], s[1] + 0.05, s[2]),
    yaw: s[3],
    team: s[4] ?? 0
  }));
/** yaw that looks from x/z towards tx/tz (yaw 0 looks down -z) */
export const face = (x, z, tx = 0, tz = 0) => Math.atan2(-(tx - x), -(tz - z));
