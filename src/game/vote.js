// Voting for the next map: three to choose from, one vote per person, chance decides a tie.
import { clamp, pick } from '../util.js';
import { MAPS } from '../maps/index.js';

export const Vote = {
  /** maps that suit the head count, without the one just played; all others if too few of them do */
  fitting(not) {
    const n = this.players.size,
      other = MAPS.filter(m => m.id !== not),
      fit = other.filter(m => n >= m.players[0] && n <= m.players[1]);
    return (fit.length ? fit : other).map(m => m.id);
  },
  openVote() {
    const fit = this.fitting(this.played),
      rest = MAPS.map(m => m.id).filter(id => id !== this.played && !fit.includes(id)),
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
