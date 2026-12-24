// A map as a picture with its name and how many players it is made for: the same card on the map screen, in the lobby and in the vote.
import * as PICTURES from 'map-pictures'; // taken and packed by the build, see pictures.mjs
import { esc } from '../util.js';
import { icon } from './icons.js';

const urls = {};
/** address of the picture of a map */
export const pictureOf = id => (urls[id] ||= URL.createObjectURL(new Blob([PICTURES[id]], { type: 'image/webp' })));

/** attrs: what a click means; hint stands before the name, more on the picture */
export const mapCard = ({ id, name, players: [from, to] }, attrs, { on = false, hint = '', more = '' } = {}) =>
  `<button class="map${on ? ' on' : ''}" ${attrs}><img src="${pictureOf(id)}" alt=""><span>${hint}<b>${esc(name)}</b><small>${icon('you')}${from}-${to}</small></span>${more}</button>`;
