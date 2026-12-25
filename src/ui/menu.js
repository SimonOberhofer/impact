// Menu screens and the way between them: home, loadout, maps, pause, settings, controls.
import { COLORS, MODES } from '../game/player.js';
import { mapOf } from '../maps/index.js';
import { PARTS, kitOf } from '../game/loadout.js';
import { $, replay } from './dom.js';
import { icon } from './icons.js';
import { NAME } from './logo.js';
import { Shards } from './shards.js';
import { Controls } from './controls.js';
import { HEADING, Loadout, picture } from './loadout.js';
import { WEAPONS } from '../weapons/data.js';
import { Maps } from './maps.js';
import { buildSettings, drawChoices, padRows } from './options.js';
import { reportButtons } from './report.js';

/** the one of the lobby is the mode that comes next, see lobby.js */
const TITLES = { home: NAME, lobby: '', loadout: HEADING, maps: 'MAPS', pause: 'PAUSED', sett: 'SETTINGS', help: 'CONTROLS' };
/** [id, name] of every mode, for the pickers */
export const MODE_LIST = Object.entries(MODES).map(([k, m]) => [k, m.short || m.name]);
export const SKILLS = ['Easy', 'Normal', 'Hard'];

/** home rows: [key, label, icon, details]. The first button in the details is the action of the row */
const ROWS = [
  ['create', 'Create room', 'room', '<button id="bHost" class="btn">Open room</button>'],
  [
    'join',
    'Join room',
    'join',
    '<form id="fJoin"><input id="code" maxlength="7" placeholder="Code" aria-label="Room code" autocomplete="off" spellcheck="false"><button class="btn">Join</button></form><p id="stat" role="status"></p>'
  ],
  [
    'bots',
    'Play against bots',
    'bot',
    '<div class="opts" id="quick"></div><div class="pair"><button id="bSolo" class="btn">Start match</button><button id="bRange" class="btn">Shooting range</button></div>'
  ],
  ['loadout', 'Loadout', 'loadout', '<div id="kit"></div><button class="btn" data-go="loadout">Change</button>'],
  ['maps', 'Maps', 'map', '<button class="btn" data-go="maps">Open</button>'],
  ['sett', 'Settings', 'settings', '<button class="btn" data-go="sett">Open</button>'],
  ['help', 'Controls', 'controls', '<button class="btn" data-go="help">Open</button>']
];

export class Menu {
  constructor(ctx) {
    Object.assign(this, ctx); // set, save, sound, game, world, local, hud, stage, input, R, pace, capture, resume
    this.screen = 'home';
    this.from = {}; // screen: the one it was opened from
    this.titles = { ...TITLES };
    this.title = new Shards($('title'));
    this.home();
    this.tag();
    $('verT').textContent = RELEASE;
    reportButtons(this);
    buildSettings(this);
    this.controls = new Controls(this);
    this.loadout = new Loadout(this);
    this.maps = new Maps(this);
    for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => this.back();
    document.body.addEventListener('click', e => {
      this.sound.init();
      const to = e.target.closest('[data-go]');
      if (to) this.go(to.dataset.go);
      if (e.target.closest('button')) this.sound.play('uiok', { vol: 0.6 });
    });
    // the same small click on everything that can be pressed
    let under = null;
    $('menu').addEventListener('pointerover', e => {
      const b = e.target.closest('button:not(:disabled)');
      if (b && b !== under) this.tick();
      under = b;
    });
    $('title').addEventListener('pointerdown', e => {
      this.title.hit(e.clientX, e.clientY, 1.5);
      this.sound.init();
      this.sound.play('hit', { vol: 0.45 });
    });
    $('title').addEventListener('pointermove', e => this.title.hit(e.clientX, e.clientY, 0.05));
    addEventListener('keydown', e => this.keys(e));
  }
  /** the pointer or a key has moved on. One sound, also where a card and the button on it both notice */
  tick = () => {
    const now = performance.now();
    if (now - (this.ticked || 0) < 45) return;
    this.ticked = now;
    this.sound.play('ui');
  };
  /** settings and the like remember where they were opened from */
  go(s) {
    this.from[s] = this.screen;
    this.show(s);
  }
  /** where the page was opened from: another page, or the running match (null) */
  back() {
    if (this.loadout.inspect(null)) return; // first out of the close look at a weapon
    const to = this.from[this.screen];
    if (to === null) this.resume();
    else this.show(to || 'home');
  }
  /** the loadout over the running match, with one key and without the pause menu in between */
  quickLoadout() {
    this.from.loadout = null;
    this.show('loadout');
  }
  /** the match has begun: pages opened in the lobby lead into it from now on */
  begun() {
    for (const s in this.from) if (this.from[s] === 'lobby') this.from[s] = null;
  }
  /** null hides the menu */
  show(s) {
    const was = this.screen,
      quick = s === 'loadout' && this.from.loadout === null;
    if (was === 'loadout' && s !== was) this.loadout.leave();
    if (was === 'maps' && s !== was) this.maps.leave();
    this.screen = s;
    this.controls.show(s === 'help');
    for (const q in TITLES) $(q).hidden = q !== s;
    $('tag').hidden = s !== 'home';
    $('ver').hidden = s !== 'home' && s !== 'lobby';
    $('show').hidden = s !== 'loadout';
    $('mapB').hidden = s !== 'maps';
    document.body.classList.toggle('m', !!s);
    if (s) {
      this.title.set(this.titles[s]);
      if (s === 'home') this.refresh();
      if (s === 'loadout') this.loadout.enter(quick);
      if (s === 'maps') this.maps.enter();
      if (s === 'sett') {
        drawChoices(this);
        padRows();
      }
    }
    if (was !== s && !quick && !(was === 'loadout' && this.loadout.quick && !s)) {
      replay($('wipe'), s ? 'go' : 'go out');
      if (this.sound.ctx) this.sound.play('page', { wet: 0.15 });
    }
  }
  /** another headline for a page, also while it is open */
  headline(s, word) {
    this.titles[s] = word;
    if (this.screen === s) this.title.set(word);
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
        `<div class="rw" data-r="${k}" style="--i:${i}${name.length > 12 ? ';--wide:84%' : name.length > 9 ? ';--wide:122%' : ''}"><button class="rh">${icon(ic)}<span>${name}</span></button><div class="rd">${more}</div></div>`
    ).join('');
    for (const r of document.querySelectorAll('.rw')) {
      r.addEventListener('pointerenter', () => this.row(r.dataset.r));
      r.addEventListener('focusin', () => this.row(r.dataset.r));
      r.querySelector('.rh').onclick = () => {
        if (r.dataset.r === 'join') $('code').focus();
        else r.querySelector('.rd > button').click();
      };
    }
    this.row(ROWS[0][0]);
  }
  row(k) {
    if (this.on === k) return;
    // a half-typed code keeps its row open while the mouse travels
    if (this.on === 'join' && $('code').value && document.activeElement === $('code') && k !== 'join') return;
    this.on = k;
    for (const r of document.querySelectorAll('.rw')) r.classList.toggle('on', r.dataset.r === k);
    this.tick();
  }
  keys(e) {
    if (e.target.tagName === 'INPUT' || e.repeat) return;
    if (this.screen === 'loadout' && this.loadout.key(e)) return this.back();
    if (this.screen === 'maps') return this.maps.key(e);
    if (this.screen !== 'home' || !/^Arrow(Up|Down)$/.test(e.key)) return;
    const L = ROWS.map(r => r[0]),
      i = (L.indexOf(this.on) + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length;
    document.querySelector(`[data-r=${L[i]}] .rh`).focus();
    e.preventDefault();
  }
  /** everything on the home screen that depends on the settings */
  refresh() {
    const S = this.set,
      kit = kitOf(S);
    // weapons with their names, all the rest as icons
    $('kit').innerHTML = PARTS.map(({ key, info }) => {
      const { name } = info[kit[key]],
        img = picture(kit[key], this.hud.icons);
      return info === WEAPONS ? `<div>${img}<span>${name}</span></div>` : `<div title="${name}">${img}</div>`;
    }).join('');
    const cycle = (k, label, list) => {
      const i = Math.max(
        0,
        list.findIndex(o => o[0] === S[k])
      );
      return `<div class="cy" data-k="${k}"><span>${label}</span><button data-d="-1" aria-label="${label}: previous">${icon('back')}</button><b>${list[i][1]}</b><button data-d="1" aria-label="${label}: next">${icon('arrow')}</button></div>`;
    };
    const lists = { mode: [['', 'Random'], ...MODE_LIST], bots: [1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)]), skill: SKILLS.map((n, i) => [i, n]) };
    $('quick').innerHTML =
      cycle('mode', 'Mode', lists.mode) +
      cycle('bots', 'Bots', lists.bots) +
      cycle('skill', 'Difficulty', lists.skill) +
      `<div class="cy" data-k="map"><span>Map</span><button data-go="maps"><b>${mapOf(S.map)?.name || 'Random'}</b>${icon('arrow')}</button></div>`;
    for (const b of $('quick').querySelectorAll('[data-d]'))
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

  /** nothing of the world can be seen right now, so nobody has to draw it */
  get covered() {
    return this.screen === 'maps' && this.maps.covered;
  }
  frame(dt) {
    if (this.screen === 'maps') this.maps.frame();
    if (this.screen || this.banner) this.title.draw(dt);
  }
  /** a word in splinters over the running game, for the end of a match */
  announce(word) {
    this.banner = word;
    document.body.classList.toggle('e', !!word);
    if (word) this.title.set(word);
  }
}
