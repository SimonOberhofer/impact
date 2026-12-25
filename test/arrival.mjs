// node test/arrival.mjs   the way into a match: covered, in small steps, and the match only begins once everything is there. The map after it is ready
// before the podium is over
import { open, ok } from './_page.mjs';
const { b, p } = await open({ w: 480, h: 270, manual: false, settings: { bots: 5, map: 'highvale', named: true } });
await p.evaluate(() => {
  const { game: G, R, stage } = NG;
  // a picture takes this machine a second, and only the work between them is of interest
  const draw = R.render.bind(R);
  window.PICTURES = 0;
  R.render = dt => (G.loading ? (window.PICTURES++, window.PICTURES === 1 && draw(dt)) : 0);
  stage.scene = () => {};
  window.LOG = [];
  for (const k of ['stepLoad', 'work', 'start', 'goOn']) {
    const f = G[k];
    G[k] = function (...a) {
      const t = performance.now(),
        r = f.apply(this, a),
        veil = document.getElementById('veil');
      if (!window.MID && G.loading && getComputedStyle(veil).opacity === '1')
        window.MID = { phase: G.phase, name: document.getElementById('veilN').textContent };
      window.LOG.push([k, performance.now() - t, t, !!G.loading]);
      return r;
    };
  }
});
/** what has happened since the last time */
const log = () => p.evaluate(() => window.LOG.splice(0)),
  worst = (l, k) => Math.round(Math.max(0, ...l.filter(x => x[0] === k && x[3]).map(x => x[1])));
await p.evaluate(() => document.getElementById('bSolo').click());
await p.waitForFunction(() => NG.game.phase === 'play', null, { timeout: 60000 });
const mid = await p.evaluate(() => window.MID);
ok(mid?.phase === 'lobby' && mid.name === 'Highvale', 'covered before the match begins: ' + JSON.stringify(mid));
let l = await log();
const start = l.find(x => x[0] === 'start')[1];
ok(worst(l, 'work') < 160, `no step of the map takes long: ${worst(l, 'work')} ms`);
ok(start < 120, `the start itself has nothing left to do: ${Math.round(start)} ms`);
const there = await p.evaluate(() => {
  const { game: G, hud } = NG,
    { floors, plans } = hud.overlay.radar;
  return { map: G.world.id, plans: floors.every(f => plans.get(f)?.done), people: G.roster.every(q => q.id === G.myId || q.av), wait: G.wait };
});
ok(there.map === 'highvale' && there.plans && there.people && there.wait > 0.5, 'map, people and radar are there: ' + JSON.stringify(there));
await p.waitForFunction(() => getComputedStyle(document.getElementById('veil')).visibility === 'hidden', null, { timeout: 30000 }); // this machine is still busy with the one picture
ok(true, 'the cover opens');
// the map after it is worked out while the result is shown
await p.waitForFunction(() => !NG.game.wait && NG.game.me.alive, null, { timeout: 20000 });
await p.evaluate(() => {
  const { game: G } = NG;
  G.cfg.rot = 1;
  G.left = 0.01;
});
await p.waitForFunction(() => NG.game.coming?.rest, null, { timeout: 60000 });
const next = await p.evaluate(() => {
  const { game: G } = NG;
  G.endAt = 0;
  return { map: G.coming.id, on: G.world.id, phase: G.phase };
});
ok(next.phase === 'end' && next.on === 'highvale' && next.map !== next.on, 'the next map waits behind the podium: ' + JSON.stringify(next));
await p.waitForFunction(() => NG.game.phase === 'play', null, { timeout: 60000 });
l = await log();
const took = l.findLast(x => x[0] === 'start')[2] - l.findLast(x => x[0] === 'goOn')[2];
ok((await p.evaluate(() => NG.game.world.id)) === next.map, `and is played, ${Math.round(took)} ms later`);
ok(!p.errors.length, 'no errors');
await b.close();
