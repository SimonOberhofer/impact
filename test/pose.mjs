// node test/pose.mjs out.jpg cols "expr" "expr" ...
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
import { execFileSync } from 'child_process';
const r = await esbuild.build({ entryPoints: ['test/_pose-page.js'], bundle: true, write: false, format: 'iife' });
const h = `/tmp/p${process.pid}.html`;
fs.writeFileSync(
  h,
  `<body style="margin:0;overflow:hidden"><style>canvas{width:100vw;height:100vh;display:block}</style><script>${r.outputFiles[0].text}</script>`
);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('console', m => /ReadPixels|non-indexed/.test(m.text()) || console.log(m.text().slice(0, 900)));
p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
await p.goto('file://' + h);
await p.waitForFunction('window.ok', null, { timeout: 60000 });
const [, , out, cols, ...ex] = process.argv,
  fl = [];
let i = 0;
for (const e of ex) {
  await p.evaluate(e);
  const f = `/tmp/ps${process.pid}_${i++}.jpg`;
  await p.screenshot({ path: f, type: 'jpeg', quality: 85 });
  fl.push(f);
}
await b.close();
if (fl.length > 1) execFileSync('/tmp/grid.sh', [out, cols, ...fl]);
else fs.copyFileSync(fl[0], out);
