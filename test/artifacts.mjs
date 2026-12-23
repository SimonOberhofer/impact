// node test/artifacts.mjs [frames]   looks for broken pixels (NaN, infinity, half-float overflow) in the HDR picture before bloom can smear them
import { chromium } from 'playwright';
const N = +process.argv[2] || 60;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
await p.addInitScript(() => {
  const o = requestAnimationFrame.bind(window);
  window.__raf = true;
  window.requestAnimationFrame = f => o(t => window.__raf && f(t));
});
await p.goto('file://' + process.cwd() + '/dist/dev.html');
await p.waitForFunction('window.READY', null, { timeout: 60000 });
const r = await p.evaluate(N => {
  document.getElementById('bSolo').click();
  window.__raf = false;
  NG.show(null);
  const { game: G, local: L, R, THREE: T } = NG,
    gl = R.gl,
    out = { bad: [], max: 0, frames: 0 };
  const probe = (R.probe = (rt, tag) => {
    const w = rt.width,
      h = rt.height,
      a = new Uint16Array(w * h * 4);
    gl.readRenderTargetPixels(rt, 0, 0, w, h, a);
    let n = 0,
      m = 0;
    for (let i = 0; i < a.length; i++)
      if (i % 4 !== 3) {
        const e = a[i] & 0x7fff;
        if (e >= 0x7c00) n++;
        else if (e > m) m = e;
      }
    const f = Math.pow(2, (m >> 10) - 15) * (1 + (m & 1023) / 1024);
    out.max = Math.max(out.max, f);
    if (n) out.bad.push([tag, n]);
  });
  const step = n => {
    for (let i = 0; i < n; i++) {
      NG.world.update(1 / 60);
      NG.step(1 / 60, true);
      NG.fx.update(1 / 60);
    }
  };
  step(30);
  const ids = Object.keys(NG.WEAPONS || {}).length
    ? Object.keys(NG.WEAPONS)
    : ['m4', 'mp5', 'ak', 'm16', 'python', 'r870', 'awm', 'm79', 'fusion', 'beam', 'rpg'];
  const sun = NG.world.sun;
  for (let f = 0; f < N; f++) {
    const me = G.me;
    if (me?.alive) {
      const id = ids[f % ids.length];
      L.inv[id] ||= { mag: 4, res: 9 };
      L.id = id;
      NG.vm.set(id, true);
      // look around, mostly near the sun and its mirror directions, shoot into close walls
      const sy = Math.atan2(-sun.x, -sun.z);
      L.yaw = sy + ((f % 4) * Math.PI) / 2 + (Math.random() - 0.5) * 1.4;
      L.pitch = (Math.random() - 0.5) * 1.6;
      if (f % 3 === 0) {
        L.next = 0;
        L.it.mag = 4;
        NG.input.edge.add('M0');
      }
      if (f % 7 === 0) NG.fx.explosion(L.cam.position.clone().add({ x: 1, y: -1, z: 1 }), 6);
      if (f % 5 === 0) NG.vm.play('inspect');
    }
    step(1 + (f % 6));
    R.vmVisible = true;
    R.render(1 / 60);
    probe(R.comp.readBuffer, 'frame ' + f + ' ' + L.id);
    out.frames++;
  }
  return out;
}, N);
console.log(JSON.stringify({ frames: r.frames, brightest: Math.round(r.max), broken: r.bad.length, sample: r.bad.slice(0, 12) }));
await b.close();
process.exit(r.bad.length ? 1 : 0);
