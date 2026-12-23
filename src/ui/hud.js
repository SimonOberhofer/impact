// The HUD: score, health, ammunition, abilities, kill lines, medals and the kill feed. Canvas parts live in overlay.js.
import { clamp, damp, esc } from '../util.js';
import { CAUSE, ULTS, WEAPONS } from '../weapons/data.js';
import { TEAMCOL, TEAMNAME } from '../game/player.js';
import { $, replay } from './dom.js';
import { icon, iconUrl } from './icons.js';
import { Overlay } from './overlay.js';
import { Objective } from './objective.js';

const MULTI = { 2: 'Double Kill', 3: 'Triple Kill', 4: 'Quad Kill', 5: 'Penta Kill', 6: 'Annihilation' };
const STREAK = { 5: ['Killing Spree', 100], 8: ['Unstoppable', 150], 12: ['Untouchable', 250] };

export class Hud {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.overlay = new Overlay($('ov'), ctx);
    this.overlay.objective = this.objective = new Objective(this);
    this.icons = Object.fromEntries(Object.keys(CAUSE).map(k => [k, iconUrl(k)]));
    this.medals = [];
    this.last = {};
    this.shots = this.hits = 0;
    this.t = 0;
    for (const [id, key, name] of [
      ['ag', 'Q', 'grenade'],
      ['am', 'E', 'melee']
    ])
      $(id).innerHTML = icon(name) + `<kbd>${key}</kbd>`;
    this.resize();
  }
  resize() {
    const u = clamp(innerHeight / 900, 0.7, 1.7);
    document.documentElement.style.setProperty('--u', u + 'px');
    this.overlay.resize(innerWidth, innerHeight, u);
  }
  // DOM writes only when a value has changed
  txt(id, v, html) {
    if (this.last[id] === v) return;
    this.last[id] = v;
    $(id)[html ? 'innerHTML' : 'textContent'] = v;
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

  // ---------- events
  spawned() {
    this.overlay.dirs = [];
    this.overlay.vitals.reset();
    $('dead').hidden = true;
  }
  hit(p, d, crit, at, shield) {
    this.overlay.hit(p, d, crit, at, shield);
  }
  mark(k, w) {
    this.overlay.mark(k, w);
  }
  /** damage taken; p is where it came from, or null */
  hurt(d, p) {
    this.overlay.hurt(d, p);
  }
  /** returns the points, which also charge the super */
  kill(e, v) {
    const lines = [['Eliminated', 100, v.name]],
      medals = [],
      add = (n, p, big) => {
        lines.push([n, p]);
        medals.push([n, big]);
      };
    if (e.c) lines.push(['Headshot', 50]);
    if (e.m >= 2) add(MULTI[Math.min(e.m, 6)], 50 * (e.m - 1), 1);
    if (STREAK[e.st]) add(...STREAK[e.st], 1);
    if (e.w === 'slam') add('Ground Zero', 25);
    if (e.w === 'strike') add('Special Delivery', 25);
    if (e.w === 'melee') add('Knockout', 25);
    if (e.w === 'fall') add('Long Way Down', 25);
    if (e.gh) add('Afterlife', 25);
    if (e.sd) add('Shutdown', 50);
    if (e.rv) add('Payback', 25);
    if (e.lo) add('Close Call', 25);
    if (e.ds >= 38 && e.w !== 'fall') add('Longshot', 50);
    this.overlay.badge(e.c);
    this.medals.push(...medals.slice(0, 3));
    return this.award(lines);
  }
  /** score lines under the reticle: [reason, points, name] */
  award(lines) {
    let sum = 0;
    for (const q of lines) sum += q[1];
    if (!(this.t - (this.ptT ?? -9) < 2.4)) {
      this.ptS = this.ptV = 0;
      $('ptl').innerHTML = '';
    }
    this.ptS += sum;
    this.ptT = this.t;
    $('points').className = 'on';
    this.last['points.out'] = this.last['points.low'] = false;
    replay($('ptn'), 'go');
    lines.forEach(([a, v, b], i) => {
      const d = document.createElement('div');
      d.className = 'pt' + (a === 'Headshot' ? ' crit' : '');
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
    replay($('toast'));
  }
  feed(e, v, b) {
    const me = this.game.me,
      ic = this.icons[e.w],
      col = p => (p === me ? 'me' : this.game.mode.team ? (p.team === me?.team ? 'al' : 'en') : '');
    const d = document.createElement('div');
    d.className = 'fi' + (v === me || b === me ? ' mine' : '');
    d.innerHTML = `${b && b !== v ? `<b class="${col(b)}">${esc(b.name)}</b>` : ''}${ic ? `<img src="${ic}" alt="${esc(WEAPONS[e.w]?.name || CAUSE[e.w] || '')}">` : ''}${e.c ? icon('headshot') : ''}<b class="${col(v)}">${esc(v.name)}</b>`;
    $('feed').append(d);
    while ($('feed').children.length > 5) $('feed').firstChild.remove();
    setTimeout(() => d.remove(), 6500);
  }
  died(e, b) {
    const w = WEAPONS[e.w]?.name || CAUSE[e.w] || '',
      other = b && b.id !== this.game.myId;
    $('dead').hidden = false;
    $('deadT').innerHTML = other ? `Killed by <b>${esc(b.name)}</b>` : e.w === 'fall' ? 'You fell' : 'You killed yourself';
    $('deadW').textContent = other ? `${w}${e.c ? ', headshot' : ''}${e.hp ? `. ${e.hp} of 200 health left` : ''}` : e.w === 'fall' ? '' : w;
    this.deadAt = this.t;
    this.respawn = e.rs || 3.4;
  }
  /** no points and medals on top of the final scoreboard */
  hush() {
    $('ptl').innerHTML = $('medal').className = $('points').className = '';
    this.medals = [];
  }
  /** wipes everything a match leaves behind */
  clear() {
    $('hud').classList.add('off');
    this.last['hud.off'] = true;
    $('feed').innerHTML = '';
    this.hush();
    this.overlay.skulls = [];
    this.overlay.clear();
  }

  // ---------- every frame
  draw(dt) {
    this.t += dt;
    this.overlay.draw(dt);
    const G = this.game;
    if (G.phase !== 'play' && G.phase !== 'end') return;
    const me = G.me,
      on = !!me?.alive && G.phase === 'play';
    this.cls('hud', 'off', !on);
    this.score(me);
    this.death(me);
    this.medal();
    this.objective.dom();
    if (this.ptT !== undefined) {
      this.ptV = damp(this.ptV, this.ptS, 16, dt);
      this.txt('ptn', '+' + Math.round(this.ptV));
      this.cls('points', 'out', this.t - this.ptT > 2.1);
      this.cls('points', 'low', this.local.scoped > 0.5);
    }
    if (!on || !this.local.it) return;
    this.ammo();
    const L = this.local;
    if (L.ult) this.txt('sup', icon(L.ult) + '<kbd>F</kbd>', true);
    this.ability('ag', L.gren);
    this.ability('am', L.mel);
    this.ability('sup', L.sup);
  }
  score(me) {
    const G = this.game,
      s = Math.max(0, Math.ceil(G.left));
    this.txt('time', `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`);
    this.cls('time', 'hot', s <= 30 && G.phase === 'play');
    if (!me) return;
    let L, R;
    if (G.mode.team) {
      const side = (t, own) => ({ n: TEAMNAME[t], v: G.teamScore[t], c: TEAMCOL[t], own });
      L = side(me.team, 1);
      R = side(1 - me.team);
    } else {
      const o = G.roster.filter(p => p !== me).sort((p, q) => q.score - p.score)[0];
      L = { n: 'You', v: me.score, c: me.color };
      R = { n: o?.name || '', v: o?.score || 0, c: o?.color || '#888' };
    }
    for (const [k, q] of [
      ['a', L],
      ['b', R]
    ]) {
      this.txt('s' + k, String(q.v));
      this.txt('n' + k, q.n);
      this.sty('b' + k, 'width', Math.min(100, (q.v / G.mode.limit) * 100) + '%');
      this.sty('b' + k, 'background', q.c);
    }
    this.cls('top', 'lead', L.v > R.v);
    this.cls('top', 'trail', L.v < R.v);
  }
  death(me) {
    if ($('dead').hidden || !me) return;
    const s = Math.max(0, this.respawn - (this.t - this.deadAt));
    this.txt('deadC', me.alive ? '' : s > 0.05 ? `Respawn in ${s.toFixed(1)}` : 'Respawning');
    this.sty('dead', '--p', clamp(1 - s / this.respawn, 0, 1).toFixed(3));
    if (me.alive || this.game.phase !== 'play') $('dead').hidden = true;
  }
  medal() {
    if (!this.medals.length || this.medalT > this.t) return;
    const [name, big] = this.medals.shift();
    this.medalT = this.t + 0.95;
    $('medal').innerHTML = `<b>${esc(name)}</b>`;
    replay($('medal'), 'on' + (big ? ' big' : ''));
    this.sound.play('medal', { vol: big ? 0.7 : 0.45, rate: big ? 1.12 : 1, wet: 0.2, vary: 0 });
  }
  ammo() {
    const L = this.local,
      w = L.w,
      it = L.it;
    this.txt('mag', String(it.mag));
    this.sty('mag', '--w', Math.round(62 + 58 * Math.min(1, it.mag / w.mag)) + '%'); // digits get squeezed as the magazine empties
    this.cls('mag', 'low', it.mag <= w.mag * 0.25);
    this.txt('res', it.res === Infinity ? '' : String(it.res));
    this.txt('wn', w.name);
    const over = L.driveT > L.t ? (L.driveT - L.t) / ULTS.drive.dur : clamp((L.quickT - L.t) / 5, 0, 1);
    this.cls('ammo', 'over', over > 0);
    this.sty('ovr', '--g', over.toFixed(2));
    const ic = this.icons[L.id];
    if (this.last.wi !== ic) {
      this.last.wi = ic;
      $('wi').src = ic || '';
    }
    const other = L.slots
      .filter(s => s && s !== L.id)
      .map(
        s =>
          `<div><img src="${this.icons[s] || ''}" alt="${WEAPONS[s].name}"><span>${L.inv[s].mag}${L.inv[s].res === Infinity ? '' : ' / ' + L.inv[s].res}</span></div>`
      )
      .join('');
    this.txt('oth', other, true);
  }
  ability(id, v) {
    this.sty(id, '--p', v.toFixed(2));
    this.cls(id, 'rdy', v >= 1);
  }
}
