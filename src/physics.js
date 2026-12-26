import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { V, clamp } from './util.js';
import { MATS, LIGHTS } from './theme.js';

const ray = new THREE.Ray(),
  box = new THREE.Box3(),
  seg = new THREE.Line3(),
  tp = V(),
  cp = V(),
  d = V(),
  over = V(),
  DOWN = V(0, -1, 0);
/** how far above and below solid ground a drawn floor may lie and still be what one stands on */
const SKIN = { up: 0.13, down: 0.1 };

/**
 * Where a ray ends. `mat` is what one sees there: a path, a carpet or a heap of leaves is only drawn, and the solid ground below it would sound
 * and splinter like something else. It is looked up when somebody asks, most rays only want to know how far.
 */
class Hit {
  constructor(col, dist, point, normal, back, own) {
    Object.assign(this, { dist, point, normal, back });
    this.col = col;
    this.own = own;
  }
  get mat() {
    const { skin } = this.col;
    if (!skin || this.normal.y < 0.7) return this.own;
    const h = skin.ray(over.copy(this.point).setY(this.point.y + SKIN.up), DOWN, SKIN.up + SKIN.down);
    return h ? h.own : this.own;
  }
}
/** the upper sides of everything that is drawn, or null. Water and lamps are no ground */
function* skinOf(visual) {
  const pos = [],
    mat = [];
  for (const [i, slot] of MATS.entries()) {
    const g = visual[slot];
    if (!g || slot === 'water' || LIGHTS[slot]) continue;
    const { position: P, normal: N } = g.attributes,
      I = g.index.array;
    for (let t = 0; t < I.length; t += 3)
      if (N.getY(I[t]) + N.getY(I[t + 1]) + N.getY(I[t + 2]) > 0.9)
        for (let k = t; k < t + 3; k++) {
          pos.push(P.getX(I[k]), P.getY(I[k]), P.getZ(I[k]));
          mat.push(i);
        }
    yield;
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('mat', new THREE.Float32BufferAttribute(mat, 1));
  return new Collider(g);
}

/** whether a face is surely further than r from an upright line: beside it, or all of the line on one side of its plane. Most are, and the exact distance is work */
function clear({ a, b, c }, { start: { x, y, z }, end }, r) {
  r += 1e-6;
  if ((a.x > x + r && b.x > x + r && c.x > x + r) || (a.x < x - r && b.x < x - r && c.x < x - r)) return true;
  if ((a.z > z + r && b.z > z + r && c.z > z + r) || (a.z < z - r && b.z < z - r && c.z < z - r)) return true;
  if ((a.y > end.y + r && b.y > end.y + r && c.y > end.y + r) || (a.y < y - r && b.y < y - r && c.y < y - r)) return true;
  const ux = b.x - a.x,
    uy = b.y - a.y,
    uz = b.z - a.z,
    wx = c.x - a.x,
    wy = c.y - a.y,
    wz = c.z - a.z,
    nx = uy * wz - uz * wy,
    ny = uz * wx - ux * wz,
    nz = ux * wy - uy * wx,
    low = nx * (x - a.x) + ny * (y - a.y) + nz * (z - a.z),
    high = low + ny * (end.y - y);
  return low * high > 0 && Math.min(low * low, high * high) > r * r * (nx * nx + ny * ny + nz * nz);
}

export class Collider {
  constructor(geometry, map) {
    this.set(geometry, map);
  }
  /** What makeKit() returns. bars: a second geometry that stops only bodies, not rays. waters: see `water` in mapkit.js. */
  set(geometry, { bars, waters = [] } = {}) {
    this.geo = geometry;
    this.bvh = new MeshBVH(geometry, { maxLeafSize: 6 });
    this.solids = [this.bvh];
    if (bars) this.solids.push(new MeshBVH(bars, { maxLeafSize: 6 }));
    this.waters = waters;
    this.skin = null;
  }
  /** From now on hits know what is drawn on the ground. Bit by bit */
  *dress(visual) {
    this.skin = yield* skinOf(visual);
    return this;
  }
  /** becomes another one: whoever holds this one has the new map with it */
  take({ geo, bvh, solids, waters, skin }) {
    Object.assign(this, { geo, bvh, solids, waters, skin });
  }
  /** how deep under water this point is, 0 outside of it */
  depth(p) {
    for (const w of this.waters) if (p.y < w.y && p.y > w.y - 3 && p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1) return w.y - p.y;
    return 0;
  }
  /** where the way from a to b breaks the surface of water, or null */
  dip(a, b) {
    for (const w of this.waters) {
      if (a.y <= w.y || b.y >= w.y) continue;
      const p = a.clone().lerp(b, (a.y - w.y) / (a.y - b.y));
      if (p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1) return p;
    }
    return null;
  }
  ray(o, dir, max = 200) {
    ray.origin.copy(o);
    ray.direction.copy(dir);
    const h = this.bvh.raycastFirst(ray, THREE.DoubleSide, 0, max);
    if (!h || h.distance > max) return null;
    const n = h.face.normal.clone();
    const back = n.dot(dir) > 0;
    if (back) n.negate();
    const m = this.geo.attributes.mat;
    return new Hit(this, h.distance, h.point, n, back, m ? m.getX(h.face.a) : 0);
  }
  los(a, b) {
    d.subVectors(b, a);
    const L = d.length();
    if (L < 0.01) return true;
    d.multiplyScalar(1 / L);
    ray.origin.copy(a);
    ray.direction.copy(d);
    const h = this.bvh.raycastFirst(ray, THREE.DoubleSide, 0, L);
    return !h || h.distance > L - 0.02;
  }
  /** Pushes a capsule (feet at pos) out of the level. Returns {ground, n, wall}. */
  resolve(pos, height, r, out) {
    out.ground = false;
    out.wall = false;
    out.ceil = false;
    out.n.set(0, 1, 0);
    let best = 0.6;
    seg.start.set(pos.x, pos.y + r, pos.z);
    seg.end.set(pos.x, pos.y + Math.max(height - r, r + 0.01), pos.z);
    box.makeEmpty();
    box.expandByPoint(seg.start);
    box.expandByPoint(seg.end);
    box.min.addScalar(-r);
    box.max.addScalar(r);
    const push = {
      intersectsBounds: b => b.intersectsBox(box),
      intersectsTriangle: tri => {
        if (clear(tri, seg, r)) return;
        const dist = tri.closestPointToSegment(seg, tp, cp);
        if (dist < r) {
          const depth = r - dist;
          if (dist > 1e-5) d.subVectors(cp, tp).multiplyScalar(1 / dist);
          else tri.getNormal(d);
          seg.start.addScaledVector(d, depth);
          seg.end.addScaledVector(d, depth);
          if (d.y > best) {
            best = d.y;
            out.ground = true;
            out.n.copy(d);
          } else if (d.y < -0.5) {
            out.ceil = true;
            // a low sloped ceiling (under stairs) stops you like a wall instead of squeezing you into the floor
            if (d.y > -0.97) {
              out.wall = true;
              out.wn.set(d.x, 0, d.z).normalize();
            }
          } else if (Math.abs(d.y) < 0.5) {
            out.wall = true;
            out.wn.copy(d);
          }
        }
      }
    };
    for (const b of this.solids) b.shapecast(push);
    pos.set(seg.start.x, seg.start.y - r, seg.start.z);
    return out;
  }
}

export const MOVE = {
  walk: 5.8,
  sprint: 8.3,
  crouch: 3.4,
  ads: 4,
  jump: 7.5,
  jump2: 7.3,
  g: 18.5,
  gFall: 22,
  radius: 0.4,
  height: 1.8,
  crouchH: 1.15
};
/**
 * On the ground. side, back: share of the walking speed sideways and backwards; sprinting only goes forward. start, stop: metres a
 * second gained or lost each second. turn: the same while the body still moves the other way, so whoever dances from side to side
 * has to brake first and is an easier target for that moment
 */
const FEET = { side: 0.88, back: 0.88, start: 66, stop: 62, turn: 34 };
/** a slide: speed gained at the start and its limits, seconds, friction and what a slope adds or takes */
const SLIDE = { boost: 1.2, min: 10.3, max: 11.8, time: 1.05, rub: 5, slope: 16 };
/** water up to this many metres above the feet slows down more and more, by this share at most; from `swim` on nobody slides in it */
const WADE = { deep: 0.6, slow: 0.2, swim: 0.3 };
/** a jump at an edge of this height above the feet gets the lift it lacks; `over` is the room left above it, `pull` how many seconds it draws ahead */
const EDGE = { min: 0.25, max: 1.75, over: 0.22, pull: 0.4, again: 0.5 };
/** a kerb up to this high is walked over: `reach` metres ahead of the body it is looked for, `rise` is the speed upwards */
const KERB = { max: 0.4, reach: 0.06, rise: 4 };
/** share of the walking speed in the direction of the keys */
const pace = (x, z) => {
  const L = Math.hypot(x, z) || 1,
    ahead = z > 0 ? FEET.back : 1;
  return Math.hypot((x / L) * FEET.side, (z / L) * ahead);
};
const tmp = V(),
  tmp2 = V(),
  fwd = V();
/** movement always runs in steps of this many seconds, whatever the frame rate */
export const STEP = 1 / 120;
/** Character controller shared by the local player and the bots. */
export const eyeHeight = crouch => 1.64 - 0.66 * crouch;
export class Mover {
  constructor(world) {
    this.world = world;
    this.pos = V();
    this.vel = V();
    this.res = { n: V(), wn: V() };
    this.acc = 0;
    this.prev = V(); // before the last step, to draw in between
    this.yaw = 0;
    this.pitch = 0;
    this.reset(V(), 0);
  }
  reset(p, yaw) {
    this.pos.copy(p);
    this.prev.copy(p);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.grounded = false;
    this.coyote = 0;
    this.jumps = 0;
    this.jumpBuf = 0;
    this.crouch = 0;
    this.sliding = false;
    this.slideT = 0;
    this.slideCd = 0;
    this.sprinting = false;
    this.launched = 0;
    this.pullT = 0; // seconds left of being drawn over an edge
    this.edgeCd = 0;
    this.airT = 0;
    this.depth = 0;
    this.ev = [];
    this.wishX = this.wishZ = 0;
    this.speedMul = 1;
  }
  get height() {
    return MOVE.height + (MOVE.crouchH - MOVE.height) * this.crouch;
  }
  get eye() {
    return eyeHeight(this.crouch);
  }
  impulse(v) {
    this.pullT = 0;
    this.vel.add(v);
    if (v.y > 2) {
      this.grounded = false;
      this.coyote = 0;
      this.sliding = false;
      this.airT = 0.05;
      this.pos.y += 0.03;
    }
    const L = this.vel.length();
    if (L > 30) this.vel.multiplyScalar(30 / L);
  }
  /** runs the fixed steps that fit into dt; key presses only count for the first one. Returns whether there was a step. */
  advance(inp, dt, each) {
    this.acc += dt;
    let first = true;
    for (; this.acc >= STEP; this.acc -= STEP) {
      this.prev.copy(this.pos);
      this.step(first ? inp : { ...inp, jump: false, crouchEdge: false }, STEP);
      first = false;
      each?.(STEP);
    }
    return !first;
  }
  /** standing on a launch pad throws you; returns that pad */
  launch(pads) {
    const p = this.pos;
    if (this.launched) return null;
    const pad = pads.find(q => Math.hypot(p.x - q.a.x, p.z - q.a.z) < q.r && Math.abs(p.y - q.a.y) < 0.5);
    if (!pad) return null;
    this.vel.copy(pad.v);
    p.y += 0.15;
    this.grounded = this.sliding = false;
    this.launched = this.jumps = 1;
    return pad;
  }
  /** copies the pose into the state that others see */
  show(s) {
    s.p.copy(this.pos);
    s.v.copy(this.vel);
    s.yaw = this.yaw;
    s.pitch = this.pitch;
    s.grounded = this.grounded;
    s.crouch = this.crouch;
    s.sliding = this.sliding;
    s.sprint = this.sprinting;
  }
  /** in the air and heading for an edge within reach: just enough speed upwards to land on top */
  stepUp(wx, wz) {
    const p = this.pos,
      w = this.world;
    fwd.set(wx, 0, wz).normalize();
    tmp.set(p.x, p.y + 0.55, p.z);
    const wall = w.ray(tmp, fwd, 0.75);
    if (!wall || Math.abs(wall.normal.y) >= 0.3) return;
    const to = wall.dist + 0.25;
    tmp.set(p.x + fwd.x * to, p.y + 1.95, p.z + fwd.z * to);
    const top = w.ray(tmp, tmp2.set(0, -1, 0), 1.7);
    if (!top || top.normal.y <= 0.7) return;
    const h = top.point.y - p.y;
    tmp.y = top.point.y + 0.05;
    if (h <= EDGE.min || h >= EDGE.max || w.ray(tmp, tmp2.set(0, 1, 0), 1.2)) return;
    this.vel.y = Math.max(this.vel.y, Math.sqrt(2 * MOVE.g * (h + EDGE.over)));
    this.edgeCd = EDGE.again;
    this.pullT = EDGE.pull;
  }
  /** walking against a kerb, the head of a stair or the edge of a deck lifts the body over it. Returns whether it does */
  overKerb(dt) {
    const p = this.pos,
      w = this.world,
      reach = MOVE.radius + KERB.reach;
    fwd.set(this.wishX, 0, this.wishZ).normalize();
    tmp.set(p.x, p.y + KERB.max + 0.06, p.z);
    if (w.ray(tmp, fwd, reach + 0.05)) return false;
    tmp.addScaledVector(fwd, reach);
    const top = w.ray(tmp, tmp2.set(0, -1, 0), KERB.max + 0.04);
    if (!top || top.back || top.normal.y < 0.7) return false;
    tmp.y = top.point.y + 0.05;
    if (w.ray(tmp, tmp2.set(0, 1, 0), this.height - 0.05)) return false;
    p.y += Math.min(top.point.y - p.y, KERB.rise * dt);
    return true;
  }
  /** inp: {x,z (local wish), jump (edge), sprint, crouch, crouchEdge, ads} */
  step(inp, dt) {
    const p = this.pos,
      v = this.vel,
      w = this.world,
      sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    let wx = inp.x * cos + inp.z * sin,
      wz = -inp.x * sin + inp.z * cos;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) {
      wx /= wl;
      wz /= wl;
    }
    this.wishX = wx;
    this.wishZ = wz;
    const moving = wl > 0.1,
      hs = Math.hypot(v.x, v.z);
    const dry = this.depth <= 0;
    this.depth = w.depth(p);
    if (dry && this.depth > 0 && v.y < -3) this.ev.push('splash');
    this.slideCd -= dt;
    this.edgeCd -= dt;
    this.jumpBuf -= dt;
    if (inp.jump) this.jumpBuf = 0.13;
    this.sprinting = inp.sprint && inp.z < -0.3 && moving && !inp.ads && !this.sliding && this.crouch < 0.5;

    // slide
    if (
      this.grounded &&
      inp.crouch &&
      !this.sliding &&
      this.slideCd <= 0 &&
      this.depth < WADE.swim &&
      hs > 6.6 &&
      (inp.crouchEdge || this.airT > 0.2 || this.wantSlide)
    ) {
      const s = clamp(hs + SLIDE.boost, SLIDE.min, SLIDE.max) / hs;
      v.x *= s;
      v.z *= s;
      this.sliding = true;
      this.slideT = 0;
      this.ev.push('slide');
    }
    this.wantSlide = !this.grounded && inp.crouch;
    if (this.sliding) {
      this.slideT += dt;
      if (!inp.crouch || hs < 4.4 || this.depth > WADE.swim || this.slideT > SLIDE.time) {
        this.sliding = false;
        this.slideCd = 0.45;
      }
    }
    // crouch (with a head-room check before standing up)
    let ct = inp.crouch || this.sliding ? 1 : 0;
    if (!ct && this.crouch > 0.02) {
      tmp.set(p.x, p.y + this.height - 0.1, p.z);
      if (w.ray(tmp, tmp2.set(0, 1, 0), MOVE.height - this.height + 0.15)) ct = 1;
    }
    this.crouch = clamp(this.crouch + (ct ? 1 : -1) * dt * 7, 0, 1);

    const sp =
      (this.sprinting ? MOVE.sprint : this.crouch > 0.6 && this.grounded ? MOVE.crouch : inp.ads ? MOVE.ads : MOVE.walk) *
      this.speedMul *
      (1 - WADE.slow * Math.min(1, this.depth / WADE.deep));
    if (this.grounded) {
      if (this.sliding) {
        const n = this.res.n,
          along = Math.max(0, wx * v.x + wz * v.z) / Math.max(hs, 1) ** 2;
        v.x += n.x * SLIDE.slope * dt;
        v.z += n.z * SLIDE.slope * dt;
        const f = Math.max(0, 1 - (SLIDE.rub / Math.max(hs, 1)) * dt);
        v.x *= f;
        v.z *= f;
        // steering turns a slide, it does not push it on
        v.x += (wx - v.x * along) * 6 * dt;
        v.z += (wz - v.z * along) * 6 * dt;
      } else {
        const most = sp * (this.sprinting ? 1 : pace(inp.x, inp.z)),
          tx = wx * most,
          tz = wz * most,
          dx = tx - v.x,
          dz = tz - v.z,
          L = Math.hypot(dx, dz),
          against = v.x * wx + v.z * wz < -0.5,
          a = (!moving ? FEET.stop : against ? FEET.turn : FEET.start) * dt;
        if (L <= a) {
          v.x = tx;
          v.z = tz;
        } else {
          v.x += (dx / L) * a;
          v.z += (dz / L) * a;
        }
      }
      const n = this.res.n;
      v.y = -(n.x * v.x + n.z * v.z) / n.y;
    } else {
      if (moving) {
        const tx = wx * Math.max(sp, MOVE.walk),
          tz = wz * Math.max(sp, MOVE.walk),
          a = (this.launched ? 9 : 26) * dt;
        const along = v.x * wx + v.z * wz;
        if (!(hs > sp && along > hs * 0.7)) {
          const dx = tx - v.x,
            dz = tz - v.z,
            L = Math.hypot(dx, dz);
          if (L > a) {
            v.x += (dx / L) * a;
            v.z += (dz / L) * a;
          } else {
            v.x = tx;
            v.z = tz;
          }
        } else {
          // keep momentum but allow steering
          const nx = v.x + wx * a,
            nz = v.z + wz * a,
            nl = Math.hypot(nx, nz);
          v.x = (nx / nl) * hs;
          v.z = (nz / nl) * hs;
        }
      }
      v.y -= (v.y > 0 || this.launched ? MOVE.g : MOVE.gFall) * dt;
      if (v.y < -38) v.y = -38;
    }
    // jump, and a second time in the air
    if (this.jumpBuf > 0 && (this.grounded || this.coyote > 0)) {
      v.y = MOVE.jump;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuf = 0;
      this.jumps = 1;
      this.sliding = false;
      this.airT = 0;
      this.ev.push('jump');
      if (this.slideT > 0) this.slideCd = Math.max(this.slideCd, 0.5);
    } else if (this.jumpBuf > 0 && this.jumps < 2 && this.airT > 0.08) {
      v.y = Math.max(v.y * 0.3, 0) + MOVE.jump2;
      this.jumps = 2;
      this.jumpBuf = 0;
      this.launched = 0;
      if (moving) {
        const s = Math.max(Math.min(hs, 12), 5.5);
        v.x = v.x * 0.35 + wx * s * 0.65;
        v.z = v.z * 0.35 + wz * s * 0.65;
      }
      this.ev.push('jump2');
    }
    if (!this.grounded && moving && this.edgeCd <= 0 && v.y < 5 && inp.z < 0) this.stepUp(wx, wz);
    if (this.pullT > 0) {
      this.pullT -= dt;
      if (moving) {
        v.x = v.x * 0.9 + wx * 0.42;
        v.z = v.z * 0.9 + wz * 0.42;
      }
    }

    p.addScaledVector(v, dt);
    // held against the ground, square to it: pressing straight down would creep down every slope
    if (this.grounded) p.addScaledVector(this.res.n, -1.6 * dt);
    const was = this.grounded,
      fallV = v.y,
      h = this.height,
      r = this.res;
    w.resolve(p, h, MOVE.radius, r);
    if (was && r.wall && moving && wx * r.wn.x + wz * r.wn.z < -0.2 && this.overKerb(dt)) {
      r.n.set(0, 1, 0);
      return;
    }
    if (r.wall) {
      const q = v.x * r.wn.x + v.z * r.wn.z;
      if (q < 0) {
        v.x -= r.wn.x * q;
        v.z -= r.wn.z * q;
      }
    }
    if (r.ceil && v.y > 0) v.y = 0;
    const canGround = r.ground && (was || v.y <= 0.5 || v.x * r.n.x + v.y * r.n.y + v.z * r.n.z < 0.2);
    if (canGround && (was || v.y <= 3)) {
      if (!was) {
        this.ev.push('land');
        this.landV = -fallV;
      }
      this.grounded = true;
      this.coyote = 0.11;
      this.jumps = 0;
      this.launched = 0;
    } else {
      if (was) v.y = clamp(v.y, -0.5, 2); // over the top of a slope without taking off
      this.grounded = false;
      this.coyote -= dt;
      if (this.coyote <= 0 && this.jumps === 0) this.jumps = 1;
    }
    this.airT = this.grounded ? 0 : this.airT + dt;
  }
}
/** Launch velocity that carries a body from a to b, peaking `up` metres above the higher end. */
export function launchVel(a, b, up) {
  const g = MOVE.g,
    top = Math.max(a.y, b.y) + up,
    vy = Math.sqrt(2 * g * (top - a.y)),
    T = vy / g + Math.sqrt((2 * (top - b.y)) / g);
  return V((b.x - a.x) / T, vy, (b.z - a.z) / T);
}
