// Weapon handling of the local player: switching, reloading, trigger logic, recoil and the instant hit feedback.
import { V, clamp, lerp, smooth, rnd } from '../util.js';
import { CAUSE, THROWS, WEAPONS, BLADE_CLIPS, FLASHCOL, HIP_MAGNET, QUICK, UNMANNED, hipSpread } from '../weapons/data.js';
import { FEEL, ringing } from '../weapons/feel.js';
import { chestOf, spotOf } from '../game/player.js';
const D = Math.PI / 180;

export const Gunplay = {
  equip(id) {
    if (!id || id === this.id || !this.inv[id] || this.vm.busy === 'super') return;
    this.keepMag();
    this.lastId = this.id;
    this.calling = null;
    this.dropCaught();
    // the new weapon starts at the hip; the picture glides back from the old zoom instead of jumping
    this.zoomLag *= lerp(1, this.w.zoom, smooth(this.ads));
    this.ads = 0;
    this.id = id;
    const { raise } = this.me.traits;
    this.vm.set(id, false, raise);
    this.charge = this.burst = this.bolts = 0;
    this.loose = 1;
    this.wantR = false;
    this.ch?.stop();
    this.next = Math.max(this.next, this.t + this.w.equip * 0.82 * raise);
  },
  cancelReload() {
    if (['reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'inspect', 'plate', 'plate2'].includes(this.vm.busy)) {
      this.keepMag();
      this.vm.stop();
      this.vm.rest();
      return true;
    }
  },
  /** the magazine is full */
  load() {
    const i = this.it,
      n = Math.min(this.w.mag - i.mag, i.res);
    i.mag += n;
    i.res -= n;
  },
  /** a reload is broken off: a magazine that is already in stays in */
  keepMag() {
    if (this.vm.passed('ammo')) this.load();
  },
  reload() {
    const w = this.w,
      i = this.it;
    if ((this.vm.busy && this.vm.busy !== 'inspect') || i.mag >= w.mag || i.res <= 0 || this.burst) return;
    if (this.vm.fireC && (w.bolt || w.pump) && this.vm.fireC.t < this.vm.fireC.dur * 0.8) return void (this.wantR = true);
    this.wantR = false;
    this.charge = 0;
    if (w.shell) {
      this.empty = i.mag === 0;
      this.stopShell = false;
      this.vm.play('rin', this.quick, () => this.shellIn());
    } else this.vm.play(i.mag ? 'reload' : 'reloadE', this.quick);
  },
  shellIn() {
    const w = this.w,
      i = this.it;
    if (i.mag >= w.mag || i.res <= 0 || this.stopShell) {
      this.stopShell = false;
      this.vm.play(this.empty ? 'routp' : 'rout');
      this.empty = false;
    } else this.vm.play('rshell', this.quick, () => this.shellIn());
  },
  vmEvent(e) {
    const i = this.it,
      w = this.w;
    if (!i) return;
    if (/^done:reload/.test(e)) this.load();
    else if (e === 'ammo1') {
      i.mag++;
      i.res--;
    } else if (e === 'steam') {
      const m = this.vm.muzzleWorld(this.cam),
        d = this.dir();
      m.addScaledVector(d, -0.35);
      this.fx.smoke(m, V(0, 1, 0), 5, 0.09, 0.9, [0.5, 0.52, 0.55], 0.22);
    } else if (e === 'plate') this.plated();
    else if (e === 'cut') this.cut();
    else if (e === 'light') this.G.ignite(this.vm.thingWorld(this.cam, 'torch', 0, 0.1, 0));
    else if (e === 'release' && !/^throw/.test(this.vm.busy)) this.calling && this.callIn();
    else if (e === 'release') this.toss({ throw2: 't2', throw3: 'spare' }[this.vm.busy] || 't1');
  },
  /** it leaves the hand: a grenade of the loadout, a throwing knife out of a kill, or what was caught */
  toss(key) {
    const back = this.catch,
      id = back || this.kit[key];
    if (!id) return;
    const T = THROWS[id],
      o = this.cam.position.clone(),
      d = this.dir(),
      v = d
        .clone()
        .multiplyScalar(T.speed)
        .add(V(0, T.lift, 0))
        .addScaledVector(this.mv.vel, 0.5);
    o.addScaledVector(d, 0.35).add(V(0, -0.06, 0));
    this.G.launch(this.me, T.ty, o, v, !!back);
    if (back) this.putBack();
    else this.bag[key]--;
    if (CAUSE[id]) this.shot();
  },
  /** for the accuracy after the match: a shot counts as one hit, however many pellets, bolts or people it takes */
  shot() {
    this.me.shots++;
    this.landed = false;
  },
  hitOnce() {
    if (!this.landed) this.me.hits++;
    this.landed = true;
  },
  shootLogic(dt, I, act, busy) {
    const w = this.w,
      it = this.it;
    if (I.fireEdge) this.trig = this.t + 0.14;
    const held = I.fire,
      press = this.trig > this.t;
    if (act) return;
    if (w.mode === 'blade') return this.blade(I);
    if (press && (this.vm.passed('ammo') || this.vm.sprint))
      this.trig = this.t + 0.14; // the magazine is in or the weapon is on its way up: the shot waits for the hands
    else if (it.mag > 0 && press && busy && busy !== 'draw') {
      if (w.shell && ['rin', 'rshell'].includes(busy)) {
        if (!this.empty) {
          this.cancelReload();
        } else this.stopShell = true;
      } else if (busy !== 'routp') this.cancelReload();
    }
    const free = !this.vm.busy || (this.vm.busy === 'draw' && this.t >= this.next) || this.vm.busy === 'rout';
    const ready = free && this.t >= this.next && !this.vm.sprint;
    if (held || press) this.sprintLock = this.t + 0.18;
    if (press && it.mag <= 0 && ready && !this.burst) {
      this.trig = 0;
      this.sound.play('all.dry');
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
          this.shot();
          this.kick(1);
          this.sound.play(this.id, { vol: 0.85, wet: ringing(this.id, this.roof) });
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
    if (w.mode === 'beam') return this.beam(dt, held && ready && it.mag > 0);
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
  },
  /** the knife: slashes that take turns, held or tapped, and a slow stab on the aim button */
  blade(I) {
    // a stab carries the last step
    if (this.leap && this.t < this.leapT) {
      const way = this.leap.s.p.clone().sub(this.mv.pos).setY(0),
        L = way.length();
      if (L > 1.5) {
        this.mv.vel.x = (way.x / L) * 6.5;
        this.mv.vel.z = (way.z / L) * 6.5;
      }
    }
    if (I.adsEdge) this.stabT = this.t + 0.2;
    const w = this.w,
      heavy = this.stabT > this.t,
      busy = this.vm.busy;
    if (!heavy && !I.fire && this.trig <= this.t) return;
    this.sprintLock = this.t + 0.3;
    if (this.t < this.next || (busy && !['draw', 'inspect', ...BLADE_CLIPS].includes(busy))) return;
    this.trig = this.stabT = 0;
    this.side = heavy ? 0 : this.t - this.next < 0.5 && this.side === 1 ? 2 : 1;
    this.next = this.t + (heavy ? w.stab.every : 60 / w.rpm);
    const s = heavy ? 3 : this.side;
    this.heavy = heavy;
    this.vm.play(BLADE_CLIPS[s]);
    this.swing(s);
    this.shot();
    // a stab carries you the last step
    this.leap = heavy && this.near(3.8, 24);
    this.leapT = this.t + 0.32;
  },
  /** the moment the blade arrives */
  cut() {
    const { w, heavy } = this,
      t = this.near(heavy ? w.stab.reach : w.r0, heavy ? 24 : 34),
      d = this.dir();
    this.shake = Math.min(1, this.shake + (heavy ? 0.2 : 0.1));
    if (!t) {
      const h = this.world.col.ray(this.cam.position, d, 1.9);
      if (!h) return;
      this.sound.play('clang', { vol: 0.5 });
      this.fx.impact(h.point, h.normal, h.mat, 0.7);
      this.vm.sRot.kick(40, rnd(-60, 60), rnd(-60, 60));
      return;
    }
    const c = chestOf(t.s),
      hit = this.G.cut(this.me, t, heavy);
    this.hitOnce();
    this.sound.play(heavy ? 'stab' : 'cut', { vol: heavy ? 1 : 0.8 });
    this.vm.impact();
    this.shake = Math.min(1, this.shake + (heavy ? 0.35 : 0.2));
    this.input.rumble(heavy ? 0.8 : 0.4, 0.5, heavy ? 120 : 70);
    this.predict(t, hit.d, 'knife', hit.back, c);
    this.req({ k: 'hit', t: t.id, d: hit.d, c: hit.back ? 1 : 0, w: 'knife', q: [d.x, 0.2, d.z], ...this.G.style(this.me) });
  },
  /** steady beam: damage climbs while it stays on somebody and drops off quickly when it slips */
  beam(dt, on) {
    const w = this.w,
      it = this.it;
    if (!on) {
      // between two of its ticks it is still on
      if (this.t - this.beamT > 0.12) {
        // not after a change of weapon
        if (this.t - this.beamT < 0.4) this.sound.play('beamstop', { wet: 0.1 });
        this.beamT = NaN;
      }
      this.heat = Math.max(0, this.heat - dt * 2.5);
      return;
    }
    while (this.t >= this.next && it.mag > 0) {
      this.next = Math.max(this.next, this.t - dt) + 60 / w.rpm;
      it.mag--;
      this.fire();
      this.heat = clamp(this.heat + (this.onTarget ? 1 : -1.6) * (60 / w.rpm / w.rampTime), 0, 1);
    }
  },
  /** in automatic fire the weapon climbs and then sways from side to side, the same way every time, so it can be learned */
  kick(k) {
    const w = this.w,
      auto = w.mode === 'auto',
      row = (this.row = this.t - (this.kickT ?? -9) > 0.25 ? 0 : this.row + 1),
      side = auto ? 0.6 * Math.sin(row * 0.5) + rnd(-0.35, 0.35) : rnd(-1, 1),
      a = lerp(1, 0.82, this.ads) * this.loose * k;
    this.kickT = this.t;
    // a machine gun settles into its own fire: what is left of its spread and recoil. After a short pause it starts over
    if (w.steady) this.loose = lerp(1, w.steadyTo, Math.min(1, row / w.steady));
    this.recT[0] += w.kick[0] * D * a * rnd(0.92, 1.08);
    this.recT[1] += w.kick[1] * D * a * side;
    this.recHold = this.t + 0.045;
    this.shake = Math.min(1, this.shake + 0.24 * w.shake);
    this.jolt(this.id, side);
    if (this.scoped > 0.3) {
      this.sw[1].kick(-1.5 * w.shake);
      this.sw[0].kick(rnd(-0.6, 0.6) * w.shake);
    }
    this.input.rumble(0.35 * w.shake, 0.5 * w.shake, 50 + 40 * w.shake);
  },
  /** what the view does with a shot besides the recoil: it opens up and tilts, both without moving the aim */
  jolt(id, side) {
    const { punch, twist } = FEEL[id];
    this.fovK.kick(-punch);
    this.rollK.bump(twist * D * rnd(0.7, 1.2) * (side < 0 ? 1 : -1));
  },
  /** a barrel that has fired for a while smokes on once the trigger is released, the more the longer it was held */
  smoulder(dt) {
    const hot = clamp((this.vm.fumes - 0.2) / 1.1, 0, 1),
      m = this.vm.muzzleWorld(this.cam);
    if (hot && this.t > this.recHold + 0.16 && this.scoped < 0.3 && this.w.mode !== 'blade' && !this.vm.busy)
      this.fx.wisp(m, this.smokeAt || m, hot * (1 - 0.7 * this.ads), this.vm.lit, dt);
    this.smokeAt = m;
  },
  fire() {
    const w = this.w,
      id = this.id;
    this.shot();
    if (w.mode === 'launch') {
      const d = this.dir(),
        o = this.cam.position
          .clone()
          .addScaledVector(d, 0.7)
          .add(V(0, -0.1, 0));
      this.G.launch(this.me, w.shot, o, d.clone().multiplyScalar(w.speed));
      this.sound.play(id, { wet: ringing(id, this.roof) });
      this.vm.fire();
      this.kick(1);
      this.fx.smoke(o, d.clone().negate(), 6, 0.5, 0.9);
      return;
    }
    this.ray(0);
    if (w.mode === 'beam') {
      this.beamT = this.t;
      if (this.sound.hold('beam', id, { wet: 0.1, keep: 0.2 })) this.sound.play('beamstart', { wet: 0.1 });
    } else this.sound.play(id, { vol: 0.95, wet: ringing(id, this.roof), vary: 0.025 });
    // the magazine runs out: fast weapons sound more and more hollow over its last 40 percent, at most 15 shots, the others click with their last two shots
    if ((w.burstRpm || w.rpm) >= 500) {
      const empty = 1 - this.it.mag / Math.min(15, w.mag * 0.4);
      if (empty > 0) this.sound.play('low', { vol: 0.85 * empty ** 1.6, rate: 0.9 + 0.1 * empty, wet: 0, vary: 0.02 });
    } else if (this.it.mag <= 2 && w.mag > 5) this.sound.play('all.dry', { vol: 0.6, rate: 1.2 });
    this.vm.fire();
    this.kick(1);
    this.bloom = Math.min(w.bloomMax, this.bloom + w.bloom);
  },
  ray(single) {
    const w = this.w,
      a = smooth(this.ads),
      o = this.cam.position.clone(),
      d = this.dir(),
      mv = this.mv,
      sight = (w.adsSpread + this.bloom * 0.16 + (mv.grounded ? 0 : 0.175)) * 0.55 * this.loose,
      spread = lerp(hipSpread(w, this), sight, a),
      cone = w.cone ? lerp(w.cone, w.adsCone, a) : 0;
    const r = this.G.shoot(this.me, o, d, this.id, {
      spread,
      cone,
      magnet: w.magnet * lerp(HIP_MAGNET, 1, a) * (this.input.usingPad ? 1.6 : 1) * (w.aimOnly && a < 0.9 ? 0 : 1),
      n: single ? 1 : 0,
      mult: w.ramp ? 1 + w.ramp * Math.min(1, this.heat) : 1
    });
    const through = this.scoped > 0.5,
      m = through
        ? o
            .clone()
            .add(V(0, -0.12, 0))
            .addScaledVector(d, 0.8)
        : this.vm.muzzleWorld(this.cam);
    const [r1, g1, b1] = FLASHCOL[w.tracer];
    // through a scope the muzzle is out of sight, only a hint of its light and smoke reaches the picture
    const k = through ? this.fx.near(m) : 1;
    this.fx.light(m, r1 / 4, g1 / 4, b1 / 4, (9 * w.shake + 5) * (through ? 0.3 : 1), 24, 9);
    this.fx.gunsmoke(m, d, FEEL[this.id].smoke * k, Math.min(1, this.vm.fumes / 1.4), this.vm.lit, 1 - 0.45 * this.ads);
    r.ends.forEach(({ s }, i) => {
      if (s.end.distanceTo(o) > 2.5) this.fx.tracer(m, s.end, w.tracer);
      if (!s.hit) this.G.struck(o, s.end, s.wall, w.pellets ? 0.6 : w.fullScope ? 1.6 : 1, i === 0 && [1, 50]);
    });
    this.onTarget = r.hits.length > 0;
    if (this.onTarget) this.hitOnce();
    for (const h of r.hits) this.predict(h.p, h.d, this.id, h.crit, h.pt, h.dir);
    this.G.sendShot(this.me, this.id, r);
  },
  /** instant feedback on the shooter's side; the hit tone climbs as the target gets closer to going down and reaches the pitch of the kill */
  predict(p, d, w, crit, pt, dir) {
    const G = this.G,
      n = G.now();
    if (G.time < p.safe) d *= 0.2;
    if (!this.awaits(p)) p.pend = 0;
    const due = p.pend || 0;
    // what is on its way to the host has come off already
    d = p.gadget ? Math.round(d) : G.worn(p, d, w, { hp: p.hp - Math.max(0, due - p.sh), sh: Math.max(0, p.sh - due) }).d;
    const hp = p.hp + p.sh - due - d;
    if (!G.isHost) {
      p.pend = (p.pend || 0) + d;
      p.pendT = n;
    }
    const sh = p.sh > (G.isHost ? 0 : p.pend - d),
      at = pt || chestOf(p.s),
      v = dir || this.dir();
    this.showHit(p, d, crit, at, sh, hp);
    p.av?.hit(sh, crit, v, d, at);
    this.fx.blood(at, v, crit, sh);
    // on a client the kill is certain once the damage adds up, so react now instead of one round trip later
    if (hp <= 0 && !p.gadget && !G.isHost && !(n - (p.preK || 0) < 900)) {
      p.preK = n;
      this.killFeel(crit, this.G.time - (this.lastK ?? -9) < 4.2 ? (this.runK || 0) + 1 : 0);
    }
  },
  /** marker, number and tone of an own hit, the same wherever it came from: weapon, fire, sentry or drone. sh: it met a shield, hp: health and shield it left */
  showHit(p, d, crit, at, sh, hp) {
    this.hud.hit(p, Math.round(d), crit, at, sh);
    if (sh && crit) this.sound.play('shieldhit', { vol: 0.4, wet: 0, vary: 0.02 }); // the head, but the shield still held
    this.sound.play(crit ? 'crit' : sh ? 'shieldhit' : 'hit', {
      vol: crit ? 0.9 : 0.62,
      rate: 1 - 0.23 * clamp(hp / 200, 0, 1),
      wet: 0,
      vary: hp > 0 ? 0.015 : 0
    });
    this.input.rumble(0, crit ? 0.5 : 0.25, 40);
  },
  /** damage dealt to p that the host has not confirmed yet */
  awaits(p) {
    return p.pend > 0 && this.G.now() - p.pendT <= 600;
  },
  /** the host says that p, a player or a gadget, was hit */
  confirm(e, p) {
    const { sh = 0 } = e,
      { replay, winners } = this.G;
    if (!UNMANNED.includes(e.w)) p.pend = Math.max(0, (p.pend || 0) - e.d);
    // nobody could foretell this one. Not into a film, there it would look like a hit of the one who is shown
    else if (!replay.clip && !winners.on) this.showHit(p, e.d, !!e.c, spotOf(p.s, e.p), sh > 0 || !!e.br, e.hp + sh);
    if (e.br) {
      this.hud.mark('break', e.br > 1 ? 1 : 0.55);
      this.input.rumble(0.2, 0.4, 60);
    }
  },
  /** run: kills just before this one, every one of them adds to it */
  killFeel(c, run) {
    const S = this.sound,
      more = 1 + 0.1 * clamp(run, 0, 5);
    // the shot keeps its crack, then steps back for a moment so that the kill is what you hear
    S.duck();
    S.play(c ? 'critkill' : 'kill', { vol: 0.9, wet: 0.1, vary: 0, front: true });
    S.play('confirm', {
      vol: c ? 0.4 : 0.6,
      rate: Math.pow(2, [0, 2, 4, 5, 7, 9][clamp(run, 0, 5)] / 12),
      wet: 0.12,
      vary: 0,
      delay: 0.05,
      front: true
    });
    this.hud.mark(c ? 'killc' : 'kill', more);
    this.shake = Math.min(1, this.shake + (c ? 0.24 : 0.12) * more);
    this.fovK.kick((c ? -11 : -5) * more);
    this.R.final.u.kill.value = this.killV = c ? 1 : 0.6;
    this.input.rumble(0.6, c ? 0.8 : 0.4, 110);
  },
  killed(e, v) {
    this.runK = (e.m || 1) - 1;
    this.lastK = this.G.time;
    if (!(this.G.now() - (v.preK || 0) < 900)) this.killFeel(e.c, this.runK);
    v.preK = 0;
    this.hud.kill(e, v);
    this.recharge(0.12);
    const { spare, load, rush } = this.me.traits;
    if (e.w === 'knife' && spare) this.bag.spare = spare;
    if (load && this.w.mode !== 'blade') {
      if (!/^plate/.test(this.vm.busy)) this.cancelReload();
      this.load();
      this.sound.play('all.dry', { vol: 0.5, rate: 0.8 });
    }
    if (rush !== 1) this.fovK.kick(12);
    if (e.c && WEAPONS[e.w] && e.w !== 'knife') this.quickT = this.t + QUICK.dur;
  }
};
