// Perks and wildcards: what a player is able to in this life, the plates they wear, and what is left of them after a hit.
import { dirFrom, V } from '../util.js';
import { AREAS, BLAST, BONUS, PERKS, PLATES, RUSH, TRAITS, WEAPONS, WILDS } from '../weapons/data.js';
import { chestOf, headOf } from './player.js';

/** everything that goes off or burns */
const BLASTS = new Set([...Object.values(BLAST).filter(b => b.r > 0), ...Object.values(AREAS)].map(b => b.cause));
/** how fast somebody has to be before radar and machines are blind to them (metres a second), and for how long a shot gives them away (ms) */
const UNSEEN = { from: 2.5, shot: 1200 };

/** seconds until another hit with a grenade counts again: one of them can hit many, and fire hits all the time */
const PAUSE = 1.5;

/** the colour all three perks of a loadout have, or undefined */
export function colourOf(m) {
  const [a, b, c] = [m.p1, m.p2, m.p3].map(id => PERKS[id]?.col);
  return a === b && b === c ? a : undefined;
}
/** the numbers of TRAITS for somebody with these perks and this wildcard; those of a role have the last word */
export const traitsOf = (m, role) =>
  Object.assign({}, TRAITS, ...[m.p1, m.p2, m.p3].map(id => PERKS[id]?.does), BONUS[colourOf(m)]?.does, WILDS[m.wild]?.does, role);
/** the most shield somebody can have */
export const shieldOf = p => p.traits.plates * PLATES.hp;
/** how many plates that much shield is, a damaged one included */
export const platesOf = sh => Math.ceil(sh / PLATES.hp - 0.001);
/** could p put a plate in by hand? */
export const lacks = p => p.traits.hand && p.sh < shieldOf(p);
/** seconds for one plate by hand */
export const plateTime = p => PLATES.time * p.traits.pace;
/** does q still show through walls for p, because p has hit them? */
export const tagged = (G, p, q) => p.tags.get(q.id) > G.time;
/** does p aim at q, and could hit? The way it aims leads past q by no more than AIMED.by metres and AIMED.deg degrees */
const AIMED = { by: 0.7, deg: 1.5, far: 70 };
export function aimsAt(G, p, q) {
  if (WEAPONS[p.s.weapon]?.mode === 'blade') return false;
  const eye = headOf(p.s, V()),
    chest = chestOf(q.s),
    way = chest.clone().sub(eye),
    L = way.length();
  if (L > AIMED.far || dirFrom(p.s.yaw, p.s.pitch).angleTo(way) > AIMED.by / L + (AIMED.deg * Math.PI) / 180) return false;
  return G.inSight(eye, chest);
}

export const Perks = {
  /** what is left of v after d damage by w, out of `hp` and `sh`. d is what counted in the end, soaked: the last plate took the rest */
  worn(v, d, w, { hp, sh } = v) {
    if (v.resistT > this.time) d *= v.resist;
    if (BLASTS.has(w)) d *= v.traits.blast;
    d = Math.round(d * this.thick(v));
    const s = Math.min(sh, d),
      soaked = d > s && sh > 0 && v.traits.soak > 0 && this.time >= v.soakT;
    if (soaked) d = s;
    return { d, hp: Math.max(0, hp - (d - s)), sh: sh - s, soaked };
  },
  /** out of sight for every radar and machine: whoever keeps moving and does not shoot */
  unseen(p) {
    return p.traits.ghost && Math.hypot(p.s.v.x, p.s.v.z) > UNSEEN.from && this.now() - p.spotT > UNSEEN.shot;
  },
  /** everybody: a hit of b on p, which `worn` may have softened */
  felt(p, b, e) {
    if (e.so) p.soakT = this.time + p.traits.soak;
    if (b && b !== p && b.traits.mark) b.tags.set(p.id, this.time + b.traits.mark);
  },
  /** everybody: b has killed somebody */
  thrilled(b, w) {
    b.brain?.thrilled?.(w);
    if (b.traits.rush !== 1) b.rushT = this.time + RUSH;
  },
  /** everybody: an assist of p, or a grenade of theirs that has hit somebody */
  supplied(p, hit) {
    if (!p?.traits.supply || (hit && this.time < p.supplyT)) return;
    if (hit) p.supplyT = this.time + PAUSE;
    (p.id === this.myId ? this.local : p.brain)?.recharge(p.traits.supply);
  },
  /** times the usual speed of p right now, with weapon id in hand */
  haste(p, id) {
    return (p.rushT > this.time ? p.traits.rush : 1) * (id === 'knife' ? p.traits.blade : 1);
  },

  // ---------- host
  /** n plates more for p */
  plate(p, n) {
    if (p.alive && n) p.sh = Math.min(shieldOf(p), p.sh + n * PLATES.hp);
  },
  /** p has helped: an assist, or something for the goal of the match */
  helped(p) {
    this.plate(p, p.traits.help);
  },
  /** whoever had v tagged gets something out of it, no matter who did it; those of them are returned */
  owed(v) {
    const L = [...this.players.values()].filter(p => p !== v && p.traits.owed && tagged(this, p, v));
    for (const p of L) this.plate(p, p.traits.owed);
    return L;
  },
  /** p says that a plate is in: at most one in the time it takes, a little less for the way through the network */
  putIn(p) {
    if (!p.alive || !lacks(p) || this.time - p.plateT < plateTime(p) * 0.85) return;
    p.plateT = this.time;
    this.plate(p, 1);
    this.emit({ k: 'plate', id: p.id, sh: Math.round(p.sh) });
  }
};
export const PERK_EVENTS = {
  /** p has put one in */
  plate(e) {
    const p = this.players.get(e.id);
    if (!p) return;
    p.sh = e.sh;
  }
};
