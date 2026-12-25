// node test/keys.mjs   changing keys: every way to bind one, swaps, storage, and the hints in menu and match -> /tmp/k_*.jpg
import { ok, open, run, solo } from './_page.mjs';
import { moveKeys } from '../src/keys.js';
const pad = () => {
  // a controller in the hands of the test
  window.__pad = null;
  navigator.getGamepads = () => [window.__pad];
  window.__press = (...L) =>
    (window.__pad = {
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: L.includes(i), value: +L.includes(i) }))
    });
};
const { b, p } = await open({ w: 1280, h: 720, settings: { bots: 1, map: 'depot', quality: 'low' }, init: pad });
// drawing in software takes most of the time, so only the pictures get a drawn world
const shot = async n => {
    await p.evaluate(() => NG.R.draw(0.01));
    await p.screenshot({ path: `/tmp/k_${n}.jpg`, type: 'jpeg', quality: 88 });
  },
  field = (a, i = 0) => p.locator(`#keys [data-a=${a}][data-i="${i}"]`),
  text = (a, i = 0) => field(a, i).textContent(),
  say = () => p.locator('#keyT').textContent(),
  codes = a => p.evaluate(a => NG.input.keys.map[a].join(), a),
  poll = js => p.evaluate(js => new Function('I', js + ';return I.poll()')(NG.input), js),
  frames = n => p.evaluate(n => new Promise(r => { const f = () => (n-- ? setTimeout(f, 40) : r()); f(); }), n); // prettier-ignore

await p.evaluate(() => {
  NG.R.draw = NG.R.render;
  NG.R.render = () => {};
});

// ---------- defaults
ok((await poll('I.edge.add("KeyV")')).melee, 'V is melee');
for (const c of ['KeyE', 'M3', 'M4']) ok(!(await poll(`I.edge.add("${c}")`)).melee, c + ' is not melee any more');
for (const i of [0, 1, 2]) ok((await poll(`I.edge.add("Digit${i + 1}")`)).vote === i, i + 1 + ' votes for map ' + (i + 1));
await p.evaluate(() => (window.__raf = true));

// ---------- the page
await p.evaluate(() => NG.menu.go('sett'));
await p.locator('#sett [data-go=help]').click();
await p.waitForTimeout(700);
await shot('page');
await field('melee').click();
ok((await text('melee')) === 'Press key', 'the field waits for a key');
await shot('wait');
await p.keyboard.press('KeyE');
ok((await text('melee')) === 'E', 'a key: melee on E');
await field('melee').click();
await p.keyboard.press('KeyR');
ok((await text('melee')) === 'R' && (await text('reload')) === 'E', 'a key in use changes places: ' + (await say()));
await shot('swap');
await field('melee', 1).click();
await p.mouse.down({ button: 'middle' });
await p.mouse.up({ button: 'middle' });
ok((await text('melee', 1)) === 'Middle mouse', 'a mouse button as second key');
await field('grenade').click();
await p.mouse.down();
await p.mouse.up();
ok((await text('grenade')) === 'Left mouse' && (await text('fire')) === 'V', 'left mouse on a field binds it and does not press the field again');
await p.waitForTimeout(100);
await field('inspect').click();
await p.mouse.wheel(0, -100);
await p.waitForTimeout(100);
ok((await text('inspect')) === 'Wheel up' && (await text('prev')) === 'Z', 'the wheel');
await field('jump').click();
await p.keyboard.press('Escape');
ok((await text('jump')) === 'Space' && (await p.evaluate(() => NG.menu.screen)) === 'help', 'Esc leaves everything as it was');
await field('jump').click();
await p.keyboard.press('F5');
ok((await text('jump')) === 'Space', 'F5 stays with the browser: ' + (await say()));
await field('sprint', 1).click();
await p.keyboard.press('Delete');
ok((await codes('sprint')) === 'ShiftLeft,,P10', 'Delete empties a field');
await field('jump').focus();
await p.keyboard.press('Enter');
await p.keyboard.press('Space');
await p.waitForTimeout(100);
ok((await text('jump')) === 'Space', 'by keyboard: the new key does not press the field again');
await field('chat').click();
await p.keyboard.press('Delete');
await field('chat', 1).click();
await p.keyboard.press('Delete');
ok((await text('chat')) === 'None', 'an action without a key says so');
// the plate for two buttons of the controller
await p.evaluate(() => __press());
await field('melee', 2).click();
await frames(4);
await p.evaluate(() => __press(3));
await frames(4);
await p.evaluate(() => __press());
await frames(4);
ok((await text('melee', 2)) === 'Y' && (await text('next', 2)) === 'RB', 'a controller button changes places');
await field('inspect', 2).click();
await frames(4);
await p.evaluate(() => __press(6));
await frames(4);
await p.evaluate(() => __press(6, 7));
await frames(4);
await p.evaluate(() => __press());
await frames(4);
ok((await text('inspect', 2)) === 'LT + RT', 'two controller buttons together');
await p.evaluate(() => (window.__pad = null));
await shot('changed');
await p.locator('#help [data-back]').click();
ok((await p.evaluate(() => NG.menu.screen)) === 'sett', 'back to the settings');
await p.locator('#sett [data-back]').click();
ok((await p.evaluate(() => NG.menu.screen)) === 'home', 'and back home');

// ---------- stored, and safe against nonsense
const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('impact')).keys);
ok(stored.melee.join() === 'KeyR,M1,P3' && !stored.crouch, 'only what differs is stored');
const load = keys =>
  p.evaluate(keys => {
    const K = NG.input.keys,
      was = K.set.keys;
    K.set.keys = keys;
    K.resolve();
    const m = structuredClone(K.map);
    K.set.keys = was;
    K.resolve();
    return m;
  }, keys);
ok((await load({ melee: ['Digit2', '', ''] })).special[0] === '', 'a default gives way to the choice of the player');

// what older versions have stored: the player's own choice stays, the rest moves on
const moved = (own, version) => (moveKeys(own, version), load(own)),
  first = await moved({ knife: ['Digit3', '', 'P9'], super: ['KeyF', 'M4', 'P11'], primary: ['Digit1', 'KeyB', ''], inspect: ['KeyJ', '', ''] }),
  second = await moved({ knife: ['KeyZ', '', 'P9'], streak1: ['Digit1', 'KeyB', ''], streak2: ['KeyJ', '', ''], inspect: ['KeyX', '', 'P9'] }, 2),
  all = m => ['primary', 'special', 'heavy', 'streak1', 'streak2', 'knife', 'inspect', 'super'].map(a => m[a].slice(0, 2)).join(' ');
ok(all(first) === 'Digit1,KeyB Digit2, Digit6, Digit3, Digit4, KeyF, KeyJ, ,', 'keys of the first version: ' + all(first));
ok(all(second) === 'Digit1, Digit2, Digit6, Digit3,KeyB KeyJ, KeyF, KeyZ, ,', 'keys of the second: ' + all(second));
const thrown = m => ['grenade', 'tactical', 'use', 'knife'].map(a => m[a].slice(0, 2)).join(' '),
  later = [
    // only the controller or the second key was changed: the first key moves along
    [{ grenade: ['KeyQ', 'M3', 'P4'], knife: ['KeyF', '', 'P9'] }, 'KeyE,M3 KeyQ, KeyG, KeyF,'],
    // grenade and use had changed places by hand
    [{ grenade: ['KeyE', '', 'P4'], use: ['KeyQ', '', ''] }, 'KeyE, KeyG, KeyQ, KeyF,'],
    // the knife on the new key of the grenade, which had none of its own left
    [{ knife: ['KeyE', '', 'P14'], use: ['KeyF', '', ''], grenade: ['KeyQ', '', 'P5'] }, 'KeyG, KeyQ, KeyF, KeyE,'],
    // without a key on purpose
    [{ use: ['', '', ''], grenade: ['KeyX', '', 'P4'] }, 'KeyX, KeyQ, , KeyF,'],
    // the fifth had knife and use the other way round
    [{ knife: ['KeyG', '', 'P9'], use: ['KeyF', 'M3', ''] }, 'KeyE, KeyQ, KeyG,M3 KeyF,', 5]
  ];
for (const [own, want, version = 4] of later) {
  const got = thrown(await moved(own, version));
  ok(got === want, `keys of version ${version}: ${got}`);
}

// ---------- the match
await solo(p);
await p.evaluate(() => (NG.input.usingPad = false));
await p.evaluate(() => (NG.game.me.got[1] = 'strike'));
await run(p, 0.3);
const tile = id => p.locator(`#${id} kbd`).textContent();
ok(
  (await tile('ag')) === 'LMB' && (await tile('am')) === 'R' && (await tile('st0')) === '3' && (await tile('st1')) === '4',
  'the plates of the abilities'
);
await shot('hud');
let I = await poll('I.mb[0] = 1; I.edge.add("M0")');
ok(I.grenade && I.grenadeEdge && !I.fire, 'left mouse readies a grenade');
I = await poll('');
ok(I.grenade && !I.grenadeEdge, 'and holds it');
I = await poll('I.mb[0] = 0; I.k.add("KeyV"); I.edge.add("KeyV")');
ok(I.fire && I.fireEdge && !I.grenade, 'V shoots');
I = await poll('I.k.clear(); I.edge.add("WU")');
ok(I.inspect && I.swap === 0, 'the wheel inspects');
const wheel = await p.evaluate(() => {
  const I = NG.input,
    was = I.locked,
    turn = (locked, o) => {
      I.locked = locked;
      I.edge.clear();
      const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...o });
      document.body.dispatchEvent(e);
      return [e.defaultPrevented, ...I.edge].join();
    },
    out = [
      turn(true, { deltaY: 100, ctrlKey: true }),
      turn(false, { deltaY: 100, ctrlKey: true }),
      turn(true, { deltaX: -100, shiftKey: true }),
      turn(false, { deltaY: 100 })
    ];
  I.edge.clear();
  I.locked = was;
  return out;
});
ok(
  wheel[0] === 'true,WD' && wheel[1] === 'true',
  'Ctrl and the wheel never zoom the page, but still change the weapon: ' + wheel.slice(0, 2).join(' | ')
);
ok(wheel[2] === 'true,WU', 'the wheel also works while Shift is held');
ok(wheel[3] === 'false', 'menus still scroll');
ok((await p.evaluate(() => NG.hud.skip())) === '<kbd>Space</kbd> or <kbd>V</kbd>: ', 'the keys that skip a replay');
await p.evaluate(() => {
  NG.input.keys.bind('streak2', 0, 'KeyY');
  NG.local.earned(1);
});
await run(p, 0.2);
ok((await p.locator('#toast span').textContent()) === 'Press Y', 'a streak names its key');
await p.evaluate(() => NG.input.keys.set.labels = { KeyY: 'z' }); // prettier-ignore
ok((await p.evaluate(() => ((NG.input.keys.layout = null), NG.input.press('streak2')))) === 'Press Z', 'the letter printed on a German keyboard');
await p.evaluate(() => __press(3));
await run(p, 0.05);
ok((await tile('am')) === 'Y' && (await tile('st1')) === 'LB+RB', 'with a controller in hand the plates show its buttons');
await shot('pad');
I = await p.evaluate(() => (__press(), NG.input.poll(), __press(3), NG.input.poll()));
ok(I.melee && I.swap === 0, 'Y on the controller is melee');
I = await p.evaluate(() => (__press(4, 5), NG.input.poll()));
ok(I.super && I.swap === 1 && I.grenade, 'LB and RB together use the streak');
await p.evaluate(() => (window.__pad = null));

// ---------- back to normal
await p.evaluate(() => {
  window.__raf = true;
  if (window.__f) requestAnimationFrame(window.__f);
  NG.menu.go('help');
  NG.input.unlock(); // while the mouse is captured, clicks never reach a button
});
await p.waitForTimeout(600);
await shot('back');
await p.locator('#bKeys').click();
ok((await text('melee')) === 'V' && (await p.evaluate(() => Object.keys(NG.S.keys).length)) === 0, 'reset');
if (p.errors.length) process.exitCode = 1;
console.log(process.exitCode ? 'FAILED' : 'keys ok');
await b.close();
