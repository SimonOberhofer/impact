// node test/podium.mjs [map id ...]   the podium on every map: built of the map and lit like it, and gone without a trace. A picture of each -> /tmp/p_<map>.jpg
import fs from 'fs';
import { ok, open, run, solo } from './_page.mjs';
import { MAPS } from '../src/maps/index.js';
const only = process.argv.slice(2);
for (const { id } of MAPS.filter(m => !only.length || only.includes(m.id))) {
  // a browser each: many maps in one page are too much for the memory of a small machine
  const { b, p } = await open({ w: 1120, h: 630, settings: { quality: 'high', bots: 2, map: id, killcam: false } });
  await solo(p);
  /** what the podium changes on the map for as long as it is there: the shade in corners, and the grass */
  const trace = () =>
      p.evaluate(() => {
        let sum = 0;
        const add = a => {
          for (let i = 0; i < a.length; i++) sum = (sum * 31 + Math.round(a[i] * 1000)) % 1000003;
        };
        add(NG.world.space.u.sdf.value.image.data);
        for (const { mesh, sort } of NG.world.flora.plots) if (sort === 'blades') add(mesh.geometry.attributes.root.array);
        return sum;
      }),
    before = await trace();
  await p.evaluate(() => {
    const G = NG.game;
    G.phase = 'end';
    G.endAt = Infinity;
    G.winners.gather(
      G.roster.slice(0, 3).map((q, i) => [q.id, ['mp5', 'r870', 'python'][i]]),
      []
    );
  });
  await run(p, 3 / 60, 'NG.game.winners.t = 7', false);
  await run(p, 1 / 60, 'NG.game.winners.t = 7', false);
  const jpg = await p.evaluate(() => {
    NG.frame(1 / 60);
    return NG.R.gl.domElement.toDataURL('image/jpeg', 0.88);
  });
  fs.writeFileSync(`/tmp/p_${id}.jpg`, Buffer.from(jpg.split(',')[1], 'base64'));
  const lit = await p.evaluate(() => {
    const { stand } = NG.game.winners.spot,
      { mats } = NG.world,
      own = NG.game.winners.g.children.slice(0, stand.parts.length).every((m, i) => m.material === mats[stand.parts[i][0]]),
      all = stand.parts.flatMap(([, g]) => [...g.attributes.gi.array]);
    return own && Math.round(all.reduce((s, c) => s + c, 0) / all.length);
  });
  ok(lit > 40 && lit < 250, `${id}: of what the map is built of, with its light (${lit})`);
  const during = await trace();
  await p.evaluate(() => NG.game.winners.clear());
  ok(during !== before && (await trace()) === before, `${id}: it leaves the map as it was`);
  await b.close();
}
