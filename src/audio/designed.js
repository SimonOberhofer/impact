// Sounds made with the sound generation of ChatGPT and picked by ear: blasts, streaks, knife, body and menu.
import DATA from './designed.bake.js';
import { bank } from './recorded.js';

/** see bank() in recorded.js. After a change: node recordings.mjs <folder with the recordings> */
export const DESIGNS = {
  // blasts: a new crack over the bass that was synthesised before
  frag: [1, 1.32, 0.96],
  strike: [1, 2.25, 0.96],
  slam: [1, 2.09, 0.96],
  wreck: [1, 1.16, 0.88], // a machine falls apart
  // streaks and the Beam Rifle
  incoming: [1, 1.07, 0.4],
  jet: [1, 1.48, 0.72],
  leap: [1, 0.22, 0.67],
  crate: [1, 0.71, 0.96],
  deploy: [1, 0.45, 0.96],
  driveend: [1, 0.76, 0.96],
  beamstart: [1, 0.27, 0.32],
  beamstop: [1, 0.37, 0.26],
  // these go on without a seam
  beam: [1, 3.94, 0.96, 4],
  plane: [1, 5.94, 0.83, 4],
  drone: [1, 2, 0.32],
  // knife, fist and grenade
  slash: [1, 0.15, 0.43],
  cut: [1, 0.19, 0.96],
  stab: [1, 0.16, 0.89],
  clang: [1, 0.13, 0.58],
  unsheath: [1, 0.22, 0.3],
  miss: [1, 0.18, 0.96],
  pin: [1, 0.11, 0.52],
  throw: [1, 0.14, 0.69],
  bounce: [1, 0.11, 0.84],
  bouncemetal: [1, 0.15, 0.57],
  // the body
  shieldhit: [1, 0.15, 0.74],
  hurt: [1, 0.06, 0.96],
  land: [1, 0.31, 0.59],
  jump: [1, 0.14, 0.28],
  flyby: [1, 0.14, 0.35],
  scopein: [1, 0.15, 0.5],
  cloth: [1, 0.18, 0.26],
  heart: [1, 0.5, 0.66],
  pickup: [1, 0.29, 0.62],
  // menu
  ui: [1, 0.06, 0.24],
  uiok: [1, 0.17, 0.38],
  page: [1, 0.24, 0.25]
};
export const DESIGNED = bank(DATA, DESIGNS);
