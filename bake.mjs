// node bake.mjs <map id> [rays]   bakes per-vertex sky light, one sun bounce and the light of all lamps into src/maps/<id>.bake.js
import { buildMap, MATS, LIGHTS, themeOf, skyColor } from './src/mapkit.js';
import { Collider } from './src/physics.js';
import * as THREE from 'three';
import { V } from './src/util.js';
import fs from 'fs';
const id = process.argv[2],
  def = (await import(`./src/maps/${id}.js`)).default,
  T = themeOf(def),
  SUN = V(...T.sun).normalize(),
  SUN_COL = T.sunCol,
  map = buildMap(def),
  col = new Collider(map.collide),
  N = +process.argv[3] || 64,
  GA = Math.PI * (3 - Math.sqrt(5));
let total = 0;
for (const m of MATS) if (map.visual[m]) total += map.visual[m].attributes.position.count;
console.log('verts', total, 'tris', map.collide.attributes.position.count / 3);
/** lamps as points of light: every glowing piece, long ones in steps of about a metre. [place, area each, colour] */
const lamps = [];
for (const m in LIGHTS) {
  const g = map.visual[m],
    // a third of the colour is taken out: what a coloured lamp lights up still keeps its own colour
    rgb = T[LIGHTS[m]],
    grey = (rgb[0] + rgb[1] + rgb[2]) / 3,
    shine = rgb.map(c => (c + (grey - c) * 0.35) * T.lamps),
    box = new THREE.Box3(),
    size = V(),
    root = [],
    find = i => (root[i] === i ? i : (root[i] = find(root[i]))),
    pieces = new Map();
  if (g) {
    const P = g.attributes.position,
      at = new Map();
    for (let i = 0; i < P.count; i++) {
      root[i] = i;
      const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => x.toFixed(3)).join();
      if (at.has(k)) root[i] = find(at.get(k));
      else at.set(k, i);
    }
    const I = g.index.array;
    for (let i = 0; i < I.length; i += 3) for (const j of [1, 2]) root[find(I[i + j])] = find(I[i]);
    for (let i = 0; i < P.count; i++) {
      const r = find(i);
      if (!pieces.has(r)) pieces.set(r, box.clone().makeEmpty());
      pieces.get(r).expandByPoint(V().fromBufferAttribute(P, i));
    }
  }
  for (const b of pieces.values()) {
    b.getSize(size);
    const s = [size.x, size.y, size.z],
      k = s.indexOf(Math.max(...s)),
      n = Math.max(1, Math.round(s[k])),
      area = (s[0] * s[1] + s[1] * s[2] + s[0] * s[2]) / 1.5 / n;
    for (let i = 0; i < n; i++) {
      const c = b.getCenter(V());
      c.setComponent(k, b.min.getComponent(k) + (s[k] * (i + 0.5)) / n);
      lamps.push([c, area, shine]);
    }
  }
}
const toLamp = V();
const out = new Uint8Array(total * 3);
let o = 0;
/** whether most of the first look around from p along n meets backs of faces */
const buried = () => {
  let back = 0;
  for (let k = 0; k < 8; k++) {
    around(k, 8);
    if (col.ray(p, d, 60)?.back) back++;
  }
  return back === 8;
};
/** direction number k of a dome of `rays` over n */
const around = (k, rays) => {
  const u = (k + 0.5) / rays,
    s = Math.sqrt(u),
    a = k * GA;
  d.copy(n)
    .multiplyScalar(Math.sqrt(1 - u))
    .addScaledVector(t, s * Math.cos(a))
    .addScaledVector(b, s * Math.sin(a));
};
const p = V(),
  n = V(),
  t = V(),
  b = V(),
  d = V(),
  q = V(),
  t0 = Date.now();
for (const m of MATS) {
  const g = map.visual[m];
  if (!g) continue;
  const P = g.attributes.position,
    Nn = g.attributes.normal,
    cnt = P.count,
    res = new Float32Array(cnt * 3),
    bad = new Uint8Array(cnt),
    cache = new Map();
  if (LIGHTS[m]) {
    o += cnt * 3;
    continue;
  }
  const rays = m === 'rock' ? (N / 3) | 0 : N;
  for (let i = 0; i < cnt; i++) {
    p.fromBufferAttribute(P, i);
    n.fromBufferAttribute(Nn, i).normalize();
    const key = [p.x, p.y, p.z, n.x, n.y, n.z].map(x => Math.round(x * 100)).join();
    if (cache.has(key)) {
      const j = cache.get(key);
      res.copyWithin(i * 3, j * 3, j * 3 + 3);
      bad[i] = bad[j];
      continue;
    }
    cache.set(key, i);
    t.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0)
      .cross(n)
      .normalize();
    b.crossVectors(n, t);
    // a little out of the surface, and further if that is still inside something solid: boards and glass sink into the plain block that stands for them
    p.addScaledVector(n, 0.03);
    if (buried()) p.addScaledVector(n, 0.05);
    let R = 0,
      G = 0,
      B = 0,
      back = 0;
    for (let k = 0; k < rays; k++) {
      around(k, rays);
      const h = col.ray(p, d, 60);
      if (!h) {
        const c = skyColor(T, SUN, d);
        R += c[0];
        G += c[1];
        B += c[2];
        continue;
      }
      if (h.back) {
        // buried in another block: no need to look any further
        if (++back === 16 && k === 15) {
          bad[i] = 1;
          break;
        }
        continue;
      }
      const al = T.albedo[MATS[h.mat]];
      const nl = h.normal.dot(SUN);
      let L = 0;
      if (nl > 0) {
        q.copy(h.point).addScaledVector(h.normal, 0.02);
        if (!col.ray(q, SUN, 90)) L = nl;
      }
      const amb = 0.16;
      R += al[0] * (L * SUN_COL[0] * 0.8 + amb * 1.0);
      G += al[1] * (L * SUN_COL[1] * 0.8 + amb);
      B += al[2] * (L * SUN_COL[2] * 0.8 + amb * 1.25);
    }
    if (back > rays * 0.35) bad[i] = 1;
    const k = 1 / Math.max(1, rays - back);
    res[i * 3] = R * k;
    res[i * 3 + 1] = G * k;
    res[i * 3 + 2] = B * k;
    if (bad[i]) continue;
    let E = 0;
    const lit = [0, 0, 0];
    for (const [c, area, shine] of lamps) {
      const far = toLamp.subVectors(c, p).length(),
        cos = toLamp.dot(n) / far;
      if (far > 11 || cos <= 0) continue;
      const e = (area * cos) / Math.max(0.4, far * far);
      // the lamp itself is not solid, but the ceiling it hangs on is
      if (e < 0.002 || col.ray(p, toLamp.divideScalar(far), far - 0.08)) continue;
      E += e;
      for (let k = 0; k < 3; k++) lit[k] += e * shine[k];
    }
    for (let k = 0; k < 3; k++) res[i * 3 + k] += lit[k] / (1 + E * 0.8);
  }
  const I = g.index.array; // fill vertices that sit inside other blocks from their neighbours
  for (let it = 0; it < 12; it++) {
    const acc = new Map();
    for (let i = 0; i < I.length; i += 3)
      for (let a = 0; a < 3; a++) {
        const v = I[i + a];
        if (!bad[v]) continue;
        for (let c = 1; c < 3; c++) {
          const w = I[i + ((a + c) % 3)];
          if (bad[w]) continue;
          const e = acc.get(v) || [0, 0, 0, 0];
          e[0] += res[w * 3];
          e[1] += res[w * 3 + 1];
          e[2] += res[w * 3 + 2];
          e[3]++;
          acc.set(v, e);
        }
      }
    if (!acc.size) break;
    for (const [v, e] of acc) {
      for (let c = 0; c < 3; c++) res[v * 3 + c] = (e[c] / e[3]) * 0.85;
      bad[v] = 0;
    }
  }
  // steps of 2 for brightness and 4 for colour cannot be seen, but they halve the size. Buried vertices repeat the one before.
  const last = [120, 0, 0],
    code = x => Math.sqrt(Math.max(0, x) / 1.6) * 255;
  for (let i = 0; i < cnt; i++) {
    if (!bad[i]) {
      const [R, G, B] = [0, 1, 2].map(c => code(res[i * 3 + c]));
      last[0] = Math.min(127, Math.round(G / 2)) * 2;
      last[1] = Math.round((R - G) / 4) * 4;
      last[2] = Math.round((B - G) / 4) * 4;
    }
    for (const d of [last[1], 0, last[2]]) out[o++] = Math.min(255, Math.max(0, last[0] + d));
  }
  console.log(m, cnt, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
fs.writeFileSync(`src/maps/${id}.bake.js`, `export default ${JSON.stringify(Buffer.from(out).toString('base64'))};\n`);
