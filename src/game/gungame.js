// Gun Game: everybody climbs the same ladder of weapons, one kill per rung. The score of a player is the rung.
// No loadout, grenades, streaks or pickups: only the weapon in hand.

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
  /** the weapon on that step. A short ladder leaves out some all along the way, and still ends with the knife */
  gunAt(i) {
    const last = this.mode.limit - 1;
    return LADDER[Math.round((Math.min(i, last) * (LADDER.length - 1)) / last)];
  },
  /** weapon of a rung; past the end it stays the last one */
  rung(p) {
    return this.gunAt(p.score);
  },
  /** host: hands out the next weapon after a kill */
  climb(by) {
    if (by.alive && by.score < this.mode.limit) this.emit({ k: 'gun', id: by.id, w: this.rung(by) });
  }
};
