// node test/sights.mjs out.jpg ads|hip|<clip>:<t> cols crop id id ...   what the player sees of each weapon, as one sheet; crop 0.5 keeps the middle half
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
const [, , out, mode = 'ads', cols = 3, crop = 0.5, ...ids] = process.argv;
const r = await esbuild.build({ entryPoints: ['test/_pose-page.js'], bundle: true, write: false, format: 'iife' });
const h = `/tmp/sights${process.pid}.html`;
fs.writeFileSync(
  h,
  `<body style="margin:0;overflow:hidden"><style>canvas{width:100vw;height:100vh;display:block}</style><script>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`
);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
await p.goto('file://' + h);
await p.waitForFunction('window.ok', null, { timeout: 60000 });
const url = await p.evaluate(
  ([mode, cols, crop, ids]) => {
    const src = document.querySelector('canvas'),
      list = ids.length ? ids : window.IDS,
      shots = list.flatMap(id => mode.split(',').map(m => [id, m])),
      W = 640,
      H = 360,
      c = document.createElement('canvas'),
      x = c.getContext('2d');
    c.width = W * cols;
    c.height = H * Math.ceil(shots.length / cols);
    shots.forEach(([id, m], i) => {
      const [clip, t] = m.split(':');
      window.gun(id, t ? clip : null, +t || 0, { ads: m === 'ads' ? 1 : 0 });
      const w = src.width * crop,
        h = src.height * crop,
        X = (i % cols) * W,
        Y = ((i / cols) | 0) * H;
      x.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, X, Y, W, H);
      x.font = '16px sans-serif';
      x.fillStyle = '#fff';
      x.fillText(id + ' ' + m, X + 8, Y + 20);
    });
    return c.toDataURL('image/jpeg', 0.9);
  },
  [mode, +cols, +crop, ids]
);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
fs.unlinkSync(h);
