// node build.mjs          dist/impact.html, the release: code and baked light packed into one compressed block
// node build.mjs --dev    dist/dev.html, readable and with window.NG for the tests
import esbuild from 'esbuild';
import fs from 'fs';
import zlib from 'zlib';
import { createHash } from 'crypto';
import { execSync } from 'child_process';
import { LOGO } from './src/ui/logo.js';
import { pictures } from './pictures.mjs';
const dev = process.argv.includes('--dev');

/** what the code imports as 'map-pictures': the picture of every map under its id */
const files = await pictures(dev),
  mapPictures = {
    name: 'map-pictures',
    setup(b) {
      b.onResolve({ filter: /^map-pictures$/ }, () => ({ path: 'map-pictures', namespace: 'pictures' }));
      b.onLoad({ filter: /./, namespace: 'pictures' }, () => ({
        contents: Object.entries(files)
          .map(([id, f]) => `export { default as ${id} } from ${JSON.stringify(f)};`)
          .join(''),
        resolveDir: import.meta.dirname
      }));
    }
  };
/** light of a map, a picture or the recordings -> their place in the packed data; in order of the names, so that the same code always gives the same file */
const packed = new Map(),
  blobs = [];
let size = 0;
const add = (path, data) => {
  blobs.push(data);
  packed.set(path, [size, (size += data.length)]);
};
const bakes = dir =>
  fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.bake.js'))
    .sort();
/** baked light as binary: colour channels apart and as differences, which compresses to about half */
const packData = {
  name: 'pack-data',
  async setup(b) {
    for (const f of bakes('src/maps')) {
      const path = `${import.meta.dirname}/src/maps/${f}`,
        s = (await import(path)).default,
        a = Buffer.from(s, 'base64'),
        n = a.length / 3,
        out = Buffer.alloc(a.length);
      for (let i = 0; i < a.length; i++) {
        const c = i % 3,
          at = j => (j < 0 ? 0 : a[j]),
          base = c ? a[i - 1] - at(i - 4) : 0;
        out[c * n + (i - c) / 3] = a[i] - at(i - 3) - base;
      }
      add(path, out);
    }
    // recordings are bytes already
    for (const f of bakes('src/audio')) {
      const path = `${import.meta.dirname}/src/audio/${f}`;
      add(path, Buffer.from((await import(path)).default, 'base64'));
    }
    for (const f of Object.values(files)) add(f, fs.readFileSync(f));
    b.onLoad({ filter: /\.(bake\.js|webp)$/ }, ({ path }) => {
      if (!packed.has(path)) throw new Error(`${path} is not in the packed data`); // or the game would read all of it as this one
      return { contents: `export default globalThis.IMPACT_DATA.subarray(${packed.get(path)})` };
    });
  }
};
// players can only meet when their games follow the same rules: a fingerprint of all code decides that
const print = createHash('sha256');
for (const f of fs.readdirSync('src', { recursive: true }).sort()) if (f.endsWith('.js')) print.update(fs.readFileSync('src/' + f));
const BUILD = print.digest('hex').slice(0, 10);
// shown in the menu: number and day of the last commit, so the file and the website say the same
const git = s =>
  execSync('git ' + s, { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();
let RELEASE = 'Test version';
try {
  const day = new Date(git('log -1 --format=%cI')).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Berlin'
  });
  RELEASE = `Version ${git('rev-list --count HEAD')}, ${day}`;
} catch {
  // not a git checkout
}
// where GitHub Pages puts the website, read from the address of the repository, so it stays right when that is renamed
let SITE = '',
  REPO = ''; // where bugs are reported
try {
  const [owner, repo] = git('remote get-url origin')
    .replace(/(\.git)?\/?$/, '')
    .split(/[/:]/)
    .slice(-2);
  REPO = `https://github.com/${owner}/${repo}`;
  SITE = `https://${owner.toLowerCase()}.github.io/${repo}/`;
} catch {
  // no repository on GitHub
}
const r = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !dev,
  format: 'iife',
  target: 'es2022',
  write: false,
  define: {
    DEV: String(dev),
    BUILD: JSON.stringify(BUILD),
    RELEASE: JSON.stringify(RELEASE),
    SITE: JSON.stringify(SITE),
    REPO: JSON.stringify(REPO)
  },
  legalComments: 'none',
  loader: { '.webp': 'binary' },
  plugins: dev ? [mapPictures] : [mapPictures, packData]
});
let js = r.outputFiles[0].text,
  parts = '';
if (!dev) {
  const data = zlib.deflateRawSync(Buffer.concat([...blobs, Buffer.from(js)]), { level: 9, memLevel: 9 }).toString('base64');
  // in pieces that run as they arrive, so the loading bar shows the download: it fills the first half
  const N = 24,
    len = Math.ceil(data.length / N / 4) * 4,
    mb = Math.round((data.length * 0.75) / 1e6), // GitHub Pages compresses the page, which takes away again what base64 has added
    script = s => `<script>${s}</script>\n`;
  parts = script(
    `var IMPACT_PACK=[];function IMPACT_PART(s){IMPACT_PACK.push(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));loadB.style.transform="scaleX("+IMPACT_PACK.length/${2 * N}+")";loadT.textContent="Loading game data, "+Math.ceil(IMPACT_PACK.length*${mb}/${N})+" of ${mb} MB"}`
  );
  for (let i = 0; i < data.length; i += len) parts += script(`IMPACT_PART("${data.slice(i, i + len)}")`);
  js = `loadT.textContent="Unpacking game data";(async()=>{
const a=new Uint8Array(await new Response(new Blob(IMPACT_PACK).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
IMPACT_PACK=null;globalThis.IMPACT_DATA=a.subarray(0,${size});
const s=document.createElement("script");s.textContent=new TextDecoder().decode(a.subarray(${size}));document.body.append(s);
})().catch(()=>{loadS.className="err";loadT.textContent="This browser is too old for the game. Please use a current Chrome, Edge or Firefox."});`;
}
const face = fs.readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2').toString('base64');
let css = fs.readFileSync('src/style.css', 'utf8');
if (!dev) css = (await esbuild.transform(css, { loader: 'css', minify: true, target: 'chrome120' })).code;
// by itself the font puts its letters 6 % too high in a line. With these two the capitals and numbers stand exactly in the middle of every
// button and strip, as long as the space above and below is the same. Together they stay as high as those of the font (103.5 %)
const middle = 'ascent-override:85.5%;descent-override:18%;line-gap-override:0%',
  font = `@font-face{font-family:Anybody;font-weight:100 900;font-stretch:50% 150%;${middle};src:url(data:font/woff2;base64,${face}) format("woff2")}`;
const html = fs
  .readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('/*FONT*/', () => font)
  .replace('<!--LOGO-->', () => `<svg viewBox="0 0 ${LOGO.w} 1000" preserveAspectRatio="xMinYMid" fill="#f5f6f7"><path d="${LOGO.path}"/></svg>`)
  .replace('<!--PARTS-->', () => parts)
  .replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(dev ? 'dist/dev.html' : 'dist/impact.html', html);
console.log(((html.length / 1024) | 0) + ' KB');
