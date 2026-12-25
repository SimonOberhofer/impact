// The end of a match around the podium: names on the blocks, after a moment the awards on the left and what comes next on the right.
import { esc } from '../util.js';
import { AWARDS } from '../game/awards.js';
import { MODES } from '../game/player.js';
import { mapOf } from '../maps/index.js';
import { $, swatch } from './dom.js';
import { mapCard } from './mapcard.js';
import { castFrom, voteHtml } from './vote.js';

/** seconds the best three have the picture to themselves */
const ALONE = 3;

export class Finish {
  constructor({ game, hud, input }) {
    Object.assign(this, { game, hud, input });
    this.open = false; // the vote can be seen, so the keys count
    castFrom($('next'), game);
  }
  /** on: the films are over and no menu is in the way; board: the scoreboard covers everything */
  draw(on, board, result) {
    const { game: G, hud } = this,
      { winners: stand } = G,
      show = on && !board;
    $('finish').hidden = !show;
    if (!on) return void (this.open = false);
    const beside = !stand.on || stand.t > ALONE;
    if (beside && !this.open) this.enter();
    this.open = beside;
    if (!show) return;
    hud.txt('finS', result.sub);
    this.plates();
    hud.cls('finish', 'in', beside);
    if (beside) this.next();
  }
  /** what does not change any more */
  enter() {
    const { winners: stand } = this.game;
    $('awards').innerHTML = stand.awards
      .map(
        (a, i) =>
          `<li class="${a.me ? 'me' : ''}" style="--i:${i}"><b>${AWARDS[a.title].name}</b><span>${swatch(a.color)}${esc(a.name)}</span><small>${AWARDS[a.title].text(a.n)}</small></li>`
      )
      .join('');
    // each of them locks in place, as they come in style.css
    stand.awards.forEach((_, i) => this.game.sound.play('plate', { vol: 0.8, delay: 0.25 + i * 0.07, vary: 0.06, wet: 0.1 }));
  }
  plates() {
    const { winners: stand, mode } = this.game,
      P = $('plates').children;
    for (let i = 0; i < 3; i++) {
      const c = stand.on && stand.cast[i];
      P[i].hidden = !c;
      if (!c) continue;
      const [x, y] = stand.plate(i, (this.at ||= c.p.clone()));
      P[i].style.transform = `translate(${(x * innerWidth).toFixed(1)}px, ${(y * innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
      const team = this.game.teamWin,
        n = team ? c.pts : c.score,
        unit = team ? 'points' : mode.unit === 'Kills' ? (n === 1 ? 'kill' : 'kills') : mode.unit.toLowerCase();
      this.hud.txt(`plate${i}`, `<i>${i + 1}</i><b>${esc(c.name)}</b><small>${unit === 'weapon' ? `${unit} ${n}` : `${n} ${unit}`}</small>`, true);
    }
  }
  next() {
    const { game: G, hud } = this,
      { mode, map } = G.upNext || {},
      def = mapOf(map);
    hud.txt('nextH', MODES[mode]?.name || '');
    hud.txt('nextT', G.nextIn > 0 ? `Next match in ${Math.ceil(G.nextIn)}` : '');
    $('vote').hidden = !G.vote;
    if (G.vote) hud.txt('vote', voteHtml(G, this.input), true);
    $('nextM').hidden = !!G.vote || !def;
    if (def && !G.vote) hud.txt('nextM', mapCard(def, 'tabindex="-1"'), true);
    hud.txt('finK', `${this.input.hint('score')} Scoreboard`, true);
  }
}
