// Gun Game: everybody climbs the same ladder of weapons, one kill per rung. The score of a player is the rung.
// No loadout, grenades, ultimates or pickups: only the weapon in hand and the fists.
import { WEAPONS } from '../weapons/data.js';

/** easy ones first, then those that ask for a steady hand, and the knife to finish it */
export const LADDER = [
  'mp5',
  'm4',
  'r870',
  'vector',
  'ak',
  'aa12',
  'm249',
  'beam',
  'm16',
  'fusion',
  'rpg',
  'fal',
  'm79',
  'lever',
  'awm',
  'python',
  'knife'
];

export const GunGame = {
  get gunGame() {
    return this.cfg.mode === 'gun';
  },
  /** weapon of a rung; past the end it stays the last one */
  rung: p => LADDER[Math.min(p.score, LADDER.length - 1)],
  /** host: hands out the next weapon after a kill, and takes one from whoever was beaten by hand */
  climb(v, by, w) {
    if (w === 'melee') v.score = Math.max(0, v.score - 1);
    if (by.alive && by.score < LADDER.length) this.emit({ k: 'gun', id: by.id, w: this.rung(by) });
  }
};
/** the weapon after the one a player holds, for the HUD */
export const nextGun = p => WEAPONS[LADDER[p.score + 1]] && LADDER[p.score + 1];
