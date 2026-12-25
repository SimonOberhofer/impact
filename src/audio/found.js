// Recordings by other people, all of them CC0 from opengameart.org, cut to length and mixed with ffmpeg.
import DATA from './found.bake.js';
import { bank } from './recorded.js';

/** see bank() in recorded.js. After a change: node recordings.mjs <folder> found, with the finished sounds in <folder>/found */
export const FOUND = {
  // a bottle breaks (bfh1_glass_breaking_03 of "75 CC0 breaking / falling / hit sfx" by rubberduck) and catches fire ("Flare Ignition")
  molotov: [1, 1.22, 0.96],
  burning: [1, 6, 0.8, 2], // eight seconds into "Fireplace Sound Loop"; as long as the fire in AREAS
  smoke: [1, 1.8, 0.8], // the first of the "Steam Release Sounds"
  flashbang: [1, 0.85, 0.96] // bang_07 of "25 CC0 bang / firework SFX" by rubberduck, without its bass
};
export const FOUNDS = bank(DATA, FOUND);
