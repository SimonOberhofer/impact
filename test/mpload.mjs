// node test/mpload.mjs   nobody plays before everybody is there: the host waits for a guest who loads slowly, starts without them after a while, and
// whoever is late or comes in later is only put on the map once they have it (servers as in mp.mjs)
import { ok } from './_page.mjs';
import { closeAll, enter, host, join } from './_room.mjs';
const [H, C, D] = await Promise.all([join('Hostine'), join('Clemens'), join('Dora')]);
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
await H.evaluate(() => NG.game.setRules({ map: 'highvale', rot: 0, mode: 'tdm', anyMode: false }));
/** a machine that gets nowhere until it is let go */
const stop = p =>
    p.evaluate(() => {
      const { work } = NG.game;
      NG.game.work = () => {};
      window.go = () => (NG.game.work = work);
    }),
  go = p => p.evaluate(() => window.go()),
  state = (p, id) =>
    p.evaluate(i => ({ phase: NG.game.phase, loading: !!NG.game.loading, map: NG.game.world.id, alive: !!NG.game.players.get(i)?.alive }), id),
  is = (o, want) => Object.entries(want).every(([k, v]) => o[k] === v);
await stop(C);
await H.click('#bStart');
await H.waitForFunction(() => NG.game.loading?.done, null, { timeout: 40000 });
const said = await H.waitForFunction(() => document.getElementById('veilT').textContent, null, { timeout: 15000 });
const cid = await C.evaluate(() => NG.game.myId);
let h = await state(H, cid);
ok(is(h, { phase: 'lobby', loading: true, map: 'highvale' }), 'the host is ready and waits: ' + JSON.stringify(h));
ok((await said.jsonValue()) === 'Waiting for the others', 'and says so');
await H.evaluate(() => (NG.game.loading.till = 0));
await H.waitForFunction(() => NG.game.phase === 'play' && !NG.game.wait && NG.game.me.alive, null, { timeout: 20000 });
h = await state(H, cid);
let c = await state(C, cid);
ok(!h.alive && is(c, { loading: true, phase: 'lobby' }), 'after a while it goes on without them: ' + JSON.stringify([h, c]));
await go(C);
await C.waitForFunction(() => NG.game.me?.alive, null, { timeout: 30000 });
c = await state(C, cid);
ok(is(c, { phase: 'play', loading: false, map: 'highvale' }), 'who was late comes in: ' + JSON.stringify(c));
await stop(D);
await enter(D, code);
await D.waitForFunction(() => NG.game.loading, null, { timeout: 20000 });
await D.waitForTimeout(9000); // longer than the host may take to answer
const did = await H.evaluate(() => NG.game.roster.find(p => p.name === 'Dora')?.id);
h = await state(H, did);
ok(did > 0 && !h.alive && (await state(D, did)).loading, 'somebody new is in the room but not yet on the map');
await go(D);
await D.waitForFunction(() => NG.game.me?.alive, null, { timeout: 30000 });
ok(is(await state(D, did), { phase: 'play', map: 'highvale' }), 'until they have it');
ok(![H, C, D].some(p => p.errors.length), 'no errors');
await closeAll();
process.exit(process.exitCode);
