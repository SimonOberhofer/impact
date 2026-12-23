// The loadout page: five loadouts to switch between, and everything to choose from below. The same page opens from the menu
// and over the running match, where a single key picks a loadout and leads straight back.
import { esc } from '../util.js';
import { NAME_LENGTH, PARTS, cleanLoadout, kitOf, sameLoadout } from '../game/loadout.js';
import { WEAPONS } from '../weapons/data.js';
import { $, replay } from './dom.js';
import { icon } from './icons.js';

/** picture of a weapon, or the icon of anything else */
export const picture = (id, icons) => (WEAPONS[id] ? `<img src="${icons[id] || ''}" alt="">` : icon(id));

/** so many side by side are still easy to tell apart, more of them take two lines */
const ROW = 6,
  rows = ids => Math.ceil(ids.length / ROW);

export class Loadout {
  constructor({ set, save, sound, game, local, hud, stage, input }) {
    Object.assign(this, { set, save, sound, game, local, hud, stage, input });
    this.quick = false; // opened with its key during a match
    $('kits').onclick = e => {
      const b = e.target.closest('[data-kit]');
      if (b) this.choose(+b.dataset.kit);
    };
    $('load').onclick = e => {
      const b = e.target.closest('[data-id]');
      if (b) this.change(b.dataset.part, b.dataset.id);
    };
    for (const type of ['pointerover', 'focusin'])
      $('load').addEventListener(type, e => {
        const b = e.target.closest('[data-id]');
        if (b) this.display(b.dataset.part, b.dataset.id);
      });
    const name = $('kitN');
    name.maxLength = NAME_LENGTH;
    name.oninput = () => {
      this.kit.name = name.value;
      this.save();
      this.tabs();
    };
    name.onkeydown = e => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.stopPropagation(); // ends the typing, not the page
      name.blur();
    };
    name.onblur = () => {
      this.kit.name = name.value.trim() || `Loadout ${this.set.kit + 1}`;
      this.save();
      this.draw();
    };
  }
  get kit() {
    return kitOf(this.set);
  }
  open(quick) {
    this.quick = quick;
    this.before = { ...this.kit };
    this.draw();
    this.display(PARTS[0].key, this.kit[PARTS[0].key]);
  }
  /** tells a player in the middle of a match when the new choice arrives */
  close() {
    const G = this.game;
    if (G.phase !== 'play' || sameLoadout(this.before, this.kit)) return;
    this.hud.toast(this.kit.name, G.me?.alive && !G.wait ? 'From your next life' : '');
  }
  choose(i) {
    if (!this.set.kits[i]) return;
    this.set.kit = i;
    this.changed();
    this.draw();
    this.display(PARTS[0].key, this.kit[PARTS[0].key]);
  }
  step(by) {
    const n = this.set.kits.length;
    this.choose((this.set.kit + by + n) % n);
  }
  change(part, id) {
    this.kit[part] = id;
    this.changed();
    this.draw();
    this.display(part, id);
  }
  changed() {
    this.save();
    this.sound.play('all.magin', { vol: 0.8 });
    if (this.game.phase !== 'menu') this.game.req({ k: 'load', ...cleanLoadout(this.kit) });
  }
  /** a key while the page is open; returns whether the page has done its job */
  key(e) {
    const i = +/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] - 1;
    if (!this.set.kits[i]) return false;
    this.choose(i);
    return this.quick;
  }

  // ---------- looks
  draw() {
    this.tabs();
    if (document.activeElement !== $('kitN')) $('kitN').value = this.kit.name;
    const focus = document.activeElement?.closest?.('#load [data-id]')?.dataset.id;
    const part = ({ key, name, ids, info, streak }) => {
      const lines = streak ? ids.length : rows(ids);
      return `<div class="part" data-of="${key}" style="--rows:${lines};--cols:${Math.ceil(ids.length / lines)}"><h2>${name}</h2><div class="lg">${ids
        .map(
          id =>
            `<button data-id="${id}" data-part="${key}" class="${this.kit[key] === id ? 'on' : ''}" aria-pressed="${this.kit[key] === id}">${picture(id, this.hud.icons)}<span>${esc(info[id].name)}</span></button>`
        )
        .join('')}</div></div>`;
    };
    $('load').innerHTML =
      PARTS.filter(q => !q.streak)
        .map(part)
        .join('') +
      `<div class="tiers">${PARTS.filter(q => q.streak)
        .map(part)
        .join('')}</div>`;
    if (focus) $('load').querySelector(`[data-id="${focus}"]`)?.focus();
    const G = this.game,
      key = this.input.keys.name(this.input.keys.of('loadout')),
      n = this.set.kits.length;
    $('loadH').textContent = !this.quick
      ? `Keys 1 to ${n} switch between your loadouts.${key ? ` During a match ${key} opens this page.` : ''}`
      : `1 to ${n} picks a loadout and takes you straight back.` + (G.me?.alive && !G.wait ? ' It counts from your next life.' : '');
  }
  tabs() {
    $('kits').innerHTML = this.set.kits
      .map(
        (kit, i) =>
          `<button data-kit="${i}" class="${i === this.set.kit ? 'on' : ''}" aria-pressed="${i === this.set.kit}"><b><kbd>${i + 1}</kbd><span>${esc(kit.name)}</span></b><em>${PARTS.map(({ key }) => picture(kit[key], this.hud.icons)).join('')}</em></button>`
      )
      .join('');
  }
  /** the panel beside the list, and the weapon above it */
  display(part, id) {
    if (this.shown === id && this.stage.gunId) return;
    this.shown = id;
    this.sound.play('ui');
    const { name, info } = PARTS.find(p => p.key === part),
      w = info[id];
    replay($('shN'), 'go');
    $('shT').textContent = w.type || `Streak, ${name.toLowerCase()} in one life`;
    $('shN').textContent = w.name;
    $('shD').textContent = w.desc;
    $('shB').hidden = !w.bars;
    if (!w.bars) return;
    this.stage.show(id);
    if (!$('shB').children.length)
      $('shB').innerHTML = ['Damage', 'Range', 'Fire rate', 'Handling', 'Magazine'].map(n => `<span>${n}</span><i></i><b></b>`).join('');
    const bars = $('shB').querySelectorAll('i');
    [...w.bars, Math.min(1, w.mag / 60)].forEach((v, i) => bars[i].style.setProperty('--v', v));
    $('shB').querySelector('b:last-child').textContent = w.mag;
  }
}
