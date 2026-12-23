// What a player's hands are busy with, in one byte, so that everybody else can see it too.
/** animations of weapons/clips.js that others get to see; `toss` is a throw that has just left the hand */
const ACTS = ['', 'reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'inspect', 'throw', 'toss', 'super'];

/** writes it into the state of a player: low half what, high half a counter, because the same thing can start twice in a row */
export function setAct(s, name) {
  const i = Math.max(0, ACTS.indexOf(name || ''));
  s.act = i ? ((((s.act >> 4) + 1) % 16) << 4) | i : s.act & 240;
}
/** '' for free hands */
export const actOf = act => ACTS[act & 15] || '';
