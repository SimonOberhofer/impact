// Loadouts: what they are made of, and the five a player has at hand.
import { DEFAULT_LOADOUT, PRIMARY, SPECIAL, STREAKS, TIERS, WEAPONS } from '../weapons/data.js';
import { pick } from '../util.js';

/** The parts of a loadout in the order of the menu: key in every message and setting, heading, what there is to choose from
    and where that is described. A new part is one more line here; menu, storage, network and bots go through this list. */
export const PARTS = [
  { key: 'pri', name: 'Primary', ids: PRIMARY, info: WEAPONS },
  { key: 'spe', name: 'Special', ids: SPECIAL, info: WEAPONS },
  ...TIERS.map((kills, i) => ({
    key: 's' + (i + 1),
    name: `${kills} Kills`,
    ids: Object.keys(STREAKS).filter(id => STREAKS[id].tier === i),
    info: STREAKS,
    streak: true
  }))
];
/** what everybody starts with */
const KITS = [
  { name: 'Assault', ...DEFAULT_LOADOUT },
  { name: 'Rusher', pri: 'vector', spe: 'fusion', s1: 'uav', s2: 'slam', s3: 'drive' },
  { name: 'Marksman', pri: 'm16', spe: 'awm', s1: 'jam', s2: 'strike', s3: 'sentry' },
  { name: 'Breacher', pri: 'ak', spe: 'aa12', s1: 'ammo', s2: 'slam', s3: 'drone' },
  { name: 'Duelist', pri: 'python', spe: 'beam', s1: 'jam', s2: 'crate', s3: 'drive' }
];
export const NAME_LENGTH = 12;

const build = choose => Object.fromEntries(PARTS.map(part => [part.key, choose(part)]));
/** only the parts of a loadout, unknown ones replaced; for everything from the network or from storage */
export const cleanLoadout = m => build(({ key, ids }) => (ids.includes(m?.[key]) ? m[key] : DEFAULT_LOADOUT[key]));
export const randomLoadout = () => build(({ ids }) => pick(ids));
export const sameLoadout = (a, b) => PARTS.every(({ key }) => a[key] === b[key]);

/** the ultimate of older versions is the streak of its tier now */
const upgrade = m => (STREAKS[m?.ult] ? { ['s' + (STREAKS[m.ult].tier + 1)]: m.ult, ...m } : m);

/** the five loadouts out of storage; raw may be anything. Before there were five, the settings held the parts of a single one */
export function readKits(raw) {
  const kits = KITS.map((kit, i) => {
    const own = raw.kits?.[i],
      name = typeof own?.name === 'string' ? own.name.trim().slice(0, NAME_LENGTH) : '';
    return { name: name || kit.name, ...cleanLoadout(own ? { ...kit, ...upgrade(own) } : kit) };
  });
  const old = cleanLoadout(upgrade(raw));
  if (!raw.kits && raw.pri && !sameLoadout(old, kits[0])) kits[0] = { name: 'Custom', ...old };
  return kits;
}
/** the loadout a player has chosen, from the settings */
export const kitOf = set => set.kits[set.kit];
