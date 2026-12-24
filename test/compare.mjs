// node test/compare.mjs <out.jpg> <columns> <picture ...>   puts pictures side by side, row by row: before, drawing and after of a map
import fs from 'fs';
import { chromium } from 'playwright';
const [out, columns, ...files] = process.argv.slice(2),
  type = f => (f.endsWith('.png') ? 'png' : 'jpeg'),
  b = await chromium.launch(),
  p = await b.newPage({ viewport: { width: 960 * +columns, height: 540 } });
await p.setContent(
  `<style>body{margin:0;display:grid;grid-template-columns:repeat(${+columns},960px)}img{width:960px;height:540px;object-fit:cover;display:block}</style>` +
    files.map(f => `<img src="data:image/${type(f)};base64,${fs.readFileSync(f, 'base64')}">`).join('')
);
await p.waitForFunction(() => [...document.images].every(i => i.complete));
await p.screenshot({ path: out, type: 'jpeg', quality: 88, fullPage: true });
await b.close();
