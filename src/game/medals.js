// What is special about a kill. The same list feeds the chips under the crosshair and the choice of the best kill of a round.
const MULTI = { 2: 'Double Kill', 3: 'Triple Kill', 4: 'Quad Kill', 5: 'Penta Kill', 6: 'Annihilation' },
  STREAK = { 5: ['Killing Spree', 100], 8: ['Unstoppable', 150], 12: ['Untouchable', 250] };

/** unanswered kills after which somebody is your nemesis */
export const NEMESIS = 3;
/** kill: 'kill' event with `sd`, 1 or 2 for ending a streak of five or eight, `rv`, the unanswered kills it pays back, and `run`, the killer's own. Returns [name, points, big]. */
export function medals(e) {
  const L = [],
    add = (when, ...m) => when && L.push(m);
  add(e.m >= 2, MULTI[Math.min(e.m, 6)], 50 * (e.m - 1), e.m > 2);
  if (STREAK[e.st]) add(true, ...STREAK[e.st], true);
  add(e.fb, 'First Blood', 100, true);
  add(e.cb, 'Comeback', 50);
  add(e.av && !e.rv, 'Avenger', 50);
  add(e.rv >= NEMESIS, 'Revenge', 75, true);
  add(e.rv > 0 && e.rv < NEMESIS, 'Payback', 25);
  add(e.run === NEMESIS, 'Nemesis', 50);
  add(e.c && e.w !== 'knife', 'Headshot', 50);
  add(e.c && e.w === 'knife', 'Backstab', 50);
  add(!e.c && e.w === 'knife', 'Blade Work', 25);
  add(e.ds >= 38 && e.w !== 'fall', 'Longshot', 50);
  add(e.sd, 'Shutdown', 75 * e.sd, e.sd > 1);
  add(e.w === 'melee', 'Knockout', 25);
  add(e.w === 'slam', 'Ground Zero', 25);
  add(e.w === 'strike', 'Special Delivery', 25);
  add(e.w === 'crate', 'Dead Weight', 100, true);
  add(e.w === 'fall', 'Long Way Down', 25);
  add(e.gh, 'Afterlife', 25);
  add(e.lo, 'Close Call', 25);
  return L;
}
