// What feet and bullets do to each ground (see surfaceOf in theme.js), and the jump pad. Recordings in the public domain (CC0):
// steps and water from BigSoundBank (0376, 0690, 1254, 1318, 1530 to 1532), sand from Fantozzi's footsteps, everything else from
// rubberduck's sound packs, both on opengameart.org.
import DATA from './movement.bake.js';
import { reader } from './recorded.js';
import { SR } from './synth.js';

/** name: [takes, seconds of one take, peak]. After a change: node recordings.mjs <folder with the recordings> */
export const MOVES = {
  stepstone: [4, 0.16, 0.78], // shoes on concrete
  stepwood: [4, 0.16, 0.73], // shoes on parquet
  stepsoft: [4, 0.2, 0.76], // grass
  stepmetal: [4, 0.18, 0.28], // a metal sheet
  onstone: [3, 0.18, 0.8], // breaking rock over a dull knock
  onmetal: [3, 0.24, 0.76],
  onwood: [3, 0.18, 0.82],
  onsoft: [3, 0.18, 0.81], // sand over a dull knock
  onglass: [3, 0.22, 0.73],
  onwater: [3, 0.3, 0.79],
  pad: [1, 0.42, 0.68], // compressed air and a blow on wood
  stepwater: [4, 0.34, 0.6], // shoes in shallow water
  splash: [1, 0.66, 0.8] // something big falls into it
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
