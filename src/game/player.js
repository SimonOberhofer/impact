// Players, their colours, the match rules and the shape of a body for hit tests.
import { V, clamp } from '../util.js';
import { DEFAULT_LOADOUT, TRAITS } from '../weapons/data.js';
import { LADDER } from './gungame.js';
import { cleanLoadout, lifeOf } from './loadout.js';

export const COLORS = [
  '#e5484d',
  '#3e8bff',
  '#2fb67c',
  '#f2c230',
  '#a66bff',
  '#2cc4c9',
  '#ff7ab8',
  '#a3c43a',
  '#e8eaed',
  '#6c7583',
  '#ff8a3d',
  '#99623a'
];
/** Players in a match at most. The host sends everybody's place to everybody and thinks for all bots, so both grow faster than this
 *  number, and with sixteen every second life on Terminal and Citadel started in sight of an enemy. There are as many COLORS as seats */
export const SEATS = 12;
/** Everybody sees the own team in blue and the other one in red, whichever of the two it is: [own, other], see Game.side */
export const SIDES = [
  { name: 'Your team', color: '#3e8bff' },
  { name: 'Enemy team', color: '#e5484d' }
];
/** team: two even teams. sides: two that are not even, see roles.js; solo: and everybody still plays for themselves.
 *  kills: every kill is a point for the team, point: match point is worth a word, rounds: `time` is that of a round.
 *  desc reads its numbers from here. unit is what the score counts, time the length of a match in seconds,
 *  back: seconds until somebody who was killed can be back, long enough that a kill opens a gap: least in a duel, most where a zone is held. Chance only picks a mode for at least `from` players, and
 *  a map for it that is made for up to `room` of them or more. limits and times: limit and time by the number of players, bots
 *  included, see forHeads(). They come from measured matches of bots and make one of about five minutes in every mode, with two as well as
 *  with twelve */
export const MODES = {
  ffa: { name: 'Free for All', from: 2, limits: { 2: 10, 4: 12, 6: 20, 8: 20, 12: 25 }, team: false, time: 360, back: 3.5, unit: 'Kills', desc: '' },
  gun: {
    name: 'Gun Game',
    from: 2,
    limits: { 2: 10, 4: LADDER.length }, // so many weapons of the ladder
    team: false,
    time: 540,
    back: 3.5,
    unit: 'Weapon',
    desc: 'Every kill brings a new weapon.'
  },
  tdm: {
    name: 'Team Deathmatch',
    short: 'Team',
    from: 4,
    limits: { 2: 10, 4: 25, 6: 35, 8: 50, 12: 70 },
    team: true,
    kills: true,
    point: true,
    time: 480,
    back: 4.5,
    unit: 'Kills',
    get desc() {
      return `First team to ${this.limit} kills wins.`;
    }
  },
  zones: {
    name: 'Domination',
    from: 4,
    room: 8, // on the small maps everything is right beside a zone
    limit: 250,
    team: true,
    time: 480,
    back: 5,
    unit: 'Points',
    get desc() {
      return `Hold the zones A, B and C. First team to ${this.limit} points wins.`;
    }
  },
  hot: {
    name: 'Hardpoint',
    from: 4,
    room: 8,
    limits: { 2: 75, 4: 100, 6: 100, 8: 125, 12: 150 },
    team: true,
    time: 480,
    back: 5,
    unit: 'Points',
    every: 45, // seconds in one place
    get desc() {
      return `Hold the one zone, it moves every ${this.every} seconds. First team to ${this.limit} points wins.`;
    }
  },
  tags: {
    name: 'Kill Confirmed',
    from: 4,
    limits: { 2: 10, 4: 15, 6: 20, 8: 30, 12: 40 },
    team: true,
    point: true,
    time: 480,
    back: 4.5,
    unit: 'Tags',
    get desc() {
      return `Pick up the tags of the enemy to confirm a kill, and those of your team to deny one. First team to ${this.limit} wins.`;
    }
  },
  bomb: {
    name: 'Search and Destroy',
    short: 'S&amp;D',
    from: 4,
    room: 6,
    limits: { 6: 5, 8: 4 },
    team: true,
    point: true,
    rounds: true,
    time: 100,
    back: 3.4, // nobody is back before the next round
    unit: 'Rounds',
    get desc() {
      return `Plant the bomb or stop it, one life a round. First team to ${this.limit} rounds wins.`;
    }
  },
  infection: {
    name: 'Infection',
    from: 4,
    limits: { 2: 2, 12: 12 }, // only for the bars at the top: everybody is still there
    sides: true,
    names: ['Survivors', 'Infected'],
    times: { 4: 90, 5: 120, 6: 180 }, // with four, nobody was ever left after three minutes
    back: 4.5,
    unit: 'Players',
    get desc() {
      return `Whoever goes down turns. Survive for ${this.time / 60} minutes.`;
    }
  },
  juggernaut: {
    name: 'Juggernaut',
    from: 4,
    limit: 15,
    sides: true,
    solo: true,
    time: 420,
    back: 4.5,
    unit: 'Points',
    get desc() {
      return `All against the Juggernaut. Bring it down and be the next one. First to ${this.limit} points wins.`;
    }
  }
};
/** a number from a table by head count: what stands there for so many players, below and above it the first and the last one, and between
 *  two of them what lies in the middle, a multiple of five where the numbers are large */
export const forHeads = (table, n) => {
  const L = Object.keys(table).map(Number),
    k = clamp(n, L[0], L.at(-1)),
    to = L.find(x => x >= k),
    from = L.findLast(x => x <= k);
  if (to === from) return table[k];
  const v = table[from] + ((table[to] - table[from]) * (k - from)) / (to - from);
  return v < 15 ? Math.round(v) : 5 * Math.round(v / 5);
};
/** a colour that nobody has yet, looking from the given one on */
export const freeColor = (roster, from) => {
  const at = i => COLORS[(from + i) % COLORS.length];
  return at(
    Math.max(
      0,
      COLORS.findIndex((_, i) => !roster.some(p => p.color === at(i)))
    )
  );
};
/** what only the host knows about a player. Whoever takes over the room gets it; nothing but plain data, times in game.time */
export const CARRY = [
  'streak',
  'multi',
  'dry',
  'lastKill',
  'lastHit',
  'diedAt',
  'respawnAt',
  'readyAt',
  'safe',
  'resist',
  'resistT',
  'driveT',
  'uavT',
  'jamT',
  'crated',
  'soakT',
  'rushT',
  'plateT',
  'blindT',
  'blindBy',
  'using',
  'age',
  'tally'
];
const STRANGE = /[^\p{L}\p{N} _.\-!?]/gu;
/** a name as everybody may have it; empty if nothing is left of it */
export const cleanName = name =>
  String(name ?? '')
    .replace(STRANGE, '')
    .trim()
    .slice(0, 16)
    .trim();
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
        color: COLORS[id % COLORS.length],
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
        shots: 0, // and how many of them hit; like `from` only what this machine has seen, so only the own ones
        hits: 0,
        ping: 0,
        run: 0, // kills of this life that count for the streaks in `str`, which come at `need`; see streaks.js
        need: [],
        str: [],
        role: '', // see roles.js
        got: [null, null, null], // earned and not used yet, by tier
        ...DEFAULT_LOADOUT
      },
      o
    );
    this.s = zero();
    this.kit = lifeOf(DEFAULT_LOADOUT); // the loadout of this life
    this.traits = TRAITS; // and what it makes of its owner, see perks.js
    this.tags = new Map(); // whom this player has hit, and until when they show through walls because of it
    this.soakT = 0; // the last plate takes the rest of a hit again from then on
    this.rushT = 0; // faster until then, after a kill
    this.plateT = 0; // the last plate put in by hand
    this.supplyT = 0; // a hit with a grenade recharges it again from then on
    this.buf = [];
    this.off = null;
    this.jit = 20;
    this.from = {}; // points by source, only what this machine has seen
    this.dmgBy = new Map();
    this.vs = new Map(); // tally against every other player, see against()
    this.lastHit = -99;
    this.multi = 0;
    this.lastKill = -99;
    this.resist = 1; // damage scale while a streak runs
    this.resistT = 0;
    this.uavT = this.jamT = 0; // until when they last
    this.blindT = 0; // sees nothing until then, because of `blindBy`
    this.dry = 0; // lives in a row without a kill
    this.age = 0; // of this life, in seconds
    this.tally = {}; // see awards.js
    this.crated = false; // the heavy weapon came out of a Supply Drop
    this.spotT = -9;
    this.airT = this.glowT = 0;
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
    const { id, name, color, team, bot, alive, k, d, a, score, pts, dmg, w, run, need, str, got, role, kit } = this;
    return { id, name, color, team, bot, alive, k, d, a, score, pts, dmg, w, run, need, str, got, role, kit, ...cleanLoadout(this), p: r3(this.s.p) };
  }
}
export function headOf(s, out = V()) {
  const cr = s.crouch,
    sl = s.sliding ? 1 : 0,
    lean = 0.06 + 0.16 * (s.sprint ? 1 : 0) + 0.1 * cr - 0.5 * sl,
    th = -lean + s.pitch * 0.35,
    y = 0.92 - 0.42 * cr - 0.1 * sl + 0.09,
    z = 0.02 + 0.1 * cr + 0.58 * Math.sin(th);
  const k = s.big || 1; // see roles.js
  return out.set(s.p.x + k * z * Math.sin(s.yaw), s.p.y + k * (y + 0.58 * Math.cos(th)), s.p.z + k * z * Math.cos(s.yaw));
}
export const chestOf = (s, out = V()) => out.set(s.p.x, s.p.y + (s.big || 1) * (1.22 - 0.47 * s.crouch - 0.1 * (s.sliding ? 1 : 0)), s.p.z);
/** the place of a hit on somebody, written down from their feet, or the chest where nobody knows better */
export const spotOf = (s, at) => (at ? V(...at).add(s.p) : chestOf(s));
/** a place of a hit that came over the network: on the body and nowhere else */
export const onBody = at => [clamp(at[0], -0.8, 0.8), clamp(at[1], 0, 2.5), clamp(at[2], -0.8, 0.8)].map(r2);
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
