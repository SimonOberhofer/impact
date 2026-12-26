// What the best three stand on: three plinths of what their map is built of, lit by daylight.js like every wall around them. They are worked
// out together with the map, because rays into every direction take a while, and podium.js only puts them there.
import * as THREE from 'three';
import { Flora } from './flora.js';
import { daylight, lampsOf, stored } from './daylight.js';
import { makeKit } from './mapkit.js';
import { WINNERS } from './spot.js';
import { MATERIALS, MATS } from './theme.js';
import { V, clamp, rng } from './util.js';
import { boxUv } from './world.js';

/** how high they are, first to third, and how wide and deep */
export const HEIGHTS = [0.5, 0.3, 0.16],
  SIZE = [1.12, 0.92];
const DOWN = V(0, -1, 0),
  /** the slab on top: how thick, and how far it sticks out */
  SLAB = 0.07,
  LIP = 0.025,
  /** the foot: how far up it goes, how far out, and how deep everything goes into the ground, which is not quite level everywhere */
  FOOT = 0.05,
  TOE = 0.05,
  DEEP = 0.2,
  /** the line in the colour of the player, around the middle of the slab */
  LINE = 0.016,
  /** rays for every corner */
  RAYS = 24,
  /** fallen leaves around them, where some drift through the air */
  LEAVES = 70;

/** where a ray meets a box that lies along the axes, or null */
function into(o, d, { min, max }) {
  let near = 0,
    far = Infinity,
    axis = -1;
  for (const [i, k] of ['x', 'y', 'z'].entries()) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < min[k] || o[k] > max[k]) return null;
      continue;
    }
    const a = (min[k] - o[k]) / d[k],
      b = (max[k] - o[k]) / d[k];
    if (Math.min(a, b) > near) [near, axis] = [Math.min(a, b), i];
    far = Math.min(far, Math.max(a, b));
  }
  return axis < 0 || near >= far ? null : { near, axis };
}

/** loose snow or sand, blown against a box of this size: rises irregularly towards it and runs out on the ground */
function heap(w, d, high, luck) {
  const pos = [],
    idx = [],
    // around the box, more of them at the corners
    round = [];
  for (const [x, z, X, Z] of [
    [-w, d, w, d],
    [w, d, w, -d],
    [w, -d, -w, -d],
    [-w, -d, -w, d]
  ])
    for (let i = 0; i < 7; i++) round.push([(x + ((X - x) * i) / 7) / 2, (z + ((Z - z) * i) / 7) / 2]);
  const n = round.length,
    way = round.map((_, i) => 0.55 + 0.45 * Math.sin(i * 0.9 + luck * 7) * Math.cos(i * 0.37 + luck * 3));
  round.forEach(([x, z], i) => {
    const out = V(
        Math.abs(x) > w / 2 - 0.01 ? Math.sign(x) : (x / w) * 0.5,
        0,
        Math.abs(z) > d / 2 - 0.01 ? Math.sign(z) : (z / d) * 0.5
      ).normalize(),
      h = high * way[i],
      far = 0.1 + 2.2 * h;
    for (const [t, y] of [
      [-0.04, 1],
      [0.18, 0.86],
      [0.45, 0.42],
      [0.75, 0.12],
      [1, -0.12]
    ])
      pos.push(x + out.x * far * t, h * y, z + out.z * far * t);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [i * 5 + k, ((i + 1) % n) * 5 + k];
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Builds them for a place of spot.js and leaves them there as `stand`: { parts: [slot, geometry], lines: geometries, first to third, solids: their
 * boxes in the space of `at`, leaves: what Flora made }. world: what World.parts() returns
 */
export function* plinths({ def, theme, sun, map, col }, spot) {
  if (!spot) return;
  const { feet, f, r } = spot,
    { body, top } = { body: 'stone', top: 'dark', ...def.steps },
    at = new THREE.Matrix4().makeBasis(r, V(0, 1, 0), f).setPosition(feet),
    home = at.clone().invert(),
    kit = makeKit(),
    [w, d] = SIZE,
    solids = [],
    lines = [],
    ground = MATS[col.ray(V(feet.x, feet.y + 0.3, feet.z), DOWN, 1)?.mat],
    { heaps } = MATERIALS[theme.tex[ground]] || {},
    look = { sym: false, solid: false, seg: 0.6 };
  for (const [i, [x, back]] of WINNERS.places.entries()) {
    const h = HEIGHTS[i],
      box = (y0, y1, out, slot, b, k = kit) => k.box(x, y0, -back, w + 2 * out, y1 - y0, d + 2 * out, slot, { ...look, b });
    box(-DEEP, FOOT, TOE, body, 0.018);
    box(FOOT - 0.01, h - SLAB + 0.01, 0, body, 0.012);
    box(h - SLAB, h, LIP, top, 0.012);
    const line = makeKit();
    box(h - (SLAB + LINE) / 2, h - (SLAB - LINE) / 2, LIP + 0.002, 'accent', 0.002, line);
    lines.push((yield* line.assemble()).visual.accent);
    if (heaps) kit.add(heap(w + 2 * TOE, d + 2 * TOE, heaps, i + 1).translate(x, 0, -back), ground, look);
    solids.push(new THREE.Box3(V(x - w / 2 - LIP, -DEEP, -back - d / 2 - LIP), V(x + w / 2 + LIP, h, -back + d / 2 + LIP)));
  }
  const { visual } = yield* kit.assemble(),
    parts = Object.entries(visual),
    o = V(),
    v = V(),
    // the map, and the plinths themselves, which stand in each other's light
    all = {
      ray(p, dir, max) {
        let h = col.ray(p, dir, max);
        o.copy(p).applyMatrix4(home);
        v.copy(dir).transformDirection(home);
        for (const b of solids) {
          const s = into(o, v, b);
          if (!s || s.near > (h?.dist ?? max)) continue;
          const n = V()
            .setComponent(s.axis, -Math.sign(v.getComponent(s.axis)))
            .transformDirection(at);
          h = { dist: s.near, point: p.clone().addScaledVector(dir, s.near), normal: n, back: false, mat: MATS.indexOf(body) };
        }
        return h;
      }
    },
    light = daylight(theme, sun, all, yield* lampsOf(theme, map.visual)),
    known = new Map(),
    [p, n] = [V(), V()];
  for (const g of [...parts.map(q => q[1]), ...lines]) {
    boxUv(g); // before it is turned: the pattern lies along the edges
    g.applyMatrix4(at);
    const P = g.attributes.position,
      N = g.attributes.normal,
      gi = new Uint8Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      n.fromBufferAttribute(N, i);
      if (p.y < feet.y + 0.02) p.y = feet.y + 0.02; // what is in the ground looks like where it goes in
      const key = [p.x, p.y, p.z, n.x, n.y, n.z].map(c => Math.round(c * 50)).join();
      if (!known.has(key)) {
        known.set(
          key,
          (light(p, n, RAYS) || [0, 0, 0]).map(c => clamp(stored(c), 0, 255))
        );
        yield;
      }
      gi.set(known.get(key), i * 3);
    }
    g.setAttribute('gi', new THREE.BufferAttribute(gi, 3, true));
  }
  spot.stand = { at, home, parts, lines, solids, leaves: yield* litter(theme, spot, col, light) };
}
/** the leaves or petals of the map, caught at the foot of the plinths */
function* litter(theme, { feet, f, r }, col, light) {
  if (MATERIALS[theme.tex.leaf].grows !== 'leaves' || !theme.drift?.some(([kind]) => kind === 'leaf' || kind === 'petal')) return [];
  const flora = new Flora(),
    luck = rng(5),
    list = [];
  for (let i = 0; i < LEAVES; i++) {
    const [x, back] = WINNERS.places[i % 3],
      // most of them close by, all around
      out = TOE + 0.02 + 0.45 * luck() ** 2.2,
      a = luck() * 4,
      s = (a % 1) - 0.5,
      [w, d] = SIZE.map(q => q / 2 + out),
      [px, pz] = [
        [2 * s * w, d],
        [w, 2 * s * d],
        [2 * s * w, -d],
        [-w, 2 * s * d]
      ][Math.floor(a)],
      from = feet
        .clone()
        .addScaledVector(r, x + px)
        .addScaledVector(f, pz - back),
      // on what one sees, which may lie a little higher than what one stands on
      hit = col.skin?.ray(from.setY(from.y + 0.15), DOWN, 0.3);
    if (!hit || WINNERS.places.some(([X, B]) => Math.abs(x + px - X) < SIZE[0] / 2 + TOE && Math.abs(pz - back + B) < SIZE[1] / 2 + TOE)) continue;
    list.push({
      p: hit.point.toArray(),
      n: hit.normal.toArray(),
      luck: [luck(), luck(), luck(), luck()],
      light: (light(hit.point, hit.normal, RAYS) || [0, 0, 0]).map(c => clamp(stored(c) / 255, 0, 1)),
      order: luck()
    });
    yield;
  }
  yield* flora.plant('leaf', 'fallen', list);
  return flora.plots;
}
