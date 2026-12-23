import moonwell from './moonwell.js';
import depot from './depot.js';
import bazaar from './bazaar.js';
import overgrowth from './overgrowth.js';
import skyline from './skyline.js';
import northwatch from './northwatch.js';
import citadel from './citadel.js';
import moonwellLight from './moonwell.bake.js';
import depotLight from './depot.bake.js';
import bazaarLight from './bazaar.bake.js';
import overgrowthLight from './overgrowth.bake.js';
import skylineLight from './skyline.bake.js';
import northwatchLight from './northwatch.bake.js';
import citadelLight from './citadel.bake.js';
/** Smallest first; the menu keeps this order. */
export const MAPS = [moonwell, depot, bazaar, overgrowth, skyline, northwatch, citadel];
export const LIGHT = {
  moonwell: moonwellLight,
  depot: depotLight,
  bazaar: bazaarLight,
  overgrowth: overgrowthLight,
  skyline: skylineLight,
  northwatch: northwatchLight,
  citadel: citadelLight
};
