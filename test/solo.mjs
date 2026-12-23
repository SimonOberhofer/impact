import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', m => /ReadPixels|GPU stall/.test(m.text()) || console.log('LOG', m.text().slice(0, 700)));
p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 700)));
await p.addInitScript(() => {
  localStorage.setItem('nachglut', JSON.stringify({ quality: 'medium', full: false, name: 'Simon', mode: 'ffa', bots: 7 }));
  const o = window.requestAnimationFrame.bind(window);
  window.__raf = true;
  window.requestAnimationFrame = f =>
    o(t => {
      if (window.__raf) f(t);
      else window.__held = f;
    });
});
await p.goto('file://' + process.cwd() + '/dist/dev.html');
await p.waitForFunction('window.READY', null, { timeout: 90000 });
await p.waitForTimeout(2500);
await p.screenshot({ path: '/tmp/s_menu.jpg', type: 'jpeg', quality: 85 });
await p.evaluate(() => {
  window.__raf = false;
  NG.S.full = false;
  document.getElementById('bSolo').click();
});
const run = (sec, js = '') =>
  p.evaluate(
    ([s, js]) => {
      const N = NG,
        n = Math.round(s * 60);
      N.show(null);
      document.getElementById('click').hidden = true;
      const f = new Function('i', 'NG', js);
      for (let i = 0; i < n; i++) {
        f(i, N);
        N.world.update(1 / 60);
        N.step(1 / 60, true);
        N.fx.update(1 / 60);
      }
      N.hud.draw(1 / 60);
      N.R.vmVisible = !!N.game.me?.alive;
      N.R.render(1 / 60);
    },
    [sec, js]
  );
const shot = n => p.screenshot({ path: `/tmp/s_${n}.jpg`, type: 'jpeg', quality: 85 });
await run(1.2);
await shot('spawn');
// aimbot walk: face the nearest visible enemy and shoot
const AIM = `const G=NG.game,L=NG.local,me=G.me;if(!me.alive){NG.input.k.clear();NG.input.mb[0]=0;return}let b=null,bd=99;for(const p of G.players.values()){if(p===me||!p.alive)continue;const d=p.s.p.distanceTo(me.s.p);if(d<bd&&G.world.col.los(NG.R.camera.position,p.s.p.clone().add({x:0,y:1.3,z:0}))){bd=d;b=p}}NG.input.k.add('KeyW');if(b){const c=b.s.p.clone();c.y+=1.45;const o=NG.R.camera.position;L.yaw=Math.atan2(-(c.x-o.x),-(c.z-o.z));L.pitch=Math.atan2(c.y-o.y,Math.hypot(c.x-o.x,c.z-o.z));NG.input.mb[2]=bd>8?1:0;NG.input.mb[0]=1;if(i%8==0)NG.input.edge.add('M0');if(bd<5&&i%50==0)NG.input.edge.add('KeyE');if(i%240==0)NG.input.edge.add('KeyQ');window.sawB=1}else{NG.input.mb[0]=0;NG.input.mb[2]=0;if(i%70==0)L.yaw+=.9}`;
let n = 0;
for (let k = 0; k < 14; k++) {
  const t0 = Date.now();
  await run(2.5, AIM);
  if (k === 0) console.log('sim 2.5s took', Date.now() - t0, 'ms');
  if (k % 2 === 0) await shot('p' + n++);
}
await run(40, AIM);
await shot('late');
console.log(
  JSON.stringify(
    await p.evaluate(() => ({
      ph: NG.game.phase,
      left: NG.game.left | 0,
      t: NG.local.sup,
      shots: NG.hud.shots,
      hits: NG.hud.hits,
      picks: NG.game.picks.size,
      pl: [...NG.game.players.values()].map(p => [p.name, p.k, p.d, p.a, p.score])
    }))
  )
);
await run(300, AIM);
console.log(
  JSON.stringify(
    await p.evaluate(() => ({
      ph: NG.game.phase,
      left: NG.game.left | 0,
      pl: [...NG.game.players.values()].map(p => [p.name, p.k, p.d, p.a, p.score])
    }))
  )
);
await shot('end');
await b.close();
