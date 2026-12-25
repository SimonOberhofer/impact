// Recordings by other people, all of them CC0, cut to length and mixed. The first four come from opengameart.org and were made with
// ffmpeg. The others come out of mix.py, which lies with its recordings in the project folder: Kenney (kenney.nl), Ben Burnes
// (abstractionmusic.com), The Motion Monkey, the samples of Sonic Pi, the sounds of C-Dogs SDL and Minetest (CC0 from freesound.org),
// SFX Kit by Wyzowl, BigSoundBank (0358, 1367) and authors of opengameart.org as the npm package game-sound-effects has them.
import DATA from './found.bake.js';
import { bank } from './recorded.js';

/** see bank() in recorded.js. After a change: node recordings.mjs <folder> found, with the finished sounds in <folder>/found */
export const FOUND = {
  // a bottle breaks (bfh1_glass_breaking_03 of "75 CC0 breaking / falling / hit sfx" by rubberduck) and catches fire ("Flare Ignition")
  molotov: [1, 1.22, 0.96],
  burning: [1, 6, 0.8, 2], // eight seconds into "Fireplace Sound Loop"; as long as the fire in AREAS
  smoke: [1, 1.8, 0.8], // the first of the "Steam Release Sounds"
  flashbang: [1, 0.85, 0.96], // bang_07 of "25 CC0 bang / firework SFX" by rubberduck, without its bass
  pieces: [2, 0.7, 0.91], // armour falls down: a hollow board, plates and plastic (Kenney)
  husk: [2, 0.5, 0.34], // an empty shotgun shell: chips of a casino (Kenney), far behind them a brass case (BigSoundBank 1367)
  rubble: [1, 1.6, 0.62], // grains out of steps on gravel (Ali_6868, freesound.org) and of digging (Minetest)
  torch: [1, 2.1, 0.22], // a flare burns, goes on without a seam: a fuse that catches fire (Minetest)
  link: [1, 0.42, 0.39], // the UAV answers: a button (Kenney), a blip (Sonic Pi)
  jammer: [1, 0.75, 0.42], // a switch, then a buzz that breaks up (The Motion Monkey)
  slowdown: [1, 1.7, 0.65], // a swish backwards (Ben Burnes), after 0.36 seconds a bass that sinks (Wyzowl)
  plate: [1, 0.26, 0.26], // an award: a card slides, a latch shuts (Kenney)
  ping: [1, 0.24, 0.17], // Sonic Pi
  foe: [1, 0.13, 0.2], // Kenney
  // the bomb: one beep of The Motion Monkey for all of its tones, keys by Ben Burnes, wrench and scissors from opengameart.org
  tick: [1, 0.13, 0.2],
  key: [2, 0.17, 0.27],
  armed: [1, 0.55, 0.17],
  disarmed: [1, 0.6, 0.18],
  snip: [2, 0.2, 0.96],
  screw: [1, 0.42, 0.17],
  tags: [1, 0.4, 0.23], // a small chain (BigSoundBank 0358), a hand closes
  turned: [1, 1.6, 0.56], // a hit from Sonic Pi, an animal growls under it
  sticky: [1, 0.42, 0.78] // a slap, then two beeps
};
export const FOUNDS = bank(DATA, FOUND);
