// The pictures of all maps for their cards on the map screen, in the lobby and in the vote. The build calls this and packs what it returns.
// Every map says in its `view` where the camera stands and what it looks at. A picture is only taken again when something in it changed.
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import { createHash } from 'crypto';
import fs from 'fs';
import { MAPS } from './src/maps/index.js';

const DIR = `${import.meta.dirname}/dist/pictures`,
  SIZE = { width: 1280, height: 720 },
  WIDTH = 512, // of the finished picture; it is taken larger, which makes the edges smooth
  QUALITY = 0.76;

/** the page that draws the world of the game without the game */
const page = () =>
  esbuild.build({
    stdin: {
      contents: `import { Renderer } from './src/render.js';
import { World } from './src/world.js';
const canvas = document.querySelector('canvas'),
  R = new Renderer(canvas),
  W = new World(R.gl, R.scene);
R.vmVisible = false;
W.time.value = 20;
window.shoot = (id, [from, to], type, quality, width) => {
  W.load(id);
  R.camera.position.set(...from);
  R.camera.lookAt(...to);
  R.render(0.01);
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  // only now, the renderer sets the size of the canvas with the first picture
  c.width = width || canvas.width;
  c.height = (c.width * canvas.height) / canvas.width;
  x.imageSmoothingQuality = 'high';
  x.drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL(type, quality).split(',')[1];
};`,
      resolveDir: import.meta.dirname
    },
    bundle: true,
    write: false,
    metafile: true,
    format: 'iife'
  });

/** opens that page; shoot(map id, [from, to], image type, quality, width) returns the bytes of a picture */
export async function studio(built) {
  const js = (built || (await page())).outputFiles[0].text,
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: SIZE });
  p.on('pageerror', e => console.error(e.message));
  p.on('console', m => /Light bake/.test(m.text()) && console.warn(m.text()));
  await p.setContent('<body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>');
  await p.addScriptTag({ content: js });
  return { shoot: async (...a) => Buffer.from(await p.evaluate(a => shoot(...a), a), 'base64'), close: () => b.close() };
}

/** { map id: file }, all of them up to date. stale: an old picture will do, for the tests, where nobody looks at it */
export async function pictures(stale) {
  fs.mkdirSync(DIR, { recursive: true });
  const built = await page(),
    // what a picture depends on: everything on that page but the other maps
    owner = f => MAPS.find(m => f === `src/maps/${m.id}.js` || f === `src/maps/${m.id}.bake.js`)?.id,
    inputs = Object.keys(built.metafile.inputs)
      .filter(f => f !== '<stdin>')
      .sort()
      .map(f => [owner(f), fs.readFileSync(f)]),
    self = fs.readFileSync(import.meta.filename),
    files = Object.fromEntries(
      MAPS.map(({ id }) => {
        const h = createHash('sha256').update(self);
        for (const [of, data] of inputs) if (!of || of === id) h.update(data);
        return [id, `${DIR}/${id}-${h.digest('hex').slice(0, 12)}.webp`];
      })
    ),
    due = MAPS.filter(m => {
      const old = stale && fs.readdirSync(DIR).find(f => f.startsWith(m.id + '-'));
      if (old) files[m.id] = `${DIR}/${old}`;
      return !fs.existsSync(files[m.id]);
    });
  if (due.length) {
    console.log(`taking pictures of ${due.map(m => m.name).join(', ')}`);
    const s = await studio(built);
    for (const { id, view } of due) fs.writeFileSync(files[id], await s.shoot(id, view, 'image/webp', QUALITY, WIDTH));
    await s.close();
  }
  const current = new Set(Object.values(files));
  for (const f of fs.readdirSync(DIR)) if (!current.has(`${DIR}/${f}`)) fs.rmSync(`${DIR}/${f}`);
  return files;
}
