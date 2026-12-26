// node test/botaim.mjs   how bots miss with what flies and bursts, and when they look through a sight, how long their hands are busy. All of it has to follow from
// the numbers of a weapon, so made-up weapons are tested as well: a new one needs no rules of its own. Without a browser
import { Bot } from '../src/bots.js';
import { BLAST, STREAKS, WEAPONS } from '../src/weapons/data.js';
import { clipOf, clipTime } from '../src/weapons/clips.js';
import { actOf } from '../src/game/acts.js';
import { traitsOf } from '../src/game/perks.js';
import { V } from '../src/util.js';
let bad = 0;
const ok = (good, text) => (console.log(good ? 'ok  ' : 'FAIL', text), (bad += !good));
const bot = skill => {
  const b = Object.create(Bot.prototype);
  return Object.assign(b, { G: { cfg: { skill } }, tgt: { s: { p: V(0, 0, -15), v: V(5, 0, 0), crouch: 0 } }, toss: 0, sight: false, sightT: 0 });
};
BLAST.small = { r: 2, gravity: 0 };
BLAST.big = { r: 8, gravity: 0 };
BLAST.high = { r: 2, gravity: 20 };
/** by how many metres it misses a runner on average, 15 m away */
const miss = (w, skill = 1) => {
  const b = bot(skill),
    dir = V(0, -0.1, -1).normalize();
  let sum = 0;
  for (let i = 0; i < 3000; i++) {
    const v = b.lob(dir, 15, w),
      k = dir.y / v.y; // where it meets the ground
    sum += v.multiplyScalar(k * 15).distanceTo(dir.clone().multiplyScalar(15));
  }
  return sum / 3000;
};
const small = miss({ shot: 'small', speed: 40 }),
  slow = miss({ shot: 'small', speed: 15 }),
  big = miss({ shot: 'big', speed: 40 }),
  high = miss({ shot: 'high', speed: 40 });
ok(
  slow > small * 1.5 && high > small && big > small * 1.5,
  `slow, high and big shots miss more: ${[small, slow, high, big].map(x => x.toFixed(1))} m`
);
for (const id in WEAPONS)
  if (WEAPONS[id].mode === 'launch') {
    const m = [0, 1, 2].map(s => miss(WEAPONS[id], s)),
      { r } = BLAST[WEAPONS[id].shot];
    ok(
      m[0] > m[1] && m[1] > m[2] && m[1] > r * 0.4 && m[2] < r,
      `${WEAPONS[id].name}: misses by ${m.map(x => x.toFixed(1))} m on Easy, Normal and Hard, blast ${r} m`
    );
  }
// how often it thinks of what flies: whatever it is, also a launcher that does not exist yet, only in some fights and once in each
WEAPONS.newLauncher = { ...WEAPONS.m79, shot: 'big' };
for (const spe of ['newLauncher', 'm79', 'awm']) {
  const b = bot(1);
  Object.assign(b.G, { time: 0 });
  Object.assign(b, {
    p: { kit: { pri: 'm4', spe }, s: {}, traits: traitsOf({}) },
    mv: { pos: V(0, 0, spe === 'awm' ? 15 : 0) },
    w: 'm4',
    heavy: 0,
    res: 9,
    rel: 0,
    mindTill: 0
  });
  b.ammo = { m4: 30, [spe]: 1 };
  let up = 0,
    shots = 0;
  for (let i = 0; i < 40000; i++) {
    b.G.time += 0.15;
    b.cd = 0;
    b.choose();
    if (b.w !== spe) continue;
    up++;
    if (WEAPONS[spe].shot) (shots++, b.spent()); // as after a shot
  }
  if (WEAPONS[spe].shot)
    ok(shots > 20 && shots / (b.G.time / 60) < 5, `${spe}: ${(shots / (b.G.time / 60)).toFixed(1)} shots in a minute of fighting`);
  else ok(up === 40000, `${spe} does not fly, a bot takes it whenever the distance is right`);
}
delete WEAPONS.newLauncher;
ok(
  Object.values(WEAPONS).every(w => w.slot !== 1 || w.botUse?.length === 2),
  'every special weapon says from where bots use it'
);
// somebody steps back and forth, and disappears behind a corner again and again
for (const id in WEAPONS) {
  const b = bot(1);
  b.w = id;
  let flips = 0,
    was = false,
    since = 9,
    shortest = 9;
  for (let i = 0; i < 60 * 30; i++) {
    const t = i / 60,
      T = t % 1.1 < 0.25 ? null : { s: { p: V(0, 0, -9 - 5 * Math.sin(t * 6)), crouch: 0 } };
    b.sightT -= 1 / 60;
    since += 1 / 60;
    const now = b.sights(T, V(0, 1.6, 0));
    if (now !== was) (flips++, (shortest = Math.min(shortest, since)), (since = 0));
    was = now;
  }
  if (shortest < 0.45) ok(false, `${id} goes up and down after ${shortest.toFixed(2)} s`);
}
ok(true, 'sights checked for every weapon');
// whatever takes the hands of a player takes those of a bot for as long: until then it does not shoot, reload or change weapons
for (const u of Object.keys(STREAKS)) {
  const b = bot(1);
  Object.assign(b.G, { castStreak() {}, strike() {}, skySpot: p => p, standAt: p => p });
  Object.assign(b, { p: { kit: { pri: 'm4' }, s: { act: 0 }, got: [u] }, w: 'm4', cd: 0, rel: 1, ammo: { m4: 9 }, seen: 9, res: 0 });
  b.mv = { pos: V(), yaw: 0, grounded: true, impulse() {} };
  b.wants = () => true;
  b.useStreak(b.tgt, 15, 0, -1);
  const dur =
    clipTime('m4', u === 'slam' ? 'super' : u === 'drive' ? 'boost' : u) + (clipOf('m4', u)?.next ? clipTime('m4', clipOf('m4', u).next) : 0);
  let t = 0,
    free = -1;
  while (free < 0 && t < 9) {
    if (!(b.toss > 0) && !actOf(b.p.s.act)) free = t;
    b.choose();
    b.swingArm(1 / 60, V());
    t += 1 / 60;
  }
  ok(Math.abs(free - dur) < 0.04, `${u}: hands busy for ${free.toFixed(2)} s, a player needs ${dur.toFixed(2)} s`);
}
process.exit(bad ? 1 : 0);
