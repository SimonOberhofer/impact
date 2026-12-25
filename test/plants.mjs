// node test/plants.mjs [map id ...]   grass and leaves never pop in or out: from anywhere, the plants that are left out because of the distance would
// not have changed a single pixel. For every graphics quality
import { ok, open } from './_page.mjs';
const only = process.argv.slice(2),
  maps = only.length ? only : ['mill', 'overgrowth'];
const { b, p } = await open({ w: 480, h: 270 });
await p.evaluate(() => {
  window.__raf = false;
  NG.show(null);
  const { R, world } = NG,
    gl = R.gl.getContext(),
    shot = () => {
      R.render(0);
      const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
  R.vmVisible = false;
  /** from the edge of the map towards its middle; returns [pixels that differ at most, share of the plants that was drawn at least and at most] */
  window.walk = quality => {
    R.setQuality(quality);
    const [eye, to] = world.def.view.map(q => R.camera.position.clone().set(...q)),
      drawn = [];
    let off = 0;
    for (const t of [0, 0.3, 0.6]) {
      R.camera.position.copy(eye).lerp(to, t);
      R.camera.lookAt(to);
      R.camera.updateMatrixWorld();
      const some = shot(),
        { flora } = world,
        count = () => flora.plots.reduce((s, { mesh }) => s + mesh.visible * mesh.geometry.instanceCount, 0),
        n = count();
      flora.show = (...a) => {
        delete flora.show;
        flora.show(...a);
        for (const { mesh, m } of flora.plots) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          mesh.geometry.instanceCount = m;
        }
      };
      const all = shot();
      drawn.push(n / count());
      for (const { mesh } of flora.plots) mesh.frustumCulled = true;
      let bad = 0;
      for (let i = 0; i < all.length; i += 4)
        if (Math.abs(all[i] - some[i]) + Math.abs(all[i + 1] - some[i + 1]) + Math.abs(all[i + 2] - some[i + 2]) > 2) bad++;
      off = Math.max(off, bad);
    }
    return [off, Math.min(...drawn), Math.max(...drawn)];
  };
});
for (const id of maps) {
  await p.evaluate(id => NG.game.setMap(id), id);
  for (const q of ['high', 'medium', 'low']) {
    const [off, least, most] = await p.evaluate(q => walk(q), q);
    ok(!off && most < 1, `${id}, ${q}: ${Math.round(least * 100)} to ${Math.round(most * 100)} % of the plants are drawn, ${off} pixels miss one`);
  }
}
ok(!p.errors.length, 'no errors');
await b.close();
