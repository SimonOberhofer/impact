// node test/solo.mjs   a whole match with an aim bot at the controls -> /tmp/s_*.jpg
import { open, run, solo } from './_page.mjs';
const { b, p } = await open({ settings: { quality: 'medium', bots: 7 } });
await p.waitForTimeout(2500);
const shot = n => p.screenshot({ path: `/tmp/s_${n}.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
await shot('menu');
await solo(p);
await run(p, 1.2);
await shot('spawn');
// aimbot walk: face the nearest visible enemy and shoot
const AIM = `const G=NG.game,L=NG.local,me=G.me;if(!me.alive){NG.input.k.clear();NG.input.mb[0]=0;return}let b=null,bd=99;for(const p of G.players.values()){if(p===me||!p.alive)continue;const d=p.s.p.distanceTo(me.s.p);if(d<bd&&G.world.col.los(NG.R.camera.position,p.s.p.clone().add({x:0,y:1.3,z:0}))){bd=d;b=p}}NG.input.k.add('KeyW');if(b){const c=b.s.p.clone();c.y+=1.45;const o=NG.R.camera.position;L.yaw=Math.atan2(-(c.x-o.x),-(c.z-o.z));L.pitch=Math.atan2(c.y-o.y,Math.hypot(c.x-o.x,c.z-o.z));NG.input.mb[2]=bd>8?1:0;NG.input.mb[0]=1;if(i%8==0)NG.input.edge.add('M0');if(bd<5&&i%50==0)NG.input.edge.add('KeyV');if(i%240==0)NG.input.edge.add('KeyE');window.sawB=1}else{NG.input.mb[0]=0;NG.input.mb[2]=0;if(i%70==0)L.yaw+=.9}`;
let n = 0;
for (let k = 0; k < 14; k++) {
  const t0 = Date.now();
  await run(p, 2.5, AIM);
  if (k === 0) console.log('sim 2.5s took', Date.now() - t0, 'ms');
  if (k % 2 === 0) await shot('p' + n++);
}
await run(p, 40, AIM);
await shot('late');
console.log(
  JSON.stringify(
    await p.evaluate(() => ({
      ph: NG.game.phase,
      left: NG.game.left | 0,
      t: NG.local.sup,
      shots: NG.game.me.shots,
      hits: NG.game.me.hits,
      picks: NG.game.picks.size,
      pl: [...NG.game.players.values()].map(p => [p.name, p.k, p.d, p.a, p.score])
    }))
  )
);
for (let k = 0; k < 15; k++) await run(p, 20, AIM); // in one go it runs out of memory, nothing is let go without a picture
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
process.exit(p.errors.length ? 1 : 0);
