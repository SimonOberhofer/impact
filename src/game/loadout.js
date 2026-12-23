// Loadouts: what they are made of, and the five a player has at hand.
import { DEFAULT_LOADOUT, PRIMARY, SPECIAL, ULTS, WEAPONS } from '../weapons/data.js';
import { pick } from '../util.js';

/** The parts of a loadout in the order of the menu: key in every message and setting, heading, what there is to choose from
    and where that is described. A new part is one more line here; menu, storage, network and bots go through this list. */
export const PARTS = [
  { key: 'pri', name: 'Primary', ids: PRIMARY, info: WEAPONS },
  { key: 'spe', name: 'Special', ids: SPECIAL, info: WEAPONS },
  { key: 'ult', name: 'Ultimate', ids: Object.keys(ULTS), info: ULTS }
];
/** what everybody starts with */
const KITS = [
  { name: 'Assault', ...DEFAULT_LOADOUT },
  { name: 'Rusher', pri: 'vector', spe: 'fusion', ult: 'drive' },
  { name: 'Marksman', pri: 'm16', spe: 'awm', ult: 'strike' },
  { name: 'Breacher', pri: 'ak', spe: 'aa12', ult: 'slam' },
  { name: 'Duelist', pri: 'python', spe: 'beam', ult: 'drive' }
];
export const NAME_LENGTH = 12;

const build = choose => Object.fromEntries(PARTS.map(part => [part.key, choose(part)]));
/** only the parts of a loadout, unknown ones replaced; for everything from the network or from storage */
export const cleanLoadout = m => build(({ key, ids }) => (ids.includes(m?.[key]) ? m[key] : DEFAULT_LOADOUT[key]));
export const randomLoadout = () => build(({ ids }) => pick(ids));
export const sameLoadout = (a, b) => PARTS.every(({ key }) => a[key] === b[key]);

/** the five loadouts out of storage; raw may be anything. Before there were five, the settings held the parts of a single one */
export function readKits(raw) {
  const kits = KITS.map((kit, i) => {
    const own = raw.kits?.[i],
      name = typeof own?.name === 'string' ? own.name.trim().slice(0, NAME_LENGTH) : '';
    return { name: name || kit.name, ...cleanLoadout(own || kit) };
  });
  const old = cleanLoadout(raw);
  if (!raw.kits && raw.pri && !sameLoadout(old, kits[0])) kits[0] = { name: 'Custom', ...old };
  return kits;
}
/** the loadout a player has chosen, from the settings */
export const kitOf = set => set.kits[set.kit];
