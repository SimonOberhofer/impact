// node test/timing.mjs [list]   every sound of a clip lands in the moment in which the weapon shuts, snaps back or comes apart, see src/weapons/cues.js
import { seed, loudest, SR } from '../src/audio/synth.js';
import { HANDLING } from '../src/audio/handling.js';
import { EFFECTS } from '../src/audio/effects.js';
import { DESIGNED } from '../src/audio/designed.js';
import { FOUNDS } from '../src/audio/found.js';
import { ABLE, clipOf, clipTime } from '../src/weapons/clips.js';
import { cues, hasMoment, momentOf } from '../src/weapons/cues.js';
import { WEAPONS } from '../src/weapons/data.js';
import { ok } from './_page.mjs';
const BANK = { ...EFFECTS, ...HANDLING, ...DESIGNED, ...FOUNDS },
  leads = {},
  lead = (w, name) => {
    const n = [`${w}.${name}`, `all.${name}`].find(x => BANK[x]) || name;
    if (!(n in leads)) {
      seed(n);
      const b = BANK[n]();
      leads[n] = loudest(b) / SR / (b.speed || 1);
    }
    return leads[n];
  };
/** what the hands do without a part of the weapon that moves: a speed loader, a pouch, the lock of the launcher, letting go of the laser */
const BY_HAND = ['python.reload.magin', 'python.reloadE.magin', 'ammo.magin', 'mark.uiok', 'rpg.reload.cylclose', 'rpg.reloadE.cylclose'];
const lost = [],
  late = [],
  twice = [];
let n = 0;
for (const w in WEAPONS)
  for (const clip of ['reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'fire', 'inspect', 'draw', 'melee', ...ABLE]) {
    const c = clipOf(w, clip);
    if (!c?.ev) continue;
    const dur = clipTime(w, clip),
      own = ABLE.has(clip) ? clip : `${w}.${clip}`,
      played = cues(c, dur, name => lead(w, name)).filter(e => e[1] === 's');
    for (const [t, kind, name] of c.ev) {
      if (kind !== 's') continue;
      n++;
      const at = momentOf(c, name, t);
      if (at === undefined && hasMoment(name) && !BY_HAND.includes(`${own}.${name}`)) lost.push(`${own}.${name} at ${t}`);
      const heard = Math.min(...played.filter(e => e[2] === name).map(e => Math.abs(e[0] + lead(w, name) - (at ?? t) * dur)));
      // what belongs to the first moment of a clip cannot begin before it
      if (heard > 0.001 && t > 0.05) late.push(`${own}.${name} ${(heard * 1000).toFixed(0)} ms`);
      if (process.argv[2])
        console.log(own.padEnd(16), name.padEnd(10), `${((at ?? t) * dur).toFixed(2)} s, begins ${(lead(w, name) * 1000).toFixed(0)} ms earlier`);
    }
    const times = played.filter(e => hasMoment(e[2])).map(e => e[0] + lead(w, e[2]));
    times.forEach((t, i) => i && Math.abs(t - times[i - 1]) < 0.02 && twice.push(`${own} at ${t.toFixed(2)} s`));
  }
const none = (L, text) => ok(!L.length, text + (L.length ? ': ' + [...new Set(L)].join(', ') : ''));
none(lost, `every one of ${n} sounds has its movement`);
none(late, 'and is loudest when that happens');
none(twice, 'no two parts shut in the same moment');
