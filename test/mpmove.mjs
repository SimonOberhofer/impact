// node test/mpmove.mjs   a guest sprints and slides sideways: what the host sees and what its killcam film keeps (servers as in mp.mjs)
import { ok } from './_page.mjs';
import { closeAll, enter, host, join } from './_room.mjs';
const [H, C] = await Promise.all([join('Host'), join('Guest')]);
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
// clicked by script, the tiny window hides part of the lobby
for (const s of ['[data-k=msel][data-v=depot]', '[data-k=bots][data-v="0"]', '#bStart']) await H.evaluate(s => document.querySelector(s).click(), s);
for (const p of [H, C]) {
  await p.waitForFunction(() => NG.game.phase === 'play' && !NG.game.wait && NG.game.me?.alive, null, { timeout: 30000 });
  await p.evaluate(() => void (document.getElementById('click').hidden = true));
}
const id = await C.evaluate(() => NG.game.myId);
await H.evaluate(id => {
  window.seen = { sprint: 0, slide: 0, legs: 0, lean: 0 };
  setInterval(() => {
    const p = NG.game.players.get(id),
      s = p.s,
      side = Math.abs(s.v.x * Math.cos(s.yaw) - s.v.z * Math.sin(s.yaw));
    if (s.sprint) seen.sprint = Math.max(seen.sprint, side);
    if (!s.sliding) return;
    seen.slide = Math.max(seen.slide, side);
    seen.legs = Math.max(seen.legs, Math.abs(p.av?.st.legs || 0));
  }, 15);
}, id);
// along the longest free line, looking across it
await C.evaluate(() => {
  const { local: L, input: I, world } = NG,
    at = L.mv.pos.clone().set(-12, 0, 11), // a long lane between the containers
    V = at.constructor;
  let best = [0, 0];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * 6.283,
      d = world.col.ray(at.clone().add(new V(0, 0.5, 0)), new V(-Math.sin(a), 0, -Math.cos(a)), 60)?.dist ?? 60;
    if (d > best[0]) best = [d, a];
  }
  L.mv.reset(at, 0);
  L.yaw = best[1] + Math.PI / 2;
  for (const k of ['KeyD', 'ShiftLeft']) I.k.add(k);
  setTimeout(() => (I.k.add('KeyC'), I.edge.add('KeyC')), 700);
});
await C.waitForFunction(() => NG.local.mv.sliding, null, { timeout: 5000 });
await H.waitForTimeout(1200);
const s = await H.evaluate(() => seen);
ok(s.sprint > 7.8, 'the host sees a sprint to the side: ' + s.sprint.toFixed(1));
ok(s.slide > 8, 'and a slide to the side: ' + s.slide.toFixed(1));
ok(s.legs > 1, 'feet first: hips turned by ' + s.legs.toFixed(2));
for (const p of [H, C]) ok(!p.errors.length, 'no errors ' + p.errors);
await closeAll();
