// node test/marks.mjs [out.jpg]   every ground gets its own bullet hole, blasts leave burn marks that never hang over an edge, near ones are felt and dull the ears; out.jpg: a sheet of it
import { open, ok, run } from './_page.mjs';
const out = process.argv[2];
const { b, p } = await open({ w: 640, h: 360, settings: { pri: 'm4', spe: 'awm', quality: out ? 'high' : 'low' } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bRange').click();
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await run(p, 1.2, '', false);
const r = await p.evaluate(draw => {
  const { game: G, local: L, fx } = NG,
    D = fx.decals,
    V = (x, y, z) => L.mv.pos.clone().set(x, y, z),
    shots = [],
    out = { holes: {}, booms: {} },
    step = n => {
      for (let i = 0; i < n; i++) (NG.world.update(1 / 60), NG.step(1 / 60, true), NG.fx.update(1 / 60));
    },
    pic = name => {
      if (!draw) return;
      NG.R.vmVisible = false;
      NG.R.render(1 / 60);
      shots.push([name, NG.R.gl.domElement.toDataURL('image/jpeg', 0.9)]);
    },
    stand = (x, z, yaw, pitch) => {
      L.mv.reset(V(x, 0.05, z), yaw);
      L.yaw = yaw;
      L.pitch = pitch;
      step(2);
      L.shake = L.quake = L.deaf = 0;
    };
  for (const q of G.players.values()) if (q.bot) q.brain.update = () => {};
  G.me.safe = 1e9;
  // the wall of materials, a few shots on each
  const eye = z => V(11, 1.4, z);
  for (const z of [15.5, 18, 20.5, 23, 25.5]) {
    fx.clear();
    stand(11.2, z, -Math.PI / 2, 0);
    for (let i = 0; i < 7; i++) {
      const o = eye(z).add(V(0, 0.25 * Math.sin(i * 2.4), 0.45 * Math.cos(i * 2.4))),
        h = G.world.col.ray(o, V(1, 0, 0), 5);
      if (h) fx.impact(h.point, h.normal, h.mat, 1);
    }
    const kind = Math.floor(D.data.getW(0));
    step(3);
    pic('shots on ' + kind);
    step(100);
    pic('holes');
    out.holes[z] = [D.holes.count, kind];
  }
  // blasts, one in the open, one beside the edge of a block
  for (const ty of ['g', 'n', 'r', 'a', 's']) {
    fx.clear();
    stand(-6, 33, 0, -0.12);
    G.boomFx(V(-6, 0.15, 24), ty, 0);
    out.booms[ty] = { quake: L.quake, deaf: L.deaf };
    step(6);
    pic(ty);
    step(ty === 'g' ? 16 : 40);
    pic(ty + ' later');
    if (ty === 'g' || ty === 's') {
      step(260);
      pic(ty + ' mark');
      out.booms[ty].still = L.quake + L.deaf;
      out.booms[ty].chunks = fx.litter.kinds.chunk.L.filter(c => c.on && c.p.y < -0.05 && c.p.y > 0.2).length;
    }
  }
  fx.clear();
  stand(-6, 27, 0, 0);
  G.boomFx(V(-5, 0.2, 26), 'g', 0);
  out.near = [L.quake, L.deaf];
  fx.clear();
  // every square of a patch has ground below its middle
  const spots = [];
  for (const c of G.world.map.spawns || []) spots.push(c);
  let hang = 0,
    squares = 0;
  for (let i = 0; i < 40; i++) {
    const o = V((i % 5) * 5 - 10, 6, 30 - Math.floor(i / 5) * 8),
      h = G.world.col.ray(o, V(0, -1, 0), 9);
    if (!h || h.normal.y < 0.7) continue;
    fx.clear();
    D.burn(h.point, h.normal, 1.6, 'scorch');
    const I = D.patch.index.array,
      P = D.patch.attributes.position;
    for (let k = 0; k < 7 * 7 * 6; k += 3) {
      if (I[k] === I[k + 1]) continue;
      squares++;
      const m = V(0, 0, 0);
      for (const j of [0, 1, 2]) m.add(V(P.getX(I[k + j]), P.getY(I[k + j]), P.getZ(I[k + j])));
      m.multiplyScalar(1 / 3);
      const g = G.world.col.ray(m.clone().addScaledVector(h.normal, 0.2), h.normal.clone().negate(), 0.5);
      if (!g || Math.abs(g.dist - 0.2) > 0.12) hang++;
    }
  }
  out.hang = [hang, squares];
  const t0 = performance.now();
  for (let i = 0; i < 40; i++) D.burn(V(-6, 0, 20), V(0, 1, 0), 2, 'scorch');
  out.ms = (performance.now() - t0) / 40;
  return { ...out, shots };
}, !!out);
const kinds = Object.values(r.holes);
ok(kinds.every(h => h[0] === 7) && new Set(kinds.map(h => h[1])).size === 5, `five grounds, five kinds of holes: ${JSON.stringify(kinds)}`);
ok(r.hang[1] > 400 && r.hang[0] < r.hang[1] * 0.01, `burn marks lie on the ground: ${r.hang[0]} of ${r.hang[1]} pieces do not`);
ok(r.ms < 2, `a burn mark takes ${r.ms.toFixed(2)} ms`);
ok(
  r.near[1] > 0.6 && r.booms.g.deaf < 0.1 && r.near[0] > r.booms.g.quake,
  `a grenade beside you: quake ${r.near[0].toFixed(2)}, ears ${r.near[1].toFixed(2)}; nine metres away ${r.booms.g.quake.toFixed(2)}, ${r.booms.g.deaf.toFixed(2)}`
);
ok(r.booms.g.still === 0, 'and then it is quiet again');
if (out) {
  await p.setViewportSize({ width: 1600, height: 1380 });
  await p.evaluate(shots => {
    const sheet = document.body.appendChild(document.createElement('div'));
    sheet.style = 'position:fixed;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:228px;background:#111;z-index:999';
    sheet.innerHTML = shots
      .map(
        ([n, s]) =>
          `<div style="position:relative"><img src="${s}" style="width:100%;display:block"><b style="position:absolute;left:6px;top:4px;color:#fff;font:15px sans-serif">${n}</b></div>`
      )
      .join('');
  }, r.shots);
  await p.screenshot({ path: out, type: 'jpeg', quality: 86 });
}
await b.close();
if (p.errors.length) process.exitCode = 1;
