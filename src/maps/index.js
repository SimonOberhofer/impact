import moonwell from './moonwell.js';
import gallery from './gallery.js';
import depot from './depot.js';
import bazaar from './bazaar.js';
import canals from './canals.js';
import overgrowth from './overgrowth.js';
import skyline from './skyline.js';
import quarry from './quarry.js';
import northwatch from './northwatch.js';
import terminal from './terminal.js';
import citadel from './citadel.js';
import suburb from './suburb.js';
import blossom from './blossom.js';
import ferry from './ferry.js';
import orbit from './orbit.js';
import highvale from './highvale.js';
import funfair from './funfair.js';
import foundry from './foundry.js';
import library from './library.js';
import mill from './mill.js';
import range from './range.js';
import moonwellLight from './moonwell.bake.js';
import galleryLight from './gallery.bake.js';
import depotLight from './depot.bake.js';
import bazaarLight from './bazaar.bake.js';
import canalsLight from './canals.bake.js';
import overgrowthLight from './overgrowth.bake.js';
import skylineLight from './skyline.bake.js';
import quarryLight from './quarry.bake.js';
import northwatchLight from './northwatch.bake.js';
import terminalLight from './terminal.bake.js';
import citadelLight from './citadel.bake.js';
import suburbLight from './suburb.bake.js';
import blossomLight from './blossom.bake.js';
import ferryLight from './ferry.bake.js';
import orbitLight from './orbit.bake.js';
import highvaleLight from './highvale.bake.js';
import funfairLight from './funfair.bake.js';
import foundryLight from './foundry.bake.js';
import libraryLight from './library.bake.js';
import millLight from './mill.bake.js';
import rangeLight from './range.bake.js';
/** Smallest first; the menu keeps this order. */
export const MAPS = [
  moonwell,
  depot,
  gallery,
  suburb,
  blossom,
  bazaar,
  funfair,
  overgrowth,
  ferry,
  canals,
  skyline,
  orbit,
  foundry,
  quarry,
  mill,
  library,
  northwatch,
  terminal,
  citadel,
  highvale
];
/** where people practise; it never comes up in a match */
export const RANGE = range;
export const mapOf = id => (id === range.id ? range : MAPS.find(m => m.id === id));
/** maps that suit so many players and have room for the mode (`room`, see MODES), all of them if too few do */
export const fitting = (n, { room = 0 } = {}) => {
  const fit = MAPS.filter(({ players: [from, to] }) => n >= from && n <= to && to >= room);
  return fit.length > 1 ? fit : MAPS;
};
export const LIGHT = {
  moonwell: moonwellLight,
  gallery: galleryLight,
  depot: depotLight,
  bazaar: bazaarLight,
  canals: canalsLight,
  overgrowth: overgrowthLight,
  skyline: skylineLight,
  quarry: quarryLight,
  northwatch: northwatchLight,
  terminal: terminalLight,
  citadel: citadelLight,
  suburb: suburbLight,
  blossom: blossomLight,
  ferry: ferryLight,
  orbit: orbitLight,
  highvale: highvaleLight,
  funfair: funfairLight,
  foundry: foundryLight,
  library: libraryLight,
  mill: millLight,
  range: rangeLight
};
