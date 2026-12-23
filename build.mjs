import esbuild from 'esbuild';
import fs from 'fs';
const dev = process.argv.includes('--dev');
const r = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !dev,
  format: 'iife',
  target: 'es2022',
  write: false,
  define: { DEV: String(dev) },
  legalComments: 'none'
});
const font = (f, w, s = 'normal') =>
  `@font-face{font-family:"Barlow Condensed";font-weight:${w};font-style:${s};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-${s}.woff2`).toString('base64')}) format("woff2")}`;
const css = [font(0, 500), font(0, 600), font(0, 700), font(0, 800), font(0, 800, 'italic')].join('\n') + fs.readFileSync('src/style.css', 'utf8');
const html = fs
  .readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(dev ? 'dist/dev.html' : 'dist/nachglut.html', html);
console.log(((html.length / 1024) | 0) + ' KB');
