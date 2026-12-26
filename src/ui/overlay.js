// Everything the HUD draws on its canvas: name plates, crosshair, hit markers, damage numbers, medals. The radar has a file of its own.
import { V, clamp, damp, lerp, smooth } from '../util.js';
import { chestOf, headOf } from '../game/player.js';
import { BLAST, PLATES } from '../weapons/data.js';
import { tagged } from '../game/perks.js';
import { AMBER, BLUE, RED, SHIELD, WHITE, font } from './dom.js';
import { iconPath } from './icons.js';
import { MedalShow } from './medals.js';
import { Reticle } from './reticle.js';
import { BOTTOM, TOP } from './frame.js';
import { Vitals, angleTo } from './vitals.js';
import { Radar } from './radar.js';

/** the outline of somebody behind a wall: which bones a stroke goes through, and how thick it is (metres) */
const LIMBS = [
  [0.1, 'shL', 'thL', 'pelvis', 'thR', 'shR'],
  [0.1, 'ftL', 'shL'],
  [0.1, 'ftR', 'shR'],
  [0.26, 'pelvis', 'chest'],
  [0.22, 'chest', 'neck'],
  [0.09, 'hdL', 'faL', 'uaL', 'uaR', 'faR', 'hdR'],
  [0.21, 'neck', 'head']
];
/** seconds before the end in which it fades */
const FADES = 0.4;

const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export class Overlay {
  constructor(canvas, { cam, game, local, sound, frame, input }) {
    Object.assign(this, { c: canvas, x: canvas.getContext('2d'), cam, game, local, frame, keys: input.keys });
    this.view = { W: 0, H: 0, cx: 0, cy: 0, u: 1 };
    this.t = 0;
    this.nums = [];
    this.side = 1; // damage numbers take turns left and right of the target
    this.marks = [];
    this.dirs = [];
    this.medals = new MedalShow();
    this.reticle = new Reticle();
    this.vitals = new Vitals(sound);
    this.radar = new Radar({ cam, game, local });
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
    this.medals.clear();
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
      const own = eye.w && !G.replay.outside; // not while the camera is out with a grenade
      if (own) this.reticle.draw(this.x, this.view, eye, this.cam, dt, show);
      // so that you find yourself in the eyes of the other one
      const me = G.replay.ghosts.get(G.myId);
      if (G.replay.clip.e.v === G.myId && me?.av.g.visible && !me.av.debris)
        this.label(headOf(me.s).add(V(0, 0.42, 0)), 'You', font(700, 16 * this.view.u));
      if (own) this.hitMarks(dt);
      if (own) this.theirs.draw(this.x, this.view, eye, dt, 0, this.view.H * (1 - BOTTOM) - 16 * this.view.u);
      return this.frame.draw(this.x, this.view);
    }
    if (G.winners.on) return this.frame.draw(this.x, this.view);
    if (me) {
      this.behind(me);
      this.plates(me);
      this.heavy();
      this.gadgets(me);
      this.objective.draw(this.x, this.view, this);
      this.pings();
      if (me.alive && G.phase === 'play' && !G.wait) this.reticle.draw(this.x, this.view, this.local, this.cam, dt, show);
    }
    this.vitals.drawSplinters(this.x, this.view, dt);
    this.hitMarks(dt);
    this.numbers(dt);
    this.direction(dt);
    if (me?.alive && G.phase === 'play') {
      this.grenades(me);
      this.watched();
    }
    if (me?.alive && G.phase === 'play') this.vitals.draw(this.x, this.view, me, dt, this.local.going());
    if (me && !this.frame.bars && G.phase === 'play') this.radar.draw(this.x, this.view, me);
    this.frame.draw(this.x, this.view);
    // below the score, the zones or the next weapon, and below the black bar once dead
    const { H, u } = this.view;
    this.medals.step(dt);
    this.medals.draw(
      this.x,
      this.view,
      this.d,
      Math.max((G.zones.length ? (G.ms ? 112 : 96) : G.gunGame || G.mode.sides ? 96 : 62) * u, H * TOP * smooth(this.frame.bars) + 14 * u)
    );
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
        // the bar and the strokes of the own health, small, see vitals.js
        const w = 62 * u,
          n = p.traits.plates,
          each = (w + 2 * u) / n - 2 * u,
          bar = (X, Y, W, h, k, c) => {
            x.fillStyle = 'rgba(0,0,0,.6)';
            x.fillRect(X, Y, W, h);
            x.fillStyle = c;
            x.fillRect(X, Y, W * clamp(k, 0, 1), h);
          };
        bar(q[0] - w / 2, q[1], w, 3.5 * u, p.hp / 100, en ? RED : BLUE);
        for (let i = 0; i < n; i++) bar(q[0] - w / 2 + i * (each + 2 * u), q[1] - 4.5 * u, each, 2.8 * u, p.sh / PLATES.hp - i, SHIELD);
      }
      x.globalAlpha = 1;
    }
  }
  /** what a perk shows through walls: whoever was hit as an outline, and the grenades and machines of the enemy as their icon */
  behind(me) {
    const { x, game: G } = this,
      { u, H } = this.view,
      eye = this.cam.position,
      metre = H / 2 / Math.tan((this.cam.fov * Math.PI) / 360); // pixels for a metre at a distance of one
    if (me.traits.mark)
      for (const p of G.players.values()) {
        if (!p.alive || !tagged(G, me, p) || !p.av.g.visible || G.inSight(eye, chestOf(p.s))) continue;
        const at = n => this.project(p.av.b[n].getWorldPosition(V())),
          size = metre / Math.max(1, headOf(p.s).distanceTo(eye));
        x.globalAlpha = clamp((me.tags.get(p.id) - G.time) / FADES, 0, 1);
        x.lineCap = x.lineJoin = 'round';
        for (const [edge, col] of [
          [3 * u, 'rgba(0,0,0,.55)'],
          [0, RED]
        ]) {
          x.strokeStyle = col;
          for (const [thick, ...bones] of LIMBS) {
            const L = bones.map(at);
            if (L.includes(null)) continue;
            x.beginPath();
            for (const q of L) x.lineTo(...q);
            x.lineWidth = Math.max(1.5 * u, thick * size) + edge;
            x.stroke();
          }
        }
        x.globalAlpha = 1;
      }
    if (!me.traits.spot) return;
    const show = (p, id) => {
      const q = !G.inSight(eye, p) && this.project(p);
      if (!q) return;
      x.save();
      x.translate(q[0], q[1]);
      x.scale(0.9 * u, 0.9 * u);
      x.translate(-12, -12);
      x.lineJoin = 'round';
      x.lineWidth = 3;
      x.strokeStyle = 'rgba(0,0,0,.6)';
      x.stroke(iconPath(id));
      x.fillStyle = RED;
      x.fill(iconPath(id), 'evenodd');
      x.restore();
    };
    for (const q of G.projs) if (BLAST[q.ty].last && G.enemy(me, G.players.get(q.id) || me)) show(q.p, BLAST[q.ty].cause);
    for (const g of G.gadgets.values()) if (G.enemy(me, g)) show(g.s.p.clone().add(V(0, 0.6, 0)), g.y);
  }
  /** somebody aims at us, and nobody can say from where: an eye over the crosshair that opens and beats */
  watched() {
    const { x, local: L } = this,
      { cx, cy, u } = this.view,
      left = L.sensed - L.t;
    if (!(left > 0)) return;
    const s = 1.5 * u * (1 + 0.12 * Math.sin(L.t * 16));
    x.save();
    x.globalAlpha = clamp(left / 0.25, 0, 1);
    x.translate(cx, cy - 92 * u);
    x.scale(s, s);
    x.translate(-12, -12);
    x.lineJoin = 'round';
    x.lineWidth = 2.4;
    x.strokeStyle = 'rgba(0,0,0,.6)';
    x.stroke(iconPath('sense'));
    x.fillStyle = AMBER;
    x.fill(iconPath('sense'), 'evenodd');
    x.restore();
  }
  heavy() {
    const x = this.x,
      u = this.view.u,
      G = this.game;
    for (const k of G.picks.values()) {
      if (k.y !== 'heavy' && k.y !== 'crate') continue;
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
  /** what the own side has marked: enemies in red, where they were seen, everything else in white */
  pings() {
    const { x, view } = this,
      { u } = view;
    for (const { p, by, foe, y, t, T } of this.game.pings) {
      const q = this.project(p.clone().add(V(0, foe ? 0 : y ? 0.9 : 0.3, 0)));
      if (!q) continue;
      const far = Math.hypot(q[0] - view.cx, q[1] - view.cy) / u, // it fades near the crosshair, so that it never covers a target
        pop = 1 + 0.9 * Math.exp(-t * 14),
        s = (foe ? 11 : 9) * u * pop,
        [X, Y] = [q[0], q[1] - (foe ? 0 : 12 * u)];
      x.save();
      x.globalAlpha = clamp(far / 110, 0.35, 1) * smooth(clamp((T - t) / 0.6, 0, 1));
      x.translate(X, Y);
      x.beginPath();
      if (foe) {
        x.moveTo(0, s);
        x.lineTo(-s, -s * 0.75);
        x.lineTo(s, -s * 0.75);
      } else {
        // a pin: the tip is on the spot
        x.moveTo(0, s * 1.35);
        x.lineTo(-s, 0);
        x.lineTo(0, -s);
        x.lineTo(s, 0);
      }
      x.closePath();
      x.lineJoin = 'miter';
      x.lineWidth = 3.4 * u;
      x.strokeStyle = 'rgba(0,0,0,.6)';
      x.stroke();
      x.fillStyle = foe ? RED : WHITE;
      x.fill();
      x.font = font(700, 12 * u);
      x.textAlign = 'center';
      x.shadowColor = 'rgba(0,0,0,.8)';
      x.shadowBlur = 4;
      x.fillText(`${Math.round(p.distanceTo(this.cam.position))} m`, 0, s + 20 * u);
      if (by !== this.game.me && t < 2.2) x.fillText(by.name, 0, -s - 8 * u);
      x.restore();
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
      if (!q || (foe && !G.inSight(this.cam.position, top))) continue;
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
        this.edged(3 * (1 - k) * Math.sqrt(m.w), SHIELD, () => {
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + 0.26,
              r = (16 + (26 * snap + 10 * k) * m.w) * u;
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
      const px = q[0] + (48 * n.side + n.vx * n.t) * u,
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
      G = this.game,
      mine = !this.local.catch && G.catchable(me);
    for (const q of G.projs) {
      const by = G.players.get(q.id),
        d = q.p.distanceTo(me.s.p),
        { r, fuse, cause } = BLAST[q.ty];
      if (!((fuse && r && d < r * 1.4) || q === mine) || !(by === me ? q.fuse >= 0 : by && G.enemy(me, by))) continue;
      const near = d < r,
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
      x.fill(iconPath(cause), 'evenodd');
      x.restore();
      if (q === mine) this.key('use', cx, cy + 74 * u);
    }
  }
  /** the key for something that can be done right now */
  key(action, X, Y) {
    const x = this.x,
      { u } = this.view,
      name = this.keys.name(this.keys.of(action), true),
      h = 26 * u;
    x.font = font(800, 17 * u);
    x.textAlign = 'center';
    const w = Math.max(h, x.measureText(name).width + 14 * u);
    x.fillStyle = 'rgba(8,8,9,.75)';
    x.fillRect(X - w / 2, Y - h / 2, w, h);
    x.strokeStyle = WHITE;
    x.lineWidth = 1.6 * u;
    x.strokeRect(X - w / 2, Y - h / 2, w, h);
    x.fillStyle = WHITE;
    x.fillText(name, X, Y + 6 * u);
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
}
