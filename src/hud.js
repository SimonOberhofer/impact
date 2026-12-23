import { V, clamp, lerp, esc, angDiff, damp, smooth } from './util.js';
import { WEAPONS, CAUSE } from './weapons.js';
import { headOf } from './game.js';
import { TEAMCOL, TEAMNAME } from './game.js';
const $ = id => document.getElementById(id),
  INK = '#f6ecdc',
  HOT = '#ff5a34',
  CRIT = '#ffd447',
  ALLY = '#62dbe4';
const SKULLO = new Path2D(
    'M0-11C-7-11-10.5-6.5-10.5-1.5C-10.5 2-9 4-6.5 5.5V9.5Q-6.5 11-5 11H5Q6.5 11 6.5 9.5V5.5C9 4 10.5 2 10.5-1.5C10.5-6.5 7-11 0-11Z'
  ),
  SKULL = new Path2D(SKULLO);
SKULL.addPath(
  new Path2D(
    'M-7.4-1.4C-7.4-3.6-2-4-1.6-1.4C-1.4 .8-2.4 2-4.4 2C-6.4 2-7.4 .8-7.4-1.4ZM7.4-1.4C7.4-3.6 2-4 1.6-1.4C1.4 .8 2.4 2 4.4 2C6.4 2 7.4 .8 7.4-1.4ZM0 2.4L1.5 5.4H-1.5ZM-3.2 7.4H-2.2V11H-3.2ZM-.5 7.4H.5V11H-.5ZM2.2 7.4H3.2V11H2.2Z'
  )
);
const JOKES = [
  'Bitte einmal neu sortieren.',
  'Das war bestimmt Lag.',
  'Kurz durchatmen, lang aufregen.',
  'Immerhin schön gefallen.',
  'Die Sonne hat geblendet, klar.',
  'Zählt nicht, du warst nicht bereit.',
  'Nächstes Mal vielleicht mit Zielen.',
  'Du warst nah dran. Woran, weiß keiner.',
  'Ehrenrunde beginnt gleich.',
  'Der Boden sagt Hallo.'
];
export class Hud {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.c = $('ov');
    this.x = this.c.getContext('2d');
    this.nums = [];
    this.marks = [];
    this.dirs = [];
    this.med = [];
    this.shots = 0;
    this.hits = 0;
    this.icons = {};
    this.last = {};
    this.t = 0;
    this.resize();
  }
  resize() {
    const d = Math.min(2, devicePixelRatio || 1);
    this.c.width = innerWidth * d;
    this.c.height = innerHeight * d;
    this.d = d;
    this.W = innerWidth;
    this.H = innerHeight;
    this.u = clamp(innerHeight / 900, 0.7, 1.7);
    document.documentElement.style.setProperty('--u', this.u + 'px');
  }
  txt(id, v, html) {
    if (this.last[id] === v) return;
    this.last[id] = v;
    const e = $(id);
    if (html) e.innerHTML = v;
    else e.textContent = v;
  }
  sty(id, p, v) {
    const k = id + p;
    if (this.last[k] === v) return;
    this.last[k] = v;
    $(id).style.setProperty(p, v);
  }
  cls(id, c, on) {
    const k = id + '.' + c;
    if (this.last[k] === on) return;
    this.last[k] = on;
    $(id).classList.toggle(c, on);
  }
  spawned() {
    this.dirs = [];
    $('dead').hidden = true;
  }
  hit(p, d, crit, at, sh) {
    const t = this.t,
      n = this.nums.find(q => q.p === p && t - q.t0 < 0.09);
    if (n) {
      n.v += d;
      n.crit ||= crit;
      n.t = 0;
    } else this.nums.push({ p, v: d, crit, sh, at: at.clone(), t: 0, t0: t, vx: (Math.random() - 0.3) * 46, side: Math.random() < 0.5 ? -1 : 1 });
    if (this.nums.length > 30) this.nums.shift();
    this.mark(crit ? 'crit' : sh ? 'shield' : 'body', clamp(d / 90, 0.25, 1));
  }
  /** hit markers: a new hit restarts the marker instead of piling up; breaks and kills play on top */
  mark(k, w = 1) {
    const base = k === 'body' || k === 'crit' || k === 'shield';
    if (base) this.marks = this.marks.filter(m => !m.base);
    this.marks.push({
      k,
      w,
      base,
      t: 0,
      T: { kill: 0.5, killc: 0.62, break: 0.34, crit: 0.3 }[k] || 0.22,
      r: base ? (Math.random() - 0.5) * 0.12 : 0
    });
  }
  /** returns the points, which also charge the super */
  kill(e, v) {
    const M = [],
      I = [['Erledigt', 100, v.name]],
      mk = { 2: 'Doppelpack', 3: 'Dreierpack', 4: 'Viererbande', 5: 'Betriebsausflug', 6: 'Massenkündigung' },
      add = (n, p, big) => {
        I.push([n, p]);
        M.push([n, big]);
      };
    if (e.c) I.push(['Kopfschuss', 50]);
    if (e.m >= 2) add(mk[Math.min(e.m, 6)], 50 * (e.m - 1), 1);
    if (e.st === 5) add('Läuft bei dir', 100, 1);
    if (e.st === 8) add('Kaum auszuhalten', 150, 1);
    if (e.st === 12) add('Bitte melden Sie sich', 250, 1);
    if (e.w === 'super') add('Feierabend!', 25);
    if (e.w === 'faust') add('Backpfeife', 25);
    if (e.w === 'fall') add('Guten Flug', 25);
    if (e.gh) add('Letzter Gruß', 25);
    if (e.sd) add('Spielverderber', 50);
    if (e.rv) add('Rechnung beglichen', 25);
    if (e.lo) add('Knapp überlebt', 25);
    if (e.ds >= 38 && e.w !== 'fall') add('Fernbeziehung', 50);
    this.skulls = (this.skulls || []).filter(s => this.t - s.t0 < 3);
    this.skulls.push({ t0: this.t, c: e.c, x: 0 });
    if (this.skulls.length > 6) this.skulls.shift();
    for (const m of M.slice(0, 3)) this.med.push({ n: m[0], big: m[1] });
    return this.award(I);
  }
  /** score lines under the reticle: [reason, points, name] */
  award(I) {
    let sum = 0;
    for (const q of I) sum += q[1];
    if (!(this.t - (this.ptT ?? -9) < 2.4)) {
      this.ptS = 0;
      this.ptV = 0;
      $('ptl').innerHTML = '';
    }
    this.ptS += sum;
    this.ptT = this.t;
    const p = $('points'),
      n = $('ptn');
    p.className = 'on';
    n.className = '';
    void n.offsetWidth;
    n.className = 'go';
    I.forEach(([a, v, b], i) => {
      const d = document.createElement('div');
      d.className = 'pt' + (a === 'Kopfschuss' ? ' crit' : '');
      d.style.animationDelay = i * 0.07 + 's';
      d.innerHTML = `${esc(a)}${b ? ` <b>${esc(b)}</b>` : ''}${i ? ` <i>+${v}</i>` : ''}`;
      $('ptl').append(d);
    });
    while ($('ptl').children.length > 5) $('ptl').firstChild.remove();
    return sum;
  }
  points(a, b) {
    this.award([[a, 40, b]]);
  }
  toast(a, b) {
    $('toast').innerHTML = `<b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}`;
    $('toast').className = '';
    void $('toast').offsetWidth;
    $('toast').className = 'on';
  }
  feed(e, v, b) {
    const me = this.game.me,
      ic = this.icons[e.w],
      col = p => (p === me ? 'me' : this.game.mode.team ? (p.team === me?.team ? 'al' : 'en') : '');
    const d = document.createElement('div');
    d.className = 'fi' + (v === me || b === me ? ' mine' : '');
    d.innerHTML = `${b && b !== v ? `<b class="${col(b)}">${esc(b.name)}</b>` : ''}${ic ? `<img src="${ic}" alt="">` : `<i>${esc(CAUSE[e.w] || '')}</i>`}${e.c ? '<u></u>' : ''}<b class="${col(v)}">${esc(v.name)}</b>`;
    $('feed').append(d);
    while ($('feed').children.length > 5) $('feed').firstChild.remove();
    setTimeout(() => d.remove(), 6500);
  }
  dmgFrom(p) {
    this.dirs = this.dirs.filter(d => d.p.distanceTo(p) > 2);
    this.dirs.push({ p: p.clone(), t: 0 });
  }
  died(e, b) {
    const w = WEAPONS[e.w]?.name || CAUSE[e.w] || '';
    $('dead').hidden = false;
    $('deadT').innerHTML = b && b.id !== this.game.myId ? `Erledigt von <b>${esc(b.name)}</b>` : 'Das warst du selbst';
    $('deadW').textContent =
      b && b.id !== this.game.myId
        ? `${w}${e.c ? ', Kopftreffer' : ''}${e.hp ? `. Rest: ${e.hp} von 200` : ''}`
        : e.w === 'fall'
          ? 'Der Abgrund war stärker.'
          : `${w}, aus nächster Nähe.`;
    this.deadAt = this.t;
    this.rs = e.rs || 3.4;
    this.txt('deadJ', JOKES[(Math.random() * JOKES.length) | 0]);
  }
  proj(p, out = V()) {
    out.copy(p).project(this.cam);
    return out.z > 1 || out.z < -1 ? null : [(out.x * 0.5 + 0.5) * this.W, (-out.y * 0.5 + 0.5) * this.H];
  }
  draw(dt) {
    this.t += dt;
    const x = this.x,
      G = this.game,
      L = this.local,
      me = G.me,
      u = this.u,
      W = this.W,
      H = this.H;
    x.setTransform(this.d, 0, 0, this.d, 0, 0);
    x.clearRect(0, 0, W, H);
    if (G.phase !== 'play' && G.phase !== 'end') return;
    const cx = W / 2,
      cy = H / 2;
    // name plates
    if (me)
      for (const p of G.players.values()) {
        if (p === me || !p.alive) continue;
        const en = G.enemy(me, p),
          aimed = me.alive && L.aim?.p === p;
        if (aimed) p.plT = this.t;
        if (en && !(this.t - (p.plT || -9) < 0.45 && me.alive)) continue;
        const q = this.proj(headOf(p.s).add(V(0, 0.36, 0)));
        if (!q) continue;
        const dist = this.cam.position.distanceTo(p.s.p),
          a = en ? 1 - smooth((this.t - p.plT - 0.2) / 0.25) : 0.85;
        x.globalAlpha = a;
        x.font = `600 ${15 * u}px "Barlow Condensed"`;
        x.textAlign = 'center';
        x.fillStyle = en ? HOT : ALLY;
        x.shadowColor = 'rgba(0,0,0,.7)';
        x.shadowBlur = 5;
        x.fillText(p.name, q[0], q[1] - 9 * u);
        x.shadowBlur = 0;
        if (en || dist < 25) {
          const w = 62 * u,
            h = 3.5 * u;
          x.fillStyle = 'rgba(12,8,8,.65)';
          x.fillRect(q[0] - w / 2, q[1] - 4 * u, w, h);
          x.fillStyle = en ? HOT : ALLY;
          x.fillRect(q[0] - w / 2, q[1] - 4 * u, (w * 0.5 * p.hp) / 100, h);
          x.fillStyle = '#fff';
          x.fillRect(q[0], q[1] - 4 * u, (w * 0.5 * p.sh) / 100, h);
        }
        x.globalAlpha = 1;
      }
    // objective markers
    for (const k of G.picks.values()) {
      if (k.y === 'brick' || !me) continue;
      const q = this.proj(k.p.clone().add(V(0, 1.5, 0)));
      if (!q) continue;
      const own = k.y === 'spark' && k.tm === me.team;
      x.fillStyle = k.y === 'heavy' ? '#b98cff' : own ? ALLY : HOT;
      x.globalAlpha = 0.9;
      x.beginPath();
      const s = 5.5 * u;
      x.moveTo(q[0], q[1] - s);
      x.lineTo(q[0] + s, q[1]);
      x.lineTo(q[0], q[1] + s);
      x.lineTo(q[0] - s, q[1]);
      x.fill();
      x.font = `600 ${12 * u}px "Barlow Condensed"`;
      x.textAlign = 'center';
      x.fillText(Math.round(k.p.distanceTo(this.cam.position)) + ' m', q[0], q[1] - 9 * u);
      x.globalAlpha = 1;
    }
    if (me?.alive) this.reticle(x, cx, cy, u, dt);
    // hit markers
    for (const m of this.marks) {
      m.t += dt;
      const k = m.t / m.T;
      if (k >= 1) continue;
      const kl = m.k === 'kill' || m.k === 'killc',
        snap = 1 - Math.pow(1 - Math.min(1, m.t / (kl ? 0.12 : 0.07)), 3),
        out = smooth((k - 0.45) / 0.55);
      x.save();
      x.translate(cx, cy);
      x.globalAlpha = 1 - out;
      if (m.k === 'break') {
        x.strokeStyle = '#7deaff';
        x.lineWidth = 2.4 * u * (1 - k);
        x.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + 0.26,
            r = (16 + 26 * snap + 10 * k) * u;
          x.moveTo(Math.cos(a - 0.3) * r, Math.sin(a - 0.3) * r);
          x.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12);
          x.lineTo(Math.cos(a + 0.3) * r, Math.sin(a + 0.3) * r);
        }
        x.stroke();
        x.restore();
        continue;
      }
      const col = kl ? '#ff3b22' : m.k === 'crit' ? CRIT : m.k === 'shield' ? '#a5f1ff' : '#fff',
        r0 = (kl ? lerp(26, 9, snap) + 5 * out : lerp(4, 7, snap) + 2 * m.w + 3 * out) * u,
        len = (kl ? 14 : 6 + 4 * m.w + (m.k === 'crit' ? 2 : 0)) * u,
        W = (kl ? 3.4 : m.k === 'crit' ? 2.8 : 2) * u;
      x.rotate(Math.PI / 4 + m.r + (kl ? (1 - snap) * 0.5 : 0));
      for (const [w, c] of [
        [W + 2.2 * u, 'rgba(10,6,5,.6)'],
        [W, col]
      ]) {
        x.strokeStyle = x.fillStyle = c;
        x.lineWidth = w;
        x.lineCap = kl || m.k === 'crit' ? 'butt' : 'round';
        x.beginPath();
        for (let i = 0; i < 4; i++) {
          const c1 = Math.cos((i * Math.PI) / 2),
            s1 = Math.sin((i * Math.PI) / 2);
          x.moveTo(c1 * r0, s1 * r0);
          x.lineTo(c1 * (r0 + len), s1 * (r0 + len));
        }
        x.stroke();
      }
      if (m.k === 'crit' || m.k === 'killc') {
        x.rotate(-Math.PI / 4);
        const r = (kl ? 24 + 22 * snap : 15 + 5 * snap) * u;
        x.strokeStyle = CRIT;
        x.lineWidth = (kl ? 3 : 2) * u * (1 - k * 0.7);
        x.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          x.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          x.lineTo(Math.cos(a) * (r + (kl ? 14 : 5) * u), Math.sin(a) * (r + (kl ? 14 : 5) * u));
        }
        x.stroke();
      }
      x.restore();
    }
    this.marks = this.marks.filter(m => m.t < m.T);
    // kill badges: one skull per kill of the current run, slammed in from large
    if (this.skulls?.length) {
      const L2 = this.skulls,
        last = this.t - L2[L2.length - 1].t0,
        fade = 1 - smooth((last - 1.7) / 0.4),
        y = cy + H * 0.118;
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
              1.42 *
              u;
          x.save();
          x.translate(cx + s.x, y);
          x.globalAlpha = Math.min(1, t / 0.05) * fade;
          if (s.c && t < 0.55) {
            x.strokeStyle = CRIT;
            x.lineWidth = 2.2 * u * (1 - t / 0.55);
            x.beginPath();
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * 6.283 + 0.3,
                r = (20 + 34 * (1 - Math.pow(1 - t / 0.55, 3))) * u;
              x.moveTo(Math.cos(a) * r, Math.sin(a) * r);
              x.lineTo(Math.cos(a) * (r + 11 * u), Math.sin(a) * (r + 11 * u));
            }
            x.stroke();
          }
          x.scale(z, z);
          x.lineJoin = 'round';
          x.strokeStyle = 'rgba(16,8,6,.8)';
          x.lineWidth = 3;
          x.stroke(SKULLO);
          x.fillStyle = 'rgba(16,8,6,.8)';
          x.fill(SKULLO);
          x.fillStyle = t < 0.1 ? '#fff' : s.c ? CRIT : INK;
          x.fill(SKULL, 'evenodd');
          x.restore();
        });
    }
    // damage numbers
    for (const n of this.nums) {
      n.t += dt;
      if (n.t > 0.95) continue;
      const q = this.proj(n.at);
      if (!q) continue;
      const pop = n.t < 0.1 ? lerp(1.55, 1, n.t / 0.1) : 1,
        a = 1 - smooth((n.t - 0.55) / 0.4),
        s = (n.crit ? 25 : 20) * u * pop;
      x.font = `700 ${s}px "Barlow Condensed"`;
      x.textAlign = 'center';
      x.globalAlpha = a;
      const px = q[0] + (26 * n.side + n.vx * n.t) * u,
        py = q[1] - (14 + 62 * (1 - Math.pow(1 - Math.min(1, n.t), 2)) - 26 * n.t * n.t) * u;
      x.lineWidth = 3.5 * u;
      x.strokeStyle = 'rgba(16,9,7,.75)';
      x.lineJoin = 'round';
      x.strokeText(n.v, px, py);
      x.fillStyle = n.crit ? CRIT : n.sh ? '#b9f3ff' : '#fff';
      x.fillText(n.v, px, py);
      x.globalAlpha = 1;
    }
    this.nums = this.nums.filter(n => n.t < 0.95);
    // damage direction
    for (const d of this.dirs) {
      d.t += dt;
      const a = 1 - d.t / 1.3;
      if (a <= 0) continue;
      const an = angDiff(L.yaw, Math.atan2(-(d.p.x - this.cam.position.x), -(d.p.z - this.cam.position.z)));
      x.save();
      x.translate(cx, cy);
      x.rotate(-an);
      x.globalAlpha = a;
      x.strokeStyle = '#ff4326';
      x.lineWidth = 6 * u;
      x.beginPath();
      x.arc(0, 0, 118 * u, -Math.PI / 2 - 0.26, -Math.PI / 2 + 0.26);
      x.stroke();
      x.restore();
    }
    this.dirs = this.dirs.filter(d => d.t < 1.3);
    x.globalAlpha = 1;
    if (me) this.radar(x, u, me);
    this.dom(me, dt);
  }
  reticle(x, cx, cy, u, dt) {
    const L = this.local,
      w = L.w,
      id = L.id,
      a = smooth(L.ads),
      hot = L.aim && L.aim.inR,
      col = hot ? (L.aim.crit ? CRIT : HOT) : INK,
      sp = (this.sp = damp(this.sp || 0, L.bloom * 7 + Math.min(1, Math.hypot(L.mv.vel.x, L.mv.vel.z) / 9) * 5 + (L.mv.grounded ? 0 : 6), 26, dt));
    const ln = (pts, W = 2) => {
        for (const [lw, c] of [
          [W + 2, 'rgba(12,8,7,.45)'],
          [W, col]
        ]) {
          x.strokeStyle = c;
          x.lineWidth = lw * u;
          x.beginPath();
          for (const [x0, y0, x1, y1] of pts) {
            x.moveTo(cx + x0 * u, cy + y0 * u);
            x.lineTo(cx + x1 * u, cy + y1 * u);
          }
          x.stroke();
        }
      },
      arc = (r, a0, a1, W = 2) => {
        for (const [lw, c] of [
          [W + 2, 'rgba(12,8,7,.45)'],
          [W, col]
        ]) {
          x.strokeStyle = c;
          x.lineWidth = lw * u;
          x.beginPath();
          x.arc(cx, cy, r * u, a0, a1);
          x.stroke();
        }
      },
      dot = r => {
        x.fillStyle = 'rgba(12,8,7,.45)';
        x.beginPath();
        x.arc(cx, cy, (r + 1) * u, 0, 7);
        x.fill();
        x.fillStyle = col;
        x.beginPath();
        x.arc(cx, cy, r * u, 0, 7);
        x.fill();
      };
    x.lineCap = 'butt';
    if (L.scoped > 0.5) {
      x.globalAlpha = L.scoped;
      if (id === 'fern') {
        const R = (this.H * 0.41) / u;
        ln(
          [
            [-R, 0, -26, 0],
            [26, 0, R, 0],
            [0, 26, 0, R]
          ],
          1.6
        );
        for (let i = 1; i < 5; i++) ln([[-6, 26 + i * 26, 6, 26 + i * 26]], 1.4);
        dot(1.7);
        arc(26, 0.2, Math.PI - 0.2, 1.4);
        x.font = `600 ${15 * u}px "Barlow Condensed"`;
        x.textAlign = 'left';
        x.fillStyle = col;
        x.fillText(`${Math.round(Math.min(999, L.range || 0))} m`, cx + 36 * u, cy + 34 * u);
        x.textAlign = 'right';
        x.fillText('▮'.repeat(L.it.mag), cx - 36 * u, cy + 34 * u);
      } else {
        ln(
          [
            [-9, 13, 0, 0],
            [9, 13, 0, 0]
          ],
          2.4
        );
        ln(
          [
            [-60, 0, -24, 0],
            [24, 0, 60, 0]
          ],
          1.6
        );
        arc(92, Math.PI * 0.8, Math.PI * 1.2, 1.4);
        arc(92, -Math.PI * 0.2, Math.PI * 0.2, 1.4);
      }
      x.globalAlpha = 1;
      return;
    }
    if (L.vm.sprint > 0.5) return;
    const f = 1 - a;
    if (a > 0.02 && a < 1) x.globalAlpha = 1;
    const cone = w.cone ? ((Math.tan((lerp(w.cone, w.adsCone, a) * Math.PI) / 180) / Math.tan((this.cam.fov * Math.PI) / 360)) * this.H) / 2 / u : 0;
    if (id === 'sonntag') {
      if (f > 0.05) {
        x.globalAlpha = f;
        arc(13 + sp, 0, 7);
      }
      x.globalAlpha = 1;
      dot(1.7);
    } else if (id === 'dauer') {
      x.globalAlpha = Math.max(f, 0);
      const g = 7 + sp;
      ln([
        [-g - 8, 0, -g, 0],
        [g, 0, g + 8, 0],
        [0, g, 0, g + 8],
        [0, -g - 8, 0, -g]
      ]);
      x.globalAlpha = 1;
      if (f > 0.4) dot(1.3);
    } else if (id === 'amts') {
      x.globalAlpha = f;
      const g = 8 + sp;
      ln([
        [-g - 9, g * 0.3, -g, 0],
        [g, 0, g + 9, g * 0.3],
        [0, g, 0, g + 8]
      ]);
      dot(1.4);
      x.globalAlpha = 1;
    } else if (id === 'tuer') {
      const r = cone;
      for (let i = 0; i < 4; i++) arc(r, (i * Math.PI) / 2 + 0.35, ((i + 1) * Math.PI) / 2 - 0.35, 2.2);
      dot(1.3);
    } else if (id === 'gluh') {
      const r = Math.max(9, cone),
        c = L.charge / w.charge;
      arc(r + 3, Math.PI * 0.72, Math.PI * 1.28, 2.2);
      arc(r + 3, -Math.PI * 0.28, Math.PI * 0.28, 2.2);
      if (f > 0.5) dot(1.4);
      if (c > 0) {
        x.strokeStyle = CRIT;
        x.lineWidth = 3 * u;
        x.beginPath();
        x.arc(cx, cy, (r + 9) * u, Math.PI / 2 - Math.PI * c, Math.PI / 2 + Math.PI * c);
        x.stroke();
      }
    } else if (id === 'fern') {
      x.globalAlpha = f * 0.8;
      dot(1.8);
    } else if (id === 'polter') {
      const g = 20;
      for (const s of [-1, 1])
        ln([
          [s * g, -g, s * g, -g * 0.45],
          [s * g, g, s * g, g * 0.45],
          [s * g, -g, s * g * 0.5, -g],
          [s * g, g, s * g * 0.5, g]
        ]);
      dot(1.6);
    }
    x.globalAlpha = 1;
    if (L.it && L.it.mag === 0 && L.it.res <= 0) {
      x.font = `600 ${15 * u}px "Barlow Condensed"`;
      x.fillStyle = HOT;
      x.textAlign = 'center';
      x.fillText('Leer', cx, cy + 46 * u);
    }
  }
  radar(x, u, me) {
    const G = this.game,
      r = 66 * u,
      cx = 40 * u + r,
      cy = this.H - 40 * u - r,
      yaw = this.local.yaw,
      R = 26;
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(24,14,12,.46)';
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(246,236,220,.28)';
    x.lineWidth = 1.2 * u;
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.moveTo(cx + r * 0.5, cy);
    x.arc(cx, cy, r * 0.5, 0, 7);
    x.stroke();
    const f = this.cam.aspect > 1.2 ? 0.82 : 0.6;
    x.fillStyle = 'rgba(246,236,220,.08)';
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
    for (const k of G.picks.values()) if (k.y !== 'brick' && k.p.distanceTo(me.s.p) < R * 1.6) pt(k.p, '#b98cff', 3 * u, 0);
    const n = performance.now();
    if (me.alive)
      for (const p of G.players.values()) {
        if (p === me || !p.alive) continue;
        const en = G.enemy(me, p),
          d = p.s.p.distanceTo(me.s.p);
        if (!en) {
          pt(p.s.p, ALLY, 3.6 * u, p.s.p.y - me.s.p.y);
          continue;
        }
        const loud = Math.hypot(p.s.v.x, p.s.v.z) > 4.2 || Math.abs(p.s.v.y) > 3 || n - p.spotT < 900;
        if (loud) p.rad = n;
        const a = 1 - (n - (p.rad || 0)) / 900;
        if (a > 0 && d < R) {
          x.globalAlpha = a;
          pt(p.s.p, HOT, 4 * u, p.s.p.y - me.s.p.y);
          x.globalAlpha = 1;
        }
      }
    x.fillStyle = INK;
    x.beginPath();
    x.moveTo(cx, cy - 5 * u);
    x.lineTo(cx + 4 * u, cy + 4 * u);
    x.lineTo(cx - 4 * u, cy + 4 * u);
    x.fill();
  }
  dom(me, dt) {
    const G = this.game,
      L = this.local,
      on = !!me?.alive && G.phase === 'play';
    this.cls('hud', 'off', !on);
    const m = Math.max(0, Math.ceil(G.left));
    this.txt('time', `${(m / 60) | 0}:${String(m % 60).padStart(2, '0')}`);
    this.cls('time', 'hot', m <= 30 && G.phase === 'play');
    if (me) {
      let a, b, an, bn, ac, bc;
      if (G.mode.team) {
        a = G.teamScore[me.team];
        b = G.teamScore[1 - me.team];
        an = TEAMNAME[me.team];
        bn = TEAMNAME[1 - me.team];
        ac = TEAMCOL[me.team];
        bc = TEAMCOL[1 - me.team];
      } else {
        const o = [...G.players.values()].filter(p => p !== me).sort((p, q) => q.score - p.score)[0];
        a = me.score;
        b = o ? o.score : 0;
        an = 'Du';
        bn = o ? o.name : '';
        ac = me.color;
        bc = o?.color || '#888';
      }
      this.txt('sa', String(a));
      this.txt('sb', String(b));
      this.txt('na', an);
      this.txt('nb', bn);
      const l = G.mode.limit;
      this.sty('ba', 'width', Math.min(100, (a / l) * 100) + '%');
      this.sty('bb', 'width', Math.min(100, (b / l) * 100) + '%');
      this.sty('ba', 'background', ac);
      this.sty('bb', 'background', bc);
    }
    if (!$('dead').hidden && me) {
      const s = Math.max(0, this.rs - (this.t - this.deadAt));
      this.txt('deadC', me.alive ? '' : s > 0.05 ? `Zurück in ${s.toFixed(1).replace('.', ',')} s` : 'Gleich zurück');
      if (me.alive || G.phase !== 'play') $('dead').hidden = true;
    }
    if (this.med.length && !(this.medT > this.t)) {
      const q = this.med.shift(),
        e = $('medal');
      this.medT = this.t + 0.95;
      e.innerHTML = `<b>${esc(q.n)}</b>`;
      e.className = '';
      void e.offsetWidth;
      e.className = 'on' + (q.big ? ' big' : '');
      this.sound.play('medal', { vol: q.big ? 0.7 : 0.45, rate: q.big ? 1.12 : 1, wet: 0.2, vary: 0 });
    }
    if (this.ptT !== undefined) {
      const q = this.t - this.ptT;
      this.ptV = damp(this.ptV, this.ptS, 16, dt);
      this.txt('ptn', '+' + Math.round(this.ptV));
      this.cls('points', 'out', q > 2.1);
    }
    if (!on || !L.it) return;
    this.dsh = this.dsh === undefined ? 100 : damp(this.dsh, me.sh, 20, dt);
    this.dhp = this.dhp === undefined ? 100 : damp(this.dhp, me.hp, 20, dt);
    this.sty('sh', 'width', this.dsh.toFixed(1) + '%');
    this.sty('hp', 'width', this.dhp.toFixed(1) + '%');
    this.cls('vit', 'low', me.sh <= 0);
    this.cls('vit', 'full', me.sh >= 100 && me.hp >= 100);
    const w = L.w,
      it = L.it;
    this.txt('mag', String(it.mag));
    this.cls('mag', 'low', it.mag <= w.mag * 0.25);
    this.txt('res', it.res === Infinity ? '∞' : String(it.res));
    this.txt('wn', w.name);
    this.cls('ammo', 'glut', L.glutT > L.t);
    this.sty('glb', '--g', clamp((L.glutT - L.t) / 5, 0, 1).toFixed(2));
    const ic = this.icons[L.id];
    if (this.last.wi !== ic) {
      this.last.wi = ic;
      $('wi').src = ic || '';
    }
    const o = L.slots
      .filter(s => s && s !== L.id)
      .map(
        s =>
          `<div><img src="${this.icons[s] || ''}" alt=""><span>${L.inv[s].mag}${L.inv[s].res === Infinity ? '' : ' / ' + L.inv[s].res}</span></div>`
      )
      .join('');
    this.txt('oth', o, true);
    this.ab('ag', L.gren);
    this.ab('am', L.mel);
    this.sty('sup', '--p', L.sup.toFixed(3));
    this.cls('sup', 'rdy', L.sup >= 1);
    this.txt('supn', L.sup >= 1 ? 'Feierabend' : Math.floor(L.sup * 100) + ' %');
  }
  ab(id, v) {
    this.sty(id, '--p', v.toFixed(2));
    this.cls(id, 'rdy', v >= 1);
  }
}
