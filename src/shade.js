// The shadows of the sun. The map never moves, so its own shadow is drawn once and kept. Every frame only puts it back where somebody or
// something was in the frame before, and draws them anew on top: the same picture to the pixel, without the whole map in it every time.
// Whoever is out of view together with the whole length of their shadow is left out, which most people on a map are.
import * as THREE from 'three';

/** pixels to spare around whatever moves */
const EDGE = 2,
  ball = new THREE.Sphere(),
  /** metres around the eye in which everything counts as in view */
  NEAR = 2,
  /** metres after which a shadow leaves the space the sun looks at */
  LONGEST = 150,
  view = new THREE.Frustum(),
  m4 = new THREE.Matrix4(),
  eye = new THREE.Vector3(),
  ray = new THREE.Vector3(),
  end = new THREE.Vector3();

export class Shade {
  /** gl: the renderer, sun: the only light that throws shadows */
  constructor(gl, sun) {
    Object.assign(this, { gl, sun, still: null, kept: null, marks: [], low: 0 });
    this.all = false; // another camera looks at the same shadows in this frame
    const all = gl.shadowMap,
      { render } = all;
    all.render = (lights, scene, camera) => {
      const draw = what => render.call(all, lights, what, camera);
      if (!lights.includes(this.sun) || !(all.autoUpdate || all.needsUpdate)) return draw(scene);
      if (this.still) this.keep(draw);
      const { clear } = gl,
        old = this.marks;
      this.look(camera);
      const { marks, away } = this.moving(scene);
      this.marks = marks;
      for (const o of away) o.visible = false;
      // the renderer would wipe everything first
      gl.clear = () => old.forEach(m => this.copy(this.kept, this.sun.shadow.map, m));
      try {
        draw(scene);
      } finally {
        gl.clear = clear;
        for (const o of away) o.visible = true;
      }
    };
  }
  /** another map: this is all of it that never moves, and how deep it goes */
  set(group, low) {
    this.still = this.map = group;
    this.low = low;
  }
  look(camera) {
    view.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    eye.setFromMatrixPosition(camera.matrixWorld);
    ray.copy(this.sun.position).sub(this.sun.target.position).normalize().negate();
  }
  /** whether a ball in the world, or its shadow on the way down to the lowest ground, can be in the picture */
  seen({ center: c, radius: r }) {
    if (this.all) return true;
    const long = Math.min(LONGEST, Math.max(0, c.y + r - this.low) / Math.max(-ray.y, 0.02));
    end.copy(c).addScaledVector(ray, long);
    const k = Math.min(long, Math.max(0, ray.dot(eye) - ray.dot(c)));
    if (Math.hypot(c.x + ray.x * k - eye.x, c.y + ray.y * k - eye.y, c.z + ray.z * k - eye.z) < r + NEAR) return true;
    return view.planes.every(p => p.distanceToPoint(c) > -r || p.distanceToPoint(end) > -r);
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
  /** where the shadow of everything lies that is not part of the map, one place for each thing in the scene, and what of it nobody can see */
  moving(scene) {
    const { matrix, camera, map } = this.sun.shadow,
      [sx, sy] = [0, 5].map(i => camera.projectionMatrix.elements[i] / 2),
      marks = [],
      away = [];
    for (const o of scene.children) {
      if (o === this.map || !o.visible) continue;
      const m = [Infinity, Infinity, -Infinity, -Infinity];
      let seen = false;
      o.traverseVisible(k => {
        if (!k.isMesh || !k.castShadow) return;
        if (!k.boundingSphere && !k.geometry.boundingSphere) k.geometry.computeBoundingSphere();
        const { center: c, radius: r } = ball.copy(k.boundingSphere || k.geometry.boundingSphere).applyMatrix4(k.matrixWorld);
        seen ||= this.seen(ball);
        c.applyMatrix4(matrix);
        m[0] = Math.min(m[0], c.x - r * sx);
        m[1] = Math.min(m[1], c.y - r * sy);
        m[2] = Math.max(m[2], c.x + r * sx);
        m[3] = Math.max(m[3], c.y + r * sy);
      });
      if (m[0] === Infinity) continue;
      if (!seen) {
        away.push(o);
        continue;
      }
      const [x0, y0, x1, y1] = m.map((v, i) => {
        const size = i % 2 ? map.height : map.width;
        return Math.min(size, Math.max(0, i < 2 ? Math.floor(v * size) - EDGE : Math.ceil(v * size) + EDGE));
      });
      if (x1 > x0 && y1 > y0) marks.push([x0, y0, x1, y1]);
    }
    return { marks, away };
  }
}
