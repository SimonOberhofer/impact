// node test/browse.mjs [map id ...]   looking through the maps: the page never stands still while a map is worked out, the map that was there
// stays until the next one is ready, whoever moves on loads nothing, and a match that starts meanwhile has its map
import { ok, open } from './_page.mjs';
const only = process.argv.slice(2),
  maps = only.length ? only : ['depot', 'overgrowth', 'mill', 'library', 'highvale'],
  /** milliseconds one frame may take without the drawing, which is slow without a graphics card */
  MOST = 150;
const { b, p } = await open({ w: 640, h: 360, settings: { quality: 'low' } });
await p.evaluate(() => {
  window.__raf = false;
  NG.show('maps');
  /** works on the next map as the frame loop does; so many times at most; returns [milliseconds, the longest piece] */
  window.fetchMap = (times = Infinity) => {
    let all = 0,
      most = 0;
    while (NG.game.coming && times--) {
      const t = performance.now();
      NG.game.work(4);
      const ms = performance.now() - t;
      all += ms;
      most = Math.max(most, ms);
    }
    return [all, most].map(Math.round);
  };
});
for (const id of maps) {
  const r = await p.evaluate(id => {
    const { game, world } = NG,
      was = world.id;
    game.setMap(id, true);
    const first = fetchMap(1),
      kept = !game.coming || (world.id === was && !!world.group.parent),
      rest = fetchMap();
    return {
      kept,
      t: [first[0] + rest[0], Math.max(first[1], rest[1])],
      there: world.id === id && game.nav.col === world.col && !!game.nav.spots.lineup && !!game.nav.spots.winners
    };
  }, id);
  ok(r.kept && r.there, `${id}: the map before stays until it is ready, then all of it is there`);
  ok(r.t[1] < MOST, `${id}: ${r.t[0]} ms of work, at most ${r.t[1]} ms in one piece`);
}
const change = await p.evaluate(() => {
  const { game, world } = NG,
    was = world.id;
  game.setMap('orbit', true);
  game.work(4);
  game.setMap(was, true);
  const dropped = !game.coming && world.id === was;
  game.setMap('orbit', true);
  game.work(4);
  game.setMap('depot');
  return { dropped, now: !game.coming && world.id === 'depot' };
});
ok(change.dropped, 'back to the map that is there: the other one is forgotten');
ok(change.now, 'a match gets its map at once, whatever was on its way');
// the page itself, with its own clock
const page = await p.evaluate(async () => {
  window.__raf = true;
  window.__f?.();
  const until = async f => {
      const t = performance.now();
      while (!f() && performance.now() - t < 20000) await new Promise(r => setTimeout(r, 30));
      return f();
    },
    over = id => document.querySelector(`#grid [data-map=${id}]`).dispatchEvent(new PointerEvent('pointerover', { bubbles: true })),
    { menu, world } = NG;
  over('suburb');
  over('skyline');
  const hidden = await until(() => menu.covered),
    came = await until(() => world.id === 'skyline'),
    clear = await until(() => !menu.covered && !document.querySelector('#mapB').children.length);
  over('quarry');
  await until(() => menu.covered);
  menu.show('home');
  return { hidden, came, clear, left: !NG.game.coming && world.id === 'skyline' };
});
ok(page.hidden && page.came && page.clear, 'under the pointer: its picture covers the screen, the map comes, the picture goes');
ok(page.left, 'leaving the page meanwhile keeps the map that was there');
ok(!p.errors.length, 'no errors');
await b.close();
