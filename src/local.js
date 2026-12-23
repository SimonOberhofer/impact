// The local player: input to movement, weapon handling, camera and immediate feedback.
import { V, clamp, lerp, damp, smooth, rnd, dirFrom, angDiff, Spring } from './util.js';
import { Mover, MOVE } from './physics.js';
import { WEAPONS, ABIL, falloff } from './weapons.js';
import { headOf, chestOf } from './game.js';
const D = Math.PI / 180,
  H = 1 / 120,
  IDLE = { x: 0, z: 0, jump: false };
export class Local {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.mv = new Mover(this.world.col);
    this.prev = V();
    this.acc = 0;
    this.yaw = this.pitch = 0;
    this.rec = [0, 0];
    this.recT = [0, 0];
    this.ads = 0;
    this.bloom = 0;
    this.shake = 0;
    this.dip = new Spring(3.6, 0.5);
    this.roll = 0;
    this.fovK = new Spring(5, 0.7);
    this.inv = {};
    this.id = 'sonntag';
    this.gren = 1;
    this.mel = 1;
    this.sup = 0;
    this.dead = null;
    this.vm.onEvent = e => this.vmEvent(e);
    this.killV = 0;
    this.glutT = 0;
    this.camR = 0;
    this.sw = [new Spring(2.2, 0.5), new Spring(2.2, 0.5)];
    this.range = 0;
    this.hurtV = 0;
    this.lowV = 0;
    this.flash = 0;
    this.sunT = 0;
    this.sun = 1;
    this.trail = 0;
  }
  get w() {
    return WEAPONS[this.id];
  }
  get it() {
    return this.inv[this.id];
  }
  get G() {
    return this.game;
  }
  get me() {
    return this.G.me;
  }
  reset() {
    this.gren = this.mel = 1;
    this.sup = 0;
  }
  spawn(p, yaw, pri, spe) {
    this.mv.reset(p, yaw);
    this.prev.copy(p);
    this.yaw = yaw;
    this.pitch = 0;
    this.dead = null;
    this.rec = [0, 0];
    this.recT = [0, 0];
    this.ads = 0;
    this.bloom = 0;
    this.next = 0;
    this.burst = 0;
    this.charge = 0;
    this.trig = 0;
    this.glutT = 0;
    this.t = this.t || 0;
    this.inv = { [pri]: { mag: WEAPONS[pri].mag, res: Infinity }, [spe]: { mag: Math.min(2, WEAPONS[spe].mag), res: spe === 'tuer' ? 2 : 1 } };
    this.slots = [pri, spe, null];
    this.id = pri;
    this.vm.set(pri);
    this.lastId = spe;
    this.superT = 0;
    this.sprintLock = 0;
    this.meleeCd = 0;
    this.sound.play('uiok', { vol: 0.5 });
    this.hud.spawned();
  }
  needsAmmo() {
    const s = this.slots?.[1];
    return s && this.inv[s].res < WEAPONS[s].reserveMax;
  }
  pickup(k) {
    this.sound.play('pickup', { vol: 0.8 });
    if (k.y === 'brick') {
      const s = this.slots[1],
        i = this.inv[s],
        w = WEAPONS[s];
      i.res = Math.min(w.reserveMax, i.res + w.brick);
      this.hud.toast('Munition', `${w.name} +${w.brick}`);
    } else if (k.y === 'heavy') {
      this.inv.polter = { mag: 1, res: 1 };
      this.slots[2] = 'polter';
      this.hud.toast('POLTERABEND', 'Taste 3 oder Mausrad');
      this.sup = Math.min(1, this.sup + 0.05);
    } else {
      this.hud.toast(k.tm === this.me.team ? 'Funke gerettet' : 'Funke +1', '');
      this.sup = Math.min(1, this.sup + 0.06);
    }
  }
  equip(id) {
    if (!id || id === this.id || !this.inv[id] || this.vm.busy === 'super') return;
    this.lastId = this.id;
    this.id = id;
    this.vm.set(id);
    this.charge = 0;
    this.burst = 0;
    this.ch?.stop();
    this.next = Math.max(this.next, this.t + this.w.equip * 0.82);
    this.sound.play('cloth', { vol: 0.5 });
  }
  cancelReload() {
    if (['reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'inspect'].includes(this.vm.busy)) {
      this.vm.stop();
      this.vm.rest();
      return true;
    }
  }
  reload() {
    const w = this.w,
      i = this.it;
    if ((this.vm.busy && this.vm.busy !== 'inspect') || i.mag >= w.mag || i.res <= 0 || this.burst) return;
    if (this.vm.fireC && (w.bolt || w.pump) && this.vm.fireC.t < this.vm.fireC.dur * 0.8) return void (this.wantR = true);
    this.wantR = false;
    this.charge = 0;
    if (w.shell) {
      this.empty = i.mag === 0;
      this.vm.play('rin', w.reloadIn * this.quick, () => this.shellIn());
    } else {
      const e = i.mag === 0 && WEAPONS[this.id].reloadE !== w.reload;
      this.vm.play(e ? 'reloadE' : 'reload', (e ? w.reloadE : w.reload) * this.quick);
    }
  }
  /** a headshot kill leaves the weapon glowing: faster reloads for five seconds */
  get quick() {
    return this.glutT > this.t ? 0.68 : 1;
  }
  shellIn() {
    const w = this.w,
      i = this.it;
    if (i.mag >= w.mag || i.res <= 0 || this.stopShell) {
      this.stopShell = false;
      this.vm.play(this.empty ? 'routp' : 'rout', this.empty ? 0.55 : w.reloadOut);
      this.empty = false;
    } else this.vm.play('rshell', w.shell * this.quick, () => this.shellIn());
  }
  vmEvent(e) {
    const i = this.it,
      w = this.w;
    if (!i) return;
    if (e === 'ammo') {
      const n = Math.min(w.mag - i.mag, i.res);
      i.mag += n;
      i.res -= n;
    } else if (e === 'ammo1') {
      i.mag++;
      i.res--;
    } else if (e === 'steam') {
      const m = this.vm.muzzleWorld(this.cam),
        d = this.dir();
      m.addScaledVector(d, -0.35);
      this.fx.smoke(m, V(0, 1, 0), 5, 0.09, 0.9, [0.6, 0.5, 0.45], 0.22);
    } else if (e === 'strike') this.strike();
    else if (e === 'release') {
      const o = this.cam.position.clone(),
        d = this.dir();
      const v = d
        .clone()
        .multiplyScalar(20)
        .add(V(0, 3.2, 0))
        .addScaledVector(this.mv.vel, 0.5);
      o.addScaledVector(d, 0.35).add(V(0, -0.06, 0));
      this.G.launch(this.me, 'g', o, v);
      this.hud.shots++;
    }
  }
  dir() {
    return dirFrom(this.yaw + this.rec[1], clamp(this.pitch + this.rec[0], -1.55, 1.55));
  }
  // ---------- frame
  update(dt, I) {
    this.t = (this.t || 0) + dt;
    const me = this.me,
      G = this.G,
      cam = this.cam,
      mv = this.mv,
      playing = me?.alive && G.phase === 'play';
    if (!playing)
      I = {
        ...I,
        ...IDLE,
        x: 0,
        z: 0,
        fire: false,
        fireEdge: false,
        ads: false,
        melee: false,
        grenade: false,
        super: false,
        reload: false,
        swap: 0,
        slot: -1,
        sprint: false,
        crouch: false
      };
    this.hurtV = damp(this.hurtV, 0, 3.5, dt);
    this.killV = damp(this.killV, 0, 5.5, dt);
    this.R.final.u.kill.value = this.killV;
    this.flash = damp(this.flash, 0, 9, dt);
    this.lowV = damp(this.lowV, me?.alive && me.sh <= 0 && me.hp < 60 ? 1 - me.hp / 75 : 0, 5, dt);
    this.R.final.u.hurt.value = this.hurtV;
    this.R.final.u.low.value = this.lowV;
    this.R.final.u.flash.value = this.flash;
    this.sound.setLow(this.dead ? 0.55 : this.lowV * 0.35);
    if (this.lowV > 0.2 && (this.hb = (this.hb || 0) - dt) < 0) {
      this.hb = 0.75;
      this.sound.play('heart', { vol: this.lowV, wet: 0 });
    }
    if (!me || !me.alive) {
      this.R.final.u.scope.value = 0;
      this.deathCam(dt);
      this.vm.update(dt, {
        ads: 0,
        speed: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
        dx: 0,
        dy: 0,
        sun: 1,
        sunDir: this.world.sun,
        mag: 1,
        hidden: true
      });
      return;
    }
    const w = this.w,
      it = this.it,
      S = this.set;
    if (I.adsEdge && S.adsToggle) this.adsOn = !this.adsOn;
    const wantAds = S.adsToggle && !I.pad ? this.adsOn : I.ads;
    // look
    const zoom = lerp(1, w.zoom, smooth(this.ads)),
      zs = lerp(1, S.adsSens / Math.pow(w.zoom, 0.92), smooth(this.ads));
    let ly = -I.lx * S.sens * 0.00115 * zs,
      lp = -I.ly * S.sens * 0.00115 * zs * (S.invert ? -1 : 1);
    if (I.pad) {
      const a = this.assist(I, dt);
      const c = x => Math.sign(x) * Math.pow(Math.abs(x), 1.7),
        q = (S.padSens ?? 5) * 0.62 * zs * a.slow;
      ly += -c(I.px) * q * dt + a.yaw;
      lp += -c(I.py) * q * 0.72 * dt * (S.invert ? -1 : 1) + a.pitch;
    }
    if (lp < 0 && this.recT[0] > 0) {
      const c = Math.min(this.recT[0], -lp);
      this.recT[0] -= c;
      this.rec[0] -= c;
      lp += c;
    }
    this.yaw += ly;
    this.pitch = clamp(this.pitch + lp, -1.53, 1.53);
    mv.yaw = this.yaw;
    mv.pitch = this.pitch;
    // movement at a fixed step
    const busy = this.vm.busy,
      act = busy === 'melee' || busy === 'throw' || busy === 'super';
    const mi = {
      ...I,
      ads: this.ads > 0.4,
      sprint: (I.sprint || (S.autoSprint && I.z < -0.5)) && !wantAds && !I.fire && this.t > this.sprintLock && !act && !this.charge
    };
    mv.speedMul = w.move;
    this.acc += dt;
    let first = true;
    while (this.acc >= H) {
      this.prev.copy(mv.pos);
      mv.step(first ? mi : { ...mi, jump: false, crouchEdge: false }, H);
      first = false;
      this.acc -= H;
      if (this.superT > 0) {
        this.superT -= H;
        if (this.superT < 0.3) mv.vel.set(mv.vel.x * 0.98, -30, mv.vel.z * 0.98);
        if (this.superT <= 0) this.slam();
      }
    }
    if (first && (mi.jump || mi.crouchEdge)) {
      if (mi.jump) mv.jumpBuf = 0.13;
      if (mi.crouchEdge) mv.wantSlide = true;
    }
    for (const p of this.world.map.pads)
      if (!mv.launched && Math.hypot(mv.pos.x - p.a.x, mv.pos.z - p.a.z) < p.r && Math.abs(mv.pos.y - p.a.y) < 0.5) {
        mv.vel.copy(p.v);
        mv.pos.y += 0.15;
        mv.grounded = false;
        mv.launched = 1;
        mv.jumps = 1;
        mv.sliding = false;
        this.sound.play('pad', { vol: 0.9 });
        this.fovK.kick(14);
        this.dip.kick(-1);
        for (let i = 0; i < 18; i++)
          this.fx.spawn({
            p: p.a.clone().add(V(rnd(-0.8, 0.8), 0.2, rnd(-0.8, 0.8))),
            v: V(p.v.x * 0.2, rnd(3, 9), p.v.z * 0.2),
            life: 0.6,
            r: 0.8,
            g: 3,
            b: 2.6,
            s0: 0.04,
            s1: 0.01,
            len: 0.1,
            k: 1
          });
      }
    for (const e of mv.ev) {
      if (e === 'jump') {
        this.sound.play('jump', { vol: 0.5 });
        this.dip.kick(0.35);
      } else if (e === 'jump2') {
        this.sound.play('jump2', { vol: 0.75 });
        this.dip.kick(0.6);
        for (let i = 0; i < 10; i++)
          this.fx.spawn({
            p: mv.pos.clone().add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))),
            v: V(rnd(-1.5, 1.5), rnd(-3, -1), rnd(-1.5, 1.5)),
            life: 0.35,
            r: 3,
            g: 1.5,
            b: 0.6,
            s0: 0.05,
            s1: 0.01
          });
      } else if (e === 'land') {
        const q = clamp((mv.landV - 2) / 14, 0, 1.4);
        if (q > 0.02) {
          this.sound.play('land', { vol: 0.25 + q * 0.7 });
          this.dip.kick(-1.9 * q - 0.3);
          this.vm.sPos.kick(0, -0.35 * q, 0);
          this.vm.sRot.kick(-60 * q, 0, rnd(-20, 20) * q);
          if (q > 0.5) this.input.rumble(0.4 * q, 0.2, 90);
        }
      } else if (e === 'slide') {
        this.slideS?.stop();
        this.slideS = this.sound.play('slide', { vol: 0.8 });
        this.fovK.kick(9);
        this.dip.kick(-0.5);
      } else if (e === 'mantle') {
        this.sound.play('cloth', { vol: 0.8 });
        this.dip.kick(-0.6);
        this.vm.sRot.kick(-70, 0, 60);
      }
    }
    mv.ev.length = 0;
    if (this.slideS && !mv.sliding) {
      this.slideS.stop();
      this.slideS = null;
    }
    if (mv.sliding && Math.random() < dt * 40) this.fx.smoke(mv.pos.clone(), V(0, 1, 0), 1, 0.35, 0.5);
    const hs = Math.hypot(mv.vel.x, mv.vel.z);
    if (mv.grounded && !mv.sliding && hs > 2) {
      this.stepD = (this.stepD || 0) + hs * dt;
      if (this.stepD > (mv.sprinting ? 2.9 : 2.35)) {
        this.stepD = 0;
        this.sf = !this.sf;
        this.sound.play(this.sf ? 'step0' : 'step1', { vol: mv.crouch > 0.5 ? 0.12 : mv.sprinting ? 0.5 : 0.32, wet: 0.12 });
      }
    }
    if (mv.pos.y < this.world.map.killY) {
      this.req({ k: 'fall' });
      mv.vel.set(0, 0, 0);
      mv.pos.y = this.world.map.killY + 0.01;
      if (!this.fell) {
        this.fell = true;
        setTimeout(() => (this.fell = false), 800);
      }
    }
    // abilities
    const cd = G.phase === 'play' ? dt : 0;
    this.gren = Math.min(1, this.gren + cd / ABIL.grenade.cd);
    this.mel = Math.min(1, this.mel + cd / ABIL.melee.cd);
    const was = this.sup;
    this.sup = Math.min(1, this.sup + cd / ABIL.super.cd);
    if (was < 1 && this.sup >= 1) {
      this.sound.play('heavy', { vol: 0.5, rate: 1.5 });
      this.hud.toast('FEIERABEND bereit', 'Taste F');
    }
    this.meleeCd -= dt;
    if (I.super && this.sup >= 1 && !act) {
      this.cancelReload();
      this.charge = 0;
      this.sup = 0;
      this.superT = 0.72;
      this.vm.play('super');
      this.req({ k: 'sup' });
      const f = dirFrom(this.yaw, 0);
      mv.impulse(V(f.x * 4, 10.5, f.z * 4));
      mv.launched = 0;
      mv.jumps = 2;
      this.fovK.kick(20);
      this.input.rumble(0.5, 0.8, 600);
    } else if (I.melee && !act && this.meleeCd <= 0) {
      this.cancelReload();
      this.charge = 0;
      this.burst = 0;
      this.meleeCd = 0.75;
      const t = this.near(5.8, 22);
      this.vm.play('melee');
      this.req({ k: 'slap' });
      if (t) {
        const d = t.s.p.clone().sub(mv.pos),
          L = d.length();
        if (L > 1.6) {
          d.y *= 0.6;
          d.normalize().multiplyScalar(Math.min(15, 5 + L * 2));
          mv.vel.copy(d);
          mv.grounded = false;
          mv.pos.y += 0.02;
        }
        this.fovK.kick(8);
      }
    } else if (I.grenade && !act && this.gren >= 1) {
      this.cancelReload();
      this.charge = 0;
      this.burst = 0;
      this.gren = 0;
      this.vm.play('throw');
    }
    // weapon switching
    if (!act) {
      if (I.slot >= 0 && this.slots[I.slot]) this.equip(this.slots[I.slot]);
      else if (I.swap) {
        const L = this.slots.filter(Boolean),
          i = L.indexOf(this.id);
        this.equip(L[(i + (I.swap > 0 ? 1 : -1) + L.length) % L.length]);
      }
    }
    if (I.reload || this.wantR) this.reload();
    if (it.mag <= 0 && it.res > 0 && this.t > this.next + 0.12 && !I.fireEdge && !busy) this.reload();
    if (I.inspect && !busy && this.ads < 0.1) this.vm.play('inspect');
    if (busy === 'inspect' && (I.fire || wantAds || mi.sprint)) this.cancelReload();
    // aim
    const rel = busy && busy !== 'inspect' && busy !== 'draw';
    const tgt = wantAds && !act && !rel && this.vm.sprint < 0.6 && !mv.sprinting ? 1 : 0;
    this.ads = clamp(this.ads + ((tgt ? 1 : -1.25) * dt) / w.ads, 0, 1);
    if (tgt && this.ads < 0.15 && !this.adsS) {
      this.adsS = true;
      this.sound.play('cloth', { vol: 0.35, rate: 1.4 });
      if (w.scoped) this.sound.play('scopein', { vol: 0.6, delay: w.ads * 0.5, wet: 0 });
    }
    if (!tgt) this.adsS = false;
    this.shootLogic(dt, I, act, busy);
    this.bloom = Math.max(0, this.bloom - dt * (w.mode === 'semi' ? 5.5 : 4.2) * (this.t > this.next ? 1.4 : 0.4));
    // recoil: quick rise, eased return
    for (let i = 0; i < 2; i++) {
      this.recT[i] = damp(this.recT[i], 0, this.t < (this.recHold || 0) ? 0 : w.kickRet, dt);
      this.rec[i] = damp(this.rec[i], this.recT[i], 48, dt);
    }
    // camera
    const a = this.acc / H,
      sinY = Math.sin(this.yaw),
      cosY = Math.cos(this.yaw),
      lx = mv.vel.x * cosY - mv.vel.z * sinY,
      lz = mv.vel.x * sinY + mv.vel.z * cosY;
    this.dip.step(dt);
    this.fovK.step(dt);
    this.camR = damp(this.camR, clamp(this.vm.camRoll || 0, -0.05, 0.05), 12, dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const sh = this.shake * this.shake * (S.shake ?? 1),
      T = this.t;
    this.roll = damp(this.roll, clamp(-lx * 0.0022, -0.02, 0.02) + (mv.sliding ? 0.045 : 0), 9, dt);
    this.sprF = damp(this.sprF || 0, mv.sprinting ? 1 : mv.sliding ? 1.4 : 0, 8, dt);
    cam.position.lerpVectors(this.prev, mv.pos, a);
    this.eyeH = damp(this.eyeH || mv.eye, mv.eye, 30, dt);
    cam.position.y += this.eyeH + this.dip.x * 0.09 * (1 - 0.5 * this.ads);
    const n = f => Math.sin(T * f) * 0.6 + Math.sin(T * f * 1.7 + 2) * 0.4;
    const bob = this.vm.bobA * (1 - this.ads) * 0.0035;
    cam.rotation.set(
      clamp(this.pitch + this.rec[0], -1.55, 1.55) + n(71) * 0.02 * sh + this.dip.v * 0.0016 + Math.cos(this.vm.phase * 2) * bob * 0.5,
      this.yaw + this.rec[1] + n(63) * 0.02 * sh,
      this.roll + this.camR + n(55) * 0.03 * sh + Math.sin(this.vm.phase) * bob,
      'YXZ'
    );
    this.R.setFov(zoom / (1 + (this.sprF * 0.07 + this.fovK.x * 0.006) * (1 - this.ads)));
    cam.updateMatrixWorld();
    const f = dirFrom(this.yaw, 0);
    this.sound.listener(cam.position, f);
    this.sunT -= dt;
    if (this.sunT < 0) {
      this.sunT = 0.08;
      this.sun = this.world.sunAt(cam.position);
    }
    const sc = w.scoped ? smooth((this.ads - 0.72) / 0.22) : 0;
    this.R.final.u.scope.value = sc * (w.fullScope ? 1 : 0.985);
    this.scoped = sc;
    const sx = this.sw[0],
      sy = this.sw[1];
    // the lens shadow follows fast turns a little, never enough to hide what you aim at
    const turn = v => clamp((v / Math.max(dt, 0.004)) * 0.012, -0.035, 0.035);
    sx.t = turn(ly) + Math.sin(this.t * 0.9) * 0.003;
    sy.t = turn(-lp) + Math.sin(this.t * 1.7) * 0.003;
    sx.step(dt);
    sy.step(dt);
    this.R.final.u.sw.value.set(clamp(sx.x, -0.06, 0.06), clamp(sy.x, -0.06, 0.06));
    if (sc > 0.5) {
      const h = this.world.col.ray(cam.position, this.dir(), 400);
      this.range = h ? h.dist : 999;
      if (this.aim?.p) this.range = Math.min(this.range, this.aim.p.s.p.distanceTo(cam.position));
    }
    this.glints(dt);
    this.vm.update(dt, {
      ads: this.ads,
      speed: hs,
      vx: lx,
      vy: mv.vel.y,
      vz: lz,
      grounded: mv.grounded,
      sprint: mv.sprinting,
      sliding: mv.sliding,
      dx: clamp((ly / Math.max(dt, 0.004)) * 1.1, -8, 8),
      dy: clamp((lp / Math.max(dt, 0.004)) * 1.1, -8, 8),
      sun: this.sun,
      sunDir: this.world.sun,
      glut: this.glutT > this.t ? 1 : 0,
      mag: this.it.mag,
      trigger: I.fire,
      charge: this.charge / (w.charge || 1),
      hidden: sc > 0.55
    });
    const s = me.s;
    s.p.copy(mv.pos);
    s.v.copy(mv.vel);
    s.yaw = this.yaw;
    s.pitch = this.pitch;
    s.grounded = mv.grounded;
    s.crouch = mv.crouch;
    s.sliding = mv.sliding;
    s.sprint = mv.sprinting;
    s.ads = this.ads > 0.5;
    s.weapon = this.id;
    this.lockOn();
    if (this.id === 'polter' && it.mag <= 0 && it.res <= 0 && this.t > this.next && !act) {
      this.slots[2] = null;
      const q = this.lastId === 'polter' || !this.inv[this.lastId] ? this.slots[0] : this.lastId;
      this.equip(q);
      delete this.inv.polter;
    }
  }
  shootLogic(dt, I, act, busy) {
    const w = this.w,
      it = this.it;
    if (I.fireEdge) this.trig = this.t + 0.14;
    const held = I.fire,
      press = this.trig > this.t;
    if (act) return;
    if (it.mag > 0 && press && busy && busy !== 'draw') {
      if (w.shell && ['rin', 'rshell'].includes(busy)) {
        if (!this.empty) {
          this.cancelReload();
        } else this.stopShell = true;
      } else if (busy !== 'routp') this.cancelReload();
    }
    const free = !this.vm.busy || (this.vm.busy === 'draw' && this.t >= this.next) || this.vm.busy === 'rout';
    const ready = free && this.t >= this.next && this.vm.sprint < 0.4;
    if (held || press) this.sprintLock = this.t + 0.18;
    if (press && it.mag <= 0 && ready && !this.burst) {
      this.trig = 0;
      this.sound.play('dry');
      this.vm.sRot.kick(20, 0, 10);
      if (it.res > 0) this.reload();
      return;
    }
    if (w.mode === 'charge') {
      if (held && it.mag > 0 && ready) {
        if (!this.charge) {
          this.ch = this.sound.play('charge', { vol: 0.8, vary: 0, rate: 0.72 / w.charge });
        }
        this.charge += dt;
        this.shake = Math.max(this.shake, (0.22 * this.charge) / w.charge);
        if (this.charge >= w.charge) {
          this.charge = 0;
          this.next = this.t + 60 / w.rpm;
          it.mag--;
          this.bolts = w.pellets;
          this.boltT = 0;
          this.kick(1);
          this.sound.play('gluh', { vol: 1 });
          this.vm.fire();
        }
      } else if (this.charge > 0) {
        this.charge = 0;
        this.ch?.stop();
      }
      if (this.bolts > 0) {
        this.boltT -= dt;
        while (this.bolts > 0 && this.boltT <= 0) {
          this.boltT += w.boltGap;
          this.bolts--;
          this.ray(1, w.pellets - this.bolts);
        }
      }
      return;
    }
    if (this.burst > 0) {
      while (this.burst > 0 && this.t >= this.bNext) {
        this.bNext = Math.max(this.bNext + 60 / w.burstRpm, this.t - dt);
        this.burst--;
        if (it.mag > 0) {
          it.mag--;
          this.fire();
        } else this.burst = 0;
      }
      return;
    }
    const go = w.mode === 'auto' ? held || press : press || (w.mode === 'burst' && held);
    if (!go || !ready || it.mag <= 0) return;
    if (w.mode === 'auto') {
      let n = 0;
      while (this.t >= this.next && it.mag > 0 && n++ < 3) {
        this.next = Math.max(this.next, this.t - dt) + 60 / w.rpm;
        it.mag--;
        this.fire();
      }
      this.trig = 0;
      return;
    }
    this.trig = 0;
    this.next = this.t + 60 / w.rpm;
    if (w.mode === 'burst') {
      this.burst = w.burst;
      this.bNext = this.t;
      return this.shootLogic(0, { fire: held }, act, null);
    }
    it.mag--;
    this.fire();
  }
  kick(k) {
    const w = this.w,
      a = lerp(1, 0.82, this.ads) * k;
    this.recT[0] += w.kick[0] * D * a * rnd(0.92, 1.08);
    this.recT[1] += w.kick[1] * D * a * rnd(-1, 1);
    this.recHold = this.t + 0.045;
    this.shake = Math.min(1, this.shake + 0.24 * w.shake);
    this.fovK.kick(w.shake * -5);
    if (this.scoped > 0.3) {
      this.sw[1].kick(-1.5 * w.shake);
      this.sw[0].kick(rnd(-0.6, 0.6) * w.shake);
    }
    this.input.rumble(0.35 * w.shake, 0.5 * w.shake, 50 + 40 * w.shake);
  }
  fire() {
    const w = this.w,
      id = this.id;
    this.hud.shots++;
    if (w.mode === 'rocket') {
      const d = this.dir(),
        o = this.cam.position
          .clone()
          .addScaledVector(d, 0.7)
          .add(V(0, -0.1, 0));
      this.G.launch(this.me, 'r', o, d.multiplyScalar(44));
      this.sound.play('polter');
      this.vm.fire();
      this.kick(1);
      this.fx.smoke(o, d.clone().negate(), 6, 0.5, 0.9);
      return;
    }
    this.ray(0);
    this.sound.play(id, { vol: id === 'dauer' ? 0.8 : 0.95, wet: 0.45, vary: 0.03 });
    if (this.it.mag <= 2 && w.mag > 5) this.sound.play('boltback', { vol: 0.5, rate: 1.5 });
    this.vm.fire();
    this.kick(1);
    this.bloom = Math.min(w.bloomMax, this.bloom + w.bloom);
  }
  ray(single) {
    const w = this.w,
      a = smooth(this.ads),
      o = this.cam.position.clone(),
      d = this.dir(),
      mv = this.mv,
      air = mv.grounded ? 0 : 0.7,
      spread = lerp(w.spread + this.bloom + Math.hypot(mv.vel.x, mv.vel.z) * 0.04 + air, w.adsSpread + this.bloom * 0.16 + air * 0.25, a) * 0.55,
      cone = w.cone ? lerp(w.cone, w.adsCone, a) : 0;
    const r = this.G.shoot(this.me, o, d, this.id, {
      spread,
      cone,
      magnet: w.magnet * lerp(0.62, 1, a) * (this.input.usingPad ? 1.6 : 1) * (this.id === 'fern' && a < 0.9 ? 0 : 1),
      n: single ? 1 : 0
    });
    const m =
      this.scoped > 0.5
        ? o
            .clone()
            .add(V(0, -0.12, 0))
            .addScaledVector(d, 0.8)
        : this.vm.muzzleWorld(this.cam);
    this.fx.light(m, 1, 0.62, 0.3, 9 * w.shake + 5, 24, 9);
    if (w.shake > 0.8) this.fx.smoke(m, d, 3, 0.12, 0.6, [0.5, 0.45, 0.4], 0.16);
    else if (Math.random() < 0.5) this.fx.smoke(m, d, 1, 0.07, 0.4, [0.5, 0.45, 0.4], 0.12);
    for (const e of r.ends) {
      const s = e.s;
      if (s.end.distanceTo(o) > 2.5) this.fx.tracer(m, s.end, w.tracer);
      if (!s.hit && s.wall) {
        this.fx.impact(s.wall.point, s.wall.normal, s.wall.mat, w.pellets ? 0.6 : this.id === 'fern' ? 1.6 : 1);
      }
    }
    if (r.ends[0].s.wall && !r.ends[0].s.hit) this.sound.play('step1', { pos: r.ends[0].s.wall.point, vol: 0.5, rate: 1.8, quiet: 30 });
    for (const h of r.hits) this.predict(h.p, h.d, h.crit, h.pt, h.dir);
    this.G.sendShot(this.me, this.id, r);
  }
  /** instant feedback on the shooter's side; the hit tone climbs as the target gets closer to going down */
  predict(p, d, crit, pt, dir) {
    const G = this.G,
      n = G.now();
    if (n - (p.spAt || 0) < 1200) d *= 0.2;
    if (n - (p.supAt || -1e9) < 1400) d *= 0.4;
    d = Math.round(d);
    if (n - (p.pendT || 0) > 600) p.pend = 0;
    const hp = p.hp + p.sh - (p.pend || 0) - d;
    if (!G.isHost) {
      p.pend = (p.pend || 0) + d;
      p.pendT = n;
    }
    const sh = p.sh > (G.isHost ? 0 : p.pend - d),
      left = clamp(hp / 200, 0, 1),
      at = pt || chestOf(p.s),
      v = dir || this.dir();
    this.hud.hit(p, Math.round(d), crit, at, sh);
    this.hud.hits++;
    this.sound.play(crit ? 'crit' : sh ? 'shieldhit' : 'hit', { vol: crit ? 0.9 : 0.62, rate: 1 + 0.3 * (1 - left), wet: 0, vary: 0.015 });
    p.av?.hit(sh, crit, v, d);
    this.fx.blood(at, v, crit, sh);
    this.sup = Math.min(1, this.sup + Math.min(d, 200) * 0.00018);
    this.input.rumble(0, crit ? 0.5 : 0.25, 40);
    // on a client the kill is certain once the damage adds up, so react now instead of one round trip later
    if (hp <= 0 && !G.isHost && !(n - (p.preK || 0) < 900)) {
      p.preK = n;
      this.killFeel(crit, this.G.time - (this.lastK ?? -9) < 4.2 ? (this.runK || 0) + 1 : 0);
    }
  }
  confirm(e, p) {
    p.pend = Math.max(0, (p.pend || 0) - e.d);
    if (e.br) {
      this.hud.mark('break');
      this.input.rumble(0.2, 0.4, 60);
    }
  }
  killFeel(c, run) {
    const S = this.sound;
    S.play(c ? 'critkill' : 'kill', { vol: 0.9, wet: 0.1, vary: 0.01 });
    S.play('crunch', { vol: c ? 0.85 : 0.6, wet: 0.04, vary: 0.05 });
    S.play(c ? 'confirmc' : 'confirm', { vol: 0.75, rate: Math.pow(2, [0, 2, 4, 5, 7, 9][clamp(run, 0, 5)] / 12), wet: 0.12, vary: 0, delay: 0.05 });
    this.hud.mark(c ? 'killc' : 'kill');
    this.shake = Math.min(1, this.shake + (c ? 0.2 : 0.12));
    this.fovK.kick(c ? -9 : -5);
    this.killV = c ? 1 : 0.6;
    this.input.rumble(0.6, c ? 0.8 : 0.4, 110);
  }
  killed(e, v) {
    this.runK = (e.m || 1) - 1;
    this.lastK = this.G.time;
    const S = this.sound;
    if (!(this.G.now() - (v.preK || 0) < 900)) this.killFeel(e.c, this.runK);
    v.preK = 0;
    const pts = this.hud.kill(e, v);
    this.sup = Math.min(1, this.sup + pts / 1250);
    this.gren = Math.min(1, this.gren + 0.12);
    if (e.w === 'faust') this.mel = Math.min(1, this.mel + 0.5);
    if (e.c && WEAPONS[e.w]) {
      if (!(this.glutT > this.t)) S.play('fuse', { vol: 0.5, rate: 0.8, delay: 0.22 });
      this.glutT = this.t + 5;
    }
  }
  /** enemy sniper scopes flash when they are aimed roughly at you */
  glints() {
    const o = this.cam.position,
      me = this.me;
    for (const p of this.G.players.values()) {
      if (!p.alive || p === me || !p.s.ads || p.s.weapon !== 'fern' || !this.G.enemy(me, p)) continue;
      const h = headOf(p.s),
        v = o.clone().sub(h),
        L = v.length();
      if (L < 9) continue;
      const f = dirFrom(p.s.yaw, p.s.pitch),
        c = v.dot(f) / L;
      if (c < 0.975 || !this.world.col.los(o, h)) continue;
      const k = smooth((c - 0.975) / 0.02) * (0.8 + 0.2 * Math.sin(this.t * 31 + p.id));
      h.addScaledVector(f, 0.35);
      this.fx.spawn({ p: h, life: 0.034, r: 5 * k, g: 6 * k, b: 7 * k, s0: 0.011 * L + 0.1, fade: 0 });
      this.fx.spawn({
        p: h,
        d: V(0, 1, 0).cross(f).normalize(),
        life: 0.034,
        r: 2 * k,
        g: 2.6 * k,
        b: 3.2 * k,
        s0: 0.014 + L * 0.001,
        len: 0.035 * L + 0.3,
        k: 1,
        fade: 0
      });
    }
  }
  near(range, deg) {
    let b = null,
      bs = 1e9;
    const o = this.cam.position,
      d = this.dir();
    for (const p of this.G.players.values()) {
      if (!p.alive || p.id === this.G.myId || !this.G.enemy(this.me, p)) continue;
      const c = chestOf(p.s),
        v = c.clone().sub(o),
        L = v.length();
      if (L > range) continue;
      const a = Math.acos(clamp(v.dot(d) / L, -1, 1)) / D;
      if (a > deg + 30 / L) continue;
      if (!this.world.col.los(o, c)) continue;
      if (a + L * 3 < bs) {
        bs = a + L * 3;
        b = p;
      }
    }
    return b;
  }
  strike() {
    const t = this.near(ABIL.melee.range, 42);
    this.shake = Math.min(1, this.shake + 0.25);
    if (!t) {
      const h = this.world.col.ray(this.cam.position, this.dir(), 2);
      if (h) {
        this.sound.play('thunk');
        this.fx.impact(h.point, h.normal, h.mat, 1);
        this.vm.sPos.kick(0, 0, 2);
      }
      return;
    }
    const ch = this.mel >= 1,
      d = this.dir();
    if (ch) this.mel = 0;
    const c = chestOf(t.s);
    this.sound.play('slap', { vol: 1 });
    this.predict(t, ch ? ABIL.melee.dmg : ABIL.melee.base, false, c);
    this.shake = Math.min(1, this.shake + 0.45);
    this.input.rumble(0.8, 0.6, 120);
    this.fx.ball(c, 0.9, ch ? [3, 1.4, 0.5] : [1.4, 1.2, 1], 0.22);
    const f = V(d.x, 0, d.z).normalize();
    this.req({ k: 'hit', t: t.id, d: ch ? ABIL.melee.dmg : ABIL.melee.base, c: 0, w: 'faust', q: [f.x, 0.35, f.z] });
    if (ch) this.req({ k: 'push', t: t.id, v: [f.x * 12, 5.5, f.z * 12] });
    this.mv.vel.multiplyScalar(0.35);
  }
  slam() {
    const p = this.mv.pos.clone().add(V(0, 0.2, 0)),
      h = this.world.col.ray(p, V(0, -1, 0), 12);
    if (h) p.copy(h.point).add(V(0, 0.2, 0));
    this.G.boomFx(p, 's', this.G.myId);
    this.req({ k: 'boom', ty: 's', n: -1, p: [p.x, p.y, p.z] });
    this.G.area(this.me, p, ABIL.super.r, ABIL.super.dmg, 'super');
    this.shake = 1;
    this.flash = 0.8;
    this.input.rumble(1, 1, 400);
  }
  shakeAt(p, r) {
    const d = this.cam.position.distanceTo(p);
    this.shake = Math.min(1, this.shake + clamp(1.1 - d / (r * 3.2), 0, 0.9));
    if (d < r) this.flash = Math.max(this.flash, 0.5 * (1 - d / r));
  }
  hurt(e, b) {
    this.hurtV = Math.min(1, this.hurtV + e.d / 110);
    this.shake = Math.min(1, this.shake + e.d / 260);
    this.sound.play('hurt', { vol: clamp(0.35 + e.d / 120, 0, 1), wet: 0 });
    if (e.br) this.sound.play('shieldbreak', { vol: 0.9, wet: 0.1 });
    if (b && b !== this.me) this.hud.dmgFrom(b.s.p);
    this.recT[0] += rnd(0.3, 1) * D * Math.min(1, e.d / 50);
    this.input.rumble(0.5, 0.3, 80);
    this.vm.sRot.kick(rnd(-60, 60), rnd(-40, 40), rnd(-60, 60));
  }
  die(e, b) {
    this.ch?.stop();
    this.dead = { t: 0, by: b && b.id !== this.G.myId ? b : null, e, p: this.cam.position.clone(), dir: this.dir() };
    this.sound.play('critkill', { vol: 0.5, rate: 0.6 });
    this.hud.died(e, b);
    this.bolts = 0;
    this.superT = 0;
    this.input.rumble(1, 1, 250);
  }
  deathCam(dt) {
    const c = this.cam,
      d = this.dead;
    if (!d) {
      const t = this.t * 0.05;
      c.position.set(Math.sin(t) * 26, 12, Math.cos(t) * 26);
      c.lookAt(0, 3, 0);
      this.R.setFov(1);
      c.updateMatrixWorld();
      return;
    }
    d.t += dt;
    const k = smooth(d.t / 0.8),
      back = V(d.dir.x, 0, d.dir.z)
        .normalize()
        .multiplyScalar(-3.2 * k);
    const base = d.p.clone();
    if (base.y < -8) base.y = -8;
    const to = base
        .clone()
        .add(back)
        .add(V(0, 0.9 * k, 0)),
      v = to.clone().sub(base),
      L = v.length();
    if (L > 0.05) {
      const h = this.world.col.ray(base, v.normalize(), L + 0.2);
      if (h) to.copy(base).addScaledVector(v, Math.max(0, h.dist - 0.25));
    }
    c.position.copy(to);
    const L2 =
      d.by?.alive && d.t > 0.5
        ? chestOf(d.by.s)
        : base
            .clone()
            .addScaledVector(d.dir, 4)
            .add(V(0, -0.8 * k, 0));
    this.look = this.look || L2.clone();
    if (d.t < 0.05) this.look.copy(base).addScaledVector(d.dir, 6);
    this.look.lerp(L2, 1 - Math.exp(-6 * dt));
    c.up.set(0, 1, 0);
    c.lookAt(this.look);
    this.R.setFov(1.05);
    c.updateMatrixWorld();
    this.sound.listener(c.position, this.look.clone().sub(c.position).normalize());
  }
  /** target under the reticle, for the red reticle and the name plate */
  lockOn() {
    const w = this.w,
      r = this.G.scan(this.me, this.cam.position, this.dir(), w, w.magnet * 0.7 + (w.cone || 0) * 0.5, 80);
    this.aim = r.hit ? { p: r.hit.p, crit: r.hit.crit && !r.hit.near, inR: r.hit.t < w.r1 * 0.92 } : null;
  }
  /** controller aim assist: friction near a target plus a share of its angular motion */
  assist(I, dt) {
    const o = this.cam.position,
      d = this.dir();
    let b = null,
      ba = 5;
    for (const p of this.G.players.values()) {
      if (!p.alive || p === this.me || !this.G.enemy(this.me, p)) continue;
      const c = chestOf(p.s),
        v = c.clone().sub(o),
        L = v.length();
      if (L > 45) continue;
      const a = Math.acos(clamp(v.dot(d) / L, -1, 1)) / D;
      if (a < Math.min(ba, 3 + 24 / L) && this.world.col.los(o, c)) {
        ba = a;
        b = { p, c, L, a };
      }
    }
    const r = { slow: 1, yaw: 0, pitch: 0 };
    if (b) {
      const y = Math.atan2(-(b.c.x - o.x), -(b.c.z - o.z)),
        p = Math.atan2(b.c.y - o.y, Math.hypot(b.c.x - o.x, b.c.z - o.z));
      r.slow = 0.55;
      if (this.aa?.p === b.p && (I.x || I.z || I.px || I.py)) {
        r.yaw = clamp(angDiff(this.aa.y, y), -0.05, 0.05) * 0.55;
        r.pitch = clamp(p - this.aa.q, -0.05, 0.05) * 0.4;
      }
      this.aa = { p: b.p, y, q: p };
    } else this.aa = null;
    return r;
  }
  req(m) {
    this.G.req(m);
  }
}
