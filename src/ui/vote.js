// Three maps to choose from, in the lobby and after a match.
import { esc } from '../util.js';
import { MAPS } from '../maps/index.js';
import { PICTURES } from '../maps/pictures.js';
import { swatch } from './menu.js';

/** input: show which key votes, for when the mouse is captured */
export const voteHtml = (game, input) =>
  game.vote.m
    .map((id, i) => {
      const by = game.votersOf(i),
        mine = game.vote.by[game.myId] === i;
      return `<button data-vote="${i}" class="${mine ? 'on' : ''}"><img src="data:image/webp;base64,${PICTURES[id]}" alt=""><span>${input ? input.voteHint(i) : ''}${esc(MAPS.find(m => m.id === id)?.name)}</span><em>${by.map(p => swatch(game.colorOf(p))).join('')}</em></button>`;
    })
    .join('');
/** clicks on the cards inside el count as votes */
export const castFrom = (el, game) => {
  el.onclick = e => {
    const b = e.target.closest('[data-vote]');
    if (b) game.req({ k: 'vote', i: +b.dataset.vote });
  };
};
