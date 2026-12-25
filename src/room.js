// The way into a room and through a change of host: opening, joining by code or link, coming back, taking over.
import { cleanCode } from './net.js';
import { tab } from './storage.js';
import { $ } from './ui/dom.js';

/** a host that fell silent may only have hiccuped: this long (ms) it is looked for before somebody replaces it */
const PROBE = 3500,
  /** head start of everybody further up the line of succession */
  TURN = 6000,
  /** guests without a place in that line, or without internet, give up after this */
  GIVE_UP = 30000;
const ERRORS = {
  abort: '',
  notfound: 'No room with this code. Is the game still open on the other side?',
  full: 'The room is full.',
  version: 'You have different versions. Reload the page, or get the same file on both sides.',
  offline: 'No connection to the matchmaking service. Check your internet.',
  nat: 'Room found, but your routers refuse a direct connection. Often helps: a phone hotspot on one side, no VPN, or someone else opens the room.',
  silent: 'The host does not answer. Please try again.'
};
/** notes for this tab only. Without them a reload simply starts on the front page, and joins as somebody new */
const SEAT = 'impact-seat', // [code, number]
  ROOM = 'impact-room';

/** What stands behind the `?` belongs to whoever opened the page, not to the game: it is not passed on and does not stay. Only the tests name
 *  their brokers there, see net.js */
const query = () => (DEV ? location.search : '');
/** the page somebody plays on, wherever that is. The file on a disk leads to the website (SITE, see build.mjs), or gives the bare code if there is none */
export const inviteLink = code => {
  const page = /^https?:/.test(location.protocol) ? location.origin + location.pathname + query() : SITE;
  return page ? page + '#' + code : code;
};
const invited = () => {
  const c = cleanCode(location.hash.slice(1));
  return c.length === 6 ? c : '';
};
export class Room {
  /** me: () => what the others learn about this player, config: () => rules of a new room, leave: message => back to the front page */
  constructor({ net, game, menu, lobby, ui, me, leave, set, config }) {
    Object.assign(this, { net, game, menu, lobby, ui, me, leave, set, config });
    this.busy = false;
    net.onLeave = (id, bye) => this.lost(id, bye);
    net.onDeposed = () => this.stepDown();
    net.taken = id => game.players.has(id) || game.gone.has(id);
    $('code').oninput = e => (e.target.value = cleanCode(e.target.value));
    $('fJoin').onsubmit = e => {
      e.preventDefault();
      if (this.busy) this.quit();
      else this.join($('code').value);
    };
    addEventListener('hashchange', () => this.invitation());
    addEventListener('pagehide', () => this.quit());
  }
  // ---------- in and out
  /** a new room, or an old one that everybody has left */
  async open(old) {
    const { game, menu } = this;
    game.cfg = this.config();
    game.openLobby(this.me());
    menu.show('lobby');
    if (await this.announce(old)) this.seated();
  }
  /** lets friends in from now on, in the lobby or in the middle of a match. Nothing waits for it: without internet the match goes on alone */
  async announce(old) {
    const { net, lobby } = this;
    lobby.offline = false;
    const code = net.host(old);
    lobby.draw();
    const c = await code;
    if (!c || net.code !== c) return false;
    lobby.draw();
    setTimeout(() => {
      if (net.code !== c || net.sig?.up) return;
      lobby.offline = true;
      lobby.status();
    }, 9000);
    return true;
  }
  async join(code) {
    const { net, game, menu } = this,
      c = cleanCode(code),
      re = this.seat(c);
    if (c.length !== 6) return menu.stat('A room code has six characters.', 1);
    this.set.named = true;
    this.wait(true);
    net.onStatus = t => menu.stat(t);
    try {
      game.joinAs(-1);
      await net.join(c, re === undefined ? {} : { patience: 7000 });
      menu.stat('Connected, waiting for the host');
      await this.hello({ re });
    } catch (x) {
      net.close();
      game.phase = 'menu';
      this.wait(false);
      // reloaded the page of a room without anybody else: open it again, the code is already with the friends
      if (x.message === 'notfound' && re !== undefined) return this.open(c);
      this.away();
      menu.stat(ERRORS[x.message] ?? 'That did not work. Please try again.', 1);
      if (DEV) console.log('join failed', x.message);
    }
    this.wait(false);
  }
  wait(on) {
    this.busy = on;
    $('fJoin').lastElementChild.textContent = on ? 'Cancel' : 'Join';
    $('bSolo').disabled = $('bRange').disabled = $('bHost').disabled = on;
  }
  /** introduces this player; settles once the host has sent the state of the room */
  hello(more) {
    return new Promise((ok, no) => {
      const end =
        f =>
        (why = 'silent') => {
          clearTimeout(t);
          this.arrived = this.failed = null;
          f(new Error(why));
        };
      const t = setTimeout(() => this.failed?.(), 8000);
      this.arrived = end(ok);
      this.failed = end(no);
      this.net.send(0, { k: 'hello', ...this.me(), ...more });
    });
  }
  /** closes the room, or passes it on if there is somebody to take it */
  quit() {
    const { net, game } = this;
    this.trail = null;
    if (net.role === 'host' && net.links.size) {
      net.all(game.keep());
      net.close(1);
    } else net.close();
    this.failed?.('abort');
  }
  /** remembers the place in the room, so that a reload of the page leads back to it. The address bar forgets the code:
      it would be on every stream and screenshot */
  seated() {
    tab.write(ROOM, this.net.code);
    tab.write(SEAT, [this.net.code, this.game.myId]);
    this.clearAddress();
  }
  /** no longer in a room; the seat stays known, in case the way leads back */
  away() {
    tab.write(ROOM, null);
    this.clearAddress();
  }
  seat(code) {
    const [c, id] = tab.read(SEAT) || [];
    return c === code ? id : undefined;
  }
  clearAddress() {
    try {
      history.replaceState(null, '', location.pathname + query());
    } catch {
      // some browsers do not allow this for files
    }
  }
  /** the page was reloaded in the middle of a room: back into it */
  reloaded() {
    const c = tab.read(ROOM);
    if (c && performance.getEntriesByType('navigation')[0]?.type === 'reload') this.join(c);
  }
  /** opened through an invite link: straight in, unless this player has no name yet. Returns whether there was one */
  invitation() {
    const c = invited(),
      { menu } = this;
    if (!c || this.busy || this.game.phase !== 'menu') return false;
    $('code').value = c;
    if (this.set.named) return !!this.join(c);
    menu.stat('You are invited. Choose your name and press Enter.');
    $('name').focus();
    $('name').select();
    $('name').onkeydown = e => {
      if (e.key !== 'Enter' || this.busy || this.game.phase !== 'menu' || !invited()) return;
      e.target.blur();
      this.join(c);
    };
    return true;
  }

  // ---------- change of host
  lost(id, bye) {
    const { game } = this;
    if (game.isHost) {
      game.drop(id);
      if (!game.hold) game.fillBots();
    } else if (id !== 0) return;
    else if (this.failed) this.failed();
    else if (bye && !bye.moved) this.leave(bye.r === 'seat' ? 'You are playing in this room in another tab.' : 'The room was closed.');
    else if (game.phase !== 'menu' && game.myId >= 0) this.follow(!!bye);
    else if (game.loading) this.leave('The host has left.'); // in the middle of coming in
  }
  /** the host is gone. First in line takes over, everybody else looks for the new one under the old code */
  async follow(moved) {
    const { net, game, ui } = this,
      code = net.code,
      trail = (this.trail = {}),
      line = game.kept?.heirs || [],
      turn = line.indexOf(game.myId),
      start = performance.now(),
      since = () => performance.now() - start,
      mine = turn < 0 ? GIVE_UP : (moved ? 0 : PROBE) + turn * TURN;
    game.hold = true;
    ui.onHold(moved ? 'The host has left' : 'Connection to the host lost', turn === 0 && moved ? 'You are the new host' : 'Reconnecting');
    net.onStatus = null;
    let why = 'notfound';
    while (since() < (why === 'offline' ? GIVE_UP : mine)) {
      try {
        await net.join(code, { patience: Math.max(1500, mine - since()), tries: 1, every: 800 });
        await this.hello({ re: game.myId, al: game.me?.alive });
        if (this.trail === trail) this.seated();
        return;
      } catch (x) {
        why = x.message;
        if (this.trail !== trail) return;
        if (DEV) console.log('follow', why);
        if (why === 'version' || why === 'full') break;
        await new Promise(r => setTimeout(r, 300));
        if (this.trail !== trail) return;
      }
    }
    if (turn < 0 || why !== 'notfound') return this.leave(why === 'notfound' ? 'The host has left and nobody took over.' : ERRORS[why]);
    game.takeOver();
    ui.onHold('The host has left', 'You are the new host');
    await net.host(code, game.gen, Math.max(game.myId, ...line) + 1);
    this.seated();
    this.lobby.draw();
  }
  /** the room has found a new host while this one was cut off: go there as a guest, with everybody who is still here */
  stepDown() {
    const { net, game } = this,
      { code } = net;
    if (!game.isHost || game.phase === 'menu') return;
    net.close(1);
    net.code = code;
    game.isHost = false;
    game.kept = null;
    for (const p of game.players.values()) p.brain = null;
    this.follow(true);
  }
}
