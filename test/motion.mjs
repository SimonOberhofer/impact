// node test/motion.mjs          checks how everything moves: no jumps, nothing that stands still like a statue, nothing that pops into the picture
// LOG=1 node test/motion.mjs    also lists the hardest changes of speed
// Every clip on its own and broken off by everything that can break it off, in the first person and on the soldier. The rules: docs/animation.md
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
const LIMIT = {
    // millimetres and degrees that a speed may change by from one picture to the next. An arm that strikes gets to about 100
    first: { jump: 135, turn: 40, still: 0.3 },
    soldier: { jump: 260, turn: 56, still: 0.5 },
    // nobody is in such a hurry on the way to the sight: it gets going and settles
    aim: { first: 40, soldier: 9 }
  },
  CLIPS = ['prime', 'super', 'boost', 'uav', 'jam', 'ammo', 'strike', 'crate', 'sentry', 'drone', 'inspect', 'reloadE'],
  NEXT = { prime: [1, 'throw'], strike: [1.2, 'mark'] },
  GUNS = ['m4', 'vector', 'awm', 'python', 'knife', 'rpg'],
  play = (n, g) => (g ? `a.action.play('${g}','${n}')` : `vm.play('${n}')`),
  jobs = who => {
    const g = who === 'soldier',
      list = GUNS.flatMap(
        w =>
        CLIPS.filter(c => w !== 'knife' || c !== 'reloadE').map(c => [w, c, [[0, play(c, g && w)], ...(NEXT[c] ? [[NEXT[c][0], play(NEXT[c][1], g && w)]] : [])], 3.6]) // prettier-ignore
      );
    for (const c of ['slash', 'slash2', 'stab']) {
      list.push(['knife', c, [[0, play(c, g && 'knife')]], 1.4]);
      if (g)
        list.push([
          'knife',
          c + ' downwards',
          [
            [0, 's.pitch = -0.8'],
            [0.6, play(c, 'knife')]
          ],
          2
        ]);
    }
    list.push([
      'knife',
      'slash and slash2',
      [
        [0, play('slash', g && 'knife')],
        [0.42, play('slash2', g && 'knife')]
      ],
      1.8
    ]);
    // the ground slam cannot be broken off
    for (const c of CLIPS.filter(c => c !== 'super'))
      for (const t of [0.15, 0.45, 0.9]) {
        const then = g ? { draw: play('draw', 'm4'), end: 'a.action.release()' } : { swap: "vm.set('python')", stop: 'vm.stop()' };
        for (const n in then) list.push(['m4', `${c}, ${n} after ${t}`, [[0, play(c, g && 'm4')], [t, then[n]]], 1.8]); // prettier-ignore
      }
    for (const w of [...GUNS.filter(w => w !== 'knife'), 'mp5', 'lever', 'm249'])
      list.push(
        g
          ? [w, 'aim', [[0, 's.ads = true'], [0.8, 's.ads = false']], 1.6] // prettier-ignore
          : [w, 'aim', [[0, 'vm.aiming = 1'], [0.6, 'vm.aiming = -1.25'], [1.2, 'vm.aiming = 0']], 1.3] // prettier-ignore
      );
    // from one weapon to the next, also when it changes its mind on the way
    if (g)
      for (const w of [...GUNS, 'r870', 'beam'])
        for (const to of [...GUNS, 'aa12', 'ak'])
          if (w !== to) {
            list.push([w, `change to ${to}`, [[0, `s.weapon = '${to}'`]], 1.4]);
            list.push([w, `change to ${to} and back`, [[0, `s.weapon = '${to}'`], [0.06, `s.weapon = '${w}'`]], 1.4]); // prettier-ignore
          }
    return list;
  };
const r = await esbuild.build({ entryPoints: ['test/_motion-page.js'], bundle: true, write: false, format: 'iife', define: { DEV: 'true' } }),
  h = `/tmp/motion${process.pid}.html`;
fs.writeFileSync(h, `<body><script>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
  bad = [],
  hard = [];
let n = 0;
await Promise.all(
  ['first', 'soldier'].map(async who => {
    const p = await b.newPage(),
      limit = LIMIT[who];
    p.on('pageerror', e => bad.push('ERR ' + e.stack.slice(0, 500)));
    await p.goto('file://' + h);
    await p.waitForFunction('window.ok', null, { timeout: 30000 });
    const J = jobs(who),
      out = await p.evaluate(([who, J]) => window[who](J), [who, J]);
    n += out.length;
    out.forEach(({ name, worst, pops }, i) => {
      for (const x of pops) bad.push(`${name}: ${x}`);
      for (const k in worst)
        for (const what in limit) {
          const v = worst[k][what],
            at = worst[k][what + 'At'];
          // standing still counts for what is in the hand; after the clip everything may rest
          if (what === 'still' && (['left', 'right', 'weapon', 'head', 'chest', 'hips'].includes(k) || / after |^change/.test(J[i][1]))) continue;
          if (what === 'jump') hard.push([v, `${name}: ${k} at ${at?.toFixed(2)} s`]);
          const most = what === 'jump' && J[i][1] === 'aim' ? LIMIT.aim[who] : limit[what];
          if (v > most)
            bad.push(`${name}: ${k} ${{ jump: `jumps by ${v.toFixed(0)} mm`, turn: `snaps round by ${v.toFixed(0)} degrees`, still: `is frozen for ${v.toFixed(2)} s` }[what]} at ${at.toFixed(2)} s`); // prettier-ignore
        }
    });
  })
);
await b.close();
if (process.env.LOG) for (const [v, x] of hard.sort((a, b) => b[0] - a[0]).slice(0, 30)) console.log(v.toFixed(0).padStart(5), x);
for (const x of bad) console.log('FAIL', x);
if (bad.length) process.exitCode = 1;
else console.log(`ok   ${n} clips and interruptions, first person and soldier`);
