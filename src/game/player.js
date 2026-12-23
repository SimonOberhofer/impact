// Players, their colours, the match rules and the shape of a body for hit tests.
import { V, clamp } from '../util.js';
import { DEFAULT_LOADOUT } from '../weapons/data.js';
import { LADDER } from './gungame.js';

export const COLORS = ['#e5484d', '#3e8bff', '#2fb67c', '#f2c230', '#a66bff', '#2cc4c9', '#ff7ab8', '#a3c43a', '#e8eaed', '#6c7583'];
export const TEAMCOL = ['#3e8bff', '#e5484d'],
  TEAMNAME = ['Blue', 'Red'];
/** the light around a body tells friend from foe */
export const FOE = '#ff3b3b',
  FRIEND = '#5aa2ff';
/** unit is what the score counts, time the length of a match in seconds */
export const MODES = {
  ffa: { name: 'Free for All', limit: 20, team: false, time: 360, unit: 'Kills', desc: '' },
  gun: {
    name: 'Gun Game',
    limit: LADDER.length,
    team: false,
    time: 420,
    unit: 'Weapon',
    desc: 'Every kill brings a new weapon. Melee sets others back.'
  },
  tdm: { name: 'Team Deathmatch', short: 'Team', limit: 40, team: true, time: 480, unit: 'Kills', desc: 'First team to 40 kills wins.' },
  zones: { name: 'Zones', limit: 250, team: true, time: 480, unit: 'Points', desc: 'Hold the zones A, B and C. First team to 250 points wins.' }
};
/** kills needed in a free-for-all, by head count */
export const limitFor = n => (n <= 2 ? 10 : n <= 4 ? 15 : 20);
/** what only the host knows about a player. Whoever takes over the room gets it; plain values only, times in game.time */
export const CARRY = ['streak', 'multi', 'lastKill', 'lastHit', 'diedAt', 'respawnAt', 'readyAt', 'safe', 'resist', 'resistT', 'driveT', 'heal'];
export const r2 = x => Math.round(x * 100) / 100,
  r3 = p => [r2(p.x), r2(p.y), r2(p.z)];
const zero = () => ({
  p: V(),
  v: V(),
  yaw: 0,
  pitch: 0,
  grounded: true,
  sliding: false,
  sprint: false,
  ads: false,
  zip: false,
  climb: false,
  crouch: 0,
  act: 0, // what the hands are doing, see acts.js
  weapon: DEFAULT_LOADOUT.pri
});
export class Player {
  constructor(id, o) {
    this.id = id;
    Object.assign(
      this,
      {
        name: 'Player',
        color: COLORS[id % 10],
        team: 0,
        bot: false,
        alive: false,
        hp: 100,
        sh: 100,
        k: 0,
        d: 0,
        a: 0,
        score: 0, // what the match is about: kills, zones or the rung in Gun Game
        pts: 0, // see points.js
        w: 0,
        streak: 0,
        dmg: 0,
        ping: 0,
        ...DEFAULT_LOADOUT
      },
      o
    );
    this.s = zero();
    this.buf = [];
    this.off = null;
    this.jit = 20;
    this.from = {}; // points by source, only what this machine has seen
    this.dmgBy = new Map();
    this.vs = new Map(); // tally against every other player, see against()
    this.lastHit = -99;
    this.multi = 0;
    this.lastKill = -99;
    this.resist = 1; // damage scale while an ultimate runs
    this.resistT = 0;
    this.heal = null; // steps still to come after a kill
    this.spotT = -9;
    this.stepD = this.glowT = 0;
  }
  /** forgets how the others were seen so far: their positions now come over another way, with other clocks */
  resync() {
    this.buf = [];
    this.raw = this.off = null;
    this.lastT = undefined;
    this.jit = 20;
    this.iv = this.dl = this.pend = 0;
  }
  /** k: kills on that player, run: how many of them since that player last struck back */
  against(id) {
    if (!this.vs.has(id)) this.vs.set(id, { k: 0, run: 0 });
    return this.vs.get(id);
  }
  earn(source, n) {
    this.pts += n;
    this.from[source] = (this.from[source] || 0) + n;
  }
  pub() {
    const { id, name, color, team, bot, alive, k, d, a, score, pts, dmg, w, pri, spe, ult } = this;
    return { id, name, color, team, bot, alive, k, d, a, score, pts, dmg, w, pri, spe, ult, p: r3(this.s.p) };
  }
}
/**
 * How far the body tips over and which way: f ahead, r to the right, as angles; legs is the turn of the hips in a slide.
 * A run leans into its direction. A slide goes feet first with the back away from it, backwards it ends up on the back.
 */
export function leanOf(s) {
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw),
    r = s.v.x * cos - s.v.z * sin,
    f = -s.v.x * sin - s.v.z * cos,
    v = Math.hypot(r, f) || 1,
    o = { f: 0.06 + 0.1 * s.crouch, r: 0, legs: 0 };
  if (s.sliding) {
    const way = f / v > -0.25 ? 1 : -1;
    o.legs = Math.atan2(-r * way, f * way);
    o.f -= 0.5 * Math.cos(o.legs);
    o.r = 0.5 * Math.sin(o.legs);
  } else {
    o.f += 0.008 * f + (s.sprint ? (0.16 * f) / v : 0);
    o.r = 0.016 * r + (s.sprint ? (0.05 * r) / v : 0);
  }
  return o;
}
export function headOf(s, out = V()) {
  const cr = s.crouch,
    sl = s.sliding ? 1 : 0,
    lean = leanOf(s),
    th = -lean.f + s.pitch * 0.35,
    up = 0.58 * Math.cos(lean.r),
    x = 0.58 * Math.sin(lean.r),
    y = 0.92 - 0.42 * cr - 0.1 * sl + 0.09,
    z = 0.02 + 0.1 * cr + up * Math.sin(th);
  return out.set(s.p.x + z * Math.sin(s.yaw) + x * Math.cos(s.yaw), s.p.y + y + up * Math.cos(th), s.p.z + z * Math.cos(s.yaw) - x * Math.sin(s.yaw));
}
export const chestOf = (s, out = V()) => out.set(s.p.x, s.p.y + 1.22 - 0.47 * s.crouch - 0.1 * (s.sliding ? 1 : 0), s.p.z);
const b1 = V(),
  c1 = V(),
  w0 = V();
/** closest approach between a ray and a segment: {t along ray, dist, point on segment} */
export function raySeg(o, d, a, b) {
  const u = b1.subVectors(b, a),
    w = w0.subVectors(o, a),
    B = d.dot(u),
    C = u.dot(u),
    D = d.dot(w),
    E = u.dot(w),
    den = C - B * B;
  let s = den > 1e-6 ? clamp((E - B * D) / den, 0, 1) : 0,
    t = Math.max(0, s * B - D);
  s = C > 0 ? clamp((t * B + E) / C, 0, 1) : 0;
  const p = a.clone().addScaledVector(u, s);
  t = Math.max(0, c1.subVectors(p, o).dot(d));
  return { t, dist: c1.copy(o).addScaledVector(d, t).distanceTo(p), p };
}
