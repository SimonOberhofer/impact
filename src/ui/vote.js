// Three maps to choose from, in the lobby and after a match.
import { mapOf } from '../maps/index.js';
import { swatch } from './dom.js';
import { mapCard } from './mapcard.js';

/** input: show which key votes, for when the mouse is captured */
export const voteHtml = (game, input) =>
  game.vote.m
    .map((id, i) =>
      mapCard(mapOf(id), `data-vote="${i}"`, {
        on: game.vote.by[game.myId] === i,
        hint: input ? input.voteHint(i) : '',
        more: `<em>${game
          .votersOf(i)
          .map(p => swatch(game.colorOf(p)))
          .join('')}</em>`
      })
    )
    .join('');
/** clicks on the cards inside el count as votes */
export const castFrom = (el, game) => {
  el.onclick = e => {
    const b = e.target.closest('[data-vote]');
    if (b) game.req({ k: 'vote', i: +b.dataset.vote });
  };
};
