// The room before a match: invite code, who is in, and the rules (host only).
import { esc } from '../util.js';
import { TEAMCOL, TEAMNAME } from '../game/player.js';
import { MAPS } from '../maps/index.js';
import { $, swatch } from './dom.js';
import { icon } from './icons.js';
import { MODE_LIST, SKILLS } from './menu.js';
import { castFrom, voteHtml } from './vote.js';
import { inviteLink } from '../room.js';

/** what stands there while the code is hidden, so that nobody reads it off a stream or over a shoulder */
const HIDDEN = '••••••';

export class Lobby {
  constructor({ game, net, set, save }) {
    Object.assign(this, { game, net, set, save });
    this.shown = ''; // the code that the player wants to see; a new room starts hidden again
    $('codeB').onclick = () => {
      this.shown = this.open ? '' : net.code;
      this.invite();
    };
    this.copies($('codeC'), () => net.code);
    for (const id of ['linkC', 'bInvite']) this.copies($(id), () => inviteLink(net.code));
    $('bTeam').onclick = () => game.req({ k: 'team', t: 1 - game.me.team });
  }
  get open() {
    return !!this.net.code && this.shown === this.net.code;
  }
  /** a button that copies something and says so itself */
  copies(b, text) {
    const label = b.textContent;
    let timer;
    b.onclick = async () => {
      if (!this.net.code) return;
      let done = 'Copied';
      try {
        await navigator.clipboard.writeText(text());
      } catch {
        done = 'Copying is blocked';
        this.shown = this.net.code; // then it has to be read
        this.invite();
      }
      b.textContent = done;
      clearTimeout(timer);
      timer = setTimeout(() => (b.textContent = label), 1800);
    };
  }
  invite() {
    const { code } = this.net,
      { open } = this,
      text = !code ? '------' : open ? code : HIDDEN;
    $('codeB').innerHTML = `<span>${esc(text)}</span>${icon(open ? 'hide' : 'show')}`;
    $('codeB').setAttribute('aria-label', open ? `Room code ${code}. Hide it` : 'Show the room code');
    $('codeB').title = open ? 'Hide the code' : 'Show the code';
    $('codeB').classList.toggle('open', open);
    $('link').textContent = inviteLink(text).replace(/^https?:\/\//, '');
    $('codeC').disabled = $('linkC').disabled = !code;
  }
  status() {
    const { game, net } = this;
    $('lstat').textContent =
      this.hold ||
      (!game.isHost
        ? 'Waiting for the host to start.'
        : !net.role
          ? ''
          : net.sig?.up
            ? 'Room is open. Send your friends the link, or tell them the code.'
            : this.offline
              ? 'No connection to the matchmaking service. Check your internet or ad blocker.'
              : 'Opening the room');
  }
  draw() {
    const { game, net } = this;
    if (game.phase !== 'lobby') return;
    const L = game.roster,
      team = game.mode.team;
    this.invite();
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
    const seg = (name, k, now, list, note = '') =>
      `<h2>${name}${note && `<small>${esc(note)}</small>`}</h2><div class="seg">${list
        .map(
          ([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(now) === String(v) ? 'on' : ''}" ${host ? '' : 'disabled'}>${t}</button>`
        )
        .join('')}</div>`;
    $('cfg').innerHTML =
      seg('Mode', 'mode', C.mode, MODE_LIST, L.length < 2 && C.mode === 'ffa' ? 'With two players it is a duel.' : game.mode.desc) +
      seg('Map', 'msel', C.rot === 2 ? 'vote' : C.rot ? '' : C.map, [
        ['', 'Random'],
        ['vote', 'Vote'],
        ...(game.vote ? [['pick', 'Choose one']] : MAPS.map(m => [m.id, m.name])) // the pictures need the room of the list
      ]) +
      (game.vote ? `<div class="vote">${voteHtml(game)}</div>` : '') +
      `<div class="pair"><div>${seg(
        'Bots',
        'bots',
        C.bots,
        [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n, n])
      )}</div><div>${seg(
        'Bot difficulty',
        'skill',
        C.skill,
        SKILLS.map((n, i) => [i, n])
      )}</div><div>${seg('Streaks', 'streaks', +(C.streaks !== false), [
        [1, 'On'],
        [0, 'Off']
      ])}</div></div>`;
    castFrom($('cfg'), game);
    if (host)
      for (const b of $('cfg').querySelectorAll('.seg button'))
        b.onclick = () => {
          const { k, v } = b.dataset;
          if (k === 'msel') {
            set.mapVote = v === 'vote';
            set.map = set.mapVote ? '' : v === 'pick' ? C.map : v;
            game.cfg = { ...C, rot: set.mapVote ? 2 : set.map ? 0 : 1, map: set.map || C.map };
          } else {
            const val = k === 'mode' ? v : k === 'streaks' ? v === '1' : +v;
            game.cfg = { ...C, [k]: val };
            set[k === 'bots' ? 'roomBots' : k] = val;
          }
          save();
          game.emit({ k: 'cfg', cfg: game.cfg });
          if (k !== 'msel') game.fillBots();
        };
  }
}
