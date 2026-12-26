// node test/shade.mjs [map,map]   leaving out the shadows nobody can see changes no pixel: every picture is compared with one where all of them are drawn
import { open, ok, solo, run } from './_page.mjs';
const maps = (process.argv[2] || 'depot,highvale,skyline').split(',');
for (const map of maps) {
  const { b, p } = await open({ w: 480, h: 270, settings: { quality: 'low', bots: 11, map } });
  await solo(p);
  await run(p, 4, '', false);
  const r = await p.evaluate(() => {
    const { R, game, world } = NG,
      { shade } = world,
      gl = R.gl.getContext(),
      cam = R.camera,
      [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight],
      shot = () => {
        R.render(0);
        const px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return px;
      },
      { seen, moving } = shade,
      out = { pics: 0, left: 0, of: 0, wrong: 0, worst: 0 };
    shade.moving = s => {
      const m = moving.call(shade, s);
      if (shade.seen === seen) ((out.left += m.away.length), (out.of += m.away.length + m.marks.length));
      return m;
    };
    R.vmVisible = false;
    for (let i = 0; i < 26; i++) {
      // from the eyes of everybody in turn, some of them looking down at where shadows fall, some from high above
      const q = game.roster[i % game.roster.length],
        up = i % 5 === 4;
      cam.position.copy(q.s.p);
      cam.position.y += up ? 14 : 1.6;
      cam.rotation.set(up ? -0.8 : [-0.1, -0.5, 0.2][i % 3], i * 1.9, 0, 'YXZ');
      cam.updateMatrixWorld();
      shade.seen = seen;
      R.render(0); // the simple version of a soldier takes over in the picture after
      const a = shot();
      shade.seen = () => true;
      const z = shot();
      let n = 0;
      for (let k = 0; k < a.length; k++)
        if (a[k] !== z[k]) {
          n++;
          out.worst = Math.max(out.worst, Math.abs(a[k] - z[k]));
        }
      out.pics++;
      if (n) out.wrong++;
    }
    return out;
  });
  ok(!r.wrong, `${map}: ${r.pics} pictures, ${r.wrong} of them differ, by ${r.worst} at most`);
  ok(r.left > r.of * 0.3, `  ${r.left} of ${r.of} shadows left out`);
  await b.close();
}
