import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { V, clamp, lerp } from './util.js';

const ray = new THREE.Ray(),
  box = new THREE.Box3(),
  seg = new THREE.Line3(),
  tp = V(),
  cp = V(),
  d = V();
export class Collider {
  constructor(geometry, ropes) {
    this.set(geometry, ropes);
  }
  /** ropes: zip lines of the level, see `zipLine` */
  set(geometry, ropes = []) {
    this.geo = geometry;
    this.ropes = ropes;
    this.bvh = new MeshBVH(geometry, { maxLeafSize: 6 });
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
    return { dist: h.distance, point: h.point, normal: n, back, mat: m ? m.getX(h.face.a) : 0 };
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
    this.bvh.shapecast({
      intersectsBounds: b => b.intersectsBox(box),
      intersectsTriangle: tri => {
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
    });
    pos.set(seg.start.x, seg.start.y - r, seg.start.z);
    return out;
  }
}

const MOVE = { walk: 6.3, sprint: 9.0, crouch: 3.6, ads: 4.3, jump: 7.5, jump2: 7.3, g: 18.5, gFall: 22, radius: 0.4, height: 1.8, crouchH: 1.15 };
/** a sprint goes in every direction, sideways and backwards a little slower than ahead */
const PACE = { side: 0.94, back: 0.86 };
/** slide: speed it takes, speed it adds, the most it reaches, seconds, and how far the keys bend it away from the run before */
const SLIDE = { from: 7.2, add: 2.6, most: 13.5, time: 1.5, bend: 0.6 };
/** climbing a ledge: heights that can be reached above the feet, speed upwards, and from where on the hands are needed */
const LEDGE = { min: 0.25, max: 1.75, speed: 5.6, high: 0.9 };
/** riding a rope: feet below it, how far the hands reach, speed, and the shortest ride worth taking */
const ROPE = { hang: 2.15, reach: 1.5, speed: 14, accel: 34, rest: 4 };
const tmp = V(),
  tmp2 = V(),
  fwd = V();
/** movement always runs in steps of this many seconds, whatever the frame rate */
export const STEP = 1 / 120;
/** Character controller shared by the local player and the bots. */
export const eyeHeight = crouch => 1.64 - 0.66 * crouch;
/** how far the view tilts: into a sideways run, away from where a slide goes. side: speed to the right */
export const viewRoll = (side, sliding) => {
  const k = clamp(side / 11, -1, 1);
  return sliding ? 0.045 * (1 - Math.abs(k)) + 0.07 * k : -0.026 * k;
};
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
    this.climb = null; // the ledge being climbed
    this.climbCd = 0;
    this.zip = null; // the rope being ridden
    this.zipCd = 0;
    this.airT = 0;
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
    this.climb = null;
    if (this.zip) this.letGo();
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
    if (this.launched || this.zip) return null;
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
    s.zip = !!this.zip;
    s.climb = this.climbing;
  }
  /** true while both hands are on a ledge */
  get climbing() {
    return !!this.climb?.high;
  }
  // ---------- ropes
  /** the rope within reach of the hands that leads the way you look, unless its end is right ahead */
  ropeNear(lx = -Math.sin(this.yaw), lz = -Math.cos(this.yaw)) {
    const p = this.pos;
    let best = null,
      bd = ROPE.reach;
    for (const r of this.world.ropes) {
      tmp.set(p.x, p.y + ROPE.hang, p.z);
      const s = clamp(tmp2.subVectors(tmp, r.a).dot(r.d), 0, r.len),
        d = tmp2.copy(r.a).addScaledVector(r.d, s).distanceTo(tmp),
        dir = lx * r.d.x + lz * r.d.z > 0 ? 1 : -1;
      if (d >= bd || (dir > 0 ? r.len - s : s) < ROPE.rest) continue;
      bd = d;
      best = { r, s, dir };
    }
    return best;
  }
  grab({ r, s, dir }) {
    const v = this.vel,
      off = this.pos.clone().sub(r.a).addScaledVector(r.d, -s);
    off.y += ROPE.hang;
    this.zip = { r, s, dir, v: clamp(v.dot(r.d) * dir, 4, ROPE.speed), off };
    this.grounded = this.sliding = this.sprinting = false;
    this.launched = this.jumpBuf = this.coyote = 0;
    this.climb = null;
    this.ev.push('zip');
  }
  letGo() {
    this.zip = null;
    this.zipCd = 0.35;
    this.jumps = 1; // the second jump is still there
    this.airT = 0.1;
  }
  /** one step along the rope; jump leaps off, crouch drops */
  ride(inp, dt) {
    const z = this.zip,
      p = this.pos,
      v = this.vel,
      d = z.r.d;
    z.v = Math.min(ROPE.speed, z.v + ROPE.accel * dt);
    z.s += z.v * z.dir * dt;
    z.off.multiplyScalar(Math.exp(-12 * dt)); // the body swings under the hands
    p.copy(z.r.a).addScaledVector(d, z.s).add(z.off);
    p.y -= ROPE.hang;
    v.copy(d).multiplyScalar(z.v * z.dir);
    this.crouch = Math.max(0, this.crouch - dt * 7);
    this.airT += dt;
    if (inp.jump) this.jumpBuf = 0.13;
    const left = z.dir > 0 ? z.r.len - z.s : z.s;
    tmp.copy(p);
    this.world.resolve(p, MOVE.height, MOVE.radius, this.res);
    if (this.jumpBuf > 0 && this.airT > 0.12) {
      this.letGo();
      this.jumpBuf = 0;
      v.y = MOVE.jump;
      this.ev.push('jump');
    } else if (left < 0.5) {
      this.letGo();
      v.multiplyScalar(0.45);
      v.y = 1;
    } else if (inp.crouchEdge || p.distanceToSquared(tmp) > 0.02) this.letGo();
  }
  // ---------- ledges
  /** running at a ledge in the air: takes hold of it if the hands can reach the top */
  findLedge(wx, wz) {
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
    if (h <= LEDGE.min || h >= LEDGE.max || w.ray(tmp, tmp2.set(0, 1, 0), 1.2)) return;
    this.climb = { y: top.point.y, x: fwd.x, z: fwd.z, v: clamp(Math.hypot(this.vel.x, this.vel.z), 4.5, MOVE.sprint), high: h > LEDGE.high, t: 0 };
    this.climbCd = 0.35;
    this.launched = 0;
    this.ev.push(this.climb.high ? 'climb' : 'vault');
  }
  /** straight up at an even pace, then over the edge with the speed from before */
  climbOn(wx, wz, dt) {
    const c = this.climb,
      v = this.vel,
      over = this.pos.y >= c.y + 0.03;
    c.t += dt;
    if (over) c.over = (c.over || 0) + dt;
    if (c.t > 0.8 || c.over > 0.14 || wx * c.x + wz * c.z < 0) {
      this.climb = null;
      return;
    }
    v.set(c.x * (over ? c.v : 2), over ? 0 : LEDGE.speed, c.z * (over ? c.v : 2));
  }
  /** throws the body into a slide, the way the keys point; a sharp turn costs speed */
  slide(wx, wz, hs) {
    const v = this.vel,
      fx = v.x / hs,
      fz = v.z / hs,
      w = Math.hypot(wx, wz),
      [kx, kz] = w > 0.1 ? [wx / w, wz / w] : [fx, fz],
      x = lerp(fx, kx, SLIDE.bend),
      z = lerp(fz, kz, SLIDE.bend),
      straight = (1 + fx * kx + fz * kz) / 2, // 1 straight on, 0 back where it came from
      s = (Math.min(hs + SLIDE.add, SLIDE.most) * lerp(0.75, 1, straight)) / Math.hypot(x, z);
    v.x = x * s;
    v.z = z * s;
    this.sliding = true;
    this.slideT = 0;
    this.ev.push('slide');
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
    this.slideCd -= dt;
    this.climbCd -= dt;
    this.zipCd -= dt;
    this.jumpBuf -= dt;
    if (this.zip) return this.ride(inp, dt);
    if (inp.jump) this.jumpBuf = 0.13;
    this.sprinting = inp.sprint && moving && !inp.ads && !this.sliding && this.crouch < 0.5;

    // slide
    if (this.grounded && inp.crouch && !this.sliding && this.slideCd <= 0 && hs > SLIDE.from && (inp.crouchEdge || this.airT > 0.2 || this.wantSlide))
      this.slide(wx, wz, hs);
    this.wantSlide = !this.grounded && inp.crouch;
    if (this.sliding) {
      this.slideT += dt;
      if (!inp.crouch || hs < 4.4 || this.slideT > SLIDE.time) {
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

    const ahead = moving ? -inp.z / Math.hypot(inp.x, inp.z) : 1,
      run = MOVE.sprint * (ahead > 0 ? lerp(PACE.side, 1, Math.min(1, ahead * 1.5)) : lerp(PACE.side, PACE.back, -ahead)),
      sp = (this.sprinting ? run : this.crouch > 0.6 && this.grounded ? MOVE.crouch : inp.ads ? MOVE.ads : MOVE.walk) * this.speedMul;
    if (this.grounded) {
      if (this.sliding) {
        const n = this.res.n,
          down = 16;
        v.x += n.x * down * dt;
        v.z += n.z * down * dt;
        const f = Math.max(0, 1 - (5.2 / Math.max(hs, 1)) * dt);
        v.x *= f;
        v.z *= f;
        v.x += wx * 6 * dt;
        v.z += wz * 6 * dt;
      } else {
        const tx = wx * sp,
          tz = wz * sp,
          dx = tx - v.x,
          dz = tz - v.z,
          L = Math.hypot(dx, dz),
          a = (moving ? 82 : 62) * dt;
        if (L <= a) {
          v.x = tx;
          v.z = tz;
        } else {
          v.x += (dx / L) * a;
          v.z += (dz / L) * a;
        }
      }
      const n = this.res.n;
      v.y = -(n.x * v.x + n.z * v.z) / n.y - 1.6;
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
    // jump: onto a rope within reach, from the ground, or a second time in the air
    const rope = this.jumpBuf > 0 && this.zipCd <= 0 && this.ropeNear();
    if (rope) return this.grab(rope);
    if (this.jumpBuf > 0 && (this.grounded || this.coyote > 0)) {
      v.y = MOVE.jump;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuf = 0;
      this.jumps = 1;
      this.sliding = false;
      this.airT = 0;
      this.ev.push('jump');
      if (this.slideT > 0) this.slideCd = Math.max(this.slideCd, 0.3);
    } else if (this.jumpBuf > 0 && this.jumps < 2 && this.airT > 0.08) {
      this.climb = null;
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
    if (this.climb) this.climbOn(wx, wz, dt);
    else if (!this.grounded && moving && this.climbCd <= 0 && v.y < 5 && inp.z < 0) this.findLedge(wx, wz);

    p.addScaledVector(v, dt);
    const was = this.grounded,
      fallV = v.y,
      h = this.height,
      r = this.res;
    w.resolve(p, h, MOVE.radius, r);
    if (r.wall) {
      const q = v.x * r.wn.x + v.z * r.wn.z;
      if (q < 0) {
        v.x -= r.wn.x * q;
        v.z -= r.wn.z * q;
      }
    }
    if (r.ceil && v.y > 0) v.y = 0;
    const canGround = r.ground && (was || v.y <= 0.5 || v.x * r.n.x + v.y * r.n.y + v.z * r.n.z < 0.2);
    if (canGround && !(v.y > 3)) {
      if (!was) {
        this.ev.push('land');
        this.landV = -fallV;
      }
      this.grounded = true;
      this.coyote = 0.11;
      this.jumps = 0;
      this.launched = 0;
      if (!was) {
        /* keep airT for landing slides this frame */ this._land = true;
      }
    } else {
      if (was && v.y < 0) v.y = Math.max(v.y, -0.5);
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
/** A rope between two points for the hands. */
export function zipLine(a, b) {
  const d = b.clone().sub(a),
    len = d.length();
  return { a, b, d: d.multiplyScalar(1 / len), len };
}
