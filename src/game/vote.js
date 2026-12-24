// Voting for the next map: three to choose from, one vote per person, chance decides a tie.
import { clamp, pick } from '../util.js';
import { MAPS } from '../maps/index.js';

export const Vote = {
  /** maps that suit the head count, all of them if too few do, without the half that was played last */
  fitting() {
    const n = this.players.size,
      fit = MAPS.filter(m => n >= m.players[0] && n <= m.players[1]),
      from = (fit.length > 1 ? fit : MAPS).map(m => m.id),
      last = this.played.filter(id => from.includes(id)).slice(0, from.length >> 1);
    return from.filter(id => !last.includes(id));
  },
  openVote() {
    const fit = this.fitting(),
      rest = MAPS.map(m => m.id).filter(id => id !== this.played[0] && !fit.includes(id)),
      take = L => L.splice(Math.floor(Math.random() * L.length), 1)[0];
    this.emit({ k: 'vote', m: [0, 1, 2].map(() => take(fit.length ? fit : rest)), by: {} });
  },
  castVote(p, i) {
    const v = this.vote;
    if (!v || p.bot || !Number.isInteger(i)) return;
    const by = { ...v.by, [p.id]: clamp(i, 0, v.m.length - 1) };
    this.emit({ k: 'vote', m: v.m, by });
  },
  /** who still is here and voted for map i */
  votersOf(i) {
    return this.roster.filter(p => this.vote.by[p.id] === i);
  },
  countVotes() {
    const n = this.vote.m.map((_, i) => this.votersOf(i).length),
      most = Math.max(...n);
    return pick(this.vote.m.filter((_, i) => n[i] === most));
  }
};
