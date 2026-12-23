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
/** Smallest first; the menu keeps this order. */
export const MAPS = [moonwell, depot, gallery, bazaar, overgrowth, canals, skyline, quarry, northwatch, terminal, citadel];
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
  citadel: citadelLight
};
