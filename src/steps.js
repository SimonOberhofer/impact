// Footsteps: how loud somebody is follows from how fast they move, how low they are and what is under their feet. One rule for everybody.
import { clamp, lerp, smooth } from './util.js';
import { MOVE } from './physics.js';

/** how much of a step each ground gives away, see surfaceOf() in theme.js */
const GROUND = { stone: 1, metal: 1.3, wood: 1.12, glass: 1.1, soft: 0.66, water: 1.2 };
/** 0 without a sound .. 1 a sprint over stone. Aiming on the move is quiet, sneaking can hardly be heard */
export const loudness = (speed, crouch, ground) => Math.pow(clamp(speed / MOVE.sprint, 0, 1.1), 1.7) * lerp(1, 0.42, crouch) * (GROUND[ground] ?? 1);
/** metres at which the last of it is gone */
export const reach = loud => 5 + 25 * Math.min(1.25, loud);
/** the own feet: quieter, or they cover those of the others */
export const ownStep = loud => ({ vol: 0.05 + 0.44 * loud, wet: 0.12 });
/**
 * Somebody else's step at `pos`, for ears at `ear`: `open` without a wall in between, `roof` how much the place around the listener echoes.
 * Behind a wall it is dull. On the floor above it is a heavy thud, from below it comes up thin and with an echo.
 */
export function otherStep(loud, pos, ear, open, roof, friend) {
  const d = pos.distanceTo(ear),
    far = reach(loud),
    up = pos.y + 1.6 - ear.y, // from ears to ears
    above = smooth((up - 1.6) / 1.4),
    below = smooth((-up - 1.6) / 1.4);
  return {
    pos,
    quiet: far,
    ref: 6,
    vol: (0.12 + 0.98 * loud) * smooth((far - d) / (far * 0.3)) * (open ? 1 : 0.8) * (friend ? 0.45 : 1),
    dull: open ? 0 : 0.45 + 0.25 * Math.max(above, below),
    rate: 1 - 0.15 * above + 0.07 * below,
    wet: 0.08 + 0.3 * (d / far) + 0.2 * roof + 0.25 * below
  };
}
