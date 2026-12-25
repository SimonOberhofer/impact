import { V, angDiff, dirFrom, finish } from './util.js';
/** Walkable grid sampled from the level, with jump, drop and launch-pad links. */
export class Nav {
  constructor(col, map) {
    finish(this.explore(col, map));
  }
  /** the same bit by bit */
  static *parts(col, map) {
    const nav = Object.create(Nav.prototype);
    yield* nav.explore(col, map);
    return nav;
  }
  *explore(col, map) {
    this.col = col;
    const X = map.bounds.x,
      Z = map.bounds.z,
      dn = V(0, -1, 0),
      up = V(0, 1, 0);
    this.N = [];
    this.cells = new Map();
    this.looks = new Map(); // see outlook()
    const key = (this.key = (i, j) => i * 1000 + j);
    for (let i = -X; i <= X; i++)
      for (let j = -Z; j <= Z; j++) {
        if (!(j % 8)) yield;
        let y = 9;
        const L = [];
        for (let k = 0; k < 10; k++) {
          const h = col.ray(V(i, y, j), dn, y + 0.1 - map.low);
          if (!h) break;
          const p = h.point;
          if (h.normal.y > 0.75 && p.y > map.low && !h.back) {
            const c = col.ray(V(i, p.y + 0.1, j), up, 1.8);
            if (!c) {
              let clear = true;
              for (const [a, b] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1]
              ])
                if (col.ray(V(i, p.y + 0.8, j), V(a, 0, b), 0.42)) clear = false;
              if (clear) {
                const n = { id: this.N.length, x: i, y: p.y, z: j, e: [], c: 0 };
                this.N.push(n);
                L.push(n);
              }
            }
          }
          y = p.y - 0.2;
          if (y < map.low) break;
        }
        if (L.length) this.cells.set(key(i, j), L);
      }
    for (const n of this.N) {
      if (!(n.id % 8)) yield;
      let miss = 0;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          if (!a && !b) continue;
          const L = this.cells.get(key(n.x + a, n.z + b));
          let any = false;
          for (const m of L || []) {
            const d = m.y - n.y,
              h = Math.hypot(a, b);
            if (Math.abs(d) < 0.75 * h) {
              any = true;
              if (this.clear(n, m, 0.75)) n.e.push([m, h, 0]);
            } else if (d < 0 && d > -5.2) {
              if (!L.some(q => Math.abs(q.y - n.y) < 0.75) && this.clear(n, m, 0.9, true)) n.e.push([m, h + 1.5, 1]);
            } else if (d > 0 && d < 2.5) {
              if (this.clearUp(n, m)) n.e.push([m, h + 2 + d * 1.5, 2]);
            }
          }
          if (!any) miss++;
        }
      n.c = miss * 0.35;
    }
    for (const p of map.pads) {
      const a = this.near(p.a),
        b = this.near(p.b);
      if (a && b) a.e.push([b, 6, 3]);
    }
    // one-metre gaps next to walls can hide low covers: allow hops over them
    for (const n of this.N) {
      if (!(n.id % 64)) yield;
      for (const [a, b] of [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
        [3, 0],
        [-3, 0],
        [0, 3],
        [0, -3]
      ]) {
        if (this.cells.has(key(n.x + Math.sign(a), n.z + Math.sign(b)))) continue;
        for (const m of this.cells.get(key(n.x + a, n.z + b)) || [])
          if (Math.abs(m.y - n.y) < 0.8 && this.clear(n, m, 1.7)) n.e.push([m, 5 + Math.abs(a + b), 2]);
      }
    }
    // keep the largest connected region only
    const seen = new Uint8Array(this.N.length),
      root = this.near(map.center);
    const st = [root];
    seen[root.id] = 1;
    while (st.length)
      for (const [m] of st.pop().e)
        if (!seen[m.id]) {
          seen[m.id] = 1;
          st.push(m);
        }
    this.ok = seen;
    this.good = this.N.filter(n => seen[n.id] && n.c < 0.4);
  }
  clear(a, b, h, drop) {
    const y = Math.max(a.y, b.y);
    return (
      this.col.los(V(a.x, a.y + h, a.z), V(b.x, (drop ? a.y : b.y) + h, b.z)) &&
      this.col.los(V(a.x, y + 1.6, a.z), V(b.x, y + 1.6, b.z)) &&
      // a drop must fall free: without this check links lead through the ground into solid blocks
      (drop ? this.col.los(V(b.x, a.y + h, b.z), V(b.x, b.y + 0.2, b.z)) : this.col.los(V(a.x, a.y + 0.45, a.z), V(b.x, b.y + 0.45, b.z)))
    );
  }
  clearUp(a, b) {
    return this.col.los(V(a.x, a.y + 1, a.z), V(a.x, b.y + 1.5, a.z)) && this.col.los(V(a.x, b.y + 1.2, a.z), V(b.x, b.y + 1.2, b.z));
  }
  /**
   * Where to look from a spawn point: to where most of the ground is that people can walk on. Counting open space instead led
   * the eye over the edge of the map, into the sky or the jungle. `yaw` is the way the map suggests, it decides between equals.
   */
  outlook(s) {
    return this.looks.get(s) ?? finish(this.looking(s));
  }
  /** the same bit by bit */
  *looking(s) {
    const eye = V(s.p.x, s.p.y + 1.64, s.p.z),
      seen = [],
      ways = Array.from({ length: 32 }, (_, i) => (s.yaw ?? 0) + (i * Math.PI) / 16);
    let rays = 0;
    for (const n of this.good) {
      const d = Math.hypot(n.x - eye.x, n.z - eye.z);
      if ((n.x + n.z) % 2 || d < 3 || d > 32 || (!(++rays % 8) && (yield), !this.col.los(eye, V(n.x, n.y + 1.2, n.z)))) continue;
      seen.push([Math.atan2(eye.x - n.x, eye.z - n.z), Math.min(d, 14)]);
    }
    // the picture from there, in steps of the 32 ways: how many of a few rays across the middle of the screen end on the map
    const solid = ways.map(a => [-0.25, -0.12, -0.04].reduce((k, b) => k + !!this.col.ray(eye, dirFrom(a, b), 45), 0) / 3),
      ground = ways.map(a => seen.reduce((sum, [b, w]) => sum + w * Math.max(0, Math.cos(2 * Math.min(0.8, Math.abs(angDiff(a, b))))), 0)),
      most = Math.max(...ground, 1),
      full = i => [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((k, o) => k + solid[(i + o + 32) % 32], 0) / 9,
      room = a => Math.min(...[-0.2, 0, 0.2].map(o => this.col.ray(eye, dirFrom(a + o, 0), 10)?.dist ?? 10)) / 10,
      worth = ways.map((a, i) => ground[i] / most + 1.5 * full(i) + room(a) + (s.yaw === undefined ? 0 : 0.12 * Math.cos(a - s.yaw))),
      best = ways[worth.indexOf(Math.max(...worth))];
    if (s.yaw !== undefined) this.looks.set(s, best); // one of the map, it will be asked for again
    return best;
  }
  near(p) {
    let best = null,
      bd = 1e9;
    const x = Math.round(p.x),
      z = Math.round(p.z);
    // ring by ring, until nothing farther out can be nearer: right above there may be a roof while the floor is a step away
    for (let r = 0; r < 5 && bd > (r - 0.5) ** 2; r++)
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          for (const n of this.cells.get(this.key(x + i, z + j)) || []) {
            if (this.ok && !this.ok[n.id]) continue;
            const dy = p.y - n.y,
              d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + (dy < -0.6 ? dy * dy * 9 : dy * dy * 0.8);
            if (d < bd) {
              bd = d;
              best = n;
            }
          }
        }
    return best;
  }
  path(from, to) {
    const s = this.near(from),
      g = this.near(to);
    if (!s || !g) return null;
    const G = new Map([[s.id, 0]]),
      F = new Map(),
      H = [],
      push = (n, f) => {
        H.push([f, n]);
        let i = H.length - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (H[p][0] <= H[i][0]) break;
          [H[p], H[i]] = [H[i], H[p]];
          i = p;
        }
      },
      pop = () => {
        const t = H[0],
          l = H.pop();
        if (H.length) {
          H[0] = l;
          let i = 0;
          for (;;) {
            let a = 2 * i + 1;
            if (a >= H.length) break;
            if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++;
            if (H[a][0] >= H[i][0]) break;
            [H[a], H[i]] = [H[i], H[a]];
            i = a;
          }
        }
        return t;
      };
    const h = n => Math.hypot(n.x - g.x, n.z - g.z) * 0.9;
    push(s, h(s));
    const closed = new Set();
    while (H.length) {
      const [, n] = pop();
      if (n === g) {
        const r = [];
        let c = n,
          k = 0;
        while (c) {
          const f = F.get(c.id);
          r.push({ x: c.x, y: c.y, z: c.z, k: f ? f[1] : 0 });
          c = f?.[0];
          if (++k > 4000) break;
        }
        return r.reverse();
      }
      if (closed.has(n.id)) continue;
      closed.add(n.id);
      const gn = G.get(n.id);
      for (const [m, w, k] of n.e) {
        const q = gn + w * (1 + m.c);
        if (q < (G.get(m.id) ?? 1e9)) {
          G.set(m.id, q);
          F.set(m.id, [n, k]);
          push(m, q + h(m));
        }
      }
    }
    return null;
  }
}
