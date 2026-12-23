// Scoreboard, held open with Tab and shown after a match.
import { clamp, esc } from '../util.js';
import { TEAMCOL, TEAMNAME } from '../game/player.js';
import { icon } from './icons.js';
import { swatch } from './menu.js';

/** [heading, cell of a player] for everything right of the name */
function columns(G, online) {
  const me = G.me,
    unit = G.mode.unit || 'Kills',
    C = [[unit, p => `<b>${p.score}</b>`]];
  if (unit !== 'Kills') C.push(['Kills', p => p.k]);
  C.push(
    ['Deaths', p => p.d],
    ['Assists', p => p.a],
    ['Damage', p => Math.round(p.dmg)],
    [
      'You : them',
      p => {
        if (!me || !G.enemy(me, p)) return '';
        const mine = me.against(p.id),
          his = p.against(me.id);
        return `${his.run ? icon('skull') : ''}${mine.k} : ${his.k}`;
      }
    ]
  );
  if (online) C.push(['Ping', p => (p.bot ? '' : p.id === (G.hostId ?? 0) ? 'Host' : p.ping || '')]);
  return C;
}

/** result: { text, sub } once the match is over */
export function boardHtml(G, net, hud, result) {
  const { team, limit } = G.mode,
    L = G.roster.sort((a, b) => b.score - a.score || b.k - a.k || a.d - b.d),
    C = columns(G, !!net.role),
    span = C.length;
  const row = p =>
    `<tr class="${p.id === G.myId ? 'me' : ''}${p.alive || result ? '' : ' out'}" style="--p:${Math.round(clamp(p.score / limit, 0, 1) * 100)}%"><td>${swatch(G.colorOf(p))}${esc(p.name)}${p.w ? `<small>${p.w} ${p.w > 1 ? 'wins' : 'win'}</small>` : ''}</td>${C.map(c => `<td>${c[1](p)}</td>`).join('')}</tr>`;
  const own = G.me?.team ?? 0,
    body = team
      ? [own, 1 - own]
          .map(
            t =>
              `<tr class="dv"><td style="color:${TEAMCOL[t]}">${TEAMNAME[t]}</td><td>${G.teamScore[t]}</td><td colspan="${span - 1}"></td></tr>` +
              L.filter(p => p.team === t)
                .map(row)
                .join('')
          )
          .join('')
      : L.map(row).join('');
  const side = result ? (G.nextIn > 0 ? `Next round in ${Math.ceil(G.nextIn)}` : '') : net.role ? `Room ${net.code}` : '',
    acc = hud.shots ? `Your accuracy ${Math.min(100, Math.round((hud.hits / hud.shots) * 100))} %` : '';
  return `<h2>${esc(result ? result.sub : G.mode.name)}<small>${esc(result ? acc : G.mode.desc)}</small><em>${esc(side)}</em></h2><table><tr><th>${esc(G.world.def.name)}</th>${C.map(c => `<th>${c[0]}</th>`).join('')}</tr>${body}</table>${!result && acc ? `<p>${acc}</p>` : ''}`;
}
