// The light that reaches a place on a map: from the sky, back from whatever the sun shines on, and from all lamps. bake.mjs works it out
// for every corner of a map, the game itself for the few things that are put there later, so that both look alike. No DOM, it runs in Node.
import * as THREE from 'three';
import { MATS, LIGHTS, skyColor } from './mapkit.js';
import { V } from './util.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5)),
  /** metres after which the light of a lamp no longer counts */
  LAMP = 11;

/** The lamps of a map as points of light: every glowing piece, long ones in steps of about a metre. [place, area each, colour] */
export function* lampsOf(T, visual) {
  const lamps = [];
  for (const m in LIGHTS) {
    const g = visual[m],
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
        if (i % 1000 === 999) yield;
        root[i] = i;
        const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => x.toFixed(3)).join();
        if (at.has(k)) root[i] = find(at.get(k));
        else at.set(k, i);
      }
      const I = g.index.array;
      for (let i = 0; i < I.length; i += 3) for (const j of [1, 2]) root[find(I[i + j])] = find(I[i]);
      yield;
      for (let i = 0; i < P.count; i++) {
        const r = find(i);
        if (!pieces.has(r)) pieces.set(r, box.clone().makeEmpty());
        pieces.get(r).expandByPoint(V().fromBufferAttribute(P, i));
      }
      yield;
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
  return lamps;
}

/**
 * Returns light(p, n, rays): red, green and blue of what arrives at p on a surface that faces n, or null inside of something.
 * T: the theme of the map, sun: where it stands, col: whatever has a `ray` like Collider, lamps: see lampsOf()
 */
export function daylight(T, sun, col, lamps) {
  const p = V(),
    n = V(),
    t = V(),
    b = V(),
    d = V(),
    q = V(),
    toLamp = V(),
    /** direction number k of a dome of `rays` over n */
    around = (k, rays) => {
      const u = (k + 0.5) / rays,
        s = Math.sqrt(u),
        a = k * GOLDEN;
      d.copy(n)
        .multiplyScalar(Math.sqrt(1 - u))
        .addScaledVector(t, s * Math.cos(a))
        .addScaledVector(b, s * Math.sin(a));
    },
    /** whether all of a first look around from p along n meets backs of faces */
    buried = () => {
      for (let k = 0; k < 8; k++) {
        around(k, 8);
        if (!col.ray(p, d, 60)?.back) return false;
      }
      return true;
    };
  return (place, normal, rays) => {
    p.copy(place);
    n.copy(normal).normalize();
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
        const c = skyColor(T, sun, d);
        R += c[0];
        G += c[1];
        B += c[2];
        continue;
      }
      if (h.back) {
        // buried in another block: no need to look any further
        if (++back === 16 && k === 15) return null;
        continue;
      }
      const al = T.albedo[MATS[h.mat]];
      const nl = h.normal.dot(sun);
      let L = 0;
      if (nl > 0) {
        q.copy(h.point).addScaledVector(h.normal, 0.02);
        if (!col.ray(q, sun, 90)) L = nl;
      }
      const amb = 0.16;
      R += al[0] * (L * T.sunCol[0] * 0.8 + amb * 1.0);
      G += al[1] * (L * T.sunCol[1] * 0.8 + amb);
      B += al[2] * (L * T.sunCol[2] * 0.8 + amb * 1.25);
    }
    if (back > rays * 0.35) return null;
    const k = 1 / Math.max(1, rays - back),
      lit = [0, 0, 0];
    let E = 0;
    for (const [c, area, shine] of lamps) {
      const far = toLamp.subVectors(c, p).length(),
        cos = toLamp.dot(n) / far;
      if (far > LAMP || cos <= 0) continue;
      const e = (area * cos) / Math.max(0.4, far * far);
      // the lamp itself is not solid, but the ceiling it hangs on is
      if (e < 0.002 || col.ray(p, toLamp.divideScalar(far), far - 0.08)) continue;
      E += e;
      for (let i = 0; i < 3; i++) lit[i] += e * shine[i];
    }
    return [R * k, G * k, B * k].map((c, i) => c + lit[i] / (1 + E * 0.8));
  };
}
/** how light is stored in a byte: as its root, so that dark places keep their steps */
export const stored = x => Math.sqrt(Math.max(0, x) / 1.6) * 255;
