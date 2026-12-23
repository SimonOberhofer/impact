// Menu screens and the way between them: home, loadout, pause, settings, controls.
import { esc } from '../util.js';
import { COLORS, MODES } from '../game/player.js';
import { MAPS } from '../maps/index.js';
import { PRIMARY, SPECIAL, ULTS, WEAPONS } from '../weapons/data.js';
import { $, replay } from './dom.js';
import { icon } from './icons.js';
import { Shards } from './shards.js';
import { Controls } from './controls.js';
import { buildSettings, drawPace } from './options.js';

const TITLES = { home: 'IMPACT', lobby: 'LOBBY', loadout: 'LOADOUT', pause: 'PAUSED', sett: 'SETTINGS', help: 'CONTROLS' };
/** [id, name] of every mode, for the pickers */
export const MODE_LIST = Object.entries(MODES).map(([k, m]) => [k, m.short || m.name]);
export const SKILLS = ['Easy', 'Normal', 'Hard'];

/** home rows: [key, label, icon, details]. The first button in the details is the action of the row */
const ROWS = [
  ['play', 'Play', 'play', '<div class="opts" id="quick"></div><button id="bSolo" class="btn">Start match</button>'],
  [
    'create',
    'Create room',
    'room',
    '<p>Up to eight players. You get a link and a code for your friends.</p><button id="bHost" class="btn">Open room</button>'
  ],
  [
    'join',
    'Join room',
    'join',
    '<form id="fJoin"><input id="code" maxlength="7" placeholder="Code" aria-label="Room code" autocomplete="off" spellcheck="false"><button class="btn">Join</button></form><p id="stat" role="status"></p>'
  ],
  ['loadout', 'Loadout', 'loadout', '<div id="kit"></div><button class="btn" data-go="loadout">Change</button>'],
  ['sett', 'Settings', 'settings', '<p>Mouse, sound, graphics.</p><button class="btn" data-go="sett">Open</button>'],
  ['help', 'Controls', 'controls', '<p>Every key and button, yours to change.</p><button class="btn" data-go="help">Open</button>']
];

export class Menu {
  constructor(ctx) {
    Object.assign(this, ctx); // set, save, sound, game, hud, stage, input, R, act
    this.screen = 'home';
    this.from = {}; // screen: the one it was opened from
    this.title = new Shards($('title'));
    this.home();
    this.tag();
    $('ver').textContent = RELEASE;
    buildSettings(this);
    this.controls = new Controls(this);
    for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => this.go(b.dataset.go);
    for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => this.show(this.from[this.screen] || 'home');
    document.body.addEventListener('click', e => {
      this.sound.init();
      if (e.target.closest('button')) this.sound.play('uiok', { vol: 0.6 });
    });
    $('title').addEventListener('pointerdown', e => {
      this.title.hit(e.clientX, e.clientY, 1.5);
      this.sound.init();
      this.sound.play('hit', { vol: 0.7 });
    });
    $('title').addEventListener('pointermove', e => this.title.hit(e.clientX, e.clientY, 0.05));
    addEventListener('keydown', e => this.keys(e));
  }
  /** settings and the like remember where they were opened from */
  go(s) {
    this.from[s] = this.screen;
    this.show(s);
  }
  /** null hides the menu */
  show(s) {
    const was = this.screen;
    this.screen = s;
    this.controls.show(s === 'help');
    for (const q in TITLES) $(q).hidden = q !== s;
    $('tag').hidden = s !== 'home';
    $('ver').hidden = s !== 'home' && s !== 'lobby';
    $('show').hidden = s !== 'loadout';
    document.body.classList.toggle('m', !!s);
    if (s) {
      this.title.set(TITLES[s]);
      if (s === 'home') this.refresh();
      if (s === 'loadout') this.loadout();
      if (s === 'sett') drawPace(this);
    }
    if (was !== s) {
      replay($('wipe'), s ? 'go' : 'go out');
      if (this.sound.ctx) this.sound.play('slab', { vol: 0.5, wet: 0.15 });
    }
  }
  stat(t, err) {
    $('stat').textContent = t || '';
    $('stat').classList.toggle('err', !!err);
    if (t) this.row('join');
  }

  // ---------- home
  home() {
    $('rows').innerHTML = ROWS.map(
      ([k, name, ic, more], i) =>
        `<div class="rw" data-r="${k}" style="--i:${i}"><button class="rh">${icon(ic)}<span>${name}</span></button><div class="rd">${more}</div></div>`
    ).join('');
    for (const r of document.querySelectorAll('.rw')) {
      r.addEventListener('pointerenter', () => this.row(r.dataset.r));
      r.addEventListener('focusin', () => this.row(r.dataset.r));
      r.querySelector('.rh').onclick = () => {
        if (r.dataset.r === 'join') $('code').focus();
        else r.querySelector('.rd > button').click();
      };
    }
    this.row('play');
  }
  row(k) {
    if (this.on === k) return;
    // a half-typed code keeps its row open while the mouse travels
    if (this.on === 'join' && $('code').value && document.activeElement === $('code') && k !== 'join') return;
    this.on = k;
    for (const r of document.querySelectorAll('.rw')) r.classList.toggle('on', r.dataset.r === k);
    this.sound.play('ui');
  }
  keys(e) {
    if (this.screen !== 'home' || e.target.tagName === 'INPUT' || !/^Arrow(Up|Down)$/.test(e.key)) return;
    const L = ROWS.map(r => r[0]),
      i = (L.indexOf(this.on) + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length;
    document.querySelector(`[data-r=${L[i]}] .rh`).focus();
    e.preventDefault();
  }
  /** everything on the home screen that depends on the settings */
  refresh() {
    const S = this.set,
      img = id => `<div><img src="${this.hud.icons[id]}" alt=""><span>${WEAPONS[id].name}</span></div>`;
    $('kit').innerHTML = img(S.pri) + img(S.spe) + `<div class="u">${icon(S.ult)}<span>${ULTS[S.ult].name}</span></div>`;
    const cycle = (k, label, list) => {
      const i = Math.max(
        0,
        list.findIndex(o => o[0] === S[k])
      );
      return `<div class="cy" data-k="${k}"><span>${label}</span><button data-d="-1" aria-label="${label}: previous">${icon('back')}</button><b>${list[i][1]}</b><button data-d="1" aria-label="${label}: next">${icon('arrow')}</button></div>`;
    };
    const lists = {
      mode: MODE_LIST,
      bots: [1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)]),
      skill: SKILLS.map((n, i) => [i, n]),
      map: [['', 'Random'], ...MAPS.map(m => [m.id, m.name])]
    };
    $('quick').innerHTML =
      cycle('mode', 'Mode', lists.mode) +
      cycle('bots', 'Bots', lists.bots) +
      cycle('skill', 'Difficulty', lists.skill) +
      cycle('map', 'Map', lists.map);
    for (const b of $('quick').querySelectorAll('button'))
      b.onclick = () => {
        const k = b.parentNode.dataset.k,
          L = lists[k],
          i = L.findIndex(o => o[0] === S[k]);
        S[k] = L[(i + +b.dataset.d + L.length) % L.length][0];
        this.save();
        this.refresh();
        $('quick').querySelector(`[data-k=${k}] [data-d="${b.dataset.d}"]`).focus();
      };
  }
  tag() {
    const S = this.set;
    $('name').value = S.name;
    $('name').oninput = e => {
      S.name = e.target.value;
      S.named = true;
      this.save();
    };
    const draw = () => {
      $('cols').innerHTML = COLORS.map(
        (c, i) => `<button style="background:${c}" class="${c === S.color ? 'on' : ''}" data-c="${c}" aria-label="Colour ${i + 1}"></button>`
      ).join('');
      for (const b of $('cols').children)
        b.onclick = () => {
          S.color = b.dataset.c;
          this.save();
          draw();
        };
    };
    draw();
  }

  // ---------- loadout
  loadout() {
    const S = this.set,
      group = (name, L, k) =>
        `<h2>${name}</h2><div class="lg">${L.map(
          id =>
            `<button data-w="${id}" data-k="${k}" class="${S[k] === id ? 'on' : ''}"><img src="${this.hud.icons[id]}" alt=""><span>${WEAPONS[id].name}</span></button>`
        ).join('')}</div>`;
    $('load').innerHTML =
      group('Primary', PRIMARY, 'pri') +
      group('Special', SPECIAL, 'spe') +
      `<h2>Ultimate</h2><div class="lg ul">${Object.keys(ULTS)
        .map(id => `<button data-w="${id}" data-k="ult" class="${S.ult === id ? 'on' : ''}">${icon(id)}<span>${ULTS[id].name}</span></button>`)
        .join('')}</div>`;
    for (const b of $('load').querySelectorAll('button')) {
      const id = b.dataset.w;
      b.onclick = () => {
        S[b.dataset.k] = id;
        this.save();
        for (const o of b.parentNode.children) o.classList.toggle('on', o === b);
        this.sound.play('magin', { vol: 0.8 });
        this.display(id);
        if (this.game.phase !== 'menu') this.game.req({ k: 'load', pri: S.pri, spe: S.spe, ult: S.ult });
      };
      b.onpointerenter = b.onfocus = () => this.display(id);
    }
    this.display(S.pri);
  }
  display(id) {
    if (this.shown === id && this.stage.gunId) return;
    this.shown = id;
    this.sound.play('ui');
    const w = WEAPONS[id] || ULTS[id];
    $('shB').hidden = !w.bars;
    replay($('shN'), 'go');
    $('shT').textContent = w.type || 'Ultimate';
    $('shN').textContent = w.name;
    $('shD').textContent = w.desc;
    if (!$('shB').children.length)
      $('shB').innerHTML = ['Damage', 'Range', 'Fire rate', 'Handling', 'Magazine'].map(n => `<span>${n}</span><i></i><b></b>`).join('');
    if (!w.bars) return;
    this.stage.show(id);
    const bars = $('shB').querySelectorAll('i');
    w.bars.forEach((v, i) => bars[i].style.setProperty('--v', v));
    bars[4].style.setProperty('--v', Math.min(1, w.mag / 60));
    $('shB').querySelectorAll('b')[4].textContent = w.mag;
  }

  frame(dt) {
    if (this.screen || this.banner) this.title.draw(dt);
  }
  /** a word in splinters over the running game, for the end of a match */
  announce(word) {
    this.banner = word;
    document.body.classList.toggle('e', !!word);
    if (word) this.title.set(word);
  }
}
export const swatch = c => `<i class="sw" style="background:${esc(c)}"></i>`;
