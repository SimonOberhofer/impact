// The shadows of the sun. The map never moves, so its own shadow is drawn once and kept. Every frame only puts it back where somebody or
// something was in the frame before, and draws them anew on top: the same picture to the pixel, without the whole map in it every time.
import * as THREE from 'three';

/** pixels to spare around whatever moves */
const EDGE = 2,
  ball = new THREE.Sphere();

export class Shade {
  /** gl: the renderer, sun: the only light that throws shadows */
  constructor(gl, sun) {
    Object.assign(this, { gl, sun, still: null, kept: null, marks: [] });
    const all = gl.shadowMap,
      { render } = all;
    all.render = (lights, scene, camera) => {
      const draw = what => render.call(all, lights, what, camera);
      if (!lights.includes(this.sun) || !(all.autoUpdate || all.needsUpdate)) return draw(scene);
      if (this.still) this.keep(draw);
      const { clear } = gl,
        old = this.marks;
      this.marks = this.moving(scene);
      // the renderer would wipe everything first
      gl.clear = () => old.forEach(m => this.copy(this.kept, this.sun.shadow.map, m));
      try {
        draw(scene);
      } finally {
        gl.clear = clear;
      }
    };
  }
  /** another map: this is all of it that never moves */
  set(group) {
    this.still = this.map = group;
  }
  keep(draw) {
    const { gl, sun, still } = this,
      was = gl.getRenderTarget();
    draw(still);
    const { map } = sun.shadow,
      { width, height } = map;
    this.kept ||= new THREE.WebGLRenderTarget(width, height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    gl.setRenderTarget(this.kept);
    this.copy(map, this.kept, [0, 0, width, height]);
    gl.setRenderTarget(was);
    for (const m of still.children) m.castShadow = false; // it has done so for good
    this.still = null;
    this.marks = [];
  }
  /** from one picture to the other, which has to be the current target, with the depth. at: left, bottom, right and top */
  copy(from, to, at) {
    const { gl } = this,
      c = gl.getContext(),
      frame = t => gl.properties.get(t).__webglFramebuffer;
    c.bindFramebuffer(c.READ_FRAMEBUFFER, frame(from));
    c.blitFramebuffer(...at, ...at, c.COLOR_BUFFER_BIT | c.DEPTH_BUFFER_BIT, c.NEAREST);
    c.bindFramebuffer(c.READ_FRAMEBUFFER, frame(to)); // three.js expects both to be the same
  }
  /** where the shadow of everything lies that is not part of the map, one place for each thing in the scene */
  moving(scene) {
    const { matrix, camera, map } = this.sun.shadow,
      [sx, sy] = [0, 5].map(i => camera.projectionMatrix.elements[i] / 2),
      marks = [];
    for (const o of scene.children) {
      if (o === this.map || !o.visible) continue;
      const m = [Infinity, Infinity, -Infinity, -Infinity];
      o.traverseVisible(k => {
        if (!k.isMesh || !k.castShadow) return;
        if (!k.boundingSphere && !k.geometry.boundingSphere) k.geometry.computeBoundingSphere();
        const { center: c, radius: r } = ball.copy(k.boundingSphere || k.geometry.boundingSphere).applyMatrix4(k.matrixWorld);
        c.applyMatrix4(matrix);
        m[0] = Math.min(m[0], c.x - r * sx);
        m[1] = Math.min(m[1], c.y - r * sy);
        m[2] = Math.max(m[2], c.x + r * sx);
        m[3] = Math.max(m[3], c.y + r * sy);
      });
      const [x0, y0, x1, y1] = m.map((v, i) => {
        const size = i % 2 ? map.height : map.width;
        return Math.min(size, Math.max(0, i < 2 ? Math.floor(v * size) - EDGE : Math.ceil(v * size) + EDGE));
      });
      if (x1 > x0 && y1 > y0) marks.push([x0, y0, x1, y1]);
    }
    return marks;
  }
}
