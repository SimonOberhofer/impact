// The cover over everything that takes a while once the game runs: a match that begins, a room one comes into in the middle of a match. It shows
// where one is going. Like the loading screen it only moves what the browser animates by itself. What is worked out behind an open menu
// only gets a thin line at the top edge.
import { mapOf } from '../maps/index.js';
import { MODES } from '../game/player.js';
import { $ } from './dom.js';
import { pictureOf } from './mapcard.js';

/** milliseconds: shorter work gets no line, and nobody asks where the others are at once */
const SOON = 350,
  OTHERS = 1200;

export class Veil {
  constructor(game) {
    this.game = game;
    this.load = null;
    this.busy = 0; // since when the line has had a reason
  }
  /** the graphics card has given up. Only a new start helps, and it leads back into the room, see room.js */
  broken() {
    this.dead = true;
    $('veil').className = 'on err';
    $('veilN').textContent = 'The graphics driver has stopped';
    $('veilM').textContent = '';
    $('veilT').textContent = 'Reload the page. In a room you keep your place.';
    $('veilR').onclick = () => location.reload();
  }
  /** covers the screen while l (see game/arrival.js) goes on; null opens it again */
  show(l) {
    if (this.dead) return;
    this.load = l;
    $('veil').classList.toggle('on', !!l);
    if (!l) return;
    $('veilP').src = pictureOf(l.map);
    $('veilN').textContent = mapOf(l.map)?.name || '';
    $('veilM').textContent = MODES[l.mode]?.name || 'Practice';
    $('veilT').textContent = '';
    this.fill($('veilB'), 0);
  }
  fill(el, v) {
    el.style.transform = `scaleX(${v})`;
  }
  frame(quiet) {
    if (this.dead) return;
    const { load: l } = this,
      { coming } = this.game,
      now = performance.now();
    if (l) {
      this.fill($('veilB'), l.at);
      l.waits ||= l.done ? now : 0;
      if (l.waits && now - l.waits > OTHERS) $('veilT').textContent = 'Waiting for the others';
    }
    const busy = !l && !quiet && !!coming && !coming.keep;
    this.busy = busy ? this.busy || now : 0;
    const line = busy && now - this.busy > SOON;
    $('busy').classList.toggle('on', line);
    if (line) this.fill($('busy'), coming.at);
  }
}
