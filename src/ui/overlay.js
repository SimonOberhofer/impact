// Everything the HUD draws on its canvas: name plates, crosshair, hit markers, damage numbers, kill badges, radar.
import { V, clamp, damp, lerp, smooth } from '../util.js';
import { headOf } from '../game/player.js';
import { BLAST } from '../weapons/data.js';
import { zoneView } from '../game/zones.js';
import { AMBER, BLUE, RED, SHIELD, WHITE, font } from './dom.js';
import { SKULL, SKULL_CRACK, SKULL_FACE, SKULL_SHADE, iconPath } from './icons.js';
import { Reticle } from './reticle.js';
import { BOTTOM } from './frame.js';
import { Vitals, angleTo } from './vitals.js';

const BONE = [WHITE, '#b4bac3'], // a skull in the light and in the shade
  ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export class Overlay {
  constructor(canvas, { cam, game, local, sound, frame }) {
    Object.assign(this, { c: canvas, x: canvas.getContext('2d'), cam, game, local, frame });
    this.view = { W: 0, H: 0, cx: 0, cy: 0, u: 1 };
    this.t = 0;
    this.nums = [];
    this.side = 1; // damage numbers take turns left and right of the target
    this.marks = [];
    this.dirs = [];
    this.skulls = [];
    this.reticle = new Reticle();
    this.vitals = new Vitals(sound);
    this.theirs = new Vitals(sound); // of whoever a replay is about
  }
  resize(W, H, u) {
    this.d = Math.min(2, devicePixelRatio || 1);
    this.c.width = W * this.d;
    this.c.height = H * this.d;
    this.view = { W, H, cx: W / 2, cy: H / 2, u };
  }
  /** takes everything off the screen that belongs to the last fight */
  wipe() {
    this.nums = [];
    this.marks = [];
    this.dirs = [];
    this.skulls = [];
    this.vitals.splinters.length = 0;
    this.theirs.reset();
  }
  clear() {
    this.x.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.x.clearRect(0, 0, this.view.W, this.view.H);
  }
  hit(p, d, crit, at, sh) {
    const t = this.t,
      n = this.nums.find(q => q.p === p && t - q.t0 < 0.09);
    if (n) {
      n.v += d;
      n.crit ||= crit;
      n.t = 0;
    } else this.nums.push({ p, v: d, crit, sh, at: at.clone(), t: 0, t0: t, vx: (this.side *= -1) * (10 + Math.random() * 30), side: this.side });
    if (this.nums.length > 30) this.nums.shift();
    this.mark(crit ? 'crit' : sh ? 'shield' : 'body', clamp(d / 90, 0.25, 1));
  }
  /** hit markers: a new hit restarts the marker instead of piling up, a broken shield plays on top, a kill has the place to itself */
  mark(k, w = 1) {
    const base = k === 'body' || k === 'crit' || k === 'shield',
      kill = k === 'kill' || k === 'killc';
    if (!kill && this.marks.some(m => m.kill && m.t < 0.2)) return; // the hit that did it
    this.marks = this.marks.filter(m => !kill && !m.kill && !(base && m.base));
    this.marks.push({ k, w, base, kill, t: 0, T: { kill: 0.5, killc: 0.6, break: 0.34, crit: 0.3 }[k] || 0.22 });
  }
  badge(crit) {
    this.skulls = this.skulls.filter(s => this.t - s.t0 < 3);
    this.skulls.push({ t0: this.t, c: crit, x: 0 });
    if (this.skulls.length > 6) this.skulls.shift();
  }
  hurt(d, p) {
    this.vitals.hurt(d, p && angleTo(this.local.yaw, this.cam.position, p));
    if (!p) return;
    this.dirs = this.dirs.filter(d => d.p.distanceTo(p) > 2);
    this.dirs.push({ p: p.clone(), t: 0, w: clamp(d / 60, 0.5, 1.4) });
  }
  /** a name over a point of the world; left out where it would reach left of `from` */
  label(p, text, f, from = 0) {
    const q = this.project(p),
      x = this.x;
    if (!q) return;
    x.font = f;
    if (q[0] - x.measureText(text).width / 2 < from) return;
    x.textAlign = 'center';
    x.lineJoin = 'round';
    x.lineWidth = 4;
    x.strokeStyle = 'rgba(0,0,0,.65)';
    x.strokeText(text, q[0], q[1]);
    x.fillStyle = WHITE;
    x.fillText(text, q[0], q[1]);
  }
  /** world position to screen pixels, or null when behind the camera */
  project(p, out = V()) {
    out.copy(p).project(this.cam);
    return out.z > 1 || out.z < -1 ? null : [(out.x * 0.5 + 0.5) * this.view.W, (-out.y * 0.5 + 0.5) * this.view.H];
  }
  draw(dt) {
    this.t += dt;
    this.clear();
    const G = this.game,
      me = G.me,
      kill = this.marks.find(m => m.kill),
      show = kill ? smooth((kill.t / kill.T - 0.75) / 0.25) : 1; // the crosshair comes back as the kill marker goes
    if (G.phase !== 'play' && G.phase !== 'end') return;
    const eye = G.replay.eye;
    if (G.replay.clip) {
      const own = eye.w && !G.replay.ride; // not while the camera is out with a grenade
      if (own) this.reticle.draw(this.x, this.view, eye, this.cam, dt, show);
      // so that you find yourself in the eyes of the other one
      const me = G.replay.ghosts.get(G.myId);
      if (G.replay.clip.e.v === G.myId && me?.av.g.visible && !me.av.debris)
        this.label(headOf(me.s).add(V(0, 0.42, 0)), 'You', font(700, 16 * this.view.u));
      if (own) this.hitMarks(dt);
      if (own) this.theirs.draw(this.x, this.view, eye, dt, this.view.H * (1 - BOTTOM) - 16 * this.view.u);
      return this.frame.draw(this.x, this.view);
    }
    if (me) {
      this.plates(me);
      this.heavy();
      this.gadgets(me);
      this.objective.draw(this.x, this.view, this);
      if (me.alive && G.phase === 'play' && !G.wait) this.reticle.draw(this.x, this.view, this.local, this.cam, dt, show);
    }
    this.vitals.drawSplinters(this.x, this.view, dt);
    this.hitMarks(dt);
    this.badges(dt);
    this.numbers(dt);
    this.direction(dt);
    if (me?.alive && G.phase === 'play') this.grenades(me);
    if (me?.alive && G.phase === 'play') this.vitals.draw(this.x, this.view, me, dt);
    if (me && !this.frame.bars && G.phase === 'play') this.radar(me);
    this.frame.draw(this.x, this.view);
  }
  plates(me) {
    const x = this.x,
      u = this.view.u,
      G = this.game,
      L = this.local;
    for (const p of G.players.values()) {
      if (p === me || !p.alive) continue;
      const en = G.enemy(me, p),
        aimed = me.alive && L.aim?.p === p;
      if (aimed) p.plT = this.t;
      if (en && !(this.t - (p.plT || -9) < 0.45 && me.alive)) continue;
      const q = this.project(headOf(p.s).add(V(0, 0.36, 0)));
      if (!q) continue;
      const dist = this.cam.position.distanceTo(p.s.p),
        a = en ? 1 - smooth((this.t - p.plT - 0.2) / 0.25) : 0.85;
      x.globalAlpha = a;
      x.font = font(600, 15 * u);
      x.textAlign = 'center';
      x.fillStyle = en ? RED : BLUE;
      x.shadowColor = 'rgba(0,0,0,.7)';
      x.shadowBlur = 5;
      x.fillText(p.name, q[0], q[1] - 9 * u);
      if (en && p.against(me.id).run) {
        // this one still owes you
        const w = x.measureText(p.name).width;
        x.save();
        x.translate(q[0] - w / 2 - 20 * u, q[1] - 22 * u);
        x.scale(0.66 * u, 0.66 * u);
        x.fill(iconPath('skull'), 'evenodd');
        x.restore();
      }
      x.shadowBlur = 0;
      if (en || dist < 25) {
        const w = 62 * u,
          h = 3.5 * u;
        x.fillStyle = 'rgba(0,0,0,.6)';
        x.fillRect(q[0] - w / 2, q[1] - 4 * u, w, h);
        x.fillStyle = en ? RED : BLUE;
        x.fillRect(q[0] - w / 2, q[1] - 4 * u, (w * 0.5 * p.hp) / 100, h);
        x.fillStyle = SHIELD;
        x.fillRect(q[0], q[1] - 4 * u, (w * 0.5 * p.sh) / 100, h);
      }
      x.globalAlpha = 1;
    }
  }
  heavy() {
    const x = this.x,
      u = this.view.u,
      G = this.game;
    for (const k of G.picks.values()) {
      if (k.y === 'brick') continue;
      const q = this.project(k.p.clone().add(V(0, 1.5, 0)));
      if (!q) continue;
      const s = u * 0.8;
      x.save();
      x.translate(q[0], q[1]);
      x.fillStyle = 'rgba(0,0,0,.55)';
      x.beginPath();
      x.moveTo(0, -15 * u);
      x.lineTo(15 * u, 0);
      x.lineTo(0, 15 * u);
      x.lineTo(-15 * u, 0);
      x.fill();
      x.fillStyle = WHITE;
      x.scale(s, s);
      x.translate(-12, -12);
      x.fill(iconPath(k.y === 'crate' ? 'crate' : 'loadout'), 'evenodd');
      x.restore();
      x.font = font(600, 12 * u);
      x.textAlign = 'center';
      x.fillStyle = WHITE;
      x.fillText(Math.round(k.p.distanceTo(this.cam.position)) + ' m', q[0], q[1] + 28 * u);
    }
  }
  /** health and kind of a sentry or drone: the own side always, those of the enemy while they are in view */
  gadgets(me) {
    const x = this.x,
      u = this.view.u,
      G = this.game;
    for (const g of G.gadgets.values()) {
      const top = g.s.p.clone().add(V(0, 1.35, 0)),
        foe = G.enemy(me, g),
        q = this.project(top);
      if (!q || (foe && !G.world.col.los(this.cam.position, top))) continue;
      const w = 44 * u;
      x.save();
      x.translate(q[0], q[1] - 20 * u);
      x.globalAlpha = this.local.aim?.p === g ? 1 : 0.8;
      x.fillStyle = foe ? RED : BLUE;
      x.shadowColor = 'rgba(0,0,0,.8)';
      x.shadowBlur = 4;
      x.save();
      x.scale(0.85 * u, 0.85 * u);
      x.translate(-12, -12);
      x.fill(iconPath(g.y), 'evenodd');
      x.restore();
      x.shadowBlur = 0;
      x.fillStyle = 'rgba(0,0,0,.6)';
      x.fillRect(-w / 2, 14 * u, w, 3.5 * u);
      x.fillStyle = foe ? RED : BLUE;
      x.fillRect(-w / 2, 14 * u, (w * g.hp) / g.G.hp, 3.5 * u);
      x.restore();
    }
  }
  hitMarks(dt) {
    const x = this.x,
      { cx, cy, u } = this.view;
    for (const m of this.marks) {
      m.t += dt;
      const k = m.t / m.T;
      if (k >= 1) continue;
      const kl = m.kill,
        snap = ease(m.t / 0.07),
        out = smooth((k - 0.45) / 0.55);
      x.save();
      x.translate(cx, cy);
      if (kl) x.scale(m.w, m.w);
      x.globalAlpha = 1 - out;
      if (m.k === 'break') {
        this.edged(3 * (1 - k), SHIELD, () => {
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + 0.26,
              r = (16 + 26 * snap + 10 * k) * u;
            x.moveTo(Math.cos(a - 0.3) * r, Math.sin(a - 0.3) * r);
            x.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12);
            x.lineTo(Math.cos(a + 0.3) * r, Math.sin(a + 0.3) * r);
          }
        });
        x.restore();
        continue;
      }
      if (kl) this.slam(m.t, out, m.k === 'killc');
      else {
        const crit = m.k === 'crit',
          col = crit ? AMBER : m.k === 'shield' ? SHIELD : WHITE;
        this.cross(Math.PI / 4, lerp(4, 7, snap) + 2 * m.w + 3 * out, 7 + 4 * m.w, crit ? 2.6 : 2.2, col);
        if (crit) this.cross(0, 15 + 5 * snap, 5, 2.2, col);
      }
      x.restore();
    }
    this.marks = this.marks.filter(m => m.t < m.T);
  }
  /** the kill: four strokes come in fast from outside, hit thick and white, spring back and stay in red. With a headshot the blow
   *  throws four more outwards. Close to the target, so that it frames the spot and does not hide it */
  slam(t, out, head) {
    const since = t - 0.06,
      blow = since < 0 ? 0 : Math.exp(-since * 16),
      r = since < 0 ? lerp(30, 4, Math.pow(t / 0.06, 2)) : 7.5 - 3.5 * blow * Math.cos(since * 38) + 4 * out,
      rest = Math.round(lerp(59, 255, since < 0 ? 1 : clamp(1 - since / 0.07, 0, 1))),
      col = `rgb(255,${rest},${rest})`;
    this.cross(Math.PI / 4, r, 12, 3.2 + 2.2 * blow, col);
    if (head && since > 0) this.cross(0, 21 - 11 * blow + 4 * out, 6, 3 + 1.4 * blow, col);
  }
  /** four straight strokes around the middle, r away from it */
  cross(turn, r, len, W, col) {
    const { x } = this,
      { u } = this.view;
    this.edged(W, col, () => {
      for (let i = 0; i < 4; i++) {
        const c = Math.cos(turn + (i * Math.PI) / 2) * u,
          s = Math.sin(turn + (i * Math.PI) / 2) * u;
        x.moveTo(c * (r + W / 2), s * (r + W / 2));
        x.lineTo(c * (r + len - W / 2), s * (r + len - W / 2));
      }
    });
  }
  /** strokes a path with a dark edge all the way round, also at the ends of the lines */
  edged(W, col, path) {
    const { x } = this,
      { u } = this.view;
    x.lineCap = 'square';
    x.beginPath();
    path();
    for (const [w, c] of [
      [W + 2.2, 'rgba(0,0,0,.6)'],
      [W, col]
    ]) {
      x.lineWidth = w * u;
      x.strokeStyle = c;
      x.stroke();
    }
  }
  /** one skull per kill of the current run, slammed in from large */
  badges(dt) {
    const x = this.x,
      { cx, u } = this.view;
    if (this.skulls.length) {
      const L2 = this.skulls,
        last = this.t - L2[L2.length - 1].t0,
        fade = 1 - smooth((last - 1.7) / 0.4),
        // lower through a scope, where the target falls right below the crosshair
        y = this.view.cy + this.view.H * (0.118 + 0.09 * this.local.scoped);
      if (fade <= 0) this.skulls = [];
      else
        L2.forEach((s, i) => {
          const t = this.t - s.t0,
            big = i === L2.length - 1,
            tx = (i - (L2.length - 1) / 2) * 42 * u;
          s.x = t < 0.02 ? tx : damp(s.x, tx, 18, dt);
          const q = Math.min(1, t / 0.13),
            z =
              (big ? lerp(3.1, 1, 1 - Math.pow(1 - q, 3)) * (1 + 0.16 * Math.sin(Math.min(1, Math.max(0, t - 0.13) / 0.16) * Math.PI)) : 1) *
              1.25 *
              u;
          x.save();
          x.translate(cx + s.x, y);
          x.globalAlpha = Math.min(1, t / 0.05) * fade;
          x.scale(z, z);
          x.lineJoin = 'miter';
          x.strokeStyle = 'rgba(0,0,0,.8)';
          x.lineWidth = 2.4;
          x.stroke(SKULL);
          const [light, shade] = t < 0.1 ? [RED, RED] : BONE;
          x.fillStyle = light;
          x.fill(SKULL);
          x.fillStyle = shade;
          x.fill(SKULL_SHADE);
          x.fillStyle = '#0b0b0c';
          x.fill(SKULL_FACE);
          if (s.c && t > 0.1) this.crack(ease((t - 0.1) / 0.12));
          x.restore();
        });
    }
  }
  /** a hit to the head: a crack runs down from the top (k: how far) */
  crack(k) {
    const x = this.x;
    x.fillStyle = '#0b0b0c';
    x.save();
    x.beginPath();
    x.rect(-12, -15, 24, 18 * k);
    x.clip();
    x.fill(SKULL_CRACK);
    x.restore();
  }
  numbers(dt) {
    const x = this.x,
      u = this.view.u;
    for (const n of this.nums) {
      n.t += dt;
      if (n.t > 0.95) continue;
      const q = this.project(n.at);
      if (!q) continue;
      const pop = n.t < 0.1 ? lerp(1.55, 1, n.t / 0.1) : 1,
        a = 1 - smooth((n.t - 0.55) / 0.4),
        s = (n.crit ? 27 : 18) * u * pop;
      x.font = font(n.crit ? 900 : 700, s);
      x.textAlign = 'center';
      x.globalAlpha = a;
      const px = q[0] + (26 * n.side + n.vx * n.t) * u,
        py = q[1] - (14 + 62 * (1 - Math.pow(1 - Math.min(1, n.t), 2)) - 26 * n.t * n.t) * u;
      x.lineWidth = 3.5 * u;
      x.strokeStyle = 'rgba(0,0,0,.8)';
      x.lineJoin = 'round';
      x.strokeText(n.v, px, py);
      x.fillStyle = n.crit ? AMBER : n.sh ? SHIELD : WHITE;
      x.fillText(n.v, px, py);
      x.globalAlpha = 1;
    }
    this.nums = this.nums.filter(n => n.t < 0.95);
  }
  /** a grenade about to go off close by: which way it lies. The own one only counts once it has landed */
  grenades(me) {
    const x = this.x,
      { cx, cy, u } = this.view,
      G = this.game;
    for (const q of G.projs) {
      const by = G.players.get(q.id),
        d = q.p.distanceTo(me.s.p);
      if (q.ty !== 'g' || d > BLAST.g.r * 1.4 || !(by === me ? q.fuse >= 0 : by && G.enemy(me, by))) continue;
      const near = d < BLAST.g.r,
        turn = -angleTo(this.local.yaw, this.cam.position, q.p);
      x.save();
      x.translate(cx, cy);
      x.rotate(turn);
      x.translate(0, -170 * u);
      x.fillStyle = near ? RED : WHITE;
      x.beginPath();
      x.moveTo(0, -36 * u);
      x.lineTo(11 * u, -24 * u);
      x.lineTo(-11 * u, -24 * u);
      x.fill();
      x.rotate(-turn); // the icon itself stays upright
      x.fillStyle = 'rgba(8,8,9,.6)';
      x.beginPath();
      x.arc(0, 0, 21 * u, 0, 7);
      x.fill();
      x.scale(1.25 * u, 1.25 * u);
      x.translate(-12, -12);
      x.fillStyle = near ? RED : WHITE;
      x.fill(iconPath('grenade'), 'evenodd');
      x.restore();
    }
  }
  /** red wedges towards whoever is shooting at us */
  direction(dt) {
    const x = this.x,
      L = this.local,
      { cx, cy, u } = this.view;
    for (const d of this.dirs) {
      d.t += dt;
      const a = 1 - d.t / 1.3;
      if (a <= 0) continue;
      const slam = 1 - Math.pow(1 - Math.min(1, d.t / 0.09), 3);
      x.save();
      x.translate(cx, cy);
      x.rotate(-angleTo(L.yaw, this.cam.position, d.p));
      x.globalAlpha = Math.min(1, a * 1.5);
      // a broad wedge pointing at the attacker, knocked outwards by the hit
      const r = (84 + 40 * slam) * u,
        h = 15 * d.w * u,
        w = 0.34 * Math.sqrt(d.w);
      x.beginPath();
      x.arc(0, 0, r, -Math.PI / 2 - w, -Math.PI / 2 + w);
      x.lineTo(0, -r - h * 2.1);
      x.closePath();
      x.lineWidth = 3 * u;
      x.strokeStyle = 'rgba(0,0,0,.55)';
      x.stroke();
      x.fillStyle = RED;
      x.fill();
      x.restore();
    }
    this.dirs = this.dirs.filter(d => d.t < 1.3);
    x.globalAlpha = 1;
  }
  /** the beam of a UAV going round on the radar */
  sweep(cx, cy, r) {
    const x = this.x,
      a = this.t * 3;
    x.fillStyle = WHITE;
    for (let i = 0; i < 6; i++) {
      x.globalAlpha = 0.16 - i * 0.025;
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, r, a - (i + 1) * 0.16, a - i * 0.16);
      x.fill();
    }
    x.globalAlpha = 1;
  }
  /** nothing but noise: an enemy Counter-UAV */
  static(cx, cy, r) {
    const x = this.x;
    x.save();
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.clip();
    x.fillStyle = WHITE;
    for (let i = 0; i < 46; i++) {
      x.globalAlpha = 0.1 + Math.random() * 0.35;
      x.fillRect(cx + (Math.random() * 2 - 1) * r, cy + (Math.random() * 2 - 1) * r, (4 + Math.random() * 20) * this.view.u, 1.6 * this.view.u);
    }
    x.restore();
  }
  radar(me) {
    const x = this.x,
      u = this.view.u,
      G = this.game,
      r = 66 * u,
      cx = 40 * u + r,
      cy = this.view.H - 40 * u - r,
      yaw = this.local.yaw,
      R = 26;
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(8,8,9,.5)';
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,.24)';
    x.lineWidth = 1.2 * u;
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.moveTo(cx + r * 0.5, cy);
    x.arc(cx, cy, r * 0.5, 0, 7);
    x.stroke();
    const f = this.cam.aspect > 1.2 ? 0.82 : 0.6;
    x.fillStyle = 'rgba(255,255,255,.07)';
    x.beginPath();
    x.moveTo(cx, cy);
    x.arc(cx, cy, r, -Math.PI / 2 - f, -Math.PI / 2 + f);
    x.fill();
    const pt = (p, c, s, dy) => {
      const dx = p.x - me.s.p.x,
        dz = p.z - me.s.p.z,
        L = Math.hypot(dx, dz),
        k = Math.min(1, L / R) * r * 0.93,
        a = Math.atan2(dx, -dz) + yaw;
      const px = cx + Math.sin(a) * k,
        py = cy - Math.cos(a) * k;
      pt.x = px;
      pt.y = py;
      x.fillStyle = c;
      x.beginPath();
      if (dy > 2) {
        x.moveTo(px, py - s * 1.3);
        x.lineTo(px + s * 1.1, py + s);
        x.lineTo(px - s * 1.1, py + s);
      } else if (dy < -2) {
        x.moveTo(px, py + s * 1.3);
        x.lineTo(px + s * 1.1, py - s);
        x.lineTo(px - s * 1.1, py - s);
      } else x.arc(px, py, s, 0, 7);
      x.fill();
    };
    for (const k of G.picks.values()) if (k.y !== 'brick' && k.p.distanceTo(me.s.p) < R * 1.6) pt(k.p, WHITE, 3 * u, 0);
    for (const q of zoneView(G)) {
      pt(q.z.p, q.own, 7.5 * u, 0);
      const { x: zx, y: zy } = pt;
      x.font = font(900, 11 * u);
      x.textAlign = 'center';
      x.fillStyle = '#0b0b0c';
      x.fillText(q.l, zx, zy + 4 * u);
    }
    const n = performance.now(),
      seen = me.alive ? G.radarOf(me) : '';
    if (seen === 'uav') this.sweep(cx, cy, r);
    for (const g of G.gadgets.values())
      if (!G.enemy(me, g) && g.s.p.distanceTo(me.s.p) < R) {
        x.globalAlpha = 0.6;
        pt(g.s.p, BLUE, 2.6 * u, 0);
        x.globalAlpha = 1;
      }
    if (me.alive)
      for (const p of G.players.values()) {
        if (p === me || !p.alive) continue;
        const en = G.enemy(me, p),
          d = p.s.p.distanceTo(me.s.p);
        if (!en) {
          pt(p.s.p, BLUE, 3.6 * u, p.s.p.y - me.s.p.y);
          continue;
        }
        if (seen === 'jam') continue;
        // walking stays off the radar, sprinting, sliding, jumping and shooting do not
        const loud = seen || Math.hypot(p.s.v.x, p.s.v.z) > 6.8 || Math.abs(p.s.v.y) > 3 || n - p.spotT < 900;
        if (loud) p.rad = n;
        const a = 1 - (n - (p.rad || 0)) / 900;
        if (a > 0 && (seen || d < R)) {
          x.globalAlpha = a;
          pt(p.s.p, RED, 4 * u, p.s.p.y - me.s.p.y);
          x.globalAlpha = 1;
        }
      }
    if (seen === 'jam') this.static(cx, cy, r);
    x.fillStyle = WHITE;
    x.beginPath();
    x.moveTo(cx, cy - 5 * u);
    x.lineTo(cx + 4 * u, cy + 4 * u);
    x.lineTo(cx - 4 * u, cy + 4 * u);
    x.fill();
  }
}
