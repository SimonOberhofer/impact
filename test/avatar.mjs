// node test/avatar.mjs     checks poses and clips of the soldiers: hands on the weapon, soles on the floor, no joint further than it goes
// node test/avatar.mjs out.jpg [hold|aim|rest|run|calls] [weapon ...]     sheets of soldiers from outside; calls: streaks and throws
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
import { clipOf, clipTime } from '../src/weapons/clips.js';
import { WEAPON_IDS } from '../src/weapons/data.js';
const [, , out = '/tmp/avatar.jpg', kind = 'hold', ...ids] = process.argv,
  guns = ids.length ? ids : WEAPON_IDS;
const CALLS = ['uav', 'jam', 'drone', 'ammo', 'strike', 'mark', 'crate', 'sentry', 'super', 'boost', 'prime', 'throw', 'prime2', 'throw2'];
const FREE = [...CALLS.slice(0, 12), 'plate', 'plate2', 'melee', 'melee2', 'melee3'];
/** what the sheets show; `guns` ones have a row per weapon, the others a row per situation */
const each = (g, state, views, more = '') => views.map(v => `{s:{weapon:'${g}',${state}},view:'${v}'${more}}`),
  SHEETS = {
    hold: g => each(g, '', ['front', 'side', 'right', 'back']),
    aim: g => each(g, 'ads:true', ['front', 'side', 'right', 'face'], ',at:1.32,zoom:1.45'),
    rest: g => each(g, 'calm:true', ['front', 'side', 'right', 'face']),
    run: g => [0, 0.25, 0.5, 0.75].map(k => `{s:{weapon:'${g}',sprint:true},go:[0,9],run:1,act:a=>{a.phase=${k}},view:'front',then:0.02}`),
    calls: g =>
      CALLS.flatMap(n =>
        [0.15, 0.3, 0.45, 0.65].map(
          (k, i) =>
            `{s:{weapon:'${g}'},act:a=>a.action.play('${g}','${n}'),then:${(k * clipTime(g, n)).toFixed(2)},view:'${i % 2 ? 'side' : 'front'}'}`
        )
      )
  };
const src = ids[0]?.startsWith('[') ? ids[0] : '[' + guns.flatMap(SHEETS[kind]).join(',') + ']',
  cols = +(process.env.COLS || 4),
  W = +(process.env.W || 300),
  H = +(process.env.H || 300);
const r = await esbuild.build({ entryPoints: ['test/_avatar-page.js'], bundle: true, write: false, format: 'iife', define: { DEV: 'true' } });
const h = `/tmp/avatar${process.pid}.html`;
fs.writeFileSync(h, `<body style="margin:0"><script>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
  open = async () => {
    const p = await b.newPage();
    p.on('console', m => /ReadPixels|non-indexed/.test(m.text()) || console.log(m.text().slice(0, 900)));
    p.on('pageerror', e => {
      console.log('ERR', e.stack.slice(0, 700));
      process.exitCode = 1;
    });
    await p.goto('file://' + h);
    await p.waitForFunction('window.ok', null, { timeout: 60000 });
    return p;
  },
  p = await open();
if (process.argv.length < 3) {
  const S = {
      standing: {},
      aiming: { ads: true },
      up: { ads: true, pitch: 1.2 },
      down: { ads: true, pitch: -1.2 },
      firing: { ads: true, shoot: true },
      running: { go: [0, 6.3] },
      strafing: { go: [6.3, 0] },
      back: { go: [-3, -5] },
      sprinting: { go: [0, 9], sprint: true },
      kneeling: { crouch: 1, ads: true },
      sneaking: { crouch: 1, go: [2, 3] },
      sliding: { crouch: 1, sliding: true, go: [0, 9] },
      falling: { grounded: false, go: [0, 6], vy: -8 },
      menu: { calm: true }
    },
    bad = await p.evaluate(([g, S]) => check(g, S), [WEAPON_IDS, S]),
    // joints: every weapon in every pose and with its own clips, everything the free hand does with a long, a small and an odd weapon
    jobs = WEAPON_IDS.flatMap(g => [
      ...Object.entries(S).map(([n, o]) => [g, n, o]),
      [g, 'taking aim', { calm: true, then: { calm: false, ads: true } }],
      ...['reload', 'reloadE', 'inspect'].filter(n => clipOf(g, n)).map(n => [g, n, {}, n]),
      ...(['m4', 'awm', 'python', 'rpg', 'knife'].includes(g) ? FREE.map(n => [g, n, {}, n]) : [])
    ]).concat(FREE.flatMap(n => [-1, 1].map(pitch => ['m4', n + (pitch > 0 ? ' up' : ' down'), { pitch }, n]))),
    pages = await Promise.all([p, open(), open(), open()]);
  bad.push(
    ...(
      await Promise.all(
        pages.map((p, i) =>
          p.evaluate(
            J => joints(J),
            jobs.filter((_, k) => k % 4 === i)
          )
        )
      )
    ).flat()
  );
  for (const x of bad) console.log('FAIL', x);
  if (bad.length) process.exitCode = 1;
  else console.log('ok   ' + WEAPON_IDS.length + ' weapons in ' + Object.keys(S).length + ' poses, joints in ' + jobs.length + ' of poses and clips');
  await b.close();
  process.exit();
}
const url = await p.evaluate(
  ([src, cols, W, H]) => {
    sheet(new Function('return ' + src)(), cols, W, H);
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
  },
  [src, cols, W, H]
);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
