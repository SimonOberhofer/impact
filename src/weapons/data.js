// Balance and feel data. Damage is measured against 200 effective health (100 shield + 100 health).
//
// slot       0 primary, 1 special, 2 heavy, 3 knife
// mode       auto | semi | burst | charge | beam | launch | blade
// r0, r1     full damage up to r0 metres, falling to `min` at r1
// ads        seconds to aim down the sight, `zoom` its magnification
// spread     hip-fire cone in degrees (see hipSpread), `adsSpread` while aiming; bloom adds up while firing
// magnet     degrees of bullet bend towards a target
// kick       camera recoil [up, side], kickRet how fast it settles
// vm         recoil of the weapon itself
// bot        [preferred distance, seconds between shots on top of the fire rate]
// botUse     distances at which a bot takes up this special weapon: from, to
// force      how hard a kill throws the pieces
// equip      seconds to take it up
// shell      rounds go in one by one
// pierce     share of the damage that is left behind every body the bullet goes through; without it the first one stops it
// How a weapon kicks in the hand, its flash, smoke and spent cases are in feel.js.
// How long a reload takes is not written here: it lasts as long as its animation, see `dur` in clips.js.
export const WEAPONS = {
  m4: {
    name: 'M4A1', type: 'Assault Rifle', slot: 0, desc: 'Steady, accurate, good at everything.',
    mode: 'auto', rpm: 650, mag: 30,
    body: 19, crit: 28, r0: 22, r1: 42, min: 0.55, zoom: 1.5, ads: 0.156, spread: 1.15, adsSpread: 0.1, bloom: 0.22, bloomMax: 1.6, magnet: 1,
    kick: [0.42, 0.22], kickRet: 9, vm: { z: 0.026, up: 2.3, roll: 1.4, y: 0.002 }, move: 1, shake: 0.34, equip: 0.51,
    tracer: 'rifle', flash: 0.8, reticle: 'cross', bot: [14, 0], force: 4
  },
  mp5: {
    name: 'MP5', type: 'Submachine Gun', slot: 0, desc: 'Fast hands, fast feet. Rules close quarters.',
    mode: 'auto', rpm: 800, mag: 30,
    body: 16, crit: 21, r0: 13, r1: 28, min: 0.45, zoom: 1.35, ads: 0.115, spread: 0.8, adsSpread: 0.2, bloom: 0.13, bloomMax: 1.2, magnet: 1.15,
    kick: [0.24, 0.17], kickRet: 11, vm: { z: 0.018, up: 1.5, roll: 1.1, y: 0.001 }, move: 1.07, shake: 0.24, equip: 0.4,
    tracer: 'pistol', flash: 0.6, reticle: 'cross', bot: [9, 0], force: 4
  },
  vector: {
    name: 'KRISS Vector', type: 'Submachine Gun', slot: 0, desc: 'Nothing kills faster up close, and nothing is empty sooner.',
    mode: 'auto', rpm: 1100, mag: 25,
    body: 15, crit: 18, r0: 9, r1: 21, min: 0.5, zoom: 1.3, ads: 0.11, spread: 0.95, adsSpread: 0.3, bloom: 0.09, bloomMax: 1.3, magnet: 1.3,
    kick: [0.13, 0.2], kickRet: 12, vm: { z: 0.012, up: 0.8, roll: 1, y: 0.001 }, move: 1.06, shake: 0.2, equip: 0.42,
    tracer: 'pistol', flash: 0.55, reticle: 'cross', bot: [6, 0], force: 3.5
  },
  ak: {
    name: 'AK-47', type: 'Assault Rifle', slot: 0, desc: 'Hits like a truck and kicks like one.',
    mode: 'auto', rpm: 540, mag: 30,
    body: 23, crit: 35, r0: 26, r1: 50, min: 0.6, zoom: 1.45, ads: 0.192, spread: 1.65, adsSpread: 0.1, bloom: 0.36, bloomMax: 2.4, magnet: 0.9,
    kick: [0.95, 0.42], kickRet: 6.5, vm: { z: 0.042, up: 4.4, roll: 2.6, y: 0.004 }, move: 0.97, shake: 0.58, equip: 0.59,
    tracer: 'rifle', flash: 1.05, reticle: 'cross', bot: [16, 0.02], force: 5
  },
  m16: {
    name: 'M16A4', type: 'Burst Rifle', slot: 0, desc: 'Three rounds per pull, best through the ACOG.',
    mode: 'burst', burst: 3, burstRpm: 950, rpm: 156, mag: 30,
    body: 23, crit: 34, r0: 34, r1: 58, min: 0.6, zoom: 2.1, ads: 0.179, spread: 1.1, adsSpread: 0.05, bloom: 0.3, bloomMax: 1.8, magnet: 0.85,
    kick: [0.62, 0.2], kickRet: 8, vm: { z: 0.032, up: 3.4, roll: 1.6, y: 0.003 }, move: 0.98, shake: 0.42, equip: 0.56, scoped: true,
    tracer: 'rifle', flash: 0.85, reticle: 'chevron', bot: [24, 0], force: 4
  },
  // semi-automatic: as fast as the finger, but every shot has to come back down first
  fal: {
    name: 'FN FAL', type: 'Battle Rifle', slot: 0, desc: 'One heavy round per pull. Finds its rhythm at range.',
    mode: 'semi', rpm: 260, mag: 20,
    body: 40, crit: 67, r0: 36, r1: 64, min: 0.7, zoom: 1.75, ads: 0.185, spread: 1.4, adsSpread: 0.03, bloom: 0.8, bloomMax: 2.6, magnet: 0.85,
    kick: [1.45, 0.4], kickRet: 8.5, vm: { z: 0.06, up: 6, roll: 2.6, y: 0.006 }, move: 0.97, shake: 0.66, equip: 0.58, pierce: 0.6,
    tracer: 'rifle', flash: 1.15, reticle: 'chevron', bot: [23, 0.12], force: 5.5
  },
  // steady: rounds of sustained fire after which spread and recoil are down to `steadyTo`
  m249: {
    name: 'M249', type: 'Light Machine Gun', slot: 0, desc: 'A hundred rounds. The longer it fires, the steadier it gets.',
    mode: 'auto', rpm: 720, mag: 100, steady: 14, steadyTo: 0.35,
    body: 18, crit: 25, r0: 28, r1: 54, min: 0.65, zoom: 1.5, ads: 0.29, spread: 3.2, adsSpread: 0.75, bloom: 0, bloomMax: 0, magnet: 0.9,
    kick: [0.72, 0.42], kickRet: 8, vm: { z: 0.032, up: 2.2, roll: 2, y: 0.003 }, move: 0.88, shake: 0.44, equip: 0.8,
    tracer: 'rifle', flash: 1.1, reticle: 'cross', bot: [18, 0], force: 4.5
  },
  python: {
    name: 'Colt Python', type: 'Revolver', slot: 0, desc: 'Six rounds of .357. Three shots, if one hits the head.',
    mode: 'semi', rpm: 165, mag: 6,
    body: 55, crit: 92, r0: 26, r1: 48, min: 0.55, zoom: 1.45, ads: 0.148, spread: 0.9, adsSpread: 0.02, bloom: 1.5, bloomMax: 3, magnet: 1.15,
    kick: [2.6, 0.55], kickRet: 7, vm: { z: 0.085, up: 17, roll: 5, y: 0.012 }, move: 1.02, shake: 1, equip: 0.48, pierce: 0.6,
    tracer: 'pistol', flash: 1.35, drum: true, reticle: 'ring', bot: [17, 0.12], force: 5.5
  },
  // no scope and no spread to speak of: two shots do it if one of them is a headshot. Rounds go in one by one
  lever: {
    name: 'Model 1894', type: 'Lever-Action Rifle', slot: 0, desc: 'Two shots, if one hits the head. The steadiest rifle from the hip.',
    mode: 'semi', rpm: 86, mag: 8, shell: true,
    body: 90, crit: 150, r0: 30, r1: 54, min: 0.7, zoom: 1.65, ads: 0.15, spread: 0.45, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 0.95,
    kick: [3.1, 0.5], kickRet: 7, vm: { z: 0.1, up: 9, roll: 3.5, y: 0.012 }, move: 1.03, shake: 1.05, equip: 0.48, bolt: true, pierce: 0.7,
    tracer: 'rifle', flash: 1.3, reticle: 'ring', bot: [20, 0.18], force: 6.5
  },
  r870: {
    name: 'Remington 870', type: 'Shotgun', slot: 1, desc: 'Pump action. Two good hits, up to twelve metres.',
    mode: 'semi', rpm: 80, mag: 5, reserve: 4, reserveMax: 12, brick: 4, shell: true,
    body: 15, crit: 16, pellets: 12, cone: 2.4, adsCone: 1.9, r0: 11, r1: 21, min: 0.12, zoom: 1.2, ads: 0.14, spread: 0, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 1.3,
    kick: [4.6, 0.9], kickRet: 6, vm: { z: 0.13, up: 13, roll: 5, y: 0.02 }, move: 1, shake: 1.6, equip: 0.51, pump: true,
    tracer: 'pellet', flash: 1.5, loud: true, reticle: 'spread', bot: [5, 0.1], botUse: [0, 12], force: 8
  },
  aa12: {
    name: 'AA-12', type: 'Automatic Shotgun', slot: 1, desc: 'Hold the trigger and walk forward.',
    mode: 'auto', rpm: 300, mag: 8, reserve: 8, reserveMax: 24, brick: 8,
    body: 8, crit: 10, pellets: 8, cone: 3.3, adsCone: 2.8, r0: 6, r1: 14, min: 0.12, zoom: 1.2, ads: 0.19, spread: 0, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 1.2,
    kick: [1.5, 0.6], kickRet: 7, vm: { z: 0.07, up: 4, roll: 2.6, y: 0.008 }, move: 0.95, shake: 0.9, equip: 0.61,
    tracer: 'pellet', flash: 1.3, loud: true, reticle: 'spread', bot: [4, 0.05], botUse: [0, 7], force: 7
  },
  awm: {
    name: 'AWM', type: 'Sniper Rifle', slot: 1, desc: 'Bolt action. A headshot always ends it.',
    mode: 'semi', rpm: 62, mag: 4, reserve: 4, reserveMax: 10, brick: 3,
    body: 120, crit: 300, r0: 90, r1: 140, min: 0.8, zoom: 4.2, ads: 0.234, spread: 3.4, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 0.28, aimOnly: true,
    kick: [4.8, 0.8], kickRet: 5, vm: { z: 0.12, up: 10, roll: 4, y: 0.015 }, move: 0.95, shake: 1.7, equip: 0.64, bolt: true, scoped: true, fullScope: true, glint: true, pierce: 0.85,
    tracer: 'sniper', flash: 1.6, loud: true, reticle: 'dot', bot: [34, 0.3], botUse: [24, 99], force: 8
  },
  m79: {
    name: 'M79', type: 'Grenade Launcher', slot: 1, desc: 'Lobs a 40 mm grenade. Aim high, stay clear.',
    mode: 'launch', shot: 'n', speed: 34, rpm: 60, mag: 1, reserve: 4, reserveMax: 8, brick: 3,
    body: 150, crit: 150, r0: 99, r1: 99, min: 1, zoom: 1.25, ads: 0.17, spread: 0.3, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 0,
    kick: [3.4, 0.7], kickRet: 6, vm: { z: 0.12, up: 10, roll: 4, y: 0.016 }, move: 1, shake: 1.2, equip: 0.53,
    tracer: '', flash: 1.2, reticle: 'arc', bot: [13, 0.3], botUse: [9, 20], force: 9
  },
  fusion: {
    name: 'Fusion Rifle', type: 'Prototype', slot: 1, desc: 'Hold to charge, then seven plasma bolts at once.',
    mode: 'charge', charge: 0.7, rpm: 90, mag: 4, reserve: 4, reserveMax: 12, brick: 4,
    body: 36, crit: 36, pellets: 7, boltGap: 0.024, cone: 2.3, adsCone: 0.95, r0: 17, r1: 32, min: 0.35, zoom: 1.45, ads: 0.156, spread: 0, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 1.1,
    kick: [3.4, 0.8], kickRet: 6, vm: { z: 0.11, up: 8, roll: 4, y: 0.016 }, move: 0.98, shake: 1.3, equip: 0.53,
    tracer: 'fusion', flash: 1.3, reticle: 'charge', bot: [12, 0.2], botUse: [4, 17], force: 5.5
  },
  beam: {
    name: 'Beam Rifle', type: 'Prototype', slot: 1, desc: 'A constant beam that burns hotter the longer it stays on target.',
    mode: 'beam', rpm: 720, mag: 60, reserve: 40, reserveMax: 180, brick: 50,
    body: 12, crit: 16, ramp: 0.75, rampTime: 1.1, r0: 24, r1: 34, min: 0.35, zoom: 1.5, ads: 0.17, spread: 0.12, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 1.1,
    kick: [0.05, 0.05], kickRet: 10, vm: { z: 0.004, up: 0.2, roll: 0.2, y: 0 }, move: 0.98, shake: 0.08, equip: 0.53,
    tracer: 'beam', flash: 0.45, reticle: 'beam', bot: [14, 0], botUse: [4, 24], force: 4
  },
  rpg: {
    name: 'RPG-7', type: 'Rocket Launcher', slot: 2, desc: 'One rocket. Clears rooms, including yours.',
    mode: 'launch', shot: 'r', speed: 44, rpm: 50, mag: 1, reserve: 0,
    body: 260, crit: 260, r0: 99, r1: 99, min: 1, zoom: 1.3, ads: 0.234, spread: 0.3, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 0,
    kick: [5.5, 1.2], kickRet: 5, vm: { z: 0.17, up: 9, roll: 6, y: 0.02 }, move: 0.92, shake: 2.1, equip: 0.8,
    tracer: '', flash: 1.9, loud: true, reticle: 'corners', bot: [16, 0.4], force: 9
  },
  // always with you, on the third key. body: quick slash, crit: the same from behind; the reach is r0
  knife: {
    name: 'Combat Knife', type: 'Blade', slot: 3, desc: 'Light on your feet. One stab in the back is enough.',
    mode: 'blade', rpm: 143, mag: 1, stab: { dmg: 130, back: 250, reach: 2.6, every: 0.95 },
    body: 70, crit: 100, r0: 2.75, r1: 3, min: 1, zoom: 1, ads: 0.2, spread: 0, adsSpread: 0, bloom: 0, bloomMax: 0, magnet: 0,
    kick: [0, 0], kickRet: 9, vm: { z: 0, up: 0, roll: 0, y: 0 }, move: 1.1, shake: 0, equip: 0.3,
    tracer: '', flash: 0, reticle: 'blade', bot: [1.5, 0.12], force: 6
  }
};
/** animations of the knife by the number in a `slap` event; 0 is a punch with the free hand */
export const BLADE_CLIPS = ['', 'slash', 'slash2', 'stab'];
export const WEAPON_IDS = Object.keys(WEAPONS);
const inSlot = n => WEAPON_IDS.filter(id => WEAPONS[id].slot === n);
export const PRIMARY = inSlot(0),
  SPECIAL = inSlot(1),
  HEAVY = 'rpg';
export const DEFAULT_LOADOUT = { pri: 'm4', spe: 'r870', t1: 'grenade', t2: 'flash', s1: 'uav', s2: 'strike', s3: 'drone' };

/**
 * What a hand throws. slot: 0 kills, 1 helps; everybody carries one of each. ty: its type in BLAST, which says what it does.
 * cd        seconds until there is a new one, speed: metres a second out of the hand, lift: what it gets upwards on top
 * pace      how long the throw takes compared with a grenade, ready: the sound of getting it ready
 * bot       distances at which a bot throws it: from, to
 */
export const THROWS = {
  grenade: { ty: 'g', slot: 0, name: 'Frag Grenade', type: 'Explosive', cd: 16, speed: 20, lift: 3.2, ready: 'pin', bot: [7, 26], desc: 'Bounces round corners and goes off soon after it lands.' },
  sticky: { ty: 'sticky', slot: 0, name: 'Sticky Bomb', type: 'Explosive', cd: 17, speed: 19, lift: 2.6, ready: 'scopein', bot: [5, 18], desc: 'A frag grenade smeared with glue. It stays on whatever it hits, and on somebody it is over.' },
  fire: { ty: 'fire', slot: 0, name: 'Molotov', type: 'Fire', cd: 18, speed: 17, lift: 3, ready: 'ignite', bot: [8, 20], desc: 'Bursts where it lands and keeps the ground burning.' },
  dagger: { ty: 'dagger', slot: 0, name: 'Throwing Knife', type: 'Blade', cd: 16, speed: 38, lift: 0.9, pace: 0.6, ready: 'unsheath', bot: [4, 18], desc: 'One hit, one kill. Pick it up again and throw it once more.' },
  flash: { ty: 'flash', slot: 1, name: 'Flashbang', type: 'Tactical', cd: 16, speed: 21, lift: 3, ready: 'pin', bot: [7, 22], desc: 'Blinds and deafens whoever looks at it, you too.' },
  smoke: { ty: 'smoke', slot: 1, name: 'Smoke Grenade', type: 'Tactical', cd: 20, speed: 18, lift: 3, ready: 'pin', bot: [4, 30], desc: 'A thick cloud. Nobody sees through it, bots and sentries neither.' }
};
export const ABILITIES = {
  /** a finisher: whoever has no more than `dmg` left goes down, somebody untouched only takes the share `fresh` of it. base: before it is charged again */
  melee: { name: 'Melee', cd: 10, dmg: 60, base: 40, fresh: 0.5, range: 3.6 }
};
/** what a punch of d damage does to somebody with that much life, shield included */
export const punch = (d, life) => d * (1 - (1 - ABILITIES.melee.fresh) * Math.min(1, Math.max(0, life - d) / (200 - d)));
/** kills in one life, or zones taken, that earn a streak; one is chosen per tier. A duel stops after the first */
export const TIERS = [3, 6, 9];
/** kills for the first one after so many lives without any */
export const MERCY = { lives: 3, kills: 2 };
// Streaks. dur: how long they last in seconds, `resist` scales damage taken meanwhile, call: what everybody else reads,
// air: it takes a place in the sky, one of its kind for each side, and this field of a player says until when, see airspace()
export const STREAKS = {
  uav: { tier: 0, name: 'UAV', dur: 20, air: 'uavT', call: 'UAV overhead', desc: 'Shows every enemy on the radar of your team for twenty seconds.' },
  jam: { tier: 0, name: 'Counter-UAV', dur: 20, air: 'jamT', call: 'Counter-UAV overhead', desc: 'Scrambles the radar of every enemy for twenty seconds.' },
  ammo: { tier: 0, name: 'Resupply', dur: 0, desc: 'Fills up everything: weapons, grenades, health and shield.' },
  strike: {
    tier: 1, name: 'Airstrike', dur: 0, call: 'airstrike incoming', range: 70, delay: 1.1, shells: 8, spread: 4.8,
    desc: 'Eight shells hit the spot you aim at after a second. Roofs protect.'
  },
  crate: {
    tier: 1, name: 'Supply Drop', dur: 0, call: 'supply drop incoming', range: 40, fall: 2.6, height: 34, stay: 60, r: 1.3,
    desc: 'A rocket launcher, all your ammunition, grenades and full health, out of the sky. Anyone can take it.'
  },
  slam: { tier: 1, name: 'Shockwave', dur: 1.4, resist: 0.4, dmg: 460, r: 9.5, desc: 'Leap up and crash down. Deadly within seven metres, painful up to nine.' },
  sentry: { tier: 2, name: 'Sentry Gun', dur: 60, call: 'sentry gun deployed', desc: 'Guards the place where you put it until somebody shoots it to pieces.' },
  drive: { tier: 2, name: 'Overdrive', dur: 15, resist: 0.65, speed: 1.2, heal: 30, desc: 'Fifteen seconds of faster feet and reloads, steady healing and a tougher skin.' },
  drone: { tier: 2, name: 'Attack Drone', dur: 40, call: 'attack drone in the air', desc: 'Hunts down enemies on its own. It can be shot out of the sky.' }
};
/**
 * The two that fight by themselves. hp; core [bottom, top, radius] of what bullets hit, above its feet; eye: height of the muzzle;
 * react: seconds between seeing somebody and the first shot; turn: radians a second; gun: the weapon it sounds and looks like
 */
export const GADGETS = {
  sentry: { hp: 550, core: [0.2, 0.9, 0.36], eye: 0.92, range: 34, rpm: 500, dmg: 11, spread: 2, react: 0.55, turn: 5, gun: 'm249' },
  drone: { hp: 340, core: [0.72, 0.78, 0.42], eye: 0.66, range: 20, rpm: 420, dmg: 12, spread: 2.2, react: 0.45, turn: 7, gun: 'mp5', speed: 6.5, keep: 8 }
};
/** what comes back by itself: seconds without a hit until it starts, and points a second. The shield waits until the health is
 *  full. A kill fills it at once, which makes that the fast way */
export const REGEN = { hp: { after: 4, rate: 40 }, sh: { after: 8, rate: 20 } };
/** what can end a life besides the weapons */
export const CAUSE = { ...Object.fromEntries(Object.entries(THROWS).filter(([, t]) => !t.slot).map(([id, t]) => [id, t.name])), melee: 'Melee', slam: 'Shockwave', strike: 'Airstrike', crate: 'Supply Drop', sentry: 'Sentry Gun', drone: 'Attack Drone', bomb: 'Bomb', fall: 'Fall' };
/**
 * What lies in the match for a while and does something to whoever is in it. dur: seconds, r: metres;
 * dmg: every `every` seconds, hides: nobody sees through it
 */
export const AREAS = {
  fire: { dur: 6, r: 4.7, dmg: 23, every: 0.25, cause: 'fire' },
  smoke: { dur: 12, r: 4.4, grow: 1.1, hides: true }
};
const MACHINES = ['crate', 'sentry', 'drone'];
/** nobody pulls the trigger here: no killcam, no hit is foretold on the side of the owner */
export const UNMANNED = [...MACHINES, ...Object.values(AREAS).flatMap(a => a.cause || [])];
/** kills that do not count for the next streak */
export const BY_STREAK = ['slam', 'strike', ...MACHINES];
/**
 * Everything that flies: blast radius, damage, bonus for a direct hit, gravity and size of the hit test. Most of it goes off at the first
 * touch. What is thrown may have more to it:
 * bounce    off walls and bodies; `fuse` seconds after the first touch it goes off, `last` seconds after the throw in any case
 * stick     stays where it touches, on somebody as well, and goes off `fuse` seconds later
 * leaves    one of AREAS; dazzle: how far it blinds, and the seconds right in front of it
 * lies      seconds for which it can be picked up again, back: can be thrown back
 */
export const BLAST = {
  g: { r: 6.2, dmg: 205, cause: 'grenade', gravity: 17, reach: 0.5, bounce: true, fuse: 0.7, last: 2.6, back: true },
  sticky: { r: 4.8, dmg: 185, direct: 150, cause: 'sticky', gravity: 16, reach: 0.45, stick: true, fuse: 1.3, last: 5 },
  fire: { r: 0, dmg: 0, cause: 'fire', gravity: 16, reach: 0.45, leaves: 'fire' },
  dagger: { r: 0, dmg: 0, direct: 250, cause: 'dagger', gravity: 7, reach: 0.34, lies: 16 },
  flash: { r: 0, dmg: 0, cause: 'flash', gravity: 17, reach: 0.3, bounce: true, fuse: 0.45, last: 1.7, back: true, dazzle: { r: 18, time: 3.6 } },
  smoke: { r: 0, dmg: 0, cause: 'smoke', gravity: 17, reach: 0.3, bounce: true, fuse: 0.4, last: 2, back: true, leaves: 'smoke' },
  n: { r: 4.2, dmg: 130, direct: 80, cause: 'm79', gravity: 13, reach: 0.55 },
  r: { r: 7, dmg: 290, cause: 'rpg', gravity: 0, reach: 0.75 },
  s: { r: STREAKS.slam.r, dmg: STREAKS.slam.dmg, cause: 'slam', gravity: 0, reach: 0 },
  a: { r: 5, dmg: 170, cause: 'strike', gravity: 0, reach: 0.6 },
  bomb: { r: 11, dmg: 520, cause: 'bomb', gravity: 0, reach: 0 }
};
/** what fires a projectile, by its type; the others come out of a hand or the sky */
export const LAUNCHER = { r: HEAVY, n: 'm79' };
/** after a headshot kill: for how many seconds reloads are faster, and how much of their time they take then */
export const QUICK = { dur: 5, pace: 0.68 };
/** how much of the view a kick of the weapon takes: about two percent for a headshot kill */
export const PUNCH = 0.15;
/** causes that still count after their owner died */
export const LATE = [...Object.values(BLAST).map(b => b.cause), ...UNMANNED];
/** colour of muzzle flash and tracer per ammunition */
export const FLASHCOL = {
  rifle: [3.8, 2.5, 1.2],
  pistol: [3.8, 2.4, 1.1],
  pellet: [4, 2.4, 1.1],
  sniper: [3.4, 3.4, 3.6],
  fusion: [1.7, 2.6, 6.5],
  beam: [0.8, 5.2, 2.9],
  '': [4, 2.3, 1]
};
/** firing from the hip: every weapon scatters `times` its own spread plus `base`, more on the move and in the air, and hardly bends to a target */
const HIP = { times: 2, base: 1.6, move: 0.09, air: 1.8 };
export const HIP_MAGNET = 0.25;
/** how far a shot from the hip can stray, in degrees */
export const hipSpread = (w, { bloom, loose, mv }) =>
  ((w.spread + bloom) * HIP.times + HIP.base + Math.hypot(mv.vel.x, mv.vel.z) * HIP.move + (mv.grounded ? 0 : HIP.air)) * 0.55 * loose;
export const falloff = (w, d) => (d <= w.r0 ? 1 : d >= w.r1 ? w.min : 1 - ((1 - w.min) * (d - w.r0)) / (w.r1 - w.r0));
