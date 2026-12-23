// Footsteps, one kind for each ground, and the jump pad. Recordings in the public domain (CC0): the steps from BigSoundBank
// (1318, 0376, 1254), the metal and the pad from rubberduck's sound packs on opengameart.org.
import DATA from './movement.bake.js';
import { reader } from './recorded.js';
import { SR } from './synth.js';

/** name: [takes, seconds of one take, peak]. After a change: node recordings.mjs <folder with the recordings> */
export const MOVES = {
  stepstone: [4, 0.16, 0.78], // shoes on concrete
  stepwood: [4, 0.16, 0.73], // shoes on parquet
  stepsoft: [4, 0.2, 0.76], // grass
  stepmetal: [4, 0.18, 0.28], // a metal sheet
  pad: [1, 0.42, 0.68] // compressed air and a blow on wood
};
const take = n => Math.round(MOVES[n][1] * SR);
export const lengthOfMove = n => MOVES[n][0] * take(n);
const read = reader(DATA, Object.keys(MOVES), lengthOfMove);

/** every call gives the next take */
export const MOVEMENT = {};
for (const n in MOVES) {
  const [takes, , peak] = MOVES[n];
  let i = 0;
  MOVEMENT[n] = () => {
    const at = (i++ % takes) * take(n);
    return read(n)
      .subarray(at, at + take(n))
      .map(v => v * peak);
  };
}
