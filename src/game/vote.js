// What is played next. Mode and map are fixed by the host or drawn, and a draw is known before it is played: the lobby and the end of
// a match show it. It stays as long as it suits whoever is there. Maps can also be put to the vote: three to choose from, one vote per
// person, chance decides a tie.
import { clamp, pick } from '../util.js';
import { MAPS, fitting, mapOf } from '../maps/index.js';
import { MODES, SEATS } from './player.js';

/** cfg.bots: a number, or a bot only where the teams would be uneven without one */
export const EVEN = -1;

export const Vote = {
  // ---------- who plays
  get humans() {
    return this.roster.filter(p => !p.bot).length;
  },
  /** bots that belong into a mode, as the host wants it */
  botsIn(mode) {
    const { humans } = this,
      { bots } = this.cfg;
    return bots === EVEN ? (MODES[mode]?.team ? humans % 2 : 0) : clamp(bots, 0, SEATS - humans);
  },
  headsIn(mode) {
    return this.humans + this.botsIn(mode);
  },

  // ---------- the draw
  /** modes that make sense for these people: enough of them, even teams, and a fixed map with room for it */
  modesNow() {
    const { rot, map } = this.cfg,
      fit = Object.keys(MODES).filter(m => {
        const { team, from, room = 0 } = MODES[m],
          n = this.headsIn(m);
        return n >= from && !(team && n % 2) && (rot || mapOf(map).players[1] >= room);
      });
    return fit.length ? fit : ['ffa'];
  },
  /** not the same one again if there is another */
  drawMode(but = this.playedMode) {
    const L = this.modesNow(),
      other = L.filter(m => m !== but);
    return pick(other.length ? other : L);
  },
  /** maps that suit the mode and the head count, without the half that was played last */
  fitting(mode = this.cfg.mode) {
    const from = fitting(this.headsIn(mode), MODES[mode]).map(m => m.id),
      last = this.played.filter(id => from.includes(id)).slice(0, from.length >> 1);
    return from.filter(id => !last.includes(id));
  },
  suits(id, mode) {
    return fitting(this.headsIn(mode), MODES[mode]).some(m => m.id === id);
  },
  /** a new draw of everything that is left to chance. `but`: what it must not be again */
  draw(but = {}) {
    const { anyMode, rot } = this.cfg,
      mode = anyMode ? this.drawMode(but.mode) : this.cfg.mode,
      maps = rot === 1 ? this.fitting(mode) : [],
      other = maps.filter(id => id !== but.map);
    return { mode, map: rot === 1 ? pick(other.length ? other : maps) : this.cfg.map };
  },
  /** what was drawn before, and new only where it does not suit the people any more */
  redraw({ mode, map }) {
    const { anyMode, rot } = this.cfg;
    if (anyMode && !this.modesNow().includes(mode)) mode = this.drawMode();
    if (rot === 1 && !this.suits(map, mode)) map = pick(this.fitting(mode));
    return { mode, map }; // the map of a vote is still empty
  },
  /** host: other rules for the room */
  setRules(change) {
    this.emit({ k: 'cfg', cfg: { ...this.cfg, ...change } });
    this.fillBots();
  },
  /** host, between two matches: somebody came or left, or the rules are others */
  settle() {
    const was = this.phase === 'lobby' ? this.cfg : this.upNext;
    if (!was) return;
    const { mode, map } = this.redraw(was);
    if (mode !== was.mode || map !== was.map) this.emit(was === this.cfg ? { k: 'cfg', cfg: { ...was, mode, map } } : { k: 'next', mode, map });
    const v = this.vote;
    if (!v || v.m.every((id, i) => this.suits(id, mode) || this.votersOf(i).length)) return;
    // maps that nobody has voted for make room for some that suit
    const free = this.ballot(mode, v.m);
    this.emit({ k: 'vote', m: v.m.map((id, i) => (this.suits(id, mode) || this.votersOf(i).length ? id : free.shift())), by: v.by });
  },

  // ---------- the vote
  /** three maps, the ones that suit first; `not`: already on the list */
  ballot(mode, not = []) {
    const fit = this.fitting(mode).filter(id => !not.includes(id)),
      rest = MAPS.map(m => m.id).filter(id => id !== this.played[0] && !fit.includes(id) && !not.includes(id)),
      take = L => L.splice(Math.floor(Math.random() * L.length), 1)[0];
    return [0, 1, 2].map(() => take(fit.length ? fit : rest));
  },
  openVote(mode = this.cfg.mode) {
    this.emit({ k: 'vote', m: this.ballot(mode), by: {} });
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
  /** the map everybody present has settled on; empty while somebody has not voted or two maps are level */
  get elected() {
    const n = this.vote.m.map((_, i) => this.votersOf(i).length),
      most = Math.max(...n);
    return n.reduce((a, b) => a + b, 0) === this.humans && n.filter(x => x === most).length === 1 ? this.vote.m[n.indexOf(most)] : '';
  },
  countVotes() {
    const n = this.vote.m.map((_, i) => this.votersOf(i).length),
      most = Math.max(...n);
    return pick(this.vote.m.filter((_, i) => n[i] === most));
  }
};
