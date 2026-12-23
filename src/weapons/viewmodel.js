// The first-person weapon: keyframed clips on top of layered springs.
import * as THREE from 'three';
import { weaponModel } from './models.js';
import { MAT } from './materials.js';
import { addReticle } from './reticles.js';
import { buildHand, anchors, trackHand } from './hands.js';
import { WEAPONS, FLASHCOL } from './data.js';
import { clipOf, track, Z } from './clips.js';
import { grenadeMesh } from './projectiles.js';
import { V, clamp, lerp, damp, smooth, Spring3, rnd } from '../util.js';

const D = Math.PI / 180,
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  CASES = 18,
  /** how the weapon is carried on the run, as an offset like in the clips; `one` hand is enough for a revolver */
  RUN = {
    std: { at: [-0.012, -0.05, 0.03, 13, 40, 12] },
    awm: { at: [-0.05, -0.08, 0.02, 12, 38, 8] },
    rpg: { at: [0.0, -0.075, 0.05, 22, 24, -6] },
    python: { at: [0.0, -0.05, 0.05, 28, 14, 10], one: true },
    knife: { at: [0.0, -0.02, 0.05, 0, 12, 14], one: true }
  },
  /** the free hand in front of the camera: over the edge of a ledge */
  LEDGE = [-0.13, -0.075, -0.34, 62, -14, 6],
  PUNCHES = ['melee', 'melee2', 'melee3'];
function flashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,246,225,.95)');
  g.addColorStop(0.4, 'rgba(255,205,140,.4)');
  g.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = g;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + (i % 2) * 0.2,
      L = i % 2 ? 40 : 62;
    x.beginPath();
    x.moveTo(Math.cos(a) * L, Math.sin(a) * L);
    x.lineTo(Math.cos(a + 0.32) * 13, Math.sin(a + 0.32) * 13);
    x.lineTo(Math.cos(a - 0.32) * 13, Math.sin(a - 0.32) * 13);
    x.fill();
  }
  x.beginPath();
  x.arc(0, 0, 30, 0, 7);
  x.fill();
  return new THREE.CanvasTexture(c);
}

export class ViewModel {
  constructor(R, sound) {
    this.R = R;
    this.sound = sound;
    this.root = new THREE.Group();
    this.gun = new THREE.Group();
    this.root.add(this.gun);
    R.vmScene.add(this.root);
    this.models = {};
    this.hr = buildHand(false);
    this.hl = buildHand(true);
    this.ho = buildHand(true, 'open');
    this.hr2 = buildHand(false, 'open'); // the right hand while something is in the air
    this.root.add(this.hr, this.hl, this.ho, this.hr2);
    this.lights();
    this.muzzleFlash();
    // what the free hand can hold: a grenade, or the charge of the super
    this.nade = grenadeMesh();
    this.root.add(this.nade);
    this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 5, 6) }));
    this.orbL = new THREE.PointLight(0xdfe8ff, 0, 1.6, 1.5);
    this.orb.add(this.orbL);
    this.root.add(this.orb);
    this.sPos = new Spring3(5.2, 0.42); // recoil position, recoil rotation, look sway, movement
    this.sRot = new Spring3(4.6, 0.38);
    this.sway = new Spring3(3.4, 0.62);
    this.mv = new Spring3(3, 0.7);
    this.phase = this.sprint = this.slide = this.bobA = this.climb = this.pump = this.punch = this.freeze = this.pushT = 0;
    // the weapon that is being put away while the next one is on its way up
    this.old = new THREE.Group();
    this.root.add(this.old);
    this.main = null;
    this.fireC = null;
    this.xf = this.t = this.heat = this.fumes = this.over = this.flashT = this.flP = 0;
    this.gOff = [...Z];
    this.gPrev = [...Z];
    this.onEvent = () => {};
    const cg = new THREE.CylinderGeometry(0.0048, 0.0048, 0.022, 8);
    this.cases = Array.from({ length: CASES }, () => {
      const m = new THREE.Mesh(cg, MAT.brass);
      m.visible = false;
      R.vmScene.add(m);
      return { m, v: V(), w: V(), t: 9 };
    });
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
    this.fm = new THREE.MeshBasicMaterial({
      map: flashTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const g = new THREE.PlaneGeometry(1, 1);
    [this.f1, this.f2, this.f3] = [0, 1, 2].map(() => new THREE.Mesh(g, this.fm));
    this.f2.rotation.y = Math.PI / 2;
    this.f3.rotation.x = Math.PI / 2;
    this.flash.add(this.f1, this.f2, this.f3);
    this.flash.visible = false;
    this.gun.add(this.flash);
  }
  model(id) {
    if (this.models[id]) return this.models[id];
    const m = (this.models[id] = weaponModel(id, true));
    m.a = anchors(m);
    if (m.dot) addReticle(m);
    m.group.visible = false;
    this.gun.add(m.group);
    return m;
  }
  set(id, quiet) {
    this.stowed();
    if (this.m && !quiet && this.root.visible) {
      this.old.position.copy(this.gun.position);
      this.old.quaternion.copy(this.gun.quaternion);
      this.old.add(this.m.group);
      this.out = { m: this.m, t: 0, dur: WEAPONS[id].equip * 0.26, p: this.gun.position.clone(), q: this.gun.quaternion.clone() };
    } else if (this.m) this.m.group.visible = false;
    this.id = id;
    this.m = this.model(id);
    this.w = WEAPONS[id];
    this.m.group.visible = true;
    this.flash.position.copy(this.m.muzzle);
    this.fireC = this.main = null;
    this.fumes = 0;
    this.drumA = this.drumT = 0;
    this.rest();
    if (quiet) return;
    this.play('draw', this.w.equip);
    this.xf = 0; // it comes from below, not from where the old one was
  }
  /** the old weapon is out of sight */
  stowed() {
    if (!this.out) return;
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
  play(name, dur, then) {
    const c = clipOf(this.id, name === 'melee' ? PUNCHES[this.punch++ % PUNCHES.length] : name);
    this.snap();
    c.ev?.sort((a, b) => a[0] - b[0]);
    this.main = { c, name, dur: dur || c.dur || 1, t: 0, ei: 0, then };
    this.xd = c.cam ? 0.09 : 0.13;
  }
  /** a hand on the edge while stepping over something low */
  lean() {
    if (!this.main) this.pushT = this.t + 0.16;
  }
  /** a punch lands: the fist stops dead for a moment and the shock runs through the arms */
  impact() {
    this.freeze = 0.05;
    this.sPos.kick(rnd(-0.3, 0.3), 0.3, 1.6);
    this.sRot.kick(50, rnd(-30, 30), 60);
  }
  stop() {
    if (!this.main) return;
    this.snap();
    this.main = null;
  }
  /** remember the current pose so the next clip blends out of it */
  snap() {
    const h = this.ho.visible ? this.ho : this.hl;
    this.gPrev = [...this.gOff];
    this.pP = h.position.clone();
    this.pQ = h.quaternion.clone();
    this.xf = 1;
  }
  /** how bright white smoke looks where the weapon is held: about 1 in the sun, less than half of it in the shade */
  get lit() {
    return 0.42 + 0.63 * this.sunK;
  }
  get busy() {
    return this.main?.name;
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
    if (c) this.fireC = { c, dur: c.dur, t: 0, ei: 0 };
    if (w.drum) this.drumT += 60;
    this.fm.color.setRGB(...col);
    this.flashT = 0.045;
    this.flashS = big * rnd(0.85, 1.15);
    this.flash.rotation.z = rnd(6.28);
    this.fl.color.setRGB(col[0] / 4, col[1] / 4, col[2] / 4);
    this.flP = 5 * big;
    this.heat = Math.min(1.6, this.heat + 0.12 * big);
    this.fumes = Math.min(1.6, this.fumes + 0.13 * big * Math.max(1, 260 / w.rpm)); // what is left in the barrel, slow weapons burn more of it at once
    if (w.eject) this.eject();
  }
  /** throws spent cases out of the port, or all of them out of the back of a cylinder or barrel */
  eject(n = 1, back) {
    this.gun.updateMatrixWorld();
    for (let i = 0; i < n; i++) {
      const c = this.cases[this.ci++ % CASES];
      c.t = 0;
      c.m.visible = true;
      c.m.position.copy(this.m.eject).applyMatrix4(this.gun.matrixWorld);
      c.m.scale.setScalar(this.w.caseScale || this.w.eject || 1);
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
      this.R.vmScene.add(m);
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
    const ev = r.c.ev;
    if (!ev) return;
    while (r.ei < ev.length && ev[r.ei][0] <= r.t / r.dur) {
      const [, kind, val, vol] = ev[r.ei++];
      if (kind === 's') this.sound.handle(this.id, val, { vol: vol ?? 0.75, wet: 0.12 });
      else if (kind === 'k') {
        this.sPos.kick(0, val * 0.9, val * 0.3);
        this.sRot.kick(val * 160, rnd(-1, 1) * val * 40, rnd(-1, 1) * val * 90);
      } else if (kind === 'shells') this.eject(6, true);
      else if (kind === 'dropmag') this.dropMag();
      else if (kind === 'case') {
        this.eject(1, this.id === 'm79');
        this.sound.handle(this.id, 'casing', { vol: 0.5, delay: 0.28 });
      } else this.onEvent(kind);
    }
  }
  /** advances the running clips and collects what they move */
  runClips(dt, mag) {
    const P = this.m.parts,
      add = [...Z],
      o = [...Z],
      pose = { add, spin: null, glow: 0, lh: null, rh: null, cam: null, fist: false, hold: null, size: 1, roll: 0 },
      done = [];
    for (const p of Object.values(P)) {
      p.position.copy(p.userData.rest);
      p.rotation.set(0, 0, 0);
    }
    if (P.mag) P.mag.visible = this.id !== 'rpg' || mag > 0;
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
      if (c.sp) pose.spin = track(c.sp, t, [...Z]);
      if (c.glow) pose.glow = track(c.glow, t, [...Z])[0];
      if (c.view) pose.roll = track(c.view, t, [...Z])[0];
      if (c.lh) pose.lh = [c.lh, t];
      if (c.rh) pose.rh = [c.rh, t];
      if (c.open) pose.let = t > c.open[0] && t < c.open[1];
      if (c.cam) {
        pose.cam = track(c.cam, t, [...Z]);
        pose.fist = !!c.fist;
        pose.away = 1 - smooth((t - c.back) / (1 - c.back));
        const h = c.grenade || c.orb;
        if (h && t >= h[0] && t < h[1]) {
          pose.hold = c.grenade ? 'grenade' : 'orb';
          pose.size = c.big ? 0.6 + t * 2.2 : 1;
        }
      }
      if (r.t >= r.dur) done.push(key);
    }
    for (const k of done) {
      const r = this[k];
      this[k] = null;
      if (k !== 'main') continue;
      this.snap();
      r.then?.();
      if (!this.main) this.onEvent('done:' + r.name);
    }
    this.xf = Math.max(0, this.xf - dt / (this.xd || 0.13));
    pose.blend = smooth(this.xf);
    this.gOff = add;
    if (pose.blend > 0 && !(Math.abs(this.gPrev[3]) > 180)) for (let i = 0; i < 6; i++) add[i] = lerp(add[i], this.gPrev[i], pose.blend);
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
    const finger = this.hr.userData.index;
    if (finger) finger.rotation.y = damp(finger.rotation.y, m.guard ? 0.62 : s.trigger ? 0.28 : 0.05, 40, dt);
    this.placeGun(dt, s, pose);
    this.putAway(dt);
    this.placeHands(s, pose);
    this.updateFlash(dt, s, pose);
    this.updateLight(dt, s);
    this.updateDebris(dt, s.hidden);
    this.root.visible = !s.hidden;
  }
  /** hip pose, sight pose and everything that moves the weapon in between */
  placeGun(dt, s, pose) {
    const g = this.gun,
      m = this.m,
      add = pose.add,
      at = smooth(s.ads),
      A = 1 - s.ads,
      sp = Math.min(1.4, s.speed / 6.3),
      // aiming keeps the sight where you look, also in the air: only a hint of the movement stays
      steady = 1 - 0.93 * at;
    this.sway.x.t = clamp(s.dy * 0.9, -5, 5) * (0.35 + 0.65 * A);
    this.sway.y.t = clamp(s.dx * 0.9, -7, 7) * (0.35 + 0.65 * A);
    this.sway.z.t = clamp(s.dx * 0.7, -6, 6) * (0.4 + 0.6 * A) - s.vx * 0.5 * (0.3 + 0.7 * A);
    this.mv.x.t = -s.vx * 0.0014 * steady;
    this.mv.y.t = s.grounded ? 0 : clamp(-s.vy * 0.0045, -0.035, 0.04) * steady;
    this.mv.z.t = s.vz * 0.0012 * steady;
    for (const q of [this.sway, this.mv, this.sPos, this.sRot]) q.step(dt);
    this.sprint = damp(this.sprint, s.sprint && !this.main ? 1 : 0, s.sprint ? 11 : 22, dt);
    this.slide = damp(this.slide, s.sliding ? 1 : 0, 11, dt);
    this.climb = damp(this.climb, s.climb || this.t < this.pushT ? 1 : 0, s.climb ? 26 : 12, dt);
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
      breathe = Math.sin(this.t * 1.3),
      drift = Math.sin(this.t * 0.85 + 1),
      arc = Math.sin(at * Math.PI),
      ch = s.charge || 0;
    let x = lerp(m.hip[0], -m.sight.x, at),
      y = lerp(m.hip[1], -m.sight.y, at) - arc * 0.012,
      z = lerp(m.hip[2], -m.ads, at),
      rx = arc * 2.2 + (m.hip[3] || 0) * (1 - at),
      ry = lerp(1.6 + (m.hip[4] || 0), 0, at),
      rz = arc * -5 + (m.hip[5] || 0) * (1 - at);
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
    // out of the way while the hands are on a ledge
    y -= 0.17 * this.climb;
    rx -= 34 * this.climb;
    rz += 14 * this.climb;
    // layers
    x += add[0] + bobX + this.mv.x.x + this.sPos.x.x + drift * 0.0009 * A;
    y += add[1] + bobY + this.mv.y.x + this.sPos.y.x + breathe * 0.0016 * (A * 0.85 + 0.03);
    z += add[2] + this.mv.z.x + this.sPos.z.x;
    rx += add[3] + Math.cos(ph * 2) * 0.55 * ba + this.sRot.x.x - this.sway.x.x + this.mv.y.x * -110 * (0.2 + 0.8 * A) + breathe * 0.18 * A;
    ry += add[4] + bobR * 0.8 + this.sRot.y.x + this.sway.y.x;
    rz += add[5] + bobR * -1.2 + this.sRot.z.x + this.sway.z.x;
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
    // hands follow the weapon without its spin
    pose.gm = pose.spin ? g.matrix.clone() : g.matrix;
    pose.gq = pose.spin ? g.quaternion.clone() : g.quaternion;
    if (pose.spin) {
      g.quaternion.multiply(new THREE.Quaternion().setFromEuler(E.set(pose.spin[3] * D, pose.spin[4] * D, pose.spin[5] * D)));
      g.updateMatrix();
    }
  }
  /** puts a hand on the keyframe track, or on its resting anchor */
  placeHand(h, tr, base, pose) {
    if (this.out) {
      const a = this.out.m.a[base];
      h.position.copy(a.p).applyMatrix4(this.old.matrix);
      h.quaternion.copy(this.old.quaternion).multiply(a.q);
      return;
    }
    const a = this.m.a,
      p = V(),
      q = new THREE.Quaternion();
    if (tr) trackHand(a, ...tr, p, q);
    else {
      p.copy(a[base].p);
      q.copy(a[base].q);
    }
    h.position.copy(p).applyMatrix4(pose.gm);
    h.quaternion.copy(pose.gq).multiply(q);
  }
  /** points the forearm at an elbow below the screen */
  aimArm(h, x, y, z) {
    const arm = h.userData.arm,
      w = arm.position.clone().applyQuaternion(h.quaternion).add(h.position),
      zz = V(x, y, z).sub(w).normalize(),
      xx = V(0, 1, 0).cross(zz).normalize();
    arm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, zz.clone().cross(xx), zz)).premultiply(h.quaternion.clone().invert());
  }
  /** puts a hand at [x, y, z, rx, ry, rz] in front of the camera, k: how far it is on its way there */
  freeHand(h, c, k = 1) {
    const q = new THREE.Quaternion().setFromEuler(E.set(c[3] * D, c[4] * D, c[5] * D));
    h.position.lerp(V(c[0], c[1], c[2]), k);
    h.quaternion.slerp(q, k);
  }
  placeHands(s, pose) {
    const at = smooth(s.ads),
      cam = pose.cam,
      climb = this.climb * (this.main ? 0 : 1),
      open = (cam && !pose.fist) || climb > 0.25,
      left = open ? this.ho : this.hl,
      elbow = [-0.3 + 0.06 * at, -0.44, 0.06];
    this.placeHand(this.hr, pose.rh, 'R', pose);
    this.placeHand(left, pose.lh, 'L', pose);
    if (this.m.guard) {
      // nothing to hold on to: the free fist stays up in front of the body
      const [x, y, z, ...r] = this.m.guard;
      this.freeHand(left, [x + this.gun.position.x * 0.12, y + (this.gun.position.y - this.m.hip[1]) * 0.35, z, ...r]);
    }
    if (cam) {
      this.freeHand(left, cam, pose.away);
      (pose.fist ? [-0.27, -0.3, 0.02] : [-0.34, -0.5, 0.1]).forEach((v, i) => (elbow[i] = lerp(elbow[i], v, pose.away)));
    }
    if (pose.blend > 0 && this.pP && !this.out) {
      left.position.lerp(this.pP, pose.blend);
      left.quaternion.slerp(this.pQ, pose.blend);
    }
    if (this.pump > 0.01) {
      // the free arm of a runner, against the one with the weapon
      const a = -Math.sin(this.phase);
      this.freeHand(left, [-0.2 + 0.03 * a, -0.17 + 0.045 * a, -0.27 - 0.07 * a, 34 + 14 * a, -22, 14], smooth(this.pump));
    }
    if (climb > 0.01) {
      // the ledge comes down past the eyes while the body goes up
      this.held = s.climb ? (this.held || 0) + s.dt : this.held || 0;
      const L = [...LEDGE];
      L[1] -= Math.min(0.22, this.held * 0.8);
      this.freeHand(left, L, smooth(climb));
    } else this.held = 0;
    this.ho.visible = open;
    this.hl.visible = !open;
    this.hr.visible = !pose.let;
    this.hr2.visible = !!pose.let;
    if (pose.let) {
      this.hr2.position.copy(this.hr.position);
      this.hr2.quaternion.copy(this.hr.quaternion);
    }
    this.nade.visible = pose.hold === 'grenade';
    this.orb.visible = pose.hold === 'orb';
    this.orbL.intensity = this.orb.visible ? 1.6 * pose.size : 0;
    const held = this.nade.visible ? this.nade : this.orb.visible ? this.orb : null;
    if (held) {
      held.position.set(-0.012, 0.035, -0.05).applyQuaternion(this.ho.quaternion).add(this.ho.position);
      held.quaternion.copy(this.ho.quaternion);
      held.scale.setScalar(held === this.orb ? pose.size * (1 + 0.08 * Math.sin(this.t * 40)) : 0.62);
    }
    // a hand that swings about takes its elbow along
    const swing = this.m.guard ? 0.5 : 0;
    this.aimArm(
      pose.let ? this.hr2 : this.hr,
      0.3 - 0.1 * at + (this.gun.position.x - this.m.hip[0]) * swing,
      -0.4 + (this.gun.position.y - this.m.hip[1]) * swing,
      0.14
    );
    this.aimArm(left, ...elbow);
  }
  updateFlash(dt, s, pose) {
    const m = this.m,
      ch = s.charge || 0,
      f = Math.max(0, (this.flashT -= dt) / 0.045);
    this.flash.visible = f > 0;
    if (f > 0) {
      const q = this.flashS * (0.55 + 0.45 * f);
      this.f1.scale.setScalar(0.2 * q);
      this.f2.scale.set(0.42 * q, 0.13 * q, 1);
      this.f3.scale.set(0.13 * q, 0.42 * q, 1);
      this.f2.position.z = this.f3.position.z = -0.1 * q;
      this.fm.opacity = f;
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
    for (const c of this.cases) fall(c, 0.75);
    for (const id in this.drops) fall(this.drops[id], 0.7);
  }
}
