// The map screen: every map with its picture, bright if it suits the number of players, and the one under the pointer across the
// whole screen. It opens from the front page, where the choice is for the match against bots, and from the lobby, where the host
// chooses for the room and everybody else has a look.
import { MAPS, fitting, mapOf } from '../maps/index.js';
import { $, replay } from './dom.js';
import { mapCard, pictureOf } from './mapcard.js';

/** ways to leave the map open: [value, name, what happens] */
export const OPEN = [
  ['', 'Random', 'A different one every round.'],
  ['vote', 'Vote', 'Everybody votes, before every round.']
];
/** cards side by side, players at most */
const COLS = 4,
  SEATS = 8;

export class Maps {
  constructor({ set, save, sound, game, world }) {
    Object.assign(this, { set, save, sound, game, world });
    this.seen = null; // the map across the screen
    $('ways').innerHTML = OPEN.map(([v, name, text]) => `<button data-map="${v}"><b>${name}</b><span>${text}</span></button>`).join('');
    $('grid').style.setProperty('--cols', COLS);
    $('grid').innerHTML = MAPS.map((m, i) => mapCard(m, `data-map="${m.id}" style="--i:${i}"`)).join('');
    $('mapP').innerHTML = Array.from({ length: SEATS - 1 }, (_, i) => `<i>${i + 2}</i>`).join('');
    this.cards = [...$('ways').children, ...$('grid').children];
    for (const b of this.cards) b.onclick = () => this.choose(b.dataset.map);
    for (const type of ['pointerover', 'focusin'])
      $('grid').addEventListener(type, e => {
        const b = e.target.closest('[data-map]');
        if (b) this.display(b.dataset.map);
      });
    $('mapS').onclick = () => $('bSolo').click();
  }
  get room() {
    return this.game.phase === 'lobby';
  }
  /** the choice is somebody else's */
  get guest() {
    return this.room && !this.game.isHost;
  }
  /** id of a map, or one of OPEN */
  get chosen() {
    const { cfg } = this.game;
    return this.room ? [cfg.map, '', 'vote'][cfg.rot] : this.set.map;
  }
  /** how many will play */
  get heads() {
    return this.room ? this.game.players.size : this.set.bots + 1;
  }
  choose(v) {
    if (this.guest || v === this.chosen) return;
    const { game, set } = this,
      vote = v === 'vote';
    set.map = vote ? '' : v;
    if (this.room) {
      set.mapVote = vote;
      game.cfg = { ...game.cfg, rot: vote ? 2 : v ? 0 : 1, map: v && !vote ? v : game.cfg.map };
      game.emit({ k: 'cfg', cfg: game.cfg });
    }
    this.save();
    this.sound.play('all.magin', { vol: 0.8 });
    this.draw();
  }

  // ---------- looks
  enter() {
    this.seen = null;
    this.draw();
    this.display((mapOf(this.chosen) || this.world.def).id);
    $('grid').scrollTop = 0;
    $('grid').querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }
  leave() {
    $('mapB').replaceChildren();
  }
  /** the cards stay where they are and only change their looks, so all of it moves */
  draw() {
    const { chosen, guest, heads, room } = this,
      fit = fitting(heads);
    for (const b of this.cards) {
      const { map } = b.dataset,
        on = map === chosen;
      b.classList.toggle('on', on);
      b.classList.toggle('fit', fit.some(m => m.id === map)); // prettier-ignore
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-disabled', guest);
      b.hidden = map === 'vote' && !room;
    }
    $('mapH').textContent = heads < 2 ? 'Waiting for players' : `${fit.length} of ${MAPS.length} suit ${heads} players`;
    $('mapN').textContent = guest ? 'The host chooses the map.' : '';
    $('mapS').hidden = room;
    this.panel();
  }
  display(id) {
    if (this.seen?.id === id) return;
    this.seen = mapOf(id);
    this.panel();
    replay($('mapT'), 'go');
    this.sound.play('ui');
    const img = new Image();
    img.src = pictureOf(id);
    // only once it can be drawn, and if nobody has moved on by then; it covers the one before and then replaces it
    img.decode().then(
      () => {
        if (this.seen?.id !== id || $('mapB').hidden) return;
        $('mapB').append(img);
        img.onanimationend = e => {
          if (e.animationName === 'cover') while (img.previousSibling) img.previousSibling.remove();
        };
      },
      () => {} // the card still shows it
    );
  }
  panel() {
    if (!this.seen) return;
    const { name, desc, players } = this.seen,
      [from, to] = players,
      { heads } = this;
    $('mapT').textContent = name;
    $('mapD').textContent = desc;
    $('mapF').textContent = `Made for ${from} to ${to} players`;
    [...$('mapP').children].forEach((el, i) => {
      el.classList.toggle('in', i + 2 >= from && i + 2 <= to);
      el.classList.toggle('now', i + 2 === heads);
    });
    $('mapC').textContent = heads < 2 ? '' : `Now ${heads} players`;
  }
  /** arrow keys walk over the cards */
  key(e) {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key],
      to = $('grid').children[MAPS.indexOf(this.seen) + by];
    if (!by) return;
    e.preventDefault();
    to?.focus();
  }
}
