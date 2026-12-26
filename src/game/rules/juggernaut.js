// Juggernaut: one of them is huge, slow and hard to bring down, all the others hunt it together. Whoever does it is the next one.
import { esc, pick } from '../../util.js';

/** points for bringing it down on top of the one for the kill */
const PRIZE = 2;
/** the living one: whoever was it keeps the role on the screens of the others until the next life */
const giant = G => G.roster.find(p => p.alive && p.role === 'juggernaut');

export const JUGGERNAUT = {
  side: () => 0,
  crown(p) {
    this.emit({ k: 'team', id: p.id, t: 1 });
    this.turn(p, 'juggernaut');
    this.emit({ k: 'news', id: p.id, w: 'juggernaut' });
  },
  tick() {
    if (giant(this)) return;
    const L = this.roster.filter(p => p.alive);
    if (L.length) this.rule.crown.call(this, pick(L));
  },
  killed(v, by) {
    if (v.role !== 'juggernaut') return;
    this.emit({ k: 'team', id: v.id, t: 0 });
    this.become(v);
    if (!by || by === v) return;
    by.score += PRIZE;
    this.emit({ k: 'held', id: by.id, w: 'juggernaut' });
    this.helped(by);
    if (by.alive) this.rule.crown.call(this, by);
  },
  role: p => (p.team ? 'juggernaut' : ''),
  aim(p, brain) {
    const g = giant(this);
    return g && g !== p ? brain.around(g.s.p, 5) : undefined;
  },
  marks() {
    const g = giant(this);
    return g && g !== this.me ? [{ p: g.s.p, icon: 'crown', col: this.colorOf(g), up: 2.9, near: true }] : [];
  },
  line() {
    const g = giant(this);
    if (!g) return '';
    return g === this.me ? '<b>Juggernaut</b><span>They are all after you</span>' : `<b>${esc(g.name)}</b><span>is the Juggernaut</span>`;
  }
};
