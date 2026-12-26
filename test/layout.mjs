// node test/layout.mjs [WxH ...] [pics] [only=loadout,red]   nothing overlaps, nothing is cut off, the text of buttons stands in the middle: every menu page and the match in many window sizes; pics: -> /tmp/l_*.jpg
import { ok, open } from './_page.mjs';
const PICS = process.argv.includes('pics'),
  own = process.argv.slice(2).filter(a => /^\d+x\d+$/.test(a)),
  ONLY = process.argv
    .find(a => a.startsWith('only='))
    ?.slice(5)
    .split(','),
  SIZES = own.length ? own : ['1920x1080', '1440x900', '1280x720', '1366x625', '1024x768', '2560x1080', '900x700', '800x600', '1100x520'];

/** runs in the page: every visible piece of text, picture and field; two of them may only meet if one contains the other */
const look = () => {
  const out = [],
    W = innerWidth,
    H = innerHeight,
    items = [];
  const clip = (el, r) => {
    // what a scrolling or cutting parent leaves of it
    for (let q = el; q && q !== document.body; q = q.parentElement) {
      const c = getComputedStyle(q);
      if (c.overflowX === 'visible' && c.overflowY === 'visible') continue;
      const b = q.getBoundingClientRect();
      r = { left: Math.max(r.left, b.left), top: Math.max(r.top, b.top), right: Math.min(r.right, b.right), bottom: Math.min(r.bottom, b.bottom) };
    }
    return r;
  };
  const scrolls = el => {
    for (let q = el.parentElement; q; q = q.parentElement)
      if (/auto|scroll/.test(getComputedStyle(q).overflowY) && q.scrollHeight > q.clientHeight + 1) return true;
    return false;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (/^(STYLE|SCRIPT|OPTION|path|SPAN)$/.test(el.tagName) && !el.textContent.trim()) continue;
    if (el.closest('#wipe, #loadS, #click, #mapB, #shade, #gl, #ov') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      continue;
    let opacity = 1;
    for (let q = el; q; q = q.parentElement) opacity *= getComputedStyle(q).opacity;
    if (opacity < 0.05) continue;
    const text = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()),
      solid = /^(IMG|svg|INPUT|SELECT|CANVAS)$/.test(el.tagName);
    if (!text.length && !solid) continue;
    let r = el.getBoundingClientRect();
    if (text.length) {
      const range = document.createRange();
      range.setStartBefore(text[0]);
      range.setEndAfter(text.at(-1));
      r = range.getBoundingClientRect();
    }
    if (r.width < 1 || r.height < 1) continue;
    const c = clip(el, r),
      name = `${el.closest('[id]')?.id}/${el.tagName.toLowerCase()} "${(el.alt || el.value || el.textContent || '').trim().slice(0, 24)}"`;
    if (c.right - c.left < 1 || c.bottom - c.top < 1) continue;
    const cut = getComputedStyle(el).textOverflow === 'ellipsis' || scrolls(el);
    if (!cut && (r.right - c.right > 1.5 || c.left - r.left > 1.5 || r.bottom - c.bottom > 3 || c.top - r.top > 3)) out.push(`cut off: ${name}`);
    if (c.left < -1 || c.top < -3 || c.right > W + 1 || c.bottom > H + 1) out.push(`off the screen: ${name}`);
    items.push({ el, r: c, name, whole: c.bottom - c.top > r.height - 0.5 });
  }
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i],
        b = items[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left),
        h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 1.5 && h > 3.5) out.push(`overlap ${Math.round(w)}x${Math.round(h)}: ${a.name} and ${b.name}`);
    }
  // the text of a button or a strip stands in its middle: every slanted box with a single line and nothing else in it
  const lines = new Map();
  for (const { el, r, whole } of items) {
    if (!whole || /^(IMG|svg|CANVAS)$/.test(el.tagName)) continue;
    let q = el;
    while (q && getComputedStyle(q).clipPath === 'none') q = q.parentElement;
    if (q && !q.querySelector('img, kbd')) lines.set(q, [...(lines.get(q) || []), r]);
  }
  for (const [q, L] of lines) {
    const b = q.getBoundingClientRect(),
      size = parseFloat(getComputedStyle(q).fontSize),
      top = Math.min(...L.map(r => r.top)),
      bottom = Math.max(...L.map(r => r.bottom)),
      off = (top + bottom - b.top - b.bottom) / 2;
    if (b.height < size * 3.2 && bottom - top < Math.max(...L.map(r => r.bottom - r.top)) * 1.3 && Math.abs(off) > 1.1)
      out.push(`not in the middle by ${off.toFixed(1)}: ${q.id || q.className} "${q.textContent.trim().slice(0, 24)}"`);
  }
  for (const s of document.querySelectorAll('#menu section:not([hidden])'))
    if (s.scrollHeight > s.clientHeight + 1) out.push(`note: ${s.id} scrolls by ${s.scrollHeight - s.clientHeight}`);
  return out;
};

const PAGES = {
  bots: () => NG.menu.row('bots'),
  create: () => NG.menu.row('create'),
  mapsRow: () => NG.menu.row('maps'),
  settRow: () => NG.menu.row('sett'),
  join: () =>
    NG.menu.stat(
      'Room found, but your routers refuse a direct connection. Often helps: a phone hotspot on one side, no VPN, or someone else opens the room.',
      1
    ),
  kit: () => NG.menu.row('loadout'),
  // the overview with a mix, and with three of one colour
  loadout: () => NG.menu.go('loadout'),
  red: () => NG.menu.loadout.choose(1),
  primary: () => NG.menu.loadout.open(0),
  gear: () => (NG.menu.loadout.open(7), NG.menu.loadout.equip('more'), NG.menu.loadout.open(3)),
  perks: () => NG.menu.loadout.open(5),
  wild: () => (NG.menu.loadout.open(7), NG.menu.loadout.equip('both')),
  special: () => NG.menu.loadout.open(1),
  streaks: () => NG.menu.loadout.open(10),
  // up close, with the longest lists of figures and another one equipped
  nearKnife: () => (NG.menu.loadout.open(1), NG.menu.loadout.inspect('knife')),
  nearStreak: () => (NG.menu.back(), NG.menu.loadout.open(10), NG.menu.loadout.inspect('sentry')),
  nearGun: () => (NG.menu.back(), NG.menu.loadout.open(0), NG.menu.loadout.inspect('vector')),
  mapsHome: () => (NG.show('home'), NG.menu.go('maps')),
  sett: () => (NG.show('home'), NG.menu.go('sett')),
  keys: () => NG.menu.settings.open('keys'),
  sound: () => NG.menu.settings.open('sound'),
  picture: () => NG.menu.settings.open('picture'),
  lobby() {
    const G = NG.game;
    G.cfg = { mode: 'ffa', anyMode: true, bots: 11, skill: 1, map: NG.world.def.id, rot: 1 };
    NG.net.role = 'host';
    NG.net.code = 'K7PQ2M';
    G.openLobby({ name: 'WWWWWWWWWWWWWWWW', color: NG.S.color, pri: 'ak', spe: 'awm' });
    NG.menu.show('lobby');
    NG.ui.lobby();
  },
  code: () => document.getElementById('codeB').click(),
  maps() {
    NG.game.emit({ k: 'cfg', cfg: { ...NG.game.cfg, mode: 'gun', rot: 0 } });
  },
  mapsRoom: () => NG.menu.go('maps'),
  vote() {
    NG.menu.back();
    NG.game.emit({ k: 'cfg', cfg: { ...NG.game.cfg, mode: 'bomb', rot: 2 } });
    NG.game.vote.m = ['overgrowth', 'northwatch', 'terminal']; // the longest names
    NG.game.balance();
    NG.ui.lobby();
  },
  // the match, everything at once
  match() {
    window.__raf = false;
    NG.game.cfg = { ...NG.game.cfg, mode: 'ffa', rot: 0 };
    NG.game.start();
    NG.game.wait = 0;
    NG.show(null);
    document.getElementById('click').hidden = true;
    for (let i = 0; i < 20; i++) NG.frame(1 / 60);
    document.getElementById('big').className = '';
    const G = NG.game,
      [me, o, q] = G.roster;
    me.got = ['jam', 'strike', null];
    NG.local.kit.spare = 'dagger';
    NG.local.bag.spare = 1;
    me.run = 6;
    NG.hud.kill({ w: 'm4', c: 1, m: 6, st: 5, rv: 3 }, o);
    NG.hud.award('Captured', 'Zone A', 100);
    NG.hud.toast('Remington 870', 'Press Mouse 4');
    for (const [v, b] of [[o, me], [me, o], [q, me], [o, q]]) NG.hud.feed({ w: 'awm', c: 1 }, v, b); // prettier-ignore
    for (let i = 0; i < 3; i++) NG.ui.note('WWWWWWWWWWWWWWWW joined');
    for (let i = 0; i < 3; i++) NG.ui.chat(o, 'does anybody know where they come from all the time');
    NG.S.showFps = true;
    NG.hud.txt('fps', '144 FPS');
    NG.frame(1 / 60);
  },
  dead() {
    const G = NG.game;
    G.kill(G.me, G.roster[1], 'r870', true);
    for (let i = 0; i < 40; i++) NG.frame(1 / 60);
  },
  menuDead: () => NG.menu.quickLoadout(),
  nearDead() {
    NG.menu.loadout.open(1);
    NG.menu.loadout.inspect('fusion');
    for (let i = 0; i < 30; i++) NG.frame(1 / 60);
  },
  pause: () => NG.show('pause'),
  board() {
    NG.show(null);
    document.getElementById('click').hidden = true;
    for (const p of NG.game.roster)
      Object.assign(p, { pts: 12345, k: 20, d: 18, a: 11, dmg: 12888, w: 2 }).from = { kill: 2000, medal: 1250, assist: 440, capture: 300 };
    NG.game.me.hits = 5;
    NG.game.me.shots = 9;
    NG.input.k.add('Tab');
    window.__raf = true;
    window.__f && requestAnimationFrame(window.__f);
  },
  // the headline that says which side one is on, the countdown, and the line below the two places
  bomb() {
    NG.input.k.clear();
    NG.game.cfg = { ...NG.game.cfg, mode: 'bomb', anyMode: false };
    NG.game.start();
    NG.show(null);
    for (let i = 0; i < 20; i++) NG.frame(1 / 60);
  },
  juggernaut() {
    NG.game.cfg = { ...NG.game.cfg, mode: 'juggernaut', anyMode: false };
    NG.game.start();
    NG.game.wait = 0;
    NG.show(null);
    for (let i = 0; i < 20; i++) NG.frame(1 / 60);
  },
  end() {
    NG.input.k.clear();
    NG.game.cfg.rot = 2;
    NG.game.left = 0.01;
    NG.game.replay.finale = () => {};
    Object.defineProperty(NG.game.replay, 'busy', { get: () => false });
    Object.defineProperty(NG.game.winners, 't', { get: () => 9, set() {} }); // the panels are in at once
    // as many awards as there can be
    const G = NG.game;
    const ids = ['spree', 'back', 'still', 'nades', 'damage', 'falls'];
    G.awards = () => G.roster.map((p, i) => [p.id, ids[i % ids.length], 12345]);
  },
  endBoard: () => NG.input.k.add('Tab'),
  // two teams have headlines of their own
  endTeams: () => (NG.game.cfg = { ...NG.game.cfg, mode: 'tdm', heads: 0 })
};
const run = async size => {
  const [w, h] = size.split('x').map(Number),
    { b, p } = await open({
      w,
      h,
      settings: { map: 'depot', bots: 11, name: 'WWWWWWWWWWWWWWWW' },
      init: () => (navigator.keyboard.lock = undefined)
    }),
    all = [];
  // drawing in software takes most of the time, so only the pictures get a drawn world
  await p.evaluate(() => {
    NG.R.draw = NG.R.render;
    NG.R.render = () => {};
  });
  for (const [name, go] of Object.entries(PAGES)) {
    await p.evaluate(go);
    if (ONLY && !ONLY.includes(name)) continue;
    await p.waitForTimeout(name === 'end' ? 1500 : 250);
    await p.evaluate(() => document.getAnimations().forEach(a => (a.pause(), (a.currentTime = 600))));
    const found = [...new Set(await p.evaluate(look))];
    all.push(...found.map(t => `${size} ${name}: ${t}`));
    if (PICS) await p.evaluate(() => NG.R.draw(0.01));
    if (PICS) await p.screenshot({ path: `/tmp/l_${size}_${name}.jpg`, type: 'jpeg', quality: 80 });
  }
  await b.close();
  const bad = all.filter(t => !t.includes('note:'));
  for (const t of all) console.log(t);
  ok(!bad.length && !p.errors.length, `${size}: ${bad.length} problems`);
};
while (SIZES.length) await Promise.all(SIZES.splice(0, 3).map(run));
