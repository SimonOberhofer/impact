// Scoreboard, held open with Tab and shown after a match.
import { esc } from '../util.js';
import { TEAMCOL, TEAMNAME } from '../game/player.js';
import { swatch } from './menu.js';

const row = (G, p) =>
  `<tr class="${p.id === G.myId ? 'me' : ''}"><td>${swatch(G.colorOf(p))}${esc(p.name)}</td><td>${p.score}</td><td>${p.k}</td><td>${p.d}</td><td>${p.a}</td><td>${p.w}</td></tr>`;

/** result: { text, sub } once the match is over */
export function boardHtml(G, net, hud, result) {
  const L = [...G.players.values()].sort((a, b) => (G.mode.team ? a.team - b.team : 0) || b.score - a.score || b.k - a.k || a.d - b.d),
    room = net.role ? `Room ${net.code}${G.isHost ? '' : `, ping ${net.rtt()} ms`}` : '';
  const body = G.mode.team
    ? [0, 1]
        .map(
          t =>
            `<tr class="dv"><td style="color:${TEAMCOL[t]}">${TEAMNAME[t]}</td><td>${G.teamScore[t]}</td><td colspan="4"></td></tr>` +
            L.filter(p => p.team === t)
              .map(p => row(G, p))
              .join('')
        )
        .join('')
    : L.map(p => row(G, p)).join('');
  const acc = result && hud.shots ? `<p>Your accuracy: ${Math.min(100, Math.round((hud.hits / hud.shots) * 100))} %</p>` : '';
  return `<h2>${esc(result ? result.sub : G.mode.name)}<small>${result ? 'Next round starts in a moment' : room}</small></h2><table><tr><th>Player</th><th>Score</th><th>Kills</th><th>Deaths</th><th>Assists</th><th>Wins</th></tr>${body}</table>${acc}`;
}
