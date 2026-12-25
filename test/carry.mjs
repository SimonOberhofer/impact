// node test/carry.mjs                         checks that the hand has got hold of everything it can hold
// node test/carry.mjs out.jpg [thing ...]     a sheet of everything the free hand holds: seen by the player, from the left, from the front,
// from the right, and with the thumb on its button
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
const [, , out = '/tmp/carry.jpg', ...ids] = process.argv,
  W = +(process.env.W || 260);
const r = await esbuild.build({ entryPoints: ['test/_carry-page.js'], bundle: true, write: false, format: 'iife', define: { DEV: 'true' } });
const h = `/tmp/carry${process.pid}.html`;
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
  const bad = await p.evaluate(() => check());
  if (process.env.LOG) console.log((await p.evaluate(() => log)).join('\n'));
  for (const x of bad) console.log('FAIL', x);
  if (bad.length) process.exitCode = 1;
  else console.log('ok   ' + (await p.evaluate(() => ids.length)) + ' things in the hand');
  await b.close();
  process.exit();
}
const url = await p.evaluate(
  ([ids, W]) => {
    sheet(ids.length ? ids : window.ids, W);
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
  },
  [ids, W]
);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
