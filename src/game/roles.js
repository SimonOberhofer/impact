// Some modes have players who are not like the others. What makes them different is numbers here, and nothing asks for the mode.

/**
 * gear    what a life starts with, instead of the own loadout; no streaks
 * speed   times the usual one, size: of the body and of what hits it
 * sh      the most shield, tough: how much health and shield are worth, by the number of enemies (200 is the usual)
 * regen   false: nothing comes back by itself, prize: shield after a kill
 * marked  everybody knows where they are
 */
export const ROLES = {
  infected: { name: 'Infected', gear: { pri: 'knife', t1: 'dagger' }, speed: 1.16, sh: 0, tough: () => 105 },
  colossus: { name: 'Colossus', gear: { pri: 'm249' }, speed: 0.94, size: 1.28, tough: n => 600 + 300 * n, regen: false, prize: 24, marked: true }
};
const NONE = {};
export const roleOf = p => ROLES[p.role] || NONE;
/** the most shield somebody can have */
export const shieldOf = p => roleOf(p).sh ?? 100;

export const Roles = {
  /** everybody: from now on p is that, '' for nobody special */
  become(p, r = '') {
    p.role = ROLES[r] ? r : '';
    p.s.big = roleOf(p).size || 1;
  },
  /** host: in the middle of a life, with everything that belongs to it */
  turn(p, r) {
    this.become(p, r);
    p.hp = 100;
    p.sh = shieldOf(p);
    this.emit({ k: 'role', id: p.id, r, ...this.gear(p) });
  },
  /** everybody: what p holds from now on, out of an event of the host */
  equipped(p, e) {
    p.kit = handsOf(e);
    if (e.spe) Object.assign(p, p.kit); // with a role or in Gun Game the own loadout waits
    this.setStreaks(p, e);
    p.s.weapon = e.pri;
  },
  /** what damage is worth on somebody with a role */
  thick(p) {
    const { tough } = roleOf(p);
    return tough ? (100 + shieldOf(p)) / tough(this.roster.filter(q => this.enemy(p, q)).length) : 1;
  }
};
export const ROLE_EVENTS = {
  /** p is somebody else all of a sudden */
  role(e) {
    const p = this.players.get(e.id);
    if (!p) return;
    this.become(p, e.r);
    p.hp = 100;
    p.sh = shieldOf(p);
    this.equipped(p, e);
    this.fx.spawnIn(p.s.p, this.rgb(p));
    if (e.id === this.myId) this.local.arm(p.kit);
    if (p.bot && this.isHost) p.brain.arm(p.kit);
    this.recolor();
  }
};
/** what the hands of a life hold, out of an event */
export const handsOf = ({ pri, spe, t1, t2 }) => ({ pri, spe, t1, t2 });
