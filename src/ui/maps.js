// The map screen: all maps in a strip at the bottom, bright if they suit the number of players, and the one under the pointer above
// it, live across the whole screen. It opens from the front page, where the choice is for the match against bots, and from the lobby, where the host
// chooses for the room and everybody else has a look.
import { MAPS, fitting, mapOf } from '../maps/index.js';
import { MODES, SEATS } from '../game/player.js';
import { $, replay } from './dom.js';
import { mapCard, pictureOf } from './mapcard.js';

/** ways to leave the map open: [value, name, what happens] */
export const OPEN = [
  ['', 'Random', 'A different one every round.'],
  ['vote', 'Vote', 'Everybody votes, before every round.']
];

/** The picture of a map out of focus, as a small canvas. A filter in the style sheet would blur the whole screen anew for every frame of the sweep. */
function blurred(id) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    img = new Image();
  c.width = 320;
  c.height = 180;
  img.onload = () => {
    x.filter = 'blur(2.7px)';
    x.drawImage(img, -4, -2, 328, 184); // beyond the edges, where the blur would turn dark
  };
  img.src = pictureOf(id);
  return c;
}

export class Maps {
  constructor({ set, save, sound, game, world, tick }) {
    Object.assign(this, { set, save, sound, game, world, tick });
    this.seen = null; // the map across the screen
    this.waiting = null; // { id, img } the map behind this cover is being worked out
    $('ways').innerHTML = OPEN.map(([v, name, text]) => `<button data-map="${v}"><b>${name}</b><span>${text}</span></button>`).join('');
    $('grid').innerHTML = MAPS.map((m, i) => mapCard(m, `data-map="${m.id}" style="--i:${i}"`)).join('');
    $('mapP').innerHTML = Array.from({ length: SEATS - 1 }, (_, i) => `<i>${i + 2}</i>`).join('');
    this.cards = [...$('ways').children, ...$('grid').children];
    for (const b of this.cards) b.onclick = () => this.choose(b.dataset.map);
    for (const type of ['pointerover', 'focusin'])
      $('grid').addEventListener(type, e => {
        const b = e.target.closest('[data-map]');
        if (b) this.display(b.dataset.map);
      });
    // back to the choice once nobody points at another one
    $('grid').addEventListener('pointerleave', () => mapOf(this.chosen) && this.display(this.chosen));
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
      const { map } = game.cfg;
      game.cfg = { ...game.cfg, rot: vote ? 2 : v ? 0 : 1 };
      game.setRules({ map: v && !vote ? v : game.draw({ map }).map });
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
    this.seen = null;
    $('mapB').replaceChildren();
    this.waiting = null;
    // the lobby stands on the map that will be played, the front page on the one that is there
    this.game.setMap(this.room ? this.game.cfg.map : this.world.id, true);
  }
  /** the cards stay where they are and only change their looks, so all of it moves */
  draw() {
    const { chosen, guest, heads, room } = this,
      fit = fitting(heads, room ? this.game.mode : MODES[this.set.mode]);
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
    if (this.seen && this.world.id !== this.seen.id) this.cover(); // the host has changed the map while somebody looks around
  }
  display(id) {
    if (this.seen?.id === id) return;
    this.seen = mapOf(id);
    this.panel();
    replay($('mapT'), 'go');
    this.tick();
    this.cover();
  }
  /**
   * Its picture, out of focus, sweeps over the one before. Behind it the world changes bit by bit, so nothing on this page stutters, then it clears.
   * Whoever moves on quickly loads nothing.
   */
  cover() {
    const { id } = this.seen,
      B = $('mapB'),
      last = B.lastChild;
    if (last ? last.id === `cover-${id}` && !last.classList.contains('off') : this.world.id === id) return;
    const img = blurred(id);
    img.id = `cover-${id}`;
    this.waiting = null;
    img.onanimationend = () => {
      if (B.lastChild !== img) return;
      while (img.previousSibling) img.previousSibling.remove();
      this.waiting = { id, img };
    };
    img.ontransitionend = () => img.remove();
    B.append(img);
  }
  /** the cover hides everything behind it, and the map is not ready yet */
  get covered() {
    return !!this.waiting && this.world.id !== this.waiting.id;
  }
  frame() {
    if (!this.waiting) return;
    const { id, img } = this.waiting;
    this.game.setMap(id, true); // again and again: the host may have asked for another one meanwhile
    if (this.covered) return;
    this.waiting = null;
    // the first picture of a new map takes longer than the others, so it is drawn before the cover goes
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('off')));
  }
  panel() {
    if (!this.seen) return;
    const { name, desc, players, id } = this.seen,
      [from, to] = players,
      { heads } = this;
    $('mapT').textContent = name;
    $('mapD').textContent = desc;
    $('mapO').hidden = id !== this.chosen;
    $('mapF').textContent = `Made for ${from} to ${to} players`;
    [...$('mapP').children].forEach((el, i) => {
      el.classList.toggle('in', i + 2 >= from && i + 2 <= to);
      el.classList.toggle('now', i + 2 === heads);
    });
    $('mapC').textContent = heads < 2 ? '' : `Now ${heads} players`;
  }
  /** arrow keys walk over the cards */
  key(e) {
    const cols = getComputedStyle($('grid')).gridTemplateColumns.split(' ').length,
      by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key],
      to = $('grid').children[MAPS.indexOf(this.seen) + by];
    if (!by) return;
    e.preventDefault();
    to?.focus();
  }
}
