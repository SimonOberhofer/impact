// node test/world.mjs <map id> ["x,y,z/lookx,looky,lookz" ...]   screenshots to /tmp/w_<id>_<n>.jpg
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
const page = `file:///tmp/w_${process.argv[2] || 'citadel'}.html`;
const r = await esbuild.build({
  stdin: {
    contents: `import {Renderer} from './src/render.js';import {World} from './src/world.js';const c=document.createElement('canvas');document.body.append(c);const R=new Renderer(c);R.setQuality('medium');const W=new World(R.gl,R.scene);R.vmVisible=false;window.W=W;window.shot=(p,l,f=100)=>{R.hfov=f;R.setFov(1);R.camera.position.set(...p);R.camera.lookAt(...l);W.time.value=20;R.render(.01)};window.ok=1`,
    resolveDir: '.'
  },
  bundle: true,
  write: false,
  format: 'iife'
});
fs.writeFileSync(
  page.slice(7),
  `<body style="margin:0;overflow:hidden"><style>canvas{width:100vw;height:100vh;display:block}</style><script>${r.outputFiles[0].text}</script>`
);
const b = await chromium
  .launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }));
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', m => console.log(m.text().slice(0, 600)));
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(page);
await p.waitForFunction('window.ok', null, { timeout: 60000 });
const id = process.argv[2] || 'citadel',
  views = process.argv.slice(3).map(v => v.split('/').map(q => q.split(',').map(Number)));
if (!views.length)
  views.push(
    [
      [0, 34, 46],
      [0, 0, 0]
    ],
    [
      [-12, 1.7, 9],
      [6, 3, -3]
    ],
    [
      [-16, 1.7, -14],
      [10, 2, -20]
    ],
    [
      [20, 6.1, 19],
      [-8, 1, 2]
    ]
  );
await p.evaluate(id => W.load(id), id);
let n = 0;
for (const v of views) {
  await p.evaluate(a => shot(...a), v);
  await p.screenshot({ path: `/tmp/w_${id}_${n++}.jpg`, type: 'jpeg', quality: 82 });
}
await b.close();
