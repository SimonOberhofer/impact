// node test/gunplay.mjs [out.jpg]   every weapon shoots alone on the range: its cases come to rest on the ground, the view tilts without moving the aim; out.jpg: a sheet of all muzzle flashes
import { open, ok, run } from './_page.mjs';
import { WEAPONS, WEAPON_IDS } from '../src/weapons/data.js';
import { FEEL, FLASH } from '../src/weapons/feel.js';
const out = process.argv[2],
  IDS = WEAPON_IDS.filter(id => WEAPONS[id].mode !== 'blade');
ok(
  WEAPON_IDS.every(id => FEEL[id] && (!FEEL[id].flash || FLASH[FEEL[id].flash])),
  'every weapon has its own feel'
);
const { b, p } = await open({ w: 480, h: 270, settings: { pri: 'm4', spe: 'awm', quality: out ? 'high' : 'low' } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bRange').click();
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await run(p, 1.2, '', false);
const shots = [],
  rows = {};
for (const id of IDS) {
  rows[id] = await p.evaluate(
    ({ id, draw }) => {
      const { local: L, game: G, input: I, fx, vm } = NG,
        step = (n, f) => {
          for (let i = 0; i < n; i++) (NG.world.update(1 / 60), NG.step(1 / 60, true), NG.fx.update(1 / 60), f?.());
        };
      fx.clear();
      const { chunk, ...brass } = fx.litter.kinds, // without the rubble of a blast
        cases = Object.values(brass);
      for (const q of G.players.values()) if (q.bot) q.brain.update = () => {};
      L.mv.reset(L.mv.pos.clone().set(-9, 0.05, 34), 0);
      L.yaw = L.pitch = 0;
      L.inv[id] = { mag: 9, res: 99 };
      if (L.id === id) L.equip('knife');
      L.equip(id);
      step(75);
      const mag = L.it.mag,
        r = {};
      I.mb[0] = 1;
      I.edge.add('M0');
      let n = 0;
      while (L.it.mag === mag && n++ < 90) step(1);
      r.pic = !!draw;
      if (draw) {
        NG.R.vmVisible = true;
        NG.R.render(1 / 60);
        r.jpg = NG.R.gl.domElement.toDataURL('image/jpeg', 0.9);
      }
      r.flash = vm.flash.visible;
      I.mb[0] = 0;
      // how far the picture tilts, and whether the middle of it stays on the aim
      let tilt = 0,
        off = 0;
      const dir = L.dir().clone();
      step(150, () => {
        tilt = Math.max(tilt, Math.abs(L.rollK.x));
        off = Math.max(off, dir.copy(L.dir()).angleTo(L.cam.getWorldDirection(dir.clone())));
      });
      r.tilt = (tilt * 180) / Math.PI;
      r.off = (off * 180) / Math.PI;
      r.lie = cases.flatMap(K => K.L.filter(c => c.on)).length;
      r.air = cases.flatMap(K => K.L.filter(c => c.on && !(c.still && c.p.y > -0.3 && c.p.y < 0.1))).length;
      return r;
    },
    { id, draw: !!out }
  );
  if (out) shots.push([WEAPONS[id].name, rows[id].jpg]);
  delete rows[id].jpg;
}
for (const id in rows) {
  const r = rows[id],
    thrown = !!FEEL[id].case && id !== 'm79' && id !== 'python'; // these two are emptied by hand
  ok(
    r.flash && (thrown ? r.lie > 0 : r.lie === 0) && r.air === 0 && r.tilt < 1.6 && r.off < 0.9,
    `${id}: ${r.lie} cases on the ground, tilts ${r.tilt.toFixed(2)} degrees, shakes ${r.off.toFixed(2)}`
  );
}
if (out) {
  await p.setViewportSize({ width: 1440, height: 810 });
  await p.evaluate(shots => {
    const sheet = document.body.appendChild(document.createElement('div'));
    sheet.style = 'position:fixed;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:202.5px;background:#111;z-index:999';
    sheet.innerHTML = shots
      .map(
        ([n, s]) =>
          `<div style="position:relative"><img src="${s}" style="width:100%;display:block"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif">${n}</b></div>`
      )
      .join('');
  }, shots);
  await p.screenshot({ path: out, type: 'jpeg', quality: 88 });
}
await b.close();
if (p.errors.length) process.exitCode = 1;
