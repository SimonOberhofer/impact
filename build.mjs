// node build.mjs          dist/impact.html, the release: code and baked light packed into one compressed block
// node build.mjs --dev    dist/dev.html, readable and with window.NG for the tests
import esbuild from 'esbuild';
import fs from 'fs';
import zlib from 'zlib';
const dev = process.argv.includes('--dev');

const blobs = [];
let size = 0;
/** baked light as binary: colour channels apart and as differences, which compresses to about half */
const packLight = {
  name: 'pack-light',
  setup(b) {
    b.onLoad({ filter: /\.bake\.js$/ }, async ({ path }) => {
      const s = (await import(path)).default,
        a = Buffer.from(s, 'base64'),
        n = a.length / 3,
        out = Buffer.alloc(a.length);
      for (let i = 0; i < a.length; i++) {
        const c = i % 3,
          at = j => (j < 0 ? 0 : a[j]),
          base = c ? a[i - 1] - at(i - 4) : 0;
        out[c * n + (i - c) / 3] = a[i] - at(i - 3) - base;
      }
      const from = size;
      blobs.push(out);
      size += out.length;
      return { contents: `export default globalThis.IMPACT_DATA.subarray(${from}, ${size})` };
    });
  }
};
const r = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !dev,
  format: 'iife',
  target: 'es2022',
  write: false,
  define: { DEV: String(dev) },
  legalComments: 'none',
  plugins: dev ? [] : [packLight]
});
let js = r.outputFiles[0].text;
if (!dev) {
  const data = zlib.deflateRawSync(Buffer.concat([...blobs, Buffer.from(js)]), { level: 9, memLevel: 9 }).toString('base64');
  js = `(async()=>{
const b=Uint8Array.from(atob("${data}"),c=>c.charCodeAt(0)),
a=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
globalThis.IMPACT_DATA=a.subarray(0,${size});
const s=document.createElement("script");s.textContent=new TextDecoder().decode(a.subarray(${size}));document.body.append(s);
})().catch(()=>{document.querySelector("#loadS span").textContent="This browser is too old for the game. Please use a current Chrome, Edge or Firefox."});`;
}
const face = fs.readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2').toString('base64');
let css = fs.readFileSync('src/style.css', 'utf8');
if (!dev) css = (await esbuild.transform(css, { loader: 'css', minify: true, target: 'chrome120' })).code;
css = `@font-face{font-family:Anybody;font-weight:100 900;font-stretch:50% 150%;src:url(data:font/woff2;base64,${face}) format("woff2")}\n` + css;
const html = fs
  .readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(dev ? 'dist/dev.html' : 'dist/impact.html', html);
console.log(((html.length / 1024) | 0) + ' KB');
