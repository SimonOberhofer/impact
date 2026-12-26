// What a player's hands are busy with, in one byte, so that everybody else can see it too.
/** animations of weapons/clips.js that others get to see */
// prettier-ignore
const ACTS = ['', 'reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'inspect', 'throw', 'super', 'prime', 'boost',
  'uav', 'jam', 'ammo', 'strike', 'mark', 'crate', 'sentry', 'drone', 'prime2', 'throw2', 'plate', 'prime3', 'throw3', 'plate2']; // 32 at the most

/** writes it into the state of a player: five bits what, three bits a counter, because the same thing can start twice in a row */
export function setAct(s, name) {
  const i = Math.max(0, ACTS.indexOf(name || ''));
  s.act = i ? ((((s.act >> 5) + 1) % 8) << 5) | i : s.act & 224;
}
/** '' for free hands */
export const actOf = act => ACTS[act & 31] || '';
