// Scoreboard, held open with Tab and shown after a match.
import { clamp, esc } from '../util.js';
import { TEAMCOL, TEAMNAME } from '../game/player.js';
import { SOURCES, bestPlayer, ranking } from '../game/points.js';
import { icon } from './icons.js';
import { swatch } from './dom.js';

/** [heading, cell of a player] for everything right of the name: the goal of the match first, then the points */
function columns(G, online) {
  const me = G.me,
    unit = G.mode.unit || 'Kills',
    goal = p => `<b>${p.score}</b>`,
    C = [['Score', p => `<b>${p.pts}</b>`]];
  if (!G.mode.team && unit !== 'Kills') C.unshift([unit, goal]);
  C.push(
    ['Kills', G.mode.team || unit !== 'Kills' ? p => p.k : goal],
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

/** where the own points came from, and how many shots hit */
function summary(G, hud) {
  const from = G.me?.from || {},
    parts = Object.entries(SOURCES).filter(([k]) => from[k]),
    acc = hud.shots ? Math.min(100, Math.round((hud.hits / hud.shots) * 100)) : null;
  return parts.map(([k, name]) => `<span>${name} <b>${from[k]}</b></span>`).join('') + (acc === null ? '' : `<span>Accuracy <b>${acc} %</b></span>`);
}

/** result: { text, sub } once the match is over */
export function boardHtml(G, net, hud, result) {
  const { team, limit } = G.mode,
    L = ranking(G),
    C = columns(G, !!net.role),
    best = result && bestPlayer(G),
    most = team ? Math.max(1, ...L.map(p => p.pts)) : limit;
  const row = p =>
    `<tr class="${p.id === G.myId ? 'me' : ''}${p.alive || result ? '' : ' out'}" style="--p:${Math.round(clamp((team ? p.pts : p.score) / most, 0, 1) * 100)}%"><td><div>${swatch(G.colorOf(p))}<span>${esc(p.name)}</span>${p === best ? `<em>${icon('star')}MVP</em>` : ''}${p.w ? `<small>${p.w} ${p.w > 1 ? 'wins' : 'win'}</small>` : ''}</div></td>${C.map(c => `<td>${c[1](p)}</td>`).join('')}</tr>`;
  const own = G.me?.team ?? 0,
    body = team
      ? [own, 1 - own]
          .map(
            t =>
              `<tr class="dv"><td style="color:${TEAMCOL[t]}">${TEAMNAME[t]}</td><td>${G.teamScore[t]}</td><td colspan="${C.length - 1}"></td></tr>` +
              L.filter(p => p.team === t)
                .map(row)
                .join('')
          )
          .join('')
      : L.map(row).join('');
  const side = result && G.nextIn > 0 ? `Next round in ${Math.ceil(G.nextIn)}` : '',
    foot = summary(G, hud);
  return `<h2>${esc(result ? result.sub : G.mode.name)}<small>${esc(result ? '' : G.mode.desc)}</small><em>${esc(side)}</em></h2><table><tr><th>${esc(G.world.def.name)}</th>${C.map(c => `<th>${c[0]}</th>`).join('')}</tr>${body}</table>${foot ? `<p>${foot}</p>` : ''}`;
}
