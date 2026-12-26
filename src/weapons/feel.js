// How every weapon feels in the hand: how it kicks back, its flash, smoke and spent cases. Nothing here changes what a shot does.
// The kicks themselves (`vm`, `shake`) are in data.js; a slower spring takes longer over the same way.
//
// push    the weapon thrown back into the hands: [swings a second, how fast that dies down]. Few swings are a heavy weapon
// flip    the same for the muzzle that climbs
// twist   degrees the view tilts with a shot, to the side the weapon pulls to; it never moves the aim
// punch   how far the view is pushed open
// flash   shape of the muzzle flash, see FLASH; its size is `flash` in data.js
// gap     metres behind the muzzle where a second flame comes out: the gap of a revolver
// smoke   how much of it a shot leaves
// case    what falls out: [shape, size, thrown out by every shot], see SHAPES in litter.js
// tail    how much of the shot rings on between the walls
// fall    the way a soldier breaks apart, see FALLS
import { FLASHCOL, WEAPONS } from './data.js';

export const FEEL = {
  m4: {
    push: [6.4, 0.5],
    flip: [5.4, 0.45],
    twist: 0.16,
    punch: 1.6,
    flash: 'star',
    smoke: 0.7,
    case: ['rifle', 1, true],
    tail: 0.4,
    fall: 'bullet'
  },
  mp5: {
    push: [7.6, 0.58],
    flip: [6.6, 0.52],
    twist: 0.1,
    punch: 0.9,
    flash: 'puff',
    smoke: 0.5,
    case: ['pistol', 1, true],
    tail: 0.3,
    fall: 'light'
  },
  vector: {
    push: [9, 0.6],
    flip: [8, 0.6],
    twist: 0.09,
    punch: 0.7,
    flash: 'puff',
    smoke: 0.45,
    case: ['pistol', 1.08, true],
    tail: 0.26,
    fall: 'light'
  },
  ak: {
    push: [4.4, 0.36],
    flip: [3.9, 0.32],
    twist: 0.42,
    punch: 2.9,
    flash: 'slant',
    smoke: 1.1,
    case: ['rifle', 1.06, true],
    tail: 0.5,
    fall: 'bullet'
  },
  m16: { push: [6, 0.48], flip: [5, 0.46], twist: 0.2, punch: 2, flash: 'star', smoke: 0.75, case: ['rifle', 1, true], tail: 0.48, fall: 'bullet' },
  fal: {
    push: [4, 0.44],
    flip: [3.8, 0.42],
    twist: 0.55,
    punch: 4.2,
    flash: 'prongs',
    smoke: 1.4,
    case: ['rifle', 1.18, true],
    tail: 0.62,
    fall: 'heavy'
  },
  m249: {
    push: [4.6, 0.62],
    flip: [4.2, 0.6],
    twist: 0.3,
    punch: 2.2,
    flash: 'tongue',
    smoke: 1,
    case: ['rifle', 1, true],
    tail: 0.5,
    fall: 'bullet'
  },
  python: {
    push: [4.2, 0.5],
    flip: [3, 0.5],
    twist: 0.9,
    punch: 6.2,
    flash: 'round',
    gap: 0.2,
    smoke: 2,
    case: ['pistol', 1.5],
    tail: 0.6,
    fall: 'heavy'
  },
  lever: { push: [3.6, 0.52], flip: [3.3, 0.5], twist: 0.7, punch: 6, flash: 'round', smoke: 2.8, case: ['rifle', 1.12], tail: 0.62, fall: 'heavy' },
  r870: { push: [3.4, 0.5], flip: [3, 0.48], twist: 1.1, punch: 8.5, flash: 'burst', smoke: 3.4, case: ['hull', 1], tail: 0.6, fall: 'pellets' },
  aa12: {
    push: [3.8, 0.66],
    flip: [3.6, 0.62],
    twist: 0.5,
    punch: 4.6,
    flash: 'burst',
    smoke: 1.9,
    case: ['hull', 1, true],
    tail: 0.45,
    fall: 'pellets'
  },
  awm: { push: [2.9, 0.56], flip: [2.7, 0.55], twist: 1, punch: 9, flash: 'brake', smoke: 3, case: ['rifle', 1.55], tail: 0.8, fall: 'heavy' },
  m79: { push: [3.1, 0.6], flip: [3, 0.55], twist: 0.8, punch: 6, flash: 'cough', smoke: 3, case: ['can', 1], tail: 0.4, fall: 'blast' },
  fusion: { push: [4.2, 0.75], flip: [3.4, 0.72], twist: 0.6, punch: 6.5, flash: 'plasma', smoke: 0, tail: 0.5, fall: 'energy' },
  beam: { push: [8, 0.9], flip: [6, 0.9], twist: 0.02, punch: 0.4, flash: 'dot', smoke: 0, tail: 0.2, fall: 'energy' },
  rpg: { push: [2.4, 0.6], flip: [2.3, 0.6], twist: 1.4, punch: 10.5, flash: 'cough', smoke: 4, tail: 0.6, fall: 'blast' },
  knife: { push: [5.2, 0.42], flip: [4.6, 0.38], twist: 0, punch: 0, smoke: 0, tail: 0.2, fall: 'blade' }
};
/**
 * Shapes of a muzzle flash, for the hands and for everybody else.
 * rays     flames to the sides: how many, or their angles in degrees (0 to the right, 90 up) where the muzzle always throws them the same way
 * out      their length, `thin` their width; core: the ball in the middle; tongue: the flame ahead, `fat` its width. A half is as wide as the picture
 * last     seconds it stays
 */
export const FLASH = {
  star: { rays: 5, out: 0.92, thin: 0.17, core: 0.42, tongue: 0.72, fat: 0.3, last: 0.042 },
  puff: { rays: 8, out: 0.6, thin: 0.3, core: 0.56, tongue: 0.36, fat: 0.46, last: 0.034 },
  slant: { rays: [62, 18, 128, 205, 300], out: 0.98, thin: 0.22, core: 0.4, tongue: 0.85, fat: 0.34, last: 0.05 },
  prongs: { rays: 3, out: 1, thin: 0.24, core: 0.44, tongue: 1, fat: 0.3, last: 0.05 },
  tongue: { rays: 6, out: 0.7, thin: 0.2, core: 0.44, tongue: 1, fat: 0.42, last: 0.04 },
  round: { rays: 9, out: 0.74, thin: 0.4, core: 0.74, tongue: 0.8, fat: 0.62, last: 0.06 },
  burst: { rays: 11, out: 0.95, thin: 0.3, core: 0.7, tongue: 1, fat: 0.8, last: 0.065 },
  brake: { rays: [0, 12, -12, 180, 168, 192], out: 1, thin: 0.2, core: 0.4, tongue: 0.5, fat: 0.3, last: 0.06 },
  cough: { rays: 7, out: 0.45, thin: 0.4, core: 0.6, tongue: 0.45, fat: 0.7, last: 0.05 },
  plasma: { rays: [90, 210, 330], out: 1, thin: 0.12, core: 0.6, tongue: 0.9, fat: 0.24, last: 0.075 },
  dot: { rays: 4, out: 0.5, thin: 0.1, core: 0.5, tongue: 0.3, fat: 0.2, last: 0.045 }
};
/** the angles of the side flames in radians */
export const flames = f =>
  Array.isArray(f.rays) ? f.rays.map(a => (a * Math.PI) / 180) : Array.from({ length: f.rays }, (_, i) => (i / f.rays) * 6.283 + (i % 2) * 0.22);
/** how a room answers a shot, from 0 under the open sky, where the echo of the shot does it, to 1 under a roof */
export const ringing = (id, roof) => FEEL[id].tail * (0.45 + 1.25 * roof);

/**
 * How a soldier falls into pieces. All of them are thrown along the shot with the `force` of the weapon in data.js.
 * near     metres around the hit in which the pieces get most of it: `blow` times the force, all the others `rest` times
 * lift     metres a second upwards, scatter: the same in any direction, spin: how fast they tumble
 * weight   how fast they come down, 1 as everything does
 * burn     colour in which the pieces glow away; without it they glow like ash
 */
const FALLS = {
  // the strings are cut: it drops where it stood
  light: { near: 0.28, blow: 1.15, rest: 0.28, lift: 1.1, scatter: 1, spin: 0.7, weight: 1.1 },
  bullet: { near: 0.32, blow: 1.35, rest: 0.45, lift: 1.7, scatter: 1.2, spin: 1, weight: 1 },
  // what is hit flies far, the rest folds up behind it
  heavy: { near: 0.36, blow: 2, rest: 0.5, lift: 2, scatter: 1.1, spin: 1.3, weight: 1 },
  pellets: { near: 0.75, blow: 1.35, rest: 0.8, lift: 2.6, scatter: 2.4, spin: 1.6, weight: 1 },
  // away from below the feet instead of along the shot
  blast: { near: 9, blow: 0.95, rest: 0.95, lift: 4.4, scatter: 1.8, spin: 2, weight: 0.95, round: true },
  blade: { near: 0.3, blow: 0.75, rest: 0.12, lift: 0.7, scatter: 0.4, spin: 0.35, weight: 1.05 },
  // in one go, hardly any scatter
  fist: { near: 9, blow: 0.95, rest: 0.95, lift: 2.8, scatter: 0.7, spin: 0.8, weight: 1 },
  energy: { near: 0.4, blow: 0.6, rest: 0.18, lift: 1.3, scatter: 0.8, spin: 0.5, weight: 0.16, burn: true },
  crush: { near: 9, blow: 0.2, rest: 0.2, lift: 1.6, scatter: 2.6, spin: 1.2, weight: 1.2 }
};
/**
 * What bursts out of a soldier who goes down, by the same names as FALLS. The colours are those of dust, metal and fire, only
 * energy has the colour of its weapon.
 * jet      clouds of dust that leave on the far side, streaks: glowing splinters on the same way, chips: solid pieces of armour that lie there afterwards
 * wide     how far all of it fans out around the shot, 0 is a line and 1 goes everywhere, speed: metres a second
 * heat     short flames of hot gas in the middle of it
 * trail    seconds in which fast pieces draw dust behind them, embers: they smoulder on the way, arcs: sparks jump across them
 */
const BURSTS = {
  light: { jet: 4, streaks: 7, chips: 2, wide: 0.35, speed: 7, trail: 0 },
  bullet: { jet: 6, streaks: 11, chips: 4, wide: 0.28, speed: 10, trail: 0.25 },
  heavy: { jet: 8, heat: 1, streaks: 16, chips: 6, wide: 0.16, speed: 16, trail: 0.4 },
  pellets: { jet: 8, heat: 2, streaks: 18, chips: 8, wide: 0.6, speed: 11, trail: 0.4 },
  blast: { jet: 5, heat: 4, streaks: 8, chips: 7, wide: 1, speed: 8, trail: 0.7, embers: true },
  blade: { jet: 1, streaks: 5, chips: 1, wide: 0.2, speed: 5, trail: 0 },
  fist: { jet: 6, streaks: 3, chips: 4, wide: 0.5, speed: 6, trail: 0.25 },
  energy: { jet: 2, streaks: 20, chips: 2, wide: 0.7, speed: 5, trail: 0, arcs: true },
  crush: { jet: 6, streaks: 0, chips: 5, wide: 0.9, speed: 4, trail: 0 }
};
/** what is not a weapon, by the cause in a `kill` event: how hard it throws, and how the body falls */
const CAUSES = {
  melee: [13, 'fist'],
  slam: [9, 'blast'],
  strike: [9, 'blast'],
  bomb: [13, 'blast'],
  grenade: [9, 'blast'],
  sticky: [10, 'blast'],
  fire: [2, 'light'],
  dagger: [5, 'heavy'],
  crate: [12, 'crush'],
  sentry: [4, 'bullet'],
  drone: [4, 'light'],
  fall: [1, 'crush']
};
export const fallOf = w => {
  const [force, how] = WEAPONS[w] ? [WEAPONS[w].force, FEEL[w].fall] : CAUSES[w] || [4, 'bullet'];
  return { force, ...FALLS[how], burst: BURSTS[how], burn: FALLS[how].burn && FLASHCOL[WEAPONS[w].tracer].map(c => c * 0.4) };
};

/**
 * What a blast looks like, by its type in BLAST; `m` is a machine that is shot to pieces.
 * fire     clouds of flame, sparks: splinters that glow, smoke: [clouds, grey], how dark it is
 * dirt     how much of the ground goes up in a column, chunks: solid pieces of it
 * mark     what stays on the ground, see KINDS in decals.js, and its size as a share of the radius; without it something else sees to the ground
 * drops    burning fuel that sprays out, shards: pieces of glass
 * size     how big it looks, for what has no blast of its own. What is missing here only throws a few sparks
 */
export const BOOMS = {
  g: { fire: 9, sparks: 70, smoke: [10, 0.3], dirt: 0.8, chunks: 16, mark: ['scorch', 0.36] },
  sticky: { fire: 12, sparks: 56, smoke: [10, 0.22], dirt: 0.7, chunks: 14, mark: ['scorch', 0.4] },
  fire: { size: 3.4, fire: 20, sparks: 24, smoke: [3, 0.1], dirt: 0, chunks: 0, drops: 34, shards: 26 },
  flash: { size: 2.4, fire: 0, sparks: 70, smoke: [6, 0.75], dirt: 0, chunks: 0, mark: ['scorch', 0.16] },
  smoke: { size: 1.2, fire: 0, sparks: 10, smoke: [8, 0.7], dirt: 0, chunks: 0, mark: ['scorch', 0.14] },
  n: { fire: 14, sparks: 40, smoke: [12, 0.2], dirt: 0.7, chunks: 14, mark: ['scorch', 0.42] },
  r: { fire: 24, sparks: 46, smoke: [18, 0.1], dirt: 0.8, chunks: 24, mark: ['scorch', 0.42] },
  bomb: { fire: 24, sparks: 50, smoke: [22, 0.18], dirt: 2.6, chunks: 40, mark: ['scorch', 0.75] },
  a: { fire: 16, sparks: 34, smoke: [14, 0.16], dirt: 1.9, chunks: 26, mark: ['scorch', 0.5] },
  s: { fire: 0, sparks: 24, smoke: [6, 0.4], dirt: 1.1, chunks: 34, mark: ['crack', 0.36] },
  m: { fire: 7, sparks: 50, smoke: [9, 0.08], dirt: 0, chunks: 0, mark: ['scorch', 0.5] }
};
/** what a bullet knocks out of each ground, see surfaceOf(): glowing sparks, clouds of dust, splinters, and the colour of the dust */
export const IMPACTS = {
  stone: { sparks: 5, dust: 2, bits: 5, tint: [0.5, 0.48, 0.45] },
  metal: { sparks: 14, dust: 0, bits: 0, tint: [0.3, 0.3, 0.3] },
  wood: { sparks: 1, dust: 1, bits: 8, tint: [0.42, 0.33, 0.24], splinters: true },
  soft: { sparks: 0, dust: 2, bits: 9, tint: [0.3, 0.25, 0.19] },
  glass: { sparks: 3, dust: 0, bits: 11, tint: [0.7, 0.75, 0.8], splinters: true }
};
