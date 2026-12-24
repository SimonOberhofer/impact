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
  // streaks
  incoming: [1, 1.07, 0.26],
  jet: [1, 1.48, 0.5],
  leap: [1, 0.22, 0.67],
  crate: [1, 0.71, 0.8],
  deploy: [1, 0.45, 0.6],
  driveend: [1, 0.76, 0.96],
  drone: [1, 2, 0.32], // goes on without a seam
  // the Beam Rifle: begins, goes on without a seam, ends
  beamstart: [1, 0.3, 0.74],
  beam: [1, 6, 0.54, 4],
  beamstop: [1, 0.4, 0.71],
  // knife, fist and grenade
  slash: [1, 0.15, 0.26],
  cut: [1, 0.19, 0.96],
  stab: [1, 0.16, 0.96],
  clang: [1, 0.13, 0.9],
  unsheath: [1, 0.22, 0.26],
  miss: [1, 0.18, 0.6],
  pin: [1, 0.11, 0.52],
  throw: [1, 0.14, 0.55],
  bounce: [1, 0.11, 0.96],
  bouncemetal: [1, 0.15, 0.96],
  low: [1, 0.15, 0.74], // the magazine of a fast weapon runs out
  // the body
  hurt: [1, 0.06, 0.96],
  land: [1, 0.31, 0.59],
  jump: [1, 0.14, 0.36],
  flyby: [1, 0.14, 0.6],
  scopein: [1, 0.15, 0.5],
  cloth: [1, 0.18, 0.26],
  heart: [1, 0.5, 0.66],
  pickup: [1, 0.29, 0.34],
  shieldhit: [1, 0.13, 0.96], // on the shield of somebody else
  shieldbreak: [1, 0.37, 0.96],
  shieldup: [1, 0.84, 0.71], // the own one begins to charge
  // menu and messages
  ui: [1, 0.06, 0.38],
  uiok: [1, 0.17, 0.38],
  page: [1, 0.24, 0.25],
  medal: [1, 0.46, 0.66],
  captured: [1, 0.63, 0.96],
  lost: [1, 0.63, 0.96] // the same notes, downwards
};
export const DESIGNED = bank(DATA, DESIGNS);
