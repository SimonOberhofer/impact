// The room before a match: invite code, who is in, and the rules (host only).
import { esc } from '../util.js';
import { MODES, TEAMCOL, TEAMNAME } from '../game/player.js';
import { MAPS } from '../maps/index.js';
import { $ } from './dom.js';
import { icon } from './icons.js';
import { SKILLS, swatch } from './menu.js';
import { castFrom, voteHtml } from './vote.js';
import { inviteLink } from '../room.js';

export class Lobby {
  constructor({ game, net, set, save }) {
    Object.assign(this, { game, net, set, save });
    $('codeB').onclick = () => this.copy();
    $('bTeam').onclick = () => game.req({ k: 'team', t: 1 - game.me.team });
  }
  async copy() {
    if (!this.net.code) return;
    let t = 'Invite link copied. Send it to your friends.';
    try {
      await navigator.clipboard.writeText(inviteLink(this.net.code));
    } catch {
      t = 'Copying is blocked here, please type the code';
    }
    this.note(t, 2600);
  }
  note(t, ms) {
    this.flash = t;
    this.status();
    clearTimeout(this.to);
    this.to = setTimeout(() => {
      this.flash = '';
      this.status();
    }, ms);
  }
  status() {
    const { game, net } = this;
    $('lstat').textContent =
      this.flash ||
      this.hold ||
      (!game.isHost
        ? 'Waiting for the host to start.'
        : !net.role
          ? ''
          : net.sig?.up
            ? 'Room is open. Click the code to copy an invite link, or let your friends type it in.'
            : this.offline
              ? 'No connection to the matchmaking service. Check your internet or ad blocker.'
              : 'Opening the room');
  }
  draw() {
    const { game, net } = this;
    if (game.phase !== 'lobby') return;
    const L = game.roster,
      team = game.mode.team;
    $('codeB').innerHTML = `<span>${esc(net.code || '------')}</span>${icon('copy')}`;
    const line = p =>
      `<div class="pl">${swatch(game.colorOf(p))}<b>${esc(p.name)}</b>${p.id === game.myId ? icon('you') : ''}${p.id === game.hostId ? icon('host') : p.bot ? icon('bot') : ''}</div>`;
    $('roster').innerHTML = team
      ? [0, 1]
          .map(
            t =>
              `<h4 style="color:${TEAMCOL[t]}">${TEAMNAME[t]}</h4>` +
              L.filter(p => p.team === t)
                .map(line)
                .join('')
          )
          .join('')
      : L.map(line).join('');
    this.rules(L);
    $('bStart').hidden = !game.isHost;
    $('bStart').disabled = L.length < 2 || game.hold;
    $('bStart').textContent = L.length < 2 ? 'Waiting for players' : 'Start match';
    $('bTeam').hidden = !team;
    this.status();
  }
  rules(L) {
    const { game, set, save } = this,
      C = game.cfg,
      host = game.isHost;
    const seg = (name, k, now, list) =>
      `<h2>${name}</h2><div class="seg">${list
        .map(
          ([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(now) === String(v) ? 'on' : ''}" ${host ? '' : 'disabled'}>${t}</button>`
        )
        .join('')}</div>`;
    $('cfg').innerHTML =
      seg('Mode', 'mode', C.mode, [
        ['ffa', MODES.ffa.name],
        ['tdm', 'Teams']
      ]) +
      seg('Map', 'msel', C.rot === 2 ? 'vote' : C.rot ? '' : C.map, [
        ['', 'Random'],
        ['vote', 'Vote'],
        ...(game.vote ? [['pick', 'Choose one']] : MAPS.map(m => [m.id, m.name])) // the pictures need the room of the list
      ]) +
      (game.vote ? `<div class="vote">${voteHtml(game)}</div>` : '') +
      seg(
        'Bots',
        'bots',
        C.bots,
        [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n, n])
      ) +
      seg(
        'Bot difficulty',
        'skill',
        C.skill,
        SKILLS.map((n, i) => [i, n])
      ) +
      `<p>${L.length < 2 ? 'With two players it is a duel.' : esc(game.mode.desc)}</p>`;
    castFrom($('cfg'), game);
    if (host)
      for (const b of $('cfg').querySelectorAll('.seg button'))
        b.onclick = () => {
          const { k, v } = b.dataset;
          if (k === 'msel') {
            set.vote = v === 'vote';
            set.map = set.vote ? '' : v === 'pick' ? C.map : v;
            game.cfg = { ...C, rot: set.vote ? 2 : set.map ? 0 : 1, map: set.map || C.map };
          } else {
            const val = k === 'mode' ? v : +v;
            game.cfg = { ...C, [k]: val };
            set[k === 'bots' ? 'roomBots' : k] = val;
          }
          save();
          game.emit({ k: 'cfg', cfg: game.cfg });
          if (k !== 'msel') game.fillBots();
        };
  }
}
