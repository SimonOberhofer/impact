// Kill Confirmed: whoever goes down drops a tag. The team that picks up a tag of the other one gets the point, picking up an own one denies it.
import { V, rnd } from '../../util.js';

/** seconds a tag lies there, and what it is worth to whoever takes it, see points.js */
const LASTS = 22;

export const TAGS = {
  killed(v, by) {
    if (!by || by === v) return;
    const p = this.dropSpot(v.s.p.clone().add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))));
    this.addPick('tag', p, LASTS, -1, { b: v.id, tm: v.team });
  },
  took(p, k) {
    if (k.y !== 'tag') return;
    p.score++;
    this.helped(p);
    if (k.team !== p.team) {
      this.teamScore[p.team]++;
      this.advance(p);
    }
    this.scores();
    this.checkEnd();
  },
  marks() {
    return [...this.picks.values()]
      .filter(k => k.y === 'tag')
      .map(k => ({ p: k.p, icon: 'tag', col: this.side(k.team).color, up: 0.9, small: true }));
  }
};
