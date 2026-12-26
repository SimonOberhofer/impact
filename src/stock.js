// Everything that can turn up in a match, made ready behind the loading screen: models are built, shaders compiled and all of it is drawn once,
// so that it lies on the graphics card. Whatever is missing here is made in the middle of a fight, when somebody first pulls it out, and
// costs a visible hitch. `test/stalls.mjs` plays with everything there is and says what was forgotten.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { geos } from './avatar/body.js';
import { MAPS, RANGE } from './maps/index.js';
import { ORNAMENTS } from './podium.js';
import { isClear, themeOf } from './theme.js';
import { MAT } from './weapons/materials.js';
import { WEAPONS } from './weapons/data.js';
import { PROPS, prop } from './weapons/props.js';
import { V } from './util.js';

/** a lost graphics context would never answer: after so many milliseconds the first picture waits for the driver instead */
const PATIENCE = 15000;

export class Stock {
  constructor({ R, world, fx, vm, cam, game }) {
    Object.assign(this, { R, world, fx, vm, cam, game });
    this.pinned = new Set();
  }
  /** builds all models, one with every step */
  *build() {
    const { world, vm, game } = this,
      soldier = (this.soldier = new Avatar(world.scene, '#fff')),
      things = [];
    yield geos();
    for (const id in WEAPONS) {
      vm.model(id);
      soldier.setGun(id);
      soldier.through(true);
      yield;
    }
    for (const id of PROPS)
      for (const foe of [false, true]) {
        things.push(prop(id, foe));
        yield;
      }
    // a small piece of every material. They stay for good: three.js forgets a shader with the last material that wears it
    const chip = new THREE.BoxGeometry(0.01, 0.01, 0.01),
      piece = m => new THREE.Mesh(chip, m);
    this.shelf = new THREE.Group();
    this.shelf.add(...things, ...this.world.samples().map(piece), ...ORNAMENTS().map(piece), game.sampleZone());
    this.rack = new THREE.Group(); // what a hand holds has other lamps than the world, so it is another shader
    this.rack.add(...things.map(t => t.clone()), ...Object.values(MAT).map(piece));
  }
  /** Compiles all shaders. The driver works on all of them at once and beside this thread. Resolves with a function that draws everything once */
  async compile() {
    const { R, vm, fx, cam, soldier, shelf, rack } = this,
      at = V(0, -50, 0);
    R.scene.add(shelf);
    R.vmScene.add(rack);
    shelf.position.copy(at);
    soldier.g.position.copy(at);
    cam.position.set(20, 5, 10);
    cam.lookAt(0, 3, 0);
    fx.sparks(V(0, 4, 0), V(0, 1, 0), 3, [1, 1, 1]);
    fx.ball(V(0, 4, 0), 1, [1, 1, 1], 0.05);
    fx.update(0.001);
    // some slots of a map are glass on one and stone on another, which are two shaders
    const { mats } = this.world,
      both = Object.keys(mats).filter(m => [...MAPS, RANGE].some(def => isClear(themeOf(def), m))),
      was = both.map(m => mats[m].transparent),
      all = R.gl.extensions.has('KHR_parallel_shader_compile') ? 'compileAsync' : 'compile',
      jobs = [];
    for (const clear of [true, false]) {
      for (const m of both) mats[m].transparent = clear;
      jobs.push(R.gl[all](R.scene, cam));
    }
    both.forEach((m, i) => (mats[m].transparent = was[i]));
    jobs.push(R.gl[all](R.vmScene, R.vmCamera));
    await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, PATIENCE))]);
    return () => this.draw();
  }
  /** draws all of it once, wherever the camera looks */
  draw() {
    const { R, vm, soldier, shelf, rack } = this,
      guns = Object.keys(WEAPONS).map(id => vm.model(id).group),
      hidden = [],
      culled = [];
    for (const o of [soldier.g, shelf, rack, ...guns])
      o.traverse(k => {
        if (!k.visible) hidden.push(k);
        if (k.frustumCulled) culled.push(k);
        k.visible = true;
        k.frustumCulled = false;
      });
    // a stamp of a picture will do: what counts is that everything has been on the graphics card
    const stamp = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });
    this.world.shade.all = true; // the shadows too
    R.gl.setRenderTarget(stamp);
    R.gl.render(R.vmScene, R.vmCamera);
    // the soldier up close, from afar, and in pieces
    soldier.distance = () => {};
    for (const far of [false, true])
      for (const broken of [false, true]) {
        Object.assign(soldier, { far, broken });
        soldier.dress();
        R.gl.setRenderTarget(stamp);
        R.gl.render(R.scene, this.cam);
      }
    R.gl.setRenderTarget(null);
    stamp.dispose();
    for (const k of hidden) k.visible = false;
    for (const k of culled) k.frustumCulled = true;
    R.scene.remove(shelf, soldier.g);
    R.vmScene.remove(rack);
    this.pin();
  }
  /** three.js throws a shader away with the last thing that uses it, and has to compile it again for the next one */
  pin() {
    for (const p of this.R.gl.info.programs)
      if (!this.pinned.has(p)) {
        this.pinned.add(p);
        p.usedTimes++;
      }
  }
}
