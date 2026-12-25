// node test/looks.mjs   (pictures that differ: /tmp/looks_*.png)   the menu looks the same whatever the system and the browser are set to, and no outline shows around a button under the pointer
import fs from 'fs';
import { ok, open } from './_page.mjs';
const { b, p } = await open({ settings: { map: 'gallery' } });
await p.waitForFunction(() => !document.getElementById('loadS')); // fades out over the menu
const PLAIN = { reducedMotion: 'no-preference', forcedColors: 'none', colorScheme: 'light', contrast: 'no-preference' },
  OTHER = { reducedMotion: 'reduce', forcedColors: 'active', colorScheme: 'dark', contrast: 'more' };
/** stops the game and hides the map, so only the menu is in the picture */
const still = async screen => {
  await p.evaluate(s => {
    window.__raf = true;
    NG.show(s);
  }, screen);
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    window.__raf = false;
    for (const id of ['gl', 'ov']) document.getElementById(id).style.visibility = 'hidden';
  });
};
const done = () => p.evaluate(() => document.getAnimations().forEach(a => a.effect.getComputedTiming().endTime < Infinity && a.finish()));
/** a picture once nothing changes any more: right after the start some pictures are still on their way */
const settled = async () => {
  for (let last = await p.screenshot(), i = 0; i < 10; i++) {
    await p.waitForTimeout(200);
    const next = await p.screenshot();
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error('the menu never comes to rest');
};

// ---------- preferences of the system
for (const screen of ['home', 'loadout', 'options']) {
  await p.emulateMedia(PLAIN);
  await p.mouse.move(2, 2);
  await still(screen);
  await done();
  const plain = await settled();
  await p.emulateMedia(OTHER);
  await done();
  const other = await settled(),
    same = plain.equals(other);
  if (!same) for (const [k, v] of Object.entries({ plain, other })) fs.writeFileSync(`/tmp/looks_${screen}_${k}.png`, v);
  ok(same, `${screen}: the same picture with reduced motion, high contrast and dark mode`);
}
const flies = await p.evaluate(() => {
  const moving = () => document.getAnimations().length;
  NG.show('home');
  return moving();
});
ok(flies > 5, `reduced motion leaves the menu its movement: ${flies} animations`);

// ---------- a white button that turns black on black: whatever is bright apart from the letters is an outline
await p.emulateMedia(PLAIN);
await still('loadout');
const el = p.locator('#loadout .btn.pri'),
  r = await el.boundingBox();
await p.addStyleTag({ content: '#loadout .btn.pri { color: transparent !important } #shade { background: #0b0b0c !important }' });
await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
await done();
const shot = (await p.screenshot({ clip: { x: r.x - 3, y: r.y - 3, width: r.width + 6, height: r.height + 6 } })).toString('base64');
const bright = await p.evaluate(async src => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + src;
  await img.decode();
  const x = new OffscreenCanvas(img.width, img.height).getContext('2d');
  x.drawImage(img, 0, 0);
  return Math.max(...x.getImageData(0, 0, img.width, img.height).data.filter((_, i) => i % 4 < 3));
}, shot);
ok(bright < 30, `no outline around a button under the pointer: brightest point ${bright}`);
await b.close();
