// node test/screens.mjs [w h]   every menu screen as a picture -> /tmp/n_*.jpg
import { open } from './_page.mjs';
const [w = 1440, h = 810] = process.argv.slice(2).map(Number);
const { b, p } = await open({ w, h, settings: { quality: 'medium', map: process.env.MAP || '' } });
const shot = async n => {
  await p.waitForTimeout(900);
  await p.screenshot({ path: `/tmp/n_${n}.jpg`, type: 'jpeg', quality: 85 });
};
await p.waitForTimeout(1200);
await shot('home');
await p.hover('[data-r=join]');
await shot('join');
await p.hover('[data-r=loadout]');
await shot('kit');
for (const s of ['loadout', 'sett', 'help']) {
  await p.evaluate(s => NG.menu.go(s), s);
  await shot(s);
  await p.click(`#${s} [data-back]`);
}
await p.evaluate(() => {
  const G = NG.game;
  G.cfg = { mode: 'ffa', bots: 5, skill: 1, map: NG.world.def.id, rot: 1 };
  G.openLobby({ name: 'Simon', color: NG.S.color, pri: 'ak', spe: 'awm', ult: 'slam' });
  NG.net.code = 'K7PQ2M';
  NG.menu.show('lobby');
  G.fillBots();
  NG.ui.lobby();
});
await p.waitForTimeout(6000);
await shot('lobby');
console.log(p.errors.length ? 'FAILED' : 'menus ok');
await b.close();
