// A title for everybody after the match. The host counts what the kill feed does not show, and gives each player the one title they
// stand out in the most. A new title is one more line in AWARDS.
import { BLAST, THROWS, WEAPONS } from '../weapons/data.js';
import { ranking } from './points.js';

const s = n => (n === 1 ? '' : 's'),
  times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`),
  clock = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
/**
 * name; of: the number behind it, from a player and their tally (see count() below); min: less than that is nothing special;
 * text: what stands below the name; rare: counts so much more than the others. Only the best one of a match can have it.
 */
export const AWARDS = {
  head: { name: 'Most Headshots', of: (p, t) => t.head, min: 2, text: n => `${n} headshot${s(n)}`, rare: 1.2 },
  far: { name: 'Longest Kill', of: (p, t) => t.far, min: 30, text: n => `From ${n} metres` },
  falls: { name: 'Most Falls', of: (p, t) => t.falls, min: 1, text: n => `Fell off the map ${times(n)}`, rare: 1.2 },
  hands: { name: 'Up Close', of: (p, t) => t.hands, min: 2, text: n => `${n} kills with knife and fist`, rare: 1.2 },
  blast: { name: 'Demolition', of: (p, t) => t.blast, min: 3, text: n => `${n} kills with explosives` },
  double: { name: 'Two Birds', of: (p, t) => t.double, min: 2, text: n => `${n} kills with one bullet`, rare: 1.5 },
  multi: { name: 'Fastest Hands', of: (p, t) => t.multi, min: 3, text: n => `${n} kills in a row`, rare: 1.1 },
  spree: { name: 'Longest Streak', of: (p, t) => t.spree, min: 5, text: n => `${n} kills in one life`, rare: 1.1 },
  air: { name: 'High Flyer', of: (p, t) => t.air, min: 2, text: n => `${n} kills in mid-air`, rare: 1.2 },
  close: { name: 'Closest Call', of: (p, t) => t.close, min: 80, text: n => `A kill with ${101 - n} health left` },
  back: { name: 'Sweetest Revenge', of: (p, t) => t.back, min: 2, text: n => `Struck back ${times(n)}` },
  stop: { name: 'Party Pooper', of: (p, t) => t.stop, min: 1, text: n => `Ended ${n} streak${s(n)}` },
  first: { name: 'First Blood', of: (p, t) => t.first, min: 1, text: () => 'The first kill of the match', rare: 0.7 },
  help: { name: 'Most Assists', of: p => p.a, min: 2, text: n => `${n} assists` },
  zones: { name: 'Most Zones', of: (p, t) => t.zones, min: 2, text: n => `Captured ${n} zones`, rare: 1.2 },
  damage: { name: 'Most Damage', of: p => Math.round(p.dmg), min: 500, text: n => `${n} damage` },
  target: { name: 'Favourite Target', of: (p, t) => t.took, min: 600, text: n => `Took ${n} damage` },
  streaks: { name: 'Most Streaks', of: (p, t) => t.streaks, min: 2, text: n => `Called in ${n} streaks` },
  nades: { name: 'Heavy Rain', of: (p, t) => t.nades, min: 5, text: n => `Threw ${n} grenades` },
  life: { name: 'Longest Life', of: (p, t) => t.life, min: 45, text: n => `${clock(n)} without dying` },
  way: { name: 'Longest Way', of: (p, t) => t.way, min: 400, text: n => `${(n / 1000).toFixed(1)} km on foot` },
  flown: { name: 'Most Airtime', of: (p, t) => t.flown, min: 25, text: n => `${n} seconds off the ground` },
  still: { name: 'Best Hiding Place', of: (p, t) => t.still, min: 25, text: n => `${n} seconds without a step` },
  low: { name: 'Lowest Profile', of: (p, t) => t.low, min: 20, text: n => `Ducked for ${n} seconds` },
  again: { name: 'Never Gave Up', of: p => p.d, min: 6, text: n => `Came back ${times(n)}` },
  // nobody goes without: true for whoever gets it, best or not. The first that fits
  kills: { name: 'Made It Count', any: true, of: p => p.k, min: 1, text: n => `${n} kill${s(n)}` },
  part: { name: 'Team Player', any: true, of: p => p.a, min: 1, text: n => `${n} assist${s(n)}` },
  there: { name: 'Good Sport', any: true, of: () => 1, min: 1, text: () => 'Stayed to the end' }
};
/** so many titles are shown; bots only get one while there is room */
const PLACES = 6;
const EXPLOSIVE = new Set(Object.values(BLAST).flatMap(b => (b.r ? b.cause : []))),
  HANDS = new Set(['knife', 'melee']),
  HAND = new Set(Object.values(THROWS).map(t => t.ty));

const add = (p, k, n = 1) => p && (p.tally[k] = (p.tally[k] || 0) + n),
  most = (p, k, n) => p && n > (p.tally[k] || 0) && (p.tally[k] = n);

/** what an event adds to the tallies */
const COUNT = {
  kill(e) {
    const v = this.players.get(e.v),
      b = this.players.get(e.b);
    if (e.w === 'fall') add(v, 'falls');
    if (!b || b === v) return;
    add(b, `with.${e.w}`); // the weapon that is carried on the podium
    if (e.c && !HANDS.has(e.w)) add(b, 'head');
    if (e.w !== 'fall') most(b, 'far', e.ds);
    if (HANDS.has(e.w)) add(b, 'hands');
    if (EXPLOSIVE.has(e.w)) add(b, 'blast');
    if (e.ai) add(b, 'air');
    if (e.rv) add(b, 'back');
    if (e.sd) add(b, 'stop');
    if (e.fb) add(b, 'first');
    if (e.lo && e.hp > 0) most(b, 'close', 101 - e.hp);
    most(b, 'double', e.co || 0);
    most(b, 'multi', e.m);
    most(b, 'spree', e.st);
  },
  dmg(e) {
    if (e.b !== e.t) add(this.players.get(e.t), 'took', e.n);
  },
  cap(e) {
    for (const id of e.by) add(this.players.get(id), 'zones');
  },
  sup(e) {
    add(this.players.get(e.id), 'streaks');
  },
  proj(e) {
    if (HAND.has(e.ty)) add(this.players.get(e.id), 'nades');
  }
};

export const Awards = {
  count(e) {
    if (Object.hasOwn(COUNT, e.k)) COUNT[e.k].call(this, e);
  },
  /** what is counted all the time */
  watch(p, dt) {
    const { v, grounded, crouch } = p.s,
      speed = Math.hypot(v.x, v.z);
    p.age = (p.age || 0) + dt;
    most(p, 'life', p.age);
    if (!grounded) add(p, 'flown', dt);
    else if (speed > 0.5) add(p, 'way', speed * dt);
    else add(p, 'still', dt);
    if (crouch > 0.5 && grounded) add(p, 'low', dt);
  },
  /** [player, title, number], the ones that stand out the most first */
  awards() {
    const L = this.roster,
      number = (id, p) => Math.round(AWARDS[id].of(p, p.tally) || 0),
      best = [];
    for (const [id, a] of Object.entries(AWARDS)) {
      if (a.any) continue;
      const n = L.map(p => number(id, p)).sort((x, y) => y - x),
        [top, next = 0] = n;
      // two with the same number: neither of them is the best
      if (top < a.min || top === next) continue;
      const p = L.find(q => number(id, q) === top);
      best.push({ id, p, n: top, worth: (a.rare || 1) * (1 + Math.min(2, Math.log2(top / Math.max(next, a.min / 2)))) });
    }
    best.sort((x, y) => y.worth - x.worth);
    // every title has one owner, so the best one of each player is simply the first
    const out = new Map(),
      give = bot => {
        for (const b of best) if (b.p.bot === bot && !out.has(b.p.id) && (!bot || out.size < PLACES)) out.set(b.p.id, b);
      };
    give(false);
    for (const p of L.filter(q => !q.bot && !out.has(q.id))) {
      const any = Object.keys(AWARDS).filter(id => AWARDS[id].any && number(id, p) >= AWARDS[id].min),
        id = any.find(x => ![...out.values()].some(o => o.id === x)) || any[0];
      out.set(p.id, { id, p, n: number(id, p), worth: 0 });
    }
    give(true);
    return [...out.values()].sort((x, y) => y.worth - x.worth).map(({ id, p, n }) => [p.id, id, n]);
  },
  /** the best three, or of the team that has won, each with the weapon they killed most with */
  podium(win) {
    const L = ranking(this).filter(p => !this.teamWin || win < 0 || p.team === win),
      used = (p, id) => p.tally[`with.${id}`] || 0;
    return L.slice(0, 3).map(p => {
      const id = Object.keys(WEAPONS).reduce((a, b) => (used(p, b) > used(p, a) ? b : a));
      return [p.id, used(p, id) ? id : this.gunGame ? this.rung(p) : p.kit.pri];
    });
  }
};
