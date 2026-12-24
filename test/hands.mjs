// node test/hands.mjs                                  checks every clip of every weapon
// node test/hands.mjs out.jpg <kind> [weapon ...]     film strips of the first-person weapon, time runs from left to right
// kinds: any clip by its name (draw, reload, reloadE, inspect, fire, melee, throw ...), grenade, swap, sprint, walk, slide, jump, aim, or rows for film() as code
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
import { BLADE_CLIPS, WEAPONS, WEAPON_IDS } from '../src/weapons/data.js';
const [, , out = '/tmp/hands.jpg', kind = 'reload', ...ids] = process.argv,
  N = +(process.env.N || 8),
  W = +(process.env.W || 320),
  H = Math.round((W * 9) / 16),
  over = T => Array.from({ length: N }, (_, i) => +((T * (i + 0.5)) / N).toFixed(3)),
  clip = (g, name) => {
    const w = WEAPONS[g],
      T = { reload: w.reload, reloadE: w.reloadE, rin: w.reloadIn, rshell: w.shell, rout: w.reloadOut, routp: w.reloadPump, draw: w.equip }[name];
    // shells go in one by one: two of them, then the pump
    if (w.shell && name.startsWith('reload'))
      return `{gun:'${g}',at:${JSON.stringify(over(1.75))},go:(t,v,s,n)=>n||v.play('rin',.3,()=>v.play('rshell',.4,()=>v.play('rshell',.4,()=>v.play('routp',.55))))}`;
    return name === 'fire'
      ? `{gun:'${g}',at:${JSON.stringify(over(Math.max(0.3, 60 / w.rpm)))},go:(t,v,s,n)=>n||v.fire()}`
      : `{gun:'${g}',at:${T ? JSON.stringify(over(T * 1.1)) : `T('${g}','${name}')`},go:(t,v,s,n)=>n||v.play('${name}',${T || 0})}`;
  },
  STATE = {
    grenade: g => `{gun:'${g}',at:${JSON.stringify(over(1.5))},go:(t,v,s,n)=>n?n===108&&v.play('throw'):v.play('prime')}`,
    swap: g => `{gun:'m4',at:${JSON.stringify(over(0.6))},go:(t,v,s,n)=>n||v.set('${g}')}`,
    sprint: g => `{gun:'${g}',at:${JSON.stringify(over(1.2))},go:(t,v,s)=>{s.sprint=t<.85;s.speed=t<.85?9:5}}`,
    walk: g => `{gun:'${g}',at:${JSON.stringify(over(1))},go:(t,v,s)=>{s.speed=6}}`,
    slide: g => `{gun:'${g}',at:${JSON.stringify(over(1))},go:(t,v,s)=>{s.sliding=t<.7;s.speed=9}}`,
    jump: g => `{gun:'${g}',at:${JSON.stringify(over(1))},go:(t,v,s)=>{s.grounded=t>.6;s.vy=t>.6?0:6-20*t}}`,
    aim: g =>
      `{gun:'${g}',at:${JSON.stringify(over(0.5))},go:(t,v,s)=>{s.ads=Math.min(1,Math.max(0,t<.3?t/${WEAPONS[g].ads}:1-(t-.3)*1.25/${WEAPONS[g].ads}))}}`
  };
const guns = ids.length ? ids : WEAPON_IDS,
  src = kind.startsWith('[') ? kind : '[' + guns.map(g => (STATE[kind] ? STATE[kind](g) : clip(g, kind))).join(',') + ']';
const r = await esbuild.build({ entryPoints: ['test/_hands-page.js'], bundle: true, write: false, format: 'iife', define: { DEV: 'true' } });
const h = `/tmp/hands${process.pid}.html`;
fs.writeFileSync(h, `<body style="margin:0"><script>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
  p = await b.newPage();
p.on('console', m => /ReadPixels|non-indexed/.test(m.text()) || console.log(m.text().slice(0, 900)));
p.on('pageerror', e => {
  console.log('ERR', e.stack.slice(0, 700));
  process.exitCode = 1;
});
await p.goto('file://' + h);
await p.waitForFunction('window.ok', null, { timeout: 15000 });
if (process.argv.length < 3) {
  const plays = WEAPON_IDS.flatMap(g => {
      const w = WEAPONS[g];
      return [
        ...(w.mode === 'blade'
          ? BLADE_CLIPS.slice(1).map(n => [n])
          : w.shell
            ? []
            : [['reload', w.reload], ...(['rpg', 'python', 'm79', 'fusion', 'beam'].includes(g) ? [] : [['reloadE', w.reloadE]])]),
        ...['melee', 'melee', 'melee', 'prime', 'throw', 'super', 'inspect'].map(n => [n]),
        ['draw', w.equip]
      ].map(q => [g, ...q]);
    }),
    bad = await p.evaluate(q => check(q), plays);
  for (const x of bad) console.log('FAIL', x);
  if (bad.length) process.exitCode = 1;
  else console.log('ok   ' + plays.length + ' first-person animations');
  await b.close();
  process.exit();
}
const url = await p.evaluate(
  ([src, N, W, H]) => {
    const T = (g, name) => {
      vm.set(g, true);
      vm.play(name);
      const d = vm.main.dur * 1.05;
      vm.stop();
      return Array.from({ length: N }, (_, i) => (d * (i + 0.5)) / N);
    };
    film(new Function('T', 'return ' + src)(T), W, H);
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
  },
  [src, N, W, H]
);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
