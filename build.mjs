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
const face = fs.readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2').toString('base64');
const css =
  `@font-face{font-family:Anybody;font-weight:100 900;font-stretch:50% 150%;src:url(data:font/woff2;base64,${face}) format("woff2")}\n` +
  fs.readFileSync('src/style.css', 'utf8');
const html = fs
  .readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(dev ? 'dist/dev.html' : 'dist/impact.html', html);
console.log(((html.length / 1024) | 0) + ' KB');
