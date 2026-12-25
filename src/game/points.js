// The score of a player: what everything is worth. It decides nothing in the rules, but the order on the scoreboard, the best
// player of a match and the best kill of a round.
import { medals, skill } from './medals.js';

export const POINTS = { kill: 100, assist: 40, capture: 100, held: 25, planted: 100, defused: 150, juggernaut: 150, tag: 50, wreck: 50 };
/** a 'kill' event with everything special about it, see medals.js */
export const extra = e => medals(e).reduce((s, m) => s + m.points, 0);
export const worth = e => POINTS.kill + extra(e);
/** what a kill has to show in a film. A long streak is worth points, but nobody can see it there */
export const show = e => POINTS.kill + skill(e).reduce((s, m) => s + m.points, 0);
/** what the points of a player came from, in the order of the scoreboard */
export const SOURCES = { kill: 'Kills', medal: 'Medals', assist: 'Assists', capture: 'Objective', wreck: 'Wrecked' };

/** best players first, for the scoreboard and for who wins: by the goal of the match where everybody plays alone, by points in a team */
export const ranking = G => G.roster.sort((a, b) => (G.teamWin ? 0 : b.score - a.score) || b.pts - a.pts || b.k - a.k || a.d - b.d);
/** most points of a match; nobody as long as there are none */
export const bestPlayer = G => G.roster.reduce((best, p) => (p.pts > (best?.pts || 0) ? p : best), null);
