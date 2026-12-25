// node test/spawns.mjs [map id ...]   every spawn on every map: the view leads over the map and not into the void, and nobody
// starts a life in front of an enemy. Full rooms with the enemies anywhere on the map, without a browser
import { buildMap } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { MAPS } from '../src/maps/index.js';
import { Nav } from '../src/nav.js';
import { Spawns } from '../src/game/spawns.js';
import { V, dirFrom, rng } from '../src/util.js';
const only = process.argv.slice(2),
  rounds = () => (Math.random = rng(7)), // the same for every map, whichever ones run before it
  ROUNDS = 60;
let bad = 0;
/** how much of the picture is map: the share of rays across the middle of the screen that end on something within `far` metres */
const filled = (col, p, yaw, far = 45) => {
  let hit = 0,
    all = 0;
  for (let a = -0.7; a <= 0.71; a += 0.14)
    for (const b of [-0.25, -0.12, -0.04]) (all++, (hit += !!col.ray(V(p.x, p.y + 1.64, p.z), dirFrom(yaw + a, b), far)));
  return hit / all;
};
for (const def of MAPS.filter(m => !only.length || only.includes(m.id))) {
  const dice = rounds(),
    map = buildMap(def),
    col = new Collider(map.collide, map),
    nav = new Nav(col, map),
    views = map.spawns.map(s => {
      const yaw = nav.outlook(s),
        eye = V(s.p.x, s.p.y + 1.64, s.p.z);
      return { s, room: col.ray(eye, dirFrom(yaw, 0), 50)?.dist ?? 50, full: filled(col, s.p, yaw) };
    }),
    worst = views.reduce((a, b) => (b.full < a.full ? b : a)),
    tight = Math.min(...views.map(v => v.room));
  const problems = [];
  if (worst.full < 0.6)
    problems.push(
      `void ahead at ${views
        .filter(v => v.full < 0.6)
        .map(v => v.s.p.toArray().map(Math.round) + ` (${Math.round(v.full * 100)} %)`)
        .join(' ')}`
    );
  if (tight < 4) problems.push('a wall ahead');
  // a room of `n`, everybody for himself or in two teams
  const report = [];
  for (const [n, team] of [
    [def.players[1], false],
    [def.players[1], true]
  ]) {
    let seen = 0,
      close = 0,
      way = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const roster = Array.from({ length: n }, (_, id) => {
          const q = nav.good[Math.floor(dice() * nav.good.length)];
          return { id, alive: id > 0, team: id % 2, s: { p: V(q.x, q.y, q.z), crouch: 0 } };
        }),
        G = {
          ...Spawns,
          world: { map, col },
          nav,
          roster,
          mode: { team },
          gadgets: new Map(),
          zones: [],
          enemy: (a, b) => a !== b && (!team || a.team !== b.team)
        },
        { p } = G.spawnPoint(roster[0]),
        foes = roster.filter(q => q.alive && G.enemy(roster[0], q)).map(q => ({ at: q.s.p, head: q.s.p.clone().add(V(0, 1.6, 0)) })),
        d = G.danger(p, foes);
      seen += d.seen > 0;
      close += d.near < 6;
      way += d.near / ROUNDS;
    }
    if (seen > ROUNDS * 0.1) problems.push(`in sight of an enemy ${seen} times of ${ROUNDS}${team ? ' in teams' : ''}`);
    if (close > 1) problems.push(`next to an enemy ${close} times`);
    report.push(`${team ? 'teams' : 'alone'} of ${n}: seen ${seen}/${ROUNDS}, ${way.toFixed(0)} m to the next enemy`);
  }
  // Zones: from the start of a life to the next point that somebody else holds or nobody does
  const walks = [];
  for (let i = 0; i < ROUNDS; i++) {
    const roster = Array.from({ length: def.players[1] }, (_, id) => {
        const q = nav.good[Math.floor(dice() * nav.good.length)];
        return { id, alive: id > 0, team: id % 2, s: { p: V(q.x, q.y, q.z), crouch: 0 } };
      }),
      zones = map.zones.map(p => ({ p, x: 0, o: Math.floor(dice() * 3) - 1 })),
      G = { ...Spawns, world: { map, col }, nav, roster, zones, mode: { team: true }, gadgets: new Map(), enemy: (a, b) => a.team !== b.team },
      { p } = G.spawnPoint(roster[0]);
    walks.push(
      Math.min(
        ...zones
          .filter(z => z.o)
          .map(z => (nav.path(p, z.p) || []).reduce((s, n, k, L) => s + (k ? Math.hypot(n.x - L[k - 1].x, n.z - L[k - 1].z) : 0), 0)),
        99
      )
    );
  }
  walks.sort((a, b) => a - b);
  const [near, mid] = [walks[Math.floor(ROUNDS * 0.1)], walks[ROUNDS >> 1]];
  report.push(`Zones: ${mid.toFixed(0)} m to a point, one in ten less than ${near.toFixed(0)}`);
  console.log(
    problems.length ? 'FAIL' : 'ok  ',
    def.name.padEnd(11),
    `view ${Math.round(worst.full * 100)} % map at worst, ${tight.toFixed(1)} m room;`,
    report.join('; '),
    problems.join(', ')
  );
  bad += problems.length;
}
process.exit(bad ? 1 : 0);
