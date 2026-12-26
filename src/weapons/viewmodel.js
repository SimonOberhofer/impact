// The first-person weapon: keyframed clips on top of layered springs.
import * as THREE from 'three';
import { weaponModel } from './models.js';
import { forHands } from './materials.js';
import { addReticle } from './reticles.js';
import { POSES, aimArm, anchors, buildHand, poseHand, trackFingers, trackHand, wristAt } from './hands.js';
import { CARRY, carry, putIn, tapping } from './carry.js';
import { WEAPONS, FLASHCOL, HEAVY, readyIn } from './data.js';
import { FEEL, FLASH, flames } from './feel.js';
import { caseMat, caseShape } from '../litter.js';
import { POCKET, PUT, REACH, WORN, clipOf, clipTime, gripAt, heldAt, inHand, kindle, litAt, reached, thumbAt, touches, track, Z } from './clips.js';
import { cues } from './cues.js';
import { paint } from './screens.js';
import { prop } from './props.js';
import { elbowOf, hingeOf, jointOf, relax, swing } from '../rig.js';
import { FORE, UPPER } from '../avatar/skeleton.js';
import { V, clamp, lerp, damp, smooth, Spring3, rnd } from '../util.js';
import { Blend, Follow, sway } from '../motion.js';

const D = Math.PI / 180,
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  CASES = 18,
  /** where the muzzle is in the picture of a flash from the side */
  MOUTH = 0.2,
  /** seconds until it hangs down on the run; up again it takes readyIn() */
  LOWER = 0.24,
  /** how the weapon is carried on the run, as an offset like in the clips; `one` hand is enough for a revolver */
  RUN = {
    std: { at: [-0.012, -0.05, 0.03, 13, 40, 12] },
    awm: { at: [-0.05, -0.08, 0.02, 12, 38, 8] },
    rpg: { at: [0.0, -0.075, 0.05, 22, 24, -6] },
    python: { at: [0.0, -0.05, 0.05, 28, 14, 10], one: true },
    knife: { at: [0.0, -0.02, 0.05, 0, 12, 14], one: true }
  },
  /** which of the six numbers of a track are degrees */
  TURNS = [0, 0, 0, 1, 1, 1],
  /** both shoulders below the eyes, and the chest the arms stay out of */
  SHOULDERS = { [-1]: V(-0.2, -0.21, 0.06), 1: V(0.2, -0.21, 0.06) },
  CHEST = { p: V(0, -0.52, 0.1), q: new THREE.Quaternion() };
/** a soft light, wide in one direction */
function glow(x, X, r, wide, a) {
  x.save();
  x.translate(X, 0);
  x.scale(wide, 1);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.35, `rgba(255,240,212,${a * 0.75})`);
  g.addColorStop(0.65, `rgba(255,198,130,${a * 0.28})`);
  g.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = g;
  x.fillRect(-r, -r, 2 * r, 2 * r);
  x.restore();
}
/** a flame from the middle outwards that is thickest a third of the way along */
function flame(x, angle, len, wide) {
  x.save();
  x.rotate(angle);
  const g = x.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, 'rgba(255,255,255,.95)');
  g.addColorStop(0.35, 'rgba(255,232,190,.8)');
  g.addColorStop(1, 'rgba(255,160,80,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(0, -wide * 0.4);
  x.quadraticCurveTo(len * 0.3, -wide, len, 0);
  x.quadraticCurveTo(len * 0.3, wide, 0, wide * 0.4);
  x.fill();
  x.restore();
}
const flashes = {};
/** the two pictures of a muzzle flash: looking along the barrel, and from the side with the muzzle at the left */
function flashOf(name) {
  if (flashes[name]) return flashes[name];
  const f = FLASH[name],
    paint = (X, draw) => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      x.translate(X, 64);
      x.globalCompositeOperation = 'lighter';
      draw(x);
      return new THREE.CanvasTexture(c);
    };
  return (flashes[name] = {
    front: paint(64, x => {
      flames(f).forEach((a, i) => flame(x, -a, 62 * f.out * (i % 2 ? 0.72 : 1), 62 * f.thin * 0.5));
      glow(x, 0, 62 * f.core, 1, 1);
    }),
    side: paint(MOUTH * 128, x => {
      const L = 128 * (1 - MOUTH);
      flame(x, 0, L * f.tongue, 62 * f.fat);
      flame(x, 0.16, L * f.tongue * 0.7, 40 * f.fat);
      flame(x, -0.2, L * f.tongue * 0.6, 40 * f.fat);
      glow(x, 6, Math.min(50, 80 * f.fat), 0.9, 0.9);
      glow(x, L * f.tongue * 0.4, 62 * f.fat, 1.4, 0.35);
    })
  });
}

export class ViewModel {
  constructor(R, sound) {
    this.R = R;
    this.sound = sound;
    this.root = new THREE.Group();
    this.gun = new THREE.Group();
    this.root.add(this.gun);
    this.loose = new THREE.Group(); // cases and magazines on their way down, no longer part of the hands
    R.vmScene.add(this.root, this.loose);
    this.models = {};
    this.hr = buildHand(false);
    this.hl = buildHand(true);
    this.root.add(forHands(this.hr), forHands(this.hl));
    this.fingers = { hr: [...POSES.grip], hl: [...POSES.grip], squeeze: 0 };
    this.lights();
    this.muzzleFlash();
    this.held = {};
    this.kit = null; // { t1, t2 }: the grenades of whoever these hands belong to
    for (const id in CARRY) this.root.add((this.held[id] = forHands(prop(id))));
    this.vest = forHands(prop('vest')); // what a plate goes into, only there while one does
    this.vest.visible = false;
    this.root.add(this.vest);
    this.glare = new THREE.PointLight(0xffa060, 0, 1.6, 1.5); // a charge, a flare or a screen lights up the hand
    this.root.add(this.glare);
    this.sPos = new Spring3(5.2, 0.42); // recoil position, recoil rotation, look sway, movement
    this.sRot = new Spring3(4.6, 0.38);
    this.sway = new Spring3(3.2, 0.5);
    this.mv = new Spring3(2.8, 0.48);
    // the clips say where weapon and hands go, these give them their weight, see motion.js
    this.heft = new Follow(6);
    this.lift = new Follow(6, 5, 0.62); // what the free hand holds
    this.chest = new Follow(6, 6, 0.62); // the vest
    this.lifted = false;
    this.pull = null; // where the free hand works on the weapon
    this.wrist = new Follow(3, 3.4, 0.5); // it trails behind the way it is moved
    this.recoil = new Follow(3, 4, 0.6); // the weapon answers to the free hand
    this.rise = new Follow(3); // on its way to the eye: where it is, how it is turned, how near
    this.goL = new Blend();
    this.goR = new Blend();
    this.apart = 0; // how far the free hand is away from the weapon
    this.bent = { [-1]: { elbow: null, ease: new THREE.Quaternion() }, 1: { elbow: null, ease: new THREE.Quaternion() } }; // see freeArm()
    this.stash = null; // what it still has to put away, because something else came up
    this.shown = '';
    this.phase = this.sprint = this.slide = this.bobA = this.pump = this.freeze = 0;
    // the weapon that is being put away while the next one is on its way up
    this.old = new THREE.Group();
    this.root.add(this.old);
    this.main = null;
    this.fireC = null;
    this.t = this.heat = this.fumes = this.over = this.flashT = this.flP = 0;
    this.onEvent = () => {};
    const brass = caseMat();
    this.cases = Array.from({ length: CASES }, () => {
      const m = new THREE.Mesh(caseShape('rifle'), brass);
      m.visible = false;
      this.loose.add(m);
      return { m, v: V(), w: V(), t: 9 };
    });
    this.onScreen = (name, t, touch) => paint(name, t, { touch }); // (name, seconds since the call, what the thumb has touched) for every frame with a screen in the hand
    this.onCase = () => {}; // a case leaves the picture and falls on into the world
    this.ci = 0;
    this.drops = {};
    this.set('m4', true);
  }
  lights() {
    const S = this.R.vmScene;
    this.sun = new THREE.DirectionalLight(0xffffff, 7);
    this.fl = new THREE.PointLight(0xffc890, 0, 2, 1.5);
    this.key = new THREE.DirectionalLight(0xdfe6f0, 1.7);
    this.key.position.set(-0.5, 0.8, 0.7);
    this.root.add(this.key, this.key.target);
    S.environment = this.R.scene.environment;
    S.add(this.sun, this.sun.target, this.fl);
    this.sunK = 1;
  }
  muzzleFlash() {
    this.flash = new THREE.Group();
    const mat = () =>
        new THREE.MeshBasicMaterial({
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          forceSinglePass: true
        }),
      g = new THREE.PlaneGeometry(1, 1);
    this.fm = mat();
    this.fs = mat();
    // f1 and the flame at the gap of a revolver are seen along the barrel, the crossed f2 and f3 from the side
    [this.f1, this.f2, this.f3, this.f4] = [this.fm, this.fs, this.fs, this.fm].map(m => new THREE.Mesh(g, m));
    this.f2.rotation.y = Math.PI / 2;
    this.f3.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    this.flash.add(this.f1, this.f2, this.f3, this.f4);
    this.flash.visible = false;
    this.gun.add(this.flash);
  }
  model(id) {
    if (this.models[id]) return this.models[id];
    const m = (this.models[id] = weaponModel(id, true));
    m.a = anchors(m, id);
    if (m.dot) addReticle(m);
    m.group.visible = false;
    this.gun.add(forHands(m.group));
    return m;
  }
  /** pace: of taking it up, less than 1 is faster */
  set(id, quiet, pace = 1) {
    this.stowed();
    // the same one again, as at the start of a round: there is nothing to put away, and the one in hand must not be hidden with it
    if (this.m && !quiet && this.root.visible && this.m !== this.model(id)) {
      this.old.position.copy(this.gun.position);
      this.old.quaternion.copy(this.gun.quaternion);
      this.old.add(this.m.group);
      this.out = { m: this.m, t: 0, dur: WEAPONS[id].equip * 0.26 * pace, p: this.gun.position.clone(), q: this.gun.quaternion.clone() };
    } else if (this.m) this.m.group.visible = false;
    this.id = id;
    this.m = this.model(id);
    this.w = WEAPONS[id];
    this.m.group.visible = true;
    this.flash.position.copy(this.m.muzzle);
    this.feel = FEEL[id];
    this.sPos.tune(...this.feel.push);
    this.sRot.tune(...this.feel.flip);
    // the same numbers as its recoil: what swings slowly there is also slow to be moved about
    this.heft.tune(2.7 + 0.42 * this.feel.push[0], 0.58);
    this.rise.tune(5 + 0.7 * this.feel.push[0], 0.85);
    if (this.feel.flash) {
      const { front, side } = flashOf(this.feel.flash);
      this.fm.map = front;
      this.fs.map = side;
    }
    this.fireC = this.main = null;
    this.fumes = 0;
    Object.assign(this.bent[1], { elbow: null }).ease.identity();
    this.drumA = this.drumT = 0;
    this.rest();
    if (quiet) {
      this.stash = null;
      this.rise.set([this.ads, this.ads, this.ads].map(v => smooth(v || 0)));
      this.heft.set(Z);
      this.goL.reset();
      this.goR.reset();
      return;
    }
    this.play('draw', pace);
    this.heft.set(this.main.c.gun[0].slice(1, 7)); // it comes from below, not from where the old one was
  }
  /** the old weapon is out of sight */
  stowed() {
    if (!this.out) return;
    this.cut();
    this.goR.cut(45, 1200); // below the picture and in a hurry: the next one must not come up without a hand on it
    this.out.m.group.visible = false;
    this.gun.add(this.out.m.group);
    this.out = null;
  }
  /** the old weapon goes down to the side, both hands still on it */
  putAway(dt) {
    const o = this.out;
    if (!o) return;
    const k = Math.min(1, (o.t += dt) / o.dur),
      u = k * k;
    if (k >= 1) return this.stowed();
    this.old.position.copy(o.p).add(V(0.05 * u, -0.3 * u, 0.06 * u));
    this.old.quaternion.copy(o.q).multiply(new THREE.Quaternion().setFromEuler(E.set(-30 * u * D, 26 * u * D, 22 * u * D)));
    this.old.updateMatrix();
  }
  rest() {
    for (const [n, p] of Object.entries(this.m.parts)) {
      p.position.copy(p.userData.rest);
      p.rotation.set(0, 0, 0);
      p.visible = n !== 'loader' && n !== 'shell';
    }
  }
  /** pace: less than 1 is faster */
  play(name, pace = 1, then) {
    const c = clipOf(this.id, name);
    const on = this.main?.c.next === name; // the second half of what it is doing, with the same thing in the hand
    if (!on) this.putBy();
    this.cut(c.fist ? 34 : 24);
    if (c.hold && !on) this.goL.cut(32, 480); // a quick grab, so that it is below the picture before the clip lifts what it got
    this.main = { ...this.start(c, clipTime(this.id, name) * pace), name, pace, then, on };
  }
  /** something else comes up while the free hand holds a thing: it goes back where it came from, and does not vanish */
  putBy() {
    if (this.shown && !this.stash) this.stash = { id: this.shown, t: 0 };
  }
  /** a clip from its beginning, with everything that is heard and done in it */
  start(c, dur) {
    const thrown = c.hold && inHand(heldAt(c.hold, 0), this.kit);
    return { c, dur, t: 0, ei: 0, ev: cues(c, dur, name => this.sound.lead(this.id, name), thrown) };
  }
  /** the knife lands: the blade stops dead for a moment and the shock runs through the arms */
  impact() {
    this.freeze = 0.05;
    this.sPos.kick(rnd(-0.3, 0.3), 0.3, 1.6);
    this.sRot.kick(50, rnd(-30, 30), 60);
  }
  stop() {
    if (!this.main) return;
    this.putBy();
    this.cut();
    this.main = null;
  }
  /** from the next picture on everything goes by something else: it starts from where it is and how it moves now */
  cut(rate) {
    this.heft.cut(TURNS);
    this.chest.cut(TURNS);
    this.lifted = false;
    this.goL.cut(rate);
    this.goR.cut(rate);
  }
  /** how bright white smoke looks where the weapon is held: about 1 in the sun, less than half of it in the shade */
  get lit() {
    return 0.42 + 0.63 * this.sunK;
  }
  get busy() {
    return this.main?.name;
  }
  /** has the running clip already gone past this event? */
  passed(kind) {
    const r = this.main;
    return !!r?.ev.some((e, i) => i < r.ei && e[1] === kind);
  }
  /** a clip that waits at its end for what comes next: the grenade is ready to be thrown */
  get waiting() {
    return !!this.main?.c.stay && this.main.t >= this.main.dur;
  }
  fire() {
    const w = this.w,
      k = w.vm,
      a = 1 - 0.45 * this.ads,
      col = FLASHCOL[w.tracer],
      big = w.flash;
    this.sPos.kick(rnd(-1, 1) * k.z * 3, k.y * 26 * a, k.z * 33 * (1 - 0.25 * this.ads));
    this.sRot.kick(k.up * 27 * a, rnd(-1, 1) * k.up * 5 * a, rnd(-1, 1) * k.roll * 26 * a);
    const c = clipOf(this.id, 'fire');
    if (c) this.fireC = this.start(c, c.dur);
    if (w.drum) this.drumT += 60;
    const shape = FLASH[this.feel.flash];
    this.fm.color.setRGB(...col);
    this.fs.color.setRGB(...col);
    this.flashT = shape.last;
    this.flashS = big * rnd(0.82, 1.18);
    this.f1.rotation.z = Array.isArray(shape.rays) ? rnd(-0.12, 0.12) : rnd(6.28);
    this.f1.scale.setScalar(Math.random() < 0.5 ? -1 : 1); // no two in a row look alike
    this.fl.color.setRGB(col[0] / 4, col[1] / 4, col[2] / 4);
    this.flP = 5 * big;
    this.heat = Math.min(1.6, this.heat + 0.12 * big);
    this.fumes = Math.min(1.6, this.fumes + 0.13 * big * Math.max(1, 260 / w.rpm)); // what is left in the barrel, slow weapons burn more of it at once
    if (this.feel.case?.[2]) this.eject();
  }
  /** throws spent cases out of the port, or all of them out of the back of a cylinder or barrel */
  eject(n = 1, back) {
    this.gun.updateMatrixWorld();
    const [kind, size] = this.feel.case;
    for (let i = 0; i < n; i++) {
      const c = this.cases[this.ci++ % CASES];
      c.t = 0;
      c.m.visible = true;
      c.m.position.copy(this.m.eject).applyMatrix4(this.gun.matrixWorld);
      c.m.geometry = caseShape(kind);
      c.m.scale.setScalar(size);
      c.case = this.feel.case;
      if (back) c.v.set(rnd(-0.3, 0.1), rnd(-0.1, 0.4), rnd(0.5, 1));
      else c.v.set(rnd(0.9, 1.4), rnd(0.7, 1.3), rnd(-0.1, 0.35));
      c.v.applyQuaternion(this.root.quaternion);
      c.w.set(rnd(-20, 20), rnd(-20, 20), rnd(-20, 20));
    }
  }
  dropMag() {
    const src = this.m.parts.mag;
    if (!src) return;
    const o = (this.drops[this.id] ||= (() => {
      const m = src.clone();
      this.loose.add(m);
      return { m, v: V(), w: V(), t: 9 };
    })());
    src.updateWorldMatrix(true, false);
    src.matrixWorld.decompose(o.m.position, o.m.quaternion, o.m.scale);
    o.m.visible = true;
    o.t = 0;
    o.v.set(-0.55, 0.15, -0.15).applyQuaternion(this.root.quaternion);
    o.w.set(rnd(2, 5), rnd(-3, 3), rnd(5, 9));
    this.sound.handle(this.id, 'magdrop', { vol: 0.5, delay: 0.42 });
  }
  /** muzzle position in world space, corrected for the different weapon FOV */
  muzzleWorld(cam, out = V()) {
    out.copy(this.m.muzzle).applyMatrix4(this.gun.matrix);
    const k = Math.tan((cam.fov * D) / 2) / Math.tan((this.R.vmCamera.fov * D) / 2);
    out.x *= k;
    out.y *= k;
    return out.applyQuaternion(cam.quaternion).add(cam.position);
  }
  // ---------- clips
  events(r) {
    while (r.ev[r.ei]?.[0] <= r.t) {
      const [, kind, val, vol] = r.ev[r.ei++];
      if (kind === 's') this.sound.handle(this.id, val, { vol: vol ?? 0.75, wet: 0.12 });
      else if (kind === 'k') {
        this.sPos.kick(0, val * 0.9, val * 0.3);
        this.sRot.kick(val * 160, rnd(-1, 1) * val * 40, rnd(-1, 1) * val * 90);
      } else if (kind === 'shells') this.eject(6, true);
      else if (kind === 'dropmag') this.dropMag();
      else if (kind === 'case') {
        this.eject(1, this.id === 'm79');
      } else this.onEvent(kind);
    }
  }
  /** advances the running clips and collects what they move */
  runClips(dt, mag) {
    const P = this.m.parts,
      add = [...Z],
      o = [...Z],
      pose = { add, glow: 0, lh: null, rh: null, cam: null, vest: null, fist: false, hold: '', grip: '', tap: null, t: 0, roll: 0 },
      done = [];
    for (const p of Object.values(P)) {
      p.position.copy(p.userData.rest);
      p.rotation.set(0, 0, 0);
    }
    if (P.mag) P.mag.visible = this.id !== HEAVY || mag > 0;
    if (P.loader) P.loader.visible = false;
    if (P.shell) P.shell.visible = false;
    for (const key of ['fireC', 'main']) {
      const r = this[key];
      if (!r) continue;
      if (this.freeze > 0 && key === 'main') this.freeze -= dt;
      else r.t += dt;
      this.events(r);
      if (this[key] !== r) continue; // an event replaced the clip
      const t = Math.min(1, r.t / r.dur),
        c = r.c;
      if (c.gun) {
        track(c.gun, t, o);
        for (let i = 0; i < 6; i++) add[i] += o[i];
      }
      for (const n in c.parts) {
        const p = P[n];
        if (!p) continue;
        track(c.parts[n], t, o);
        p.position.set(p.position.x + o[0], p.position.y + o[1], p.position.z + o[2]);
        p.rotation.set(p.rotation.x + o[3] * D, p.rotation.y + o[4] * D, p.rotation.z + o[5] * D);
      }
      for (const n in c.vis) {
        let v = 0;
        for (const k of c.vis[n]) if (t >= k[0]) v = k[1];
        if (P[n]) P[n].visible = !!v;
      }
      if (c.glow) pose.glow = track(c.glow, t, [...Z])[0];
      if (c.vest) pose.vest = track(c.vest, t, [...Z]);
      if (c.view) pose.roll = track(c.view, t, [...Z])[0];
      if (c.lh) pose.lh = [c.lh, t];
      if (c.rh) pose.rh = [c.rh, t];
      if (c.cam) {
        // the hand is gone from the weapon until `back`; first it has to get to where the clip begins
        if (t < (c.back ?? 2)) pose.cam = track(c.cam, c.hold && !r.on ? reached(t, r.dur) : t, [...Z]);
        else if (!r.home) {
          r.home = true;
          this.goL.cut(17);
        }
        pose.fist = !!c.fist;
        pose.hold = inHand(heldAt(c.hold, t), this.kit);
        pose.grip = inHand(gripAt(c.hold, t), this.kit);
        pose.tap = thumbAt(c, t, r.dur);
        if (c.screen && pose.hold) this.onScreen(c.screen, (t - c.on) * r.dur, touches(c, t, r.dur));
        pose.t = t;
        pose.lit = litAt(c, t);
      }
      if (r.t >= r.dur && !c.stay) done.push(key);
    }
    for (const k of done) {
      const r = this[k];
      this[k] = null;
      if (k !== 'main') continue;
      this.cut();
      r.then?.();
      if (r.then && this.main) this.main.t = r.t - r.dur; // clips in a row do not lose time to the frame rate
      if (!this.main) this.onEvent('done:' + r.name);
    }
    return pose;
  }
  // ---------- frame
  update(dt, s) {
    this.t += dt;
    s.dt = dt;
    this.ads = s.ads;
    const m = this.m,
      pose = this.runClips(dt, s.mag);
    if (m.parts.drum) {
      this.drumA = damp(this.drumA, this.drumT, 22, dt);
      m.parts.drum.rotation.z += this.drumA * D;
    }
    if (m.parts.trigger) m.parts.trigger.rotation.x += (s.trigger ? 14 : 0) * D;
    this.weigh(dt, pose);
    this.placeGun(dt, s, pose);
    this.putAway(dt);
    this.placeHands(s, pose);
    this.bendFingers(dt, s, pose);
    this.updateFlash(dt, s, pose);
    this.updateLight(dt, s);
    this.updateDebris(dt, s.hidden);
    this.root.visible = !s.hidden;
  }
  /** the clips are where things should be; here they get their weight, and one of them answers to the other */
  weigh(dt, pose) {
    if (this.stash) {
      // down with it first, then the hand is free for whatever comes next
      this.stash.t += dt;
      if (this.stash.t < PUT) Object.assign(pose, { cam: [...POCKET], hold: this.stash.id, grip: this.stash.id, fist: false, tap: thumbAt() });
      else {
        this.stash = null;
        this.lifted = false;
        this.goL.cut();
      }
    }
    if (pose.cam) {
      const c = pose.cam,
        L = this.lift;
      if (!this.lifted) L.set(c); // the way from one thing to the next is up to the blend, see placeHands()
      this.lifted = true;
      const x = L.step(c, dt),
        v = L.v,
        // whatever hangs behind the wrist comes last: up with the hand means the thing still points down
        w = this.wrist.step([clamp(v[1] * -11, -16, 16), clamp(v[0] * 9, -14, 14), clamp(v[0] * -13, -18, 18)], dt);
      pose.cam = x.map((n, i) => n + (i > 2 ? w[i - 3] : 0));
      this.recoil.step([v[0] * -0.02, v[1] * -0.022, v[2] * -0.016], dt);
      this.pull = null;
    } else {
      this.lifted = false;
      this.wrist.step([0, 0, 0], dt);
      // a hand that works on the weapon moves it: it gives way where a magazine is pulled or pushed
      const at = pose.lh && !this.out ? trackHand(this.m, ...pose.lh, V(), new THREE.Quaternion()) : null,
        v = at && this.pull && dt > 0 ? at.clone().sub(this.pull).divideScalar(dt).clampLength(0, 2.5) : V();
      this.pull = at;
      this.recoil.step([v.x * 0.008, v.y * 0.01, v.z * 0.01], dt);
      pose.add[3] += this.recoil.x[1] * 90;
      pose.add[4] -= this.recoil.x[0] * 90;
    }
    pose.add = [...this.heft.step(pose.add, dt)];
    this.recoil.x.forEach((v, i) => (pose.add[i] += v));
  }
  /** hip pose, sight pose and everything that moves the weapon in between */
  placeGun(dt, s, pose) {
    const g = this.gun,
      m = this.m,
      add = pose.add,
      at = smooth(s.ads),
      A = 1 - s.ads,
      sp = Math.min(1.4, s.speed / 5.8),
      // aiming keeps the sight where you look, also in the air: only a hint of the movement stays
      steady = 1 - 0.93 * at;
    this.sway.x.t = clamp(s.dy * 0.9, -5, 5) * (0.35 + 0.65 * A);
    this.sway.y.t = clamp(s.dx * 0.9, -7, 7) * (0.35 + 0.65 * A);
    this.sway.z.t = clamp(s.dx * 0.7, -6, 6) * (0.4 + 0.6 * A) - s.vx * 0.5 * (0.3 + 0.7 * A);
    this.mv.x.t = -s.vx * 0.0014 * steady;
    this.mv.y.t = s.grounded ? 0 : clamp(-s.vy * 0.0045, -0.035, 0.04) * steady;
    this.mv.z.t = s.vz * 0.0012 * steady;
    for (const q of [this.sway, this.mv, this.sPos, this.sRot]) q.step(dt);
    // evenly down and up again, smooth() rounds both ends: at 0 the weapon is up and can fire
    this.sprint = clamp(this.sprint + (s.sprint && !this.main ? dt / LOWER : -dt / readyIn(this.id, s.raise)), 0, 1);
    this.slide = damp(this.slide, s.sliding ? 1 : 0, 11, dt);
    this.pump = damp(this.pump, s.sprint && !this.main && (RUN[this.id] || RUN.std).one ? 1 : 0, 12, dt);
    const S = smooth(this.sprint),
      sl = this.slide * A,
      moving = s.grounded && !s.sliding ? sp : 0;
    this.bobA = damp(this.bobA, moving, 10, dt);
    if (moving > 0.05) this.phase += dt * (5.2 + 4.4 * sp);
    const ph = this.phase,
      ba = this.bobA * (1 - 0.88 * s.ads) * (1 + 0.5 * S),
      bobX = Math.sin(ph) * 0.0062 * ba,
      bobY = -Math.abs(Math.cos(ph)) * 0.0082 * ba + 0.003 * ba,
      bobR = Math.sin(ph) * 1.1 * ba,
      breathe = Math.sin(this.t * 1.5) * 0.8 + sway(this.t, 3) * 0.4,
      drift = sway(this.t, 1),
      arc = Math.sin(at * Math.PI),
      ch = s.charge || 0;
    // the free hand hangs on the same body, and what it holds is never quite still
    this.bob = [
      bobX + this.mv.x.x + drift * 0.0022 - this.sway.y.x * 0.0011,
      bobY + this.mv.y.x + breathe * 0.0024 - this.sway.x.x * 0.0011,
      this.mv.z.x,
      this.sway.x.x * -0.8 + this.mv.y.x * -90 + sway(this.t, 5) * 0.9 + Math.cos(ph * 2) * 0.8 * ba,
      this.sway.y.x * 0.8 + sway(this.t, 7) * 1.1,
      this.sway.z.x * 0.8 + bobR * -1.4 + sway(this.t, 9) * 0.8
    ];
    // up to the eye it comes first, then the muzzle swings into line, and at last it is pulled into the shoulder. As heavy as it is, it
    // runs on a little: the sight settles instead of stopping dead
    const [up, line, near] = this.rise.step([smooth(s.ads * 1.15), smooth(s.ads * 1.15 - 0.15), smooth(s.ads * 1.1 - 0.1)], dt),
      ahead = arc * arc;
    let x = lerp(m.hip[0], -m.sight.x, up),
      y = lerp(m.hip[1], -m.sight.y, up) - arc * 0.012,
      z = lerp(m.hip[2], -m.ads, near) - ahead * 0.012,
      rx = arc * 2.2 + (m.hip[3] || 0) * (1 - line),
      ry = lerp(1.6 + (m.hip[4] || 0), 0, line),
      rz = ahead * -7 + (m.hip[5] || 0) * (1 - line);
    // on the run it hangs low and swings from side to side in a flat bow, one side per step. The muzzle comes after the
    // hands and the roll after the muzzle, as with anything heavy. In a slide it is pulled in and canted
    const run = RUN[this.id] || RUN.std,
      R = run.at,
      k = S * this.bobA,
      st = Math.sin(ph) * k,
      drag = Math.sin(ph - 0.55) * k,
      late = Math.sin(ph - 1.1) * k,
      foot = Math.cos(ph * 2 - 0.5) * k;
    x += R[0] * S + st * 0.017 - 0.03 * sl;
    y += R[1] * S + (Math.abs(st) - 0.6 * k) * 0.012 + foot * 0.005 + 0.016 * sl;
    z += R[2] * S + (run.one ? st * 0.024 : drag * 0.008) + 0.02 * sl;
    rx += R[3] * S + foot * 1.3 + (run.one ? drag * 7 : 0) + 4 * sl;
    ry += R[4] * S + drag * 4.5 + 8 * sl;
    rz += R[5] * S + late * 4.5 - 26 * sl;
    // layers
    x += add[0] + bobX + this.mv.x.x + this.sPos.x.x + drift * 0.0021 * A;
    y += add[1] + bobY + this.mv.y.x + this.sPos.y.x + breathe * 0.0022 * (A * 0.85 + 0.02);
    z += add[2] + this.mv.z.x + this.sPos.z.x;
    rx += add[3] + Math.cos(ph * 2) * 0.55 * ba + this.sRot.x.x - this.sway.x.x + this.mv.y.x * -110 * (0.2 + 0.8 * A) + breathe * 0.32 * A;
    ry += add[4] + bobR * 0.8 + this.sRot.y.x + this.sway.y.x + sway(this.t, 2) * 0.3 * A;
    rz += add[5] + bobR * -1.2 + this.sRot.z.x + this.sway.z.x + sway(this.t, 4) * 0.45 * A;
    if (ch > 0) {
      const q = ch * ch;
      x += rnd(-1, 1) * 0.0012 * q;
      y += rnd(-1, 1) * 0.0012 * q;
      z += 0.012 * q;
    }
    g.position.set(x, y, z);
    g.quaternion.setFromEuler(E.set(rx * D, ry * D, rz * D));
    g.updateMatrix();
    this.camRoll = (this.main && !pose.cam ? (add[5] * 0.05 + add[4] * -0.012) * D : 0) + pose.roll * D;
  }
  /** puts a hand on the keyframe track, or on its resting anchor */
  placeHand(h, tr, base) {
    if (this.out) {
      const a = this.out.m.a[base];
      h.position.copy(a.p).applyMatrix4(this.old.matrix);
      h.quaternion.copy(this.old.quaternion).multiply(a.q);
      return;
    }
    const a = this.m.a,
      p = V(),
      q = new THREE.Quaternion();
    if (tr) trackHand(this.m, ...tr, p, q);
    else {
      p.copy(a[base].p);
      q.copy(a[base].q);
    }
    h.position.copy(p).applyMatrix4(this.gun.matrix);
    h.quaternion.copy(this.gun.quaternion).multiply(q);
  }
  /** puts a hand at [x, y, z, rx, ry, rz] in front of the camera, or the thing in it there; k: how far it is on its way there */
  freeHand(h, c, k = 1, grip = '') {
    const q = new THREE.Quaternion().setFromEuler(E.set(c[3] * D, c[4] * D, c[5] * D)),
      p = V(c[0], c[1], c[2]);
    if (grip) {
      const { hand } = carry(grip);
      p.add(hand.p.clone().applyQuaternion(q));
      q.multiply(hand.q);
    }
    h.position.lerp(p, k);
    h.quaternion.slerp(q, k);
  }
  placeHands(s, pose) {
    const at = smooth(s.ads),
      cam = pose.cam,
      left = this.hl,
      elbow = [-0.3 + 0.06 * at, -0.44, 0.06];
    // a hand that swings about takes its elbow along
    const swing = this.m.guard ? 0.5 : 0,
      grip = [0.3 - 0.1 * at + (this.gun.position.x - this.m.hip[0]) * swing, -0.4 + (this.gun.position.y - this.m.hip[1]) * swing, 0.14],
      free = this.m.guard && this.follow(V(...grip), s.dt);
    this.placeHand(this.hr, pose.rh, 'R');
    this.placeHand(left, pose.lh, 'L');
    if (this.m.guard) {
      // nothing to hold on to: the free fist stays up in front of the body
      const [x, y, z, ...r] = this.m.guard;
      this.freeHand(left, [x + this.gun.position.x * 0.12, y + (this.gun.position.y - this.m.hip[1]) * 0.35, z, ...r]);
    }
    if (cam) {
      this.bob.forEach((v, i) => (cam[i] += v));
      this.freeHand(left, cam, 1, pose.grip);
    }
    this.goL.step(left.position, left.quaternion, s.dt);
    this.goR.step(this.hr.position, this.hr.quaternion, s.dt);
    this.apart = damp(this.apart, cam ? 1 : 0, cam ? 20 : 14, s.dt);
    // a thing comes into view with the hand from below, not on its way there
    if (pose.hold !== this.shown && pose.hold && !this.main?.on && this.goL.off > 0.12) pose.hold = '';
    this.shown = pose.hold;
    if (this.pump > 0.01) {
      // running with one hand: the other one swings below the picture, where it does not get in the way
      const out = smooth(this.pump);
      this.freeHand(left, [-0.3, -0.62, -0.12, 20, 0, 0], out);
      [-0.36, -0.9, 0.3].forEach((v, i) => (elbow[i] = lerp(elbow[i], v, out)));
    }
    aimArm(this.hr, free || V(...grip));
    aimArm(left, this.freeArm(-1, left, V(...elbow), this.apart, s.dt));
    const down = V(0, -1, 0).applyQuaternion(this.root.quaternion.clone().invert());
    for (const id in CARRY) {
      const m = this.held[id];
      if (!(m.visible = id === pose.hold)) continue;
      putIn(m, carry(id), left.quaternion, down);
      kindle(m, pose.lit ?? 1);
      m.position.applyQuaternion(left.quaternion).add(left.position);
      m.quaternion.premultiply(left.quaternion);
    }
    this.shine(left, pose);
    this.dress(s.dt, pose.vest);
  }
  /** nothing but the right hand holds the knife, so it goes where that hand can go. Returns where the elbow is */
  follow(elbow, dt) {
    const { p, q } = this.m.a.R,
      g = this.gun,
      h = { position: p.clone().applyMatrix4(g.matrix), quaternion: g.quaternion.clone().multiply(q) },
      at = this.freeArm(1, h, elbow, 1, dt);
    g.quaternion.copy(h.quaternion).multiply(q.clone().invert());
    g.position.copy(h.position).sub(p.clone().applyQuaternion(g.quaternion));
    g.updateMatrix();
    return at;
  }
  /** one's own vest comes into view from below, and sinks back when nothing is put into it any more. at: where a clip wants it */
  dress(dt, at) {
    const m = this.vest;
    if (!at && !m.visible) return;
    if (!m.visible) this.chest.set(at);
    const [x, y, z, ...r] = this.chest.step(at || WORN, dt);
    m.visible = !!at || y > WORN[1] + 0.02;
    m.position.set(x, y, z).add(V(...this.bob.slice(0, 3)));
    m.rotation.set(...r.map(a => a * D));
  }
  /**
   * The arm behind a hand that is away from the weapon: the elbow goes where the wrist is bent the least, and no joint goes further
   * than it can. side: 1 right, -1 left, elbow: where it is while the hand holds the weapon, k: how far it is away from it
   */
  freeArm(side, h, elbow, k, dt) {
    const B = this.bent[side];
    if (k < 0.01) {
      B.elbow = null;
      B.ease.identity();
      return elbow;
    }
    const goal = wristAt(side, h.position, h.quaternion),
      far = goal.clone().sub(SHOULDERS[side]),
      root = SHOULDERS[side].clone().addScaledVector(far, Math.max(0, 1 - ((UPPER + FORE) * 0.93) / far.length())), // nobody sees the shoulder: it comes along
      out = elbowOf(side, root, goal, h.quaternion, V(0.55 * side, -1, 0.1), UPPER, FORE, CHEST, B.elbow);
    B.elbow = B.elbow ? swing(B.elbow, out, root, goal, 1 - Math.exp(-20 * dt), 16 * dt) : out;
    const at = jointOf(root, goal, B.elbow, UPPER, FORE),
      fore = goal.clone().sub(at).normalize(),
      q = h.quaternion.clone();
    relax(side, fore, hingeOf(B.elbow, root, goal), q);
    // the joints ask for this turn; they get it bit by bit, or a hand that comes past the end of a joint would snap round
    B.ease.slerp(q.multiply(h.quaternion.clone().invert()), 1 - Math.exp(-22 * dt));
    h.quaternion.premultiply(q.identity().slerp(B.ease, k));
    h.position.sub(wristAt(side, h.position, h.quaternion).sub(goal)); // it turns around the wrist
    return at.lerp(elbow, 1 - smooth(k));
  }
  /** what the hand holds throws its light on it */
  shine(left, pose) {
    const [r, g, b, k] = CARRY[pose.hold]?.light || [0, 0, 0, 0],
      L = this.glare;
    L.intensity = k;
    if (!k) return;
    L.color.setRGB(r, g, b);
    if (pose.hold === 'slam') L.intensity += pose.t * 3.5; // more and more until it goes off
    L.intensity *= pose.lit ?? 1;
    if (CARRY[pose.hold].flicker) L.intensity *= rnd(0.75, 1.15);
    // in front of the palm, at the upper end of what it holds
    L.position.set(0.05, 0.07, 0).applyQuaternion(left.quaternion).add(left.position);
  }
  /** a place on the thing `id` in the free hand, in the world; corrected like muzzleWorld() */
  thingWorld(cam, id, x = 0, y = 0, z = 0) {
    const m = this.held[id],
      p = V(x, y, z).multiply(m.scale).applyQuaternion(m.quaternion).add(m.position),
      k = Math.tan((cam.fov * D) / 2) / Math.tan((this.R.vmCamera.fov * D) / 2);
    p.x *= k;
    p.y *= k;
    return p.applyQuaternion(cam.quaternion).add(cam.position);
  }
  /** fingers close around what the hands get hold of and open on the way there */
  bendFingers(dt, s, pose) {
    const m = this.m,
      F = this.fingers,
      to = (h, tr, base) => {
        const a = (this.out ? this.out.m : m).a;
        if (!tr || this.out) return [...a[base].pose];
        h.updateMatrix();
        return trackFingers(m, ...tr, V().copy(h.position).applyMatrix4(this.gun.matrix.clone().invert()), []);
      },
      R = to(this.hr, pose.rh, 'R');
    let L = to(this.hl, pose.lh, 'L');
    if (m.guard) L = [...POSES.fist];
    if (pose.cam) {
      const it = pose.hold ? carry(pose.hold) : null,
        P = it?.above ? tapping(it, pose.tap, this.t) : it ? it.pose : pose.fist ? POSES.fist : POSES.open,
        k = smooth(this.apart * 1.6 - 0.3);
      L = L.map((v, i) => lerp(v, P[i], k));
    }
    F.squeeze = damp(F.squeeze, s.trigger && !m.guard ? 1 : 0, 40, dt);
    [2, 9, 7].forEach((v, i) => (R[i] += v * F.squeeze));
    // around something that moves the fingers have to be there at once
    const k = 1 - Math.exp(-(pose.hold ? 60 : 30) * dt);
    for (const [n, P] of [
      ['hr', R],
      ['hl', L]
    ]) {
      // prettier-ignore
      F[n] = F[n].map((v, i) => (Math.abs(P[i] - v) < 0.02 ? P[i] : lerp(v, P[i], k)));
      poseHand(this[n], F[n]);
    }
  }
  updateFlash(dt, s, pose) {
    const m = this.m,
      ch = s.charge || 0,
      shape = FLASH[this.feel.flash],
      f = Math.max(0, (this.flashT -= dt) / (shape?.last || 1));
    this.flash.visible = f > 0;
    if (f > 0) {
      // it bursts out ahead while it fades
      const q = this.flashS * (0.6 + 0.4 * f),
        L = 0.46 * this.flashS * (1.15 - 0.35 * f),
        gap = this.feel.gap;
      this.f1.scale.setScalar(0.24 * q * Math.sign(this.f1.scale.x));
      this.f2.scale.set(L, 0.2 * q, 1);
      this.f3.scale.copy(this.f2.scale);
      this.f2.position.z = this.f3.position.z = (MOUTH - 0.5) * L;
      this.f4.visible = !!gap;
      if (gap) {
        this.f4.position.z = gap;
        this.f4.scale.setScalar(0.17 * q);
      }
      this.fm.opacity = this.fs.opacity = Math.sqrt(f);
    }
    this.flP = damp(this.flP, 0, 26, dt);
    this.fl.intensity = this.flP + ch * 0.8;
    this.fl.position.copy(m.muzzle).applyMatrix4(this.gun.matrix).applyQuaternion(this.root.quaternion);
    this.heat = Math.max(0, this.heat - dt * 0.45);
    this.fumes = Math.max(0, this.fumes - dt * 0.45);
    this.over = damp(this.over, s.over || 0, 6, dt);
    const pulse =
      0.7 + ch * ch * 2.2 + Math.min(1, this.heat) * 0.8 + pose.glow + this.over * (1.3 + 0.5 * Math.sin(this.t * 9)) + 0.06 * Math.sin(this.t * 3);
    m.glow.color.copy(m.glow.userData.base).multiplyScalar(Math.max(0, pulse));
  }
  /** light on the weapon follows the real camera and the real sun */
  updateLight(dt, s) {
    const cam = this.R.vmCamera,
      fov = lerp(54, this.w.fullScope ? 40 : 44, smooth(s.ads));
    this.root.quaternion.copy(this.R.camera.quaternion);
    cam.quaternion.copy(this.R.camera.quaternion);
    if (Math.abs(fov - cam.fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    this.sunK = damp(this.sunK, s.sun, 9, dt);
    this.sun.position.copy(s.sunDir);
    this.sun.intensity = 0.25 + 5 * this.sunK;
    this.R.vmScene.environmentIntensity = 0.95 + 0.3 * this.sunK;
  }
  /** cases and dropped magazines falling past the camera */
  updateDebris(dt, hidden) {
    const fall = (c, life) => {
      if (!c.m.visible) return;
      c.t += dt;
      c.v.y -= 6.5 * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.w.x * dt;
      c.m.rotation.y += c.w.y * dt;
      c.m.rotation.z += c.w.z * dt;
      if (c.t > life || hidden) c.m.visible = false;
    };
    for (const c of this.cases) {
      const on = c.m.visible;
      fall(c, 0.36);
      if (on && !c.m.visible) this.onCase(c);
    }
    for (const id in this.drops) fall(this.drops[id], 0.7);
  }
}
