// The radar in the corner: walls, buildings and cover around the player as seen from above, friends, loud enemies, zones and pickups.
import { V, clamp } from '../util.js';
import { zoneView } from '../game/zones.js';
import { roleOf } from '../game/roles.js';
import { BLUE, RED, WHITE, font } from './dom.js';

/** radius on the screen at size 1, which the style sheet knows as well, and how many metres it covers: more on a large map */
const SIZE = 66,
  SEES = [26, 36],
  /** cells of the plan per metre, and the milliseconds it may take in every picture until it is done */
  K = 4,
  BUDGET = 1.5,
  AHEAD = 40, // and behind the cover before a match
  /** what somebody on a floor sees of it, in metres above it: floor up to `step`, then it is in the way up to `head`. Below `drop` it is another floor */
  STEP = 0.8,
  HEAD = 1.95,
  DROP = -1.3,
  DEEP = 6,
  /** kinds of cells, and how bright they are: nothing there, floor, stairs, a floor further down, in the way, and the line around that */
  [NONE, FLOOR, STAIRS, LOWER, BLOCK, EDGE] = [0, 1, 2, 3, 4, 5],
  LIGHT = [0, 0.17, 0.3, 0.07, 0.03, 0.62],
  DOWN = V(0, -1, 0);

/** the heights people walk on: as few as possible, so that every place is close to one of them */
function floorsOf(nav) {
  let left = nav.N.filter(n => nav.ok[n.id]).map(n => n.y);
  const all = left.length,
    floors = [];
  while (left.length > all * 0.015 && floors.length < 8) {
    const tally = new Map();
    for (const y of left) tally.set(Math.round(y * 2) / 2, (tally.get(Math.round(y * 2) / 2) || 0) + 1);
    const most = [...tally].reduce((a, b) => (b[1] > a[1] ? b : a))[0],
      here = left.filter(y => Math.abs(y - most) <= 0.8);
    floors.push(here.reduce((a, b) => a + b, 0) / here.length);
    left = left.filter(y => Math.abs(y - most) > 0.8);
  }
  return floors;
}

/** the plan of one floor of a map. It is worked out bit by bit, from the shape people bump into, and drawn as far as it is */
class Plan {
  constructor(col, { x, z }, y) {
    Object.assign(this, { col, y, X: x + 2, Z: z + 2, at: 0 });
    this.w = Math.round(this.X * 2 * K);
    this.h = Math.round(this.Z * 2 * K);
    this.cells = new Uint8Array(this.w * this.h);
    this.c = document.createElement('canvas');
    this.c.width = this.w;
    this.c.height = this.h;
    this.x = this.c.getContext('2d');
  }
  kind(x, z) {
    const h = this.col.ray(V(x, this.y + HEAD, z), DOWN, HEAD + DEEP);
    if (!h) return NONE;
    const up = h.point.y - this.y;
    if (h.back || up > STEP) return BLOCK;
    if (up < DROP) return LOWER;
    return h.normal.y < 0.97 ? STAIRS : FLOOR;
  }
  get done() {
    return this.at >= this.h;
  }
  work(ms = BUDGET) {
    const { w, h, cells } = this,
      till = performance.now() + ms;
    if (this.at >= h) return;
    const from = this.at;
    do {
      const z = (this.at + 0.5) / K - this.Z;
      for (let i = 0; i < w; i++) cells[this.at * w + i] = this.kind((i + 0.5) / K - this.X, z);
    } while (++this.at < h && performance.now() < till);
    this.paint(Math.max(0, from - 1), this.at);
  }
  /** rows a to b. Whatever is in the way gets a bright line where the floor begins */
  paint(a, b) {
    const { w, h, cells } = this,
      img = this.x.createImageData(w, b - a),
      open = (i, j) => i >= 0 && j >= 0 && i < w && j < h && cells[j * w + i] > NONE && cells[j * w + i] < BLOCK;
    for (let j = a; j < b; j++)
      for (let i = 0; i < w; i++) {
        let k = cells[j * w + i];
        if (k === BLOCK && (open(i - 1, j) || open(i + 1, j) || open(i, j - 1) || open(i, j + 1))) k = EDGE;
        const o = ((j - a) * w + i) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
        img.data[o + 3] = LIGHT[k] * 255;
      }
    this.x.putImageData(img, 0, a);
  }
}

export class Radar {
  constructor({ cam, game, local }) {
    Object.assign(this, { cam, game, local });
    this.floors = [];
  }
  /** the plan of the floor the player is on; whoever jumps or walks up stairs does not make it flicker */
  planAt(y) {
    const { nav } = this.game;
    this.meet(nav);
    const off = f => Math.abs(f - y),
      best = this.floors.reduce((a, b) => (off(b) < off(a) ? b : a));
    if (this.floor === undefined || (off(best) < off(this.floor) - 0.5 && this.local.mv.grounded)) this.floor = best;
    const plan = this.plan(this.floor);
    plan.work();
    return plan;
  }
  /** another map */
  meet(nav) {
    if (this.nav === nav) return;
    this.nav = nav;
    this.floors = floorsOf(nav);
    this.plans = new Map();
    this.floor = undefined;
  }
  plan(floor) {
    const { col, map } = this.game.world;
    if (!this.plans.has(floor)) this.plans.set(floor, new Plan(col, map.bounds, floor));
    return this.plans.get(floor);
  }
  /** all floors before the match, one bit with every step */
  *prepare() {
    this.meet(this.game.nav);
    for (const f of this.floors) for (const plan = this.plan(f); !plan.done; yield) plan.work(AHEAD);
  }
  /** the beam of a UAV going round */
  sweep(x, cx, cy, r) {
    const a = performance.now() * 0.003;
    x.fillStyle = WHITE;
    for (let i = 0; i < 6; i++) {
      x.globalAlpha = 0.16 - i * 0.025;
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, r, a - (i + 1) * 0.16, a - i * 0.16);
      x.fill();
    }
    x.globalAlpha = 1;
  }
  /** nothing but noise: an enemy Counter-UAV */
  static(x, cx, cy, r, u) {
    x.save();
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.clip();
    x.fillStyle = WHITE;
    for (let i = 0; i < 46; i++) {
      x.globalAlpha = 0.1 + Math.random() * 0.35;
      x.fillRect(cx + (Math.random() * 2 - 1) * r, cy + (Math.random() * 2 - 1) * r, (4 + Math.random() * 20) * u, 1.6 * u);
    }
    x.restore();
  }
  draw(x, { H, u }, me) {
    const G = this.game,
      { bounds } = G.world.map,
      r = SIZE * this.local.set.radar * u,
      cx = 40 * u + r,
      cy = H - 40 * u - r,
      yaw = this.local.yaw,
      R = clamp(Math.hypot(bounds.x, bounds.z) * 0.68, ...SEES),
      at = me.s.p;
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(8,8,9,.5)';
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.fill();
    const plan = this.planAt(at.y),
      k = (r * 0.93) / R;
    x.save();
    x.clip();
    x.translate(cx, cy);
    x.rotate(yaw);
    x.scale(k, k);
    x.drawImage(plan.c, -plan.X - at.x, -plan.Z - at.z, 2 * plan.X, 2 * plan.Z);
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.24)';
    x.lineWidth = 1.2 * u;
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.moveTo(cx + r * 0.5, cy);
    x.arc(cx, cy, r * 0.5, 0, 7);
    x.stroke();
    const f = this.cam.aspect > 1.2 ? 0.82 : 0.6;
    x.fillStyle = 'rgba(255,255,255,.07)';
    x.beginPath();
    x.moveTo(cx, cy);
    x.arc(cx, cy, r, -Math.PI / 2 - f, -Math.PI / 2 + f);
    x.fill();
    const pt = (p, c, s, dy) => {
      const dx = p.x - me.s.p.x,
        dz = p.z - me.s.p.z,
        L = Math.hypot(dx, dz),
        k = Math.min(1, L / R) * r * 0.93,
        a = Math.atan2(dx, -dz) + yaw;
      const px = cx + Math.sin(a) * k,
        py = cy - Math.cos(a) * k;
      pt.x = px;
      pt.y = py;
      x.fillStyle = c;
      x.beginPath();
      if (dy > 2) {
        x.moveTo(px, py - s * 1.3);
        x.lineTo(px + s * 1.1, py + s);
        x.lineTo(px - s * 1.1, py + s);
      } else if (dy < -2) {
        x.moveTo(px, py + s * 1.3);
        x.lineTo(px + s * 1.1, py - s);
        x.lineTo(px - s * 1.1, py - s);
      } else x.arc(px, py, s, 0, 7);
      x.fill();
    };
    for (const k of G.picks.values())
      if (k.y !== 'brick' && k.p.distanceTo(me.s.p) < R * 1.6) pt(k.p, k.y === 'tag' ? G.side(k.team).color : WHITE, 3 * u, 0);
    for (const q of zoneView(G)) {
      pt(q.z.p, q.own, 7.5 * u, 0);
      const { x: zx, y: zy } = pt;
      x.font = font(900, 11 * u);
      x.textAlign = 'center';
      x.fillStyle = '#0b0b0c';
      x.fillText(q.l, zx, zy + 4 * u);
    }
    for (const m of G.pings) {
      const c = m.foe ? RED : WHITE,
        wave = (m.t * 1.4) % 1;
      pt(m.p, c, 2.6 * u, 0);
      x.globalAlpha = 1 - wave;
      x.strokeStyle = c;
      x.lineWidth = 1.5 * u;
      x.beginPath();
      x.arc(pt.x, pt.y, (3 + 8 * wave) * u, 0, 7);
      x.stroke();
      x.globalAlpha = 1;
    }
    const n = performance.now(),
      seen = me.alive ? G.radarOf(me) : '';
    if (seen === 'uav') this.sweep(x, cx, cy, r);
    for (const g of G.gadgets.values())
      if (!G.enemy(me, g) && g.s.p.distanceTo(me.s.p) < R) {
        x.globalAlpha = 0.6;
        pt(g.s.p, BLUE, 2.6 * u, 0);
        x.globalAlpha = 1;
      }
    if (me.alive)
      for (const p of G.players.values()) {
        if (p === me || !p.alive) continue;
        const en = G.enemy(me, p),
          d = p.s.p.distanceTo(me.s.p);
        if (!en) {
          pt(p.s.p, BLUE, 3.6 * u, p.s.p.y - me.s.p.y);
          continue;
        }
        if (seen === 'jam') continue;
        // walking stays off the radar, sprinting, sliding, jumping and shooting do not
        const loud = roleOf(p).marked || (!G.unseen(p) && (seen || Math.hypot(p.s.v.x, p.s.v.z) > 6.8 || Math.abs(p.s.v.y) > 3 || n - p.spotT < 900));
        if (loud) p.rad = n;
        const a = 1 - (n - (p.rad || 0)) / 900;
        if (a > 0 && (seen || roleOf(p).marked || d < R)) {
          x.globalAlpha = a;
          pt(p.s.p, RED, 4 * u, p.s.p.y - me.s.p.y);
          x.globalAlpha = 1;
        }
      }
    if (seen === 'jam') this.static(x, cx, cy, r, u);
    x.fillStyle = WHITE;
    x.beginPath();
    x.moveTo(cx, cy - 5 * u);
    x.lineTo(cx + 4 * u, cy + 4 * u);
    x.lineTo(cx - 4 * u, cy + 4 * u);
    x.fill();
  }
}
