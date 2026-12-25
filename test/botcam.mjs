// node test/botcam.mjs [map] [frames a second]   bots fight each other, and the killcam of every kill is held against what really happened: where the killer stood and looked, and whether the crosshair is on whoever is hit
import { ok, open, run, solo } from './_page.mjs';
import { AREAS, THROWS, WEAPONS } from '../src/weapons/data.js';
const [map = 'depot', fps = '60'] = process.argv.slice(2);
/** what goes through the air before it kills, and what hits where the crosshair is */
const FLIES = [...Object.keys(THROWS), ...Object.keys(WEAPONS).filter(id => WEAPONS[id].shot)].filter(
    id => !Object.values(AREAS).some(a => a.cause === id)
  ),
  aimed = id => WEAPONS[id] && !WEAPONS[id].shot && WEAPONS[id].mode !== 'blade';
const { b, p } = await open({ settings: { bots: 6, map, skill: 1 } });
await solo(p);
await run(p, 0.2, '', false);
const all = await p.evaluate(
  ([fps, FLIES]) => {
    const { game: G } = NG,
      r = G.replay,
      d = 1 / fps,
      truth = new Map(),
      kills = [],
      out = [],
      V = NG.game.me.s.p.clone().constructor,
      on = G.on.bind(G),
      step = () => (NG.world.update(d), NG.step(d, true));
    G.on = e => {
      const k = (e.k === 'dmg' || e.k === 'kill') && e.b !== (e.t ?? e.v) && G.players.get(e.b)?.brain;
      if (k)
        truth.set(e, {
          eye: k.mv.pos.clone().setY(k.mv.pos.y + k.mv.eye),
          yaw: k.mv.yaw,
          pitch: k.mv.pitch,
          there: G.players.get(e.t ?? e.v).s.p.clone()
        });
      if (e.k === 'kill' && k) kills.push({ e, at: G.time });
      on(e);
    };
    G.countdown(0);
    G.me.safe = 1e9;
    const dir = (yaw, pitch) => new V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)),
      deg = (a, b) => (a.angleTo(b) * 180) / Math.PI;
    // a picture of the film, held against the moment an event happened
    const look = (e, live) => {
      const T = truth.get(e);
      if (!T || !['dmg', 'kill'].includes(e.k)) return;
      const cam = NG.R.camera,
        ghost = r.ghosts.get(e.t ?? e.v),
        spot = ghost.s.p.clone().add(e.p ? new V(...e.p) : new V(0, 1.1, 0)),
        was = T.there.clone().add(e.p ? new V(...e.p) : new V(0, 1.1, 0)),
        fwd = cam.getWorldDirection(new V());
      live.push({
        k: e.k,
        w: e.w,
        view: deg(fwd, dir(T.yaw, T.pitch)), // the film against the truth
        eye: cam.position.distanceTo(T.eye),
        moved: ghost.s.p.distanceTo(T.there),
        miss: Math.sin(Math.min(1.5, fwd.angleTo(spot.clone().sub(cam.position)))) * spot.distanceTo(cam.position), // metres the crosshair is off the hit
        shot: Math.sin(Math.min(1.5, dir(T.yaw, T.pitch).angleTo(was.clone().sub(T.eye)))) * was.distanceTo(T.eye) // and how far the bot itself was
      });
    };
    const t0 = performance.now();
    while (out.length < 60 && performance.now() - t0 < 60000) {
      if (G.phase !== 'play') break;
      G.me.safe = 1e9;
      G.left = 300;
      for (const q of G.players.values()) q.score = 0;
      step();
      const k = kills[0];
      if (!k || G.time < k.at + 1) continue;
      kills.shift();
      if (!r.killcam(k.e, k.at)) {
        out.push({ w: k.e.w, none: 1 });
        continue;
      }
      const L = [],
        happen = r.happen,
        seen = [],
        flew = FLIES.includes(k.e.w) ? { ride: false, air: r.clip.kill - r.thrown(k.e, k.at) } : null;
      r.happen = e => (seen.push(e), happen.call(r, e));
      while (r.clip) {
        seen.length = 0;
        G.local.dead = null;
        const go = r.step(d, false);
        if (go) for (const e of seen) if (e.b === k.e.b && !r.ride) look(e, L);
        if (go && flew && r.ride) flew.ride = true;
      }
      r.happen = happen;
      out.push({ w: k.e.w, L, flew });
    }
    G.on = on;
    return out;
  },
  [+fps, FLIES]
);
const rows = {};
for (const c of all) {
  if (c.none) console.log('no killcam', c.w);
  for (const x of c.L || [])
    ((rows[x.w] ||= { n: 0, view: [], eye: [], moved: [], miss: [], shot: [] }).n++,
      Object.keys(rows[x.w]).forEach(k => k !== 'n' && rows[x.w][k].push(x[k])));
}
const q = (a, f) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
for (const [w, r] of Object.entries(rows))
  console.log(
    w.padEnd(8),
    String(r.n).padStart(4),
    ['view', 'eye', 'moved', 'miss', 'shot']
      .map(k => `${k} ${q(r[k], 0.5).toFixed(2)} / ${q(r[k], 0.9).toFixed(2)} / ${q(r[k], 1).toFixed(2)}`)
      .join('   ')
  );
const shots = all.flatMap(c => c.L || []).filter(x => aimed(x.w)),
  flown = all.filter(c => c.flew);
console.log(all.length, 'kills,', flown.length, 'of them by something that flew');
ok(
  q(
    shots.map(x => x.miss),
    0.98
  ) < 0.3,
  `the crosshair is on whoever is hit: ${q(
    shots.map(x => x.miss),
    0.98
  ).toFixed(2)} m beside the hit at most, the bots themselves were ${q(
    shots.map(x => x.shot),
    0.98
  ).toFixed(2)} m off`
);
ok(
  q(
    shots.map(x => x.eye),
    1
  ) < 0.6,
  `it stands where the killer stood, within ${q(
    shots.map(x => x.eye),
    1
  ).toFixed(2)} m`
);
ok(!all.some(c => c.none), 'every kill has a killcam');
ok(
  flown.every(c => c.flew.ride || !(c.flew.air > 0.36)),
  `the camera follows ${flown.filter(c => c.flew.ride).length} of ${flown.length} flights, the others took less than a third of a second`
);
ok(!p.errors.length, 'no errors');
await b.close();
