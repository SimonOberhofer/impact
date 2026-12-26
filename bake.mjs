// node bake.mjs <map id> [rays]   bakes per-vertex sky light, one sun bounce and the light of all lamps into src/maps/<id>.bake.js
import { buildMap, MATS, LIGHTS, themeOf } from './src/mapkit.js';
import { daylight, lampsOf, stored } from './src/daylight.js';
import { Collider } from './src/physics.js';
import { V, finish } from './src/util.js';
import fs from 'fs';
const id = process.argv[2],
  def = (await import(`./src/maps/${id}.js`)).default,
  T = themeOf(def),
  SUN = V(...T.sun).normalize(),
  map = buildMap(def),
  col = new Collider(map.collide),
  N = +process.argv[3] || 64;
let total = 0;
for (const m of MATS) if (map.visual[m]) total += map.visual[m].attributes.position.count;
console.log('verts', total, 'tris', map.collide.attributes.position.count / 3);
const light = daylight(T, SUN, col, finish(lampsOf(T, map.visual)));
const out = new Uint8Array(total * 3);
let o = 0;
const p = V(),
  n = V(),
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
    const c = light(p, n, rays);
    if (c) res.set(c, i * 3);
    else bad[i] = 1;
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
  const last = [120, 0, 0];
  for (let i = 0; i < cnt; i++) {
    if (!bad[i]) {
      const [R, G, B] = [0, 1, 2].map(c => stored(res[i * 3 + c]));
      last[0] = Math.min(127, Math.round(G / 2)) * 2;
      last[1] = Math.round((R - G) / 4) * 4;
      last[2] = Math.round((B - G) / 4) * 4;
    }
    for (const d of [last[1], 0, last[2]]) out[o++] = Math.min(255, Math.max(0, last[0] + d));
  }
  console.log(m, cnt, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
fs.writeFileSync(`src/maps/${id}.bake.js`, `export default ${JSON.stringify(Buffer.from(out).toString('base64'))};\n`);
