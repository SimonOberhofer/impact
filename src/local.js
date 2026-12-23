// The local player: input to movement, weapon handling, camera and immediate feedback.
import { V, clamp, lerp, damp, smooth, rnd, dirFrom, angDiff, Spring } from './util.js';
import { Mover, MOVE } from './physics.js';
import { WEAPONS, HEAVY, ABILITIES, DEFAULT_LOADOUT } from './weapons/data.js';
import { chestOf } from './game/player.js';
import { Gunplay } from './local/gunplay.js';
import { Aim } from './local/aim.js';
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
    this.id = DEFAULT_LOADOUT.pri;
    this.gren = 1;
    this.mel = 1;
    this.sup = 0;
    this.dead = null;
    this.vm.onEvent = e => this.vmEvent(e);
    this.killV = 0;
    this.quickT = 0;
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
    this.quickT = 0;
    this.t = this.t || 0;
    const [mag, res] = WEAPONS[spe].start;
    this.inv = { [pri]: { mag: WEAPONS[pri].mag, res: Infinity }, [spe]: { mag, res } };
    this.heat = 0;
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
      this.hud.toast('Ammo', `${w.name} +${w.brick}`);
    } else if (k.y === 'heavy') {
      this.inv[HEAVY] = { mag: WEAPONS[HEAVY].mag, res: WEAPONS[HEAVY].reserve };
      this.slots[2] = HEAVY;
      this.hud.toast(WEAPONS[HEAVY].name, 'Press 3 or scroll');
      this.sup = Math.min(1, this.sup + 0.05);
    }
  }
  /** a headshot kill gives five seconds of faster reloads */
  get quick() {
    return this.quickT > this.t ? 0.68 : 1;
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
            r: 2.4,
            g: 2.6,
            b: 2.8,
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
            r: 2,
            g: 2.2,
            b: 2.4,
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
    this.gren = Math.min(1, this.gren + cd / ABILITIES.grenade.cd);
    this.mel = Math.min(1, this.mel + cd / ABILITIES.melee.cd);
    const was = this.sup;
    this.sup = Math.min(1, this.sup + cd / ABILITIES.super.cd);
    if (was < 1 && this.sup >= 1) {
      this.sound.play('heavy', { vol: 0.5, rate: 1.5 });
      this.hud.toast(`${ABILITIES.super.name} ready`, 'Press F');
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
      over: this.quickT > this.t ? 1 : 0,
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
    if (this.id === HEAVY && it.mag <= 0 && it.res <= 0 && this.t > this.next && !act) {
      this.slots[2] = null;
      const q = this.lastId === HEAVY || !this.inv[this.lastId] ? this.slots[0] : this.lastId;
      this.equip(q);
      delete this.inv[HEAVY];
    }
  }
  strike() {
    const t = this.near(ABILITIES.melee.range, 42);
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
    this.sound.play('punch', { vol: 1 });
    this.predict(t, ch ? ABILITIES.melee.dmg : ABILITIES.melee.base, false, c);
    this.shake = Math.min(1, this.shake + 0.45);
    this.input.rumble(0.8, 0.6, 120);
    this.fx.ball(c, 0.9, ch ? [2.6, 2.8, 3.2] : [1.2, 1.2, 1.3], 0.22);
    const f = V(d.x, 0, d.z).normalize();
    this.req({ k: 'hit', t: t.id, d: ch ? ABILITIES.melee.dmg : ABILITIES.melee.base, c: 0, w: 'melee', q: [f.x, 0.35, f.z] });
    if (ch) this.req({ k: 'push', t: t.id, v: [f.x * 12, 5.5, f.z * 12] });
    this.mv.vel.multiplyScalar(0.35);
  }
  slam() {
    const p = this.mv.pos.clone().add(V(0, 0.2, 0)),
      h = this.world.col.ray(p, V(0, -1, 0), 12);
    if (h) p.copy(h.point).add(V(0, 0.2, 0));
    this.G.boomFx(p, 's', this.G.myId);
    this.req({ k: 'boom', ty: 's', n: -1, p: [p.x, p.y, p.z] });
    this.G.area(this.me, p, BLAST.s);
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
  req(m) {
    this.G.req(m);
  }
}
Object.assign(Local.prototype, Gunplay, Aim);
