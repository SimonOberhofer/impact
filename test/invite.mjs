// node test/invite.mjs   invite link, a changed loadout, map vote in the lobby and after a match, and a lobby whose host leaves or reloads
import { ok } from './_page.mjs';
import { closeAll, host, join, skipFrames } from './_room.mjs';
const [H, C] = await Promise.all([join('Hostine'), join('Clemens')]);
const text = (p, id) => p.evaluate(i => document.getElementById(i).textContent, id);
const code = await host(H);
const shows = c => [...document.querySelectorAll('#invite *')].some(e => e.textContent.includes(c)) || location.href.includes(c);
ok(!(await H.evaluate(shows, code)), 'nobody can read the code off the screen, not even in the address bar');
await H.click('#codeB');
ok((await text(H, 'codeB')) === code, 'a click shows it');
await H.click('#codeB');
ok(!(await H.evaluate(shows, code)), 'and another one hides it');
ok(/^Version \d+, \d+ \w+ \d{4}$/.test(await text(H, 'verT')), await text(H, 'verT'));
// one click on the link, in a tab that is already open
await C.evaluate(c => (location.hash = c), code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
ok(1, 'the link leads straight into the lobby');
// another loadout is known to everybody at once
const chosen = await H.evaluate(() => {
  const { pri, spe, t1, t2, s1, s2, s3 } = NG.game.me;
  NG.game.req({ k: 'load', pri: pri === 'ak' ? 'm4' : 'ak', spe, t1, t2, s1, s2, s3 });
  return [NG.game.myId, NG.game.me.pri];
});
await C.waitForFunction(([i, w]) => NG.game.players.get(i).pri === w, chosen, { timeout: 5000 });
ok(1, 'a guest sees the weapon somebody changes to in the lobby');
// vote: on in a new room, and the host can switch it
await C.waitForSelector('#cfg [data-vote]', { timeout: 5000 });
ok(await H.evaluate(() => document.querySelector('[data-k=msel][data-v=vote]').classList.contains('on')), 'a new room starts with the vote');
await H.click('[data-k=msel][data-v=""]');
await C.waitForFunction(() => !document.querySelector('#cfg [data-vote]'), null, { timeout: 5000 });
ok((await H.evaluate(() => JSON.parse(localStorage.getItem('impact')).mapVote)) === false, 'the host switches it off, and that is remembered');
await H.click('[data-k=msel][data-v=vote]');
await C.waitForSelector('#cfg [data-vote]', { timeout: 5000 });
const maps = await C.evaluate(() => NG.game.vote.m);
ok(new Set(maps).size === 3, 'to choose from: ' + maps);
await C.evaluate(() => document.querySelector('#cfg [data-vote="2"]').click());
await H.waitForFunction(() => document.querySelector('#cfg [data-vote="2"] em .sw'), null, { timeout: 5000 });
ok(1, 'the host sees the vote of the guest');
// the host leaves the lobby
await H.waitForTimeout(1200);
await H.evaluate(() => document.getElementById('bLeave').click());
await C.waitForFunction(() => NG.game.isHost && !NG.game.hold && !document.getElementById('bStart').disabled, null, { timeout: 15000 });
ok(
  (await C.evaluate(() => NG.net.code)) === code && (await C.evaluate(() => NG.game.vote.by[1] === 2)),
  'guest runs the lobby now, same code, votes kept'
);
ok((await H.evaluate(() => location.hash)) === '', 'whoever left has a clean address');
await C.evaluate(() => document.getElementById('bStart').click());
await C.waitForFunction(() => NG.game.phase === 'play', null, { timeout: 9000 });
ok((await C.evaluate(() => NG.world.id)) === maps[2], 'the chosen map is played: ' + maps[2]);
// and after the match
await C.evaluate(() => {
  NG.game.wait = 0;
  NG.game.left = 0.05;
});
await C.waitForFunction(() => NG.game.phase === 'end' && NG.game.vote, null, { timeout: 9000 });
await C.evaluate(() => {
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await C.waitForSelector('#vote:not([hidden]) [data-vote]', { timeout: 20000 });
await C.evaluate(() => NG.input.edge.add('Digit2'));
await C.waitForSelector('#vote .on[data-vote="1"]', { timeout: 5000 });
const next = await C.evaluate(() => NG.game.vote.m[1]);
await C.waitForFunction(() => NG.game.phase === 'play', null, { timeout: 25000 });
ok((await C.evaluate(() => NG.world.id)) === next, 'voted with a key, next map: ' + next);
// alone in the room and the page reloads
await C.evaluate(() => NG.game.emit({ k: 'lobby' }));
C.on('dialog', d => d.accept());
await C.reload();
await C.waitForFunction('window.READY', null, { timeout: 60000 });
await skipFrames(C);
await C.waitForFunction(c => NG.net.role === 'host' && NG.net.code === c, code, { timeout: 25000 });
ok(1, 'a reload opens the empty room again under the same code');
ok(![H, C].some(p => p.errors.length), 'no errors');
await closeAll();
