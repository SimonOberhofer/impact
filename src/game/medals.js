// What is special about a kill. The same table feeds the medals on the screen, the points and the choice of the best kill of a round.

/** unanswered kills after which somebody is your nemesis */
export const NEMESIS = 3;
/**
 * name; points; tier: 1 normal, 2 rare, 3 epic, which decides how big it enters and how it sounds;
 * why: one line below the name where that alone says too little (e: the 'kill' event, who: name of the victim).
 * How each one looks is in ui/emblems.js. Where two are worth the same, the one listed first counts more.
 */
export const MEDALS = {
  // how many in a row
  multi6: { name: 'Annihilation', points: 250, tier: 3, why: e => `${e.m} kills in a row` },
  multi5: { name: 'Penta Kill', points: 200, tier: 3 },
  multi4: { name: 'Quad Kill', points: 150, tier: 2 },
  multi3: { name: 'Triple Kill', points: 100, tier: 2 },
  multi2: { name: 'Double Kill', points: 50, tier: 1 },
  // how many in one life
  untouchable: { name: 'Untouchable', points: 250, tier: 3, why: () => '12 kills in one life' },
  unstoppable: { name: 'Unstoppable', points: 150, tier: 2, why: () => '8 kills in one life' },
  spree: { name: 'Killing Spree', points: 100, tier: 2, why: () => '5 kills in one life' },
  // how it was done
  collateral: { name: 'Collateral', points: 100, tier: 3, why: e => `${e.co} kills with one bullet` },
  noscope: { name: 'No Scope', points: 100, tier: 2 },
  crushed: { name: 'Dead Weight', points: 100, tier: 2, why: () => 'Crushed by your Supply Drop' },
  first: { name: 'First Blood', points: 100, tier: 2 },
  headshot: { name: 'Headshot Kill', points: 50, tier: 1 },
  backstab: { name: 'Backstab', points: 50, tier: 1 },
  longshot: { name: 'Longshot', points: 50, tier: 1, why: e => `From ${e.ds} metres` },
  blade: { name: 'Blade Work', points: 25, tier: 1 },
  airborne: { name: 'Airborne', points: 25, tier: 1 },
  knockout: { name: 'Knockout', points: 25, tier: 1 },
  sentback: { name: 'No Thanks', points: 75, tier: 2, why: () => 'With their own grenade' },
  bullseye: { name: 'Bullseye', points: 50, tier: 1 },
  attached: { name: 'Attached', points: 50, tier: 1 },
  burnt: { name: 'Well Done', points: 25, tier: 1 },
  dazzled: { name: 'Lights Out', points: 25, tier: 1, why: () => 'They never saw you' },
  slam: { name: 'Ground Zero', points: 25, tier: 1 },
  strike: { name: 'Special Delivery', points: 25, tier: 1 },
  fall: { name: 'Long Way Down', points: 25, tier: 1 },
  afterlife: { name: 'Afterlife', points: 25, tier: 1, why: () => 'You were already dead' },
  close: { name: 'Close Call', points: 25, tier: 1, why: e => (e.hp ? `Only ${e.hp} health left` : '') },
  // who it was
  shutdown2: { name: 'Shutdown', points: 150, tier: 2, why: (e, who) => `Ended ${who}'s streak of ${e.sn}` },
  shutdown: { name: 'Shutdown', points: 75, tier: 1, why: (e, who) => `Ended ${who}'s streak of ${e.sn}` },
  revenge: { name: 'Revenge', points: 75, tier: 2, why: (e, who) => `${who} had killed you ${e.rv} times in a row` },
  nemesis: { name: 'Nemesis', points: 50, tier: 1, why: (e, who) => `${NEMESIS} kills on ${who} in a row` },
  avenger: { name: 'Avenger', points: 50, tier: 1, why: (e, who) => `${who} had just killed one of us` },
  comeback: { name: 'Comeback', points: 50, tier: 1, why: () => 'First kill in a long time' },
  payback: { name: 'Payback', points: 25, tier: 1, why: (e, who) => `${who} got you last time` }
};
for (const [id, m] of Object.entries(MEDALS)) m.id = id;
const ORDER = Object.keys(MEDALS),
  STREAK = { 5: 'spree', 8: 'unstoppable', 12: 'untouchable' };

/** the medal for so many kills in quick succession, if there is one */
export const multi = n => (n >= 2 ? MEDALS['multi' + Math.min(n, 6)] : null);
/**
 * e: a 'kill' event with everything the host has written into it (see `credit` in host.js), `rv`, the unanswered kills it pays back,
 * and `run`, the killer's own. The best one comes first.
 */
export function medals(e) {
  const L = [multi(e.m), MEDALS[STREAK[e.st]], ...skill(e)],
    add = (when, id) => when && L.push(MEDALS[id]);
  add(e.fb, 'first');
  add(e.cb, 'comeback');
  add(e.av && !e.rv, 'avenger');
  add(e.rv > 0, e.rv >= NEMESIS ? 'revenge' : 'payback');
  add(e.run === NEMESIS, 'nemesis');
  return best(L.filter(Boolean));
}
/** the part of it that everybody can see in the kill itself */
export function skill(e) {
  const L = [],
    add = (when, id) => when && L.push(MEDALS[id]);
  add(e.co > 1, 'collateral');
  add(e.ns, 'noscope');
  add(e.c, e.w === 'knife' ? 'backstab' : 'headshot');
  add(!e.c && e.w === 'knife', 'blade');
  add(e.ds >= 38 && e.w !== 'fall', 'longshot');
  add(e.sd, e.sd > 1 ? 'shutdown2' : 'shutdown');
  add(e.ai, 'airborne');
  add(e.w === 'melee', 'knockout');
  add(e.bk, 'sentback');
  add(e.w === 'dagger', 'bullseye');
  add(e.on, 'attached');
  add(e.w === 'fire', 'burnt');
  add(e.bl, 'dazzled');
  add(e.w === 'slam', 'slam');
  add(e.w === 'strike', 'strike');
  add(e.w === 'crate', 'crushed');
  add(e.w === 'fall', 'fall');
  add(e.gh, 'afterlife');
  add(e.lo, 'close');
  return best(L);
}
const best = L => L.sort((a, b) => b.tier - a.tier || b.points - a.points || ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
