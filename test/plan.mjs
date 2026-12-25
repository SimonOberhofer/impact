// node test/plan.mjs <map id> [height ...]   floor plan seen from above, cut at each height (2.2), to /tmp/plan_<id>_<n>.png. Black: cut through. Grid 2 m, x to the right, z down, the numbers are metres
import fs from 'fs';
import zlib from 'zlib';
import { buildMap, MATS, themeOf } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { V } from '../src/util.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const id = process.argv[2] || 'library',
  cuts = process.argv.slice(3).map(Number),
  def = (await import(`../src/maps/${id}.js`)).default,
  map = buildMap(def),
  T = themeOf(def),
  PX = 16; // pixels per metre
if (!cuts.length) cuts.push(2.2);
const seen = MATS.flatMap((m, k) => {
    const g = map.visual[m]?.toNonIndexed();
    if (!g || m === 'water') return [];
    g.setAttribute('mat', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1));
    g.deleteAttribute('normal');
    return [g];
  }),
  col = new Collider(mergeGeometries(seen, false)),
  { x: X, z: Z } = { x: map.bounds.x + 1.5, z: map.bounds.z + 1.5 },
  W = Math.round(X * 2 * PX),
  H = Math.round(Z * 2 * PX),
  down = V(0, -1, 0);
const FONT = {
  0: '111101101101111',
  1: '010110010010111',
  2: '111001111100111',
  3: '111001111001111',
  4: '101101111001001',
  5: '111100111001111',
  6: '111100111101111',
  7: '111001001001001',
  8: '111101111101111',
  9: '111101111001111',
  '-': '000000111000000'
};
const crc = b => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
    return ~c >>> 0;
  },
  chunk = (type, data) => {
    const b = Buffer.concat([Buffer.from(type), data]),
      [n, e] = [Buffer.alloc(4), Buffer.alloc(4)];
    n.writeUInt32BE(data.length);
    e.writeUInt32BE(crc(b));
    return Buffer.concat([n, b, e]);
  };
for (const [n, cut] of cuts.entries()) {
  const img = Buffer.alloc(W * H * 3),
    high = new Float32Array(W * H),
    set = (x, y, c) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      for (let k = 0; k < 3; k++) img[(y * W + x) * 3 + k] = c[k];
    };
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const h = col.ray(V((i + 0.5) / PX - X, cut, (j + 0.5) / PX - Z), down, 40),
        at = j * W + i;
      high[at] = !h ? -99 : h.back ? 99 : h.point.y;
      if (!h || h.back) continue;
      const c = T.pal[MATS[h.mat]]?.[0] ?? [1, 0.9, 0.4],
        low = Math.min(1, Math.max(0, (cut - h.point.y) / 2.4)); // what is higher is brighter
      set(
        i,
        j,
        c.map(v => Math.min(255, 255 * Math.pow(Math.min(1, v), 0.6) * (1 - 0.45 * low)))
      );
    }
  for (let j = 1; j < H; j++)
    for (let i = 1; i < W; i++) {
      const at = j * W + i;
      if (Math.abs(high[at] - high[at - 1]) > 0.25 || Math.abs(high[at] - high[at - W]) > 0.25) set(i, j, [0, 0, 0]);
    }
  const px = (x, z) => [Math.round((x + X) * PX), Math.round((z + Z) * PX)],
    text = (s, x, y, c) => {
      for (const [k, ch] of [...s].entries())
        for (let i = 0; i < 15; i++)
          if (FONT[ch]?.[i] === '1') for (let a = 0; a < 4; a++) set(x + k * 8 + (i % 3) * 2 + (a & 1), y + ((i / 3) | 0) * 2 + (a >> 1), c);
    };
  const mix = (x, y, c, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const q = (y * W + x) * 3;
    for (let k = 0; k < 3; k++) img[q + k] = img[q + k] * (1 - a) + c[k] * a;
  };
  for (let v = -Math.floor(X / 2) * 2; v <= X; v += 2) {
    const [x] = px(v, 0);
    for (let y = 0; y < H; y++) mix(x, y, [255, 255, 255], v % 10 ? 0.16 : 0.45);
    if (v % 4 === 0) text(String(v), x + 2, 2, [255, 255, 0]);
  }
  for (let v = -Math.floor(Z / 2) * 2; v <= Z; v += 2) {
    const [, y] = px(0, v);
    for (let x = 0; x < W; x++) mix(x, y, [255, 255, 255], v % 10 ? 0.16 : 0.45);
    if (v % 4 === 0) text(String(v), 2, y + 2, [255, 255, 0]);
  }
  // what the match needs: spawns white, ammo green, zones and the heavy weapon red, launch pads cyan
  const mark = (p, c, r) => {
    if (p.y > cut || p.y < cut - 3.2) return;
    const [x, y] = px(p.x, p.z);
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) <= r) set(x + a, y + b, c);
  };
  for (const s of map.spawns) mark(s.p, [255, 255, 255], 4);
  for (const p of map.ammo) mark(p, [0, 255, 60], 5);
  for (const p of map.zones) mark(p, [255, 0, 0], 7);
  if (map.heavy) mark(map.heavy, [255, 0, 200], 4);
  for (const p of map.pads) for (const q of [p.a, p.b]) mark(q, [0, 230, 255], 8);
  const head = Buffer.alloc(13),
    rows = Buffer.alloc((W * 3 + 1) * H);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  for (let j = 0; j < H; j++) img.copy(rows, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
  fs.writeFileSync(
    `/tmp/plan_${id}_${n}.png`,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head),
      chunk('IDAT', zlib.deflateSync(rows)),
      chunk('IEND', Buffer.alloc(0))
    ])
  );
}
