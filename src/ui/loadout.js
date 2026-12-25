// The loadout page: five loadouts to switch between, one tab for every kind of thing in them, and a look at each up close with
// its figures. Tabs, cards and lines all come from PARTS, EXTRAS and figures(), so new weapons and streaks show up by themselves.
// The same page opens from the menu and over the running match, where a single key picks a loadout and leads straight back.
import { esc } from '../util.js';
import { EXTRAS, NAME_LENGTH, PARTS, cleanLoadout, kitOf, sameLoadout } from '../game/loadout.js';
import { figures } from '../game/figures.js';
import { WEAPONS } from '../weapons/data.js';
import { $, replay } from './dom.js';
import { icon } from './icons.js';

/** picture of a weapon, or the icon of anything else */
export const picture = (id, icons) => (WEAPONS[id] ? `<img src="${icons[id] || ''}" alt="">` : icon(id));

/** [{ name, parts }] in the order they are described in */
const TABS = [];
for (const part of [...PARTS, ...EXTRAS]) {
  let tab = TABS.find(t => t.name === part.tab);
  if (!tab) TABS.push((tab = { name: part.tab, parts: [] }));
  tab.parts.push(part);
}
export const HEADING = 'LOADOUT';
/** cards side by side; four of them stay in one line, or the last would be alone in the next */
const cols = n => (n === 4 ? 4 : Math.min(3, n));

export class Loadout {
  constructor({ set, save, sound, game, local, hud, stage, input, title }) {
    Object.assign(this, { set, save, sound, game, local, hud, stage, input, title });
    this.quick = false; // opened with its key during a match
    this.tab = 0;
    this.seen = null; // what is on display: { part, id }
    this.near = false; // up close, alone on the screen
    const click = (id, data, then) =>
      ($(id).onclick = e => {
        const b = e.target.closest(`[data-${data}]`);
        if (b) then(b.dataset[data], b);
      });
    click('kits', 'kit', i => this.choose(+i));
    click('tabs', 'tab', i => this.open(+i));
    // a click on a card takes the thing; where there is nothing to choose, it shows it up close like the button does
    click('load', 'id', (id, b) => (b.className === 'look' && this.partOf(id).key ? this.equip(id) : this.inspect(id)));
    click('view', 'by', by => this.turn(+by));
    $('vEq').onclick = () => {
      this.equip(this.seen.id);
      this.inspect(null);
    };
    $('vBack').onclick = () => this.inspect(null);
    for (const type of ['pointerover', 'focusin'])
      $('load').addEventListener(type, e => {
        const b = e.target.closest('[data-id]');
        if (b) this.display(b.dataset.id);
      });
    const name = $('kitN');
    name.maxLength = NAME_LENGTH;
    name.oninput = () => {
      this.kit.name = name.value;
      this.save();
      this.kits();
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
  /** the parts on the open tab */
  get parts() {
    return TABS[this.tab].parts;
  }
  partOf(id) {
    return this.parts.find(p => p.ids.includes(id));
  }
  /** what somebody carries of a part; the first one where there is nothing to choose */
  carried(part) {
    return part.key ? this.kit[part.key] : part.ids[0];
  }

  // ---------- the way through the page
  enter(quick) {
    this.quick = quick;
    this.before = { ...this.kit };
    this.open(this.tab);
  }
  /** tells a player in the middle of a match when the new choice arrives */
  leave() {
    this.inspect(null);
    const G = this.game;
    if (G.phase !== 'play' || sameLoadout(this.before, this.kit)) return;
    this.hud.toast(this.kit.name, G.me?.alive && !G.wait && !G.practice ? 'From your next life' : '');
  }
  open(tab) {
    this.tab = tab;
    this.draw();
    $('load').scrollTop = 0;
    $('load').querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    this.display(this.carried(this.parts[0]));
  }
  /** one thing alone on the screen, or back to the cards with null; returns whether there was a way back */
  inspect(id) {
    const was = this.near;
    this.near = !!id;
    if (id) this.display(id);
    if (was === this.near) return was;
    this.stage.near(this.near);
    document.body.classList.toggle('near', this.near);
    $('loadout').hidden = this.near;
    $('view').hidden = !this.near;
    this.title.set(this.near ? this.heading : HEADING);
    if (this.near) $('vEq').focus({ preventScroll: true });
    else {
      this.draw();
      $('load').querySelector(`.look[data-id="${this.seen.id}"]`)?.focus();
    }
    return was;
  }
  /** the next or previous one up close */
  turn(by) {
    this.sound.ui('move');
    const ids = this.parts.flatMap(p => p.ids);
    this.display(ids[(ids.indexOf(this.seen.id) + by + ids.length) % ids.length]);
  }
  /** a key while the page is open; returns whether the page has done its job */
  key(e) {
    const by = { KeyQ: -1, KeyE: 1, ArrowLeft: this.near && -1, ArrowRight: this.near && 1 }[e.code];
    if (by) {
      if (this.near) this.turn(by);
      else {
        this.sound.ui('move');
        this.open((this.tab + by + TABS.length) % TABS.length);
      }
      return false;
    }
    const i = +/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] - 1;
    if (!this.set.kits[i]) return false;
    this.choose(i);
    if (this.quick) this.inspect(null);
    return this.quick;
  }

  // ---------- the choice
  choose(i) {
    if (!this.set.kits[i]) return;
    this.set.kit = i;
    this.changed();
    if (!this.near) this.display(this.carried(this.parts[0]));
  }
  step(by) {
    const n = this.set.kits.length;
    this.choose((this.set.kit + by + n) % n);
  }
  equip(id) {
    const { key } = this.partOf(id);
    if (!key || this.kit[key] === id) return;
    this.kit[key] = id;
    this.changed();
  }
  changed() {
    this.save();
    this.sound.ui('equip');
    if (this.game.phase !== 'menu') this.game.req({ k: 'load', ...cleanLoadout(this.kit) });
    this.draw();
    this.panel();
  }

  // ---------- looks
  draw() {
    this.kits();
    if (document.activeElement !== $('kitN')) $('kitN').value = this.kit.name;
    $('tabs').innerHTML = TABS.map(
      ({ name, parts }, i) =>
        `<button data-tab="${i}" class="${i === this.tab ? 'on' : ''}" aria-pressed="${i === this.tab}"><b>${name}</b><span>${parts
          .filter(p => p.key) // what is always there needs no mention
          .map(p => esc(p.info[this.kit[p.key]].name))
          .join(', ')}</span></button>`
    ).join('');
    const focus = document.activeElement?.closest?.('#load [data-id]'),
      where = focus && `.${focus.className}[data-id="${focus.dataset.id}"]`;
    const { parts } = this,
      // where there is nothing to choose, the parts share a line
      single = parts.filter(p => p.ids.length === 1),
      html = part =>
        `<div class="part" style="--rows:${Math.ceil(part.ids.length / cols(part.ids.length))};--cols:${cols(part.ids.length)}">${parts.length > 1 ? `<h2>${part.name}</h2>` : ''}<div class="lg">${part.ids.map(id => this.card(part, id)).join('')}</div></div>`;
    $('load').innerHTML =
      parts
        .filter(p => !single.includes(p))
        .map(html)
        .join('') + (single.length ? `<div class="ones">${single.map(html).join('')}</div>` : '');
    if (where) ($('load').querySelector(where) || $('load').querySelector(`.look[data-id="${focus.dataset.id}"]`))?.focus();
    const G = this.game,
      key = this.input.keys.name(this.input.keys.of('loadout')),
      n = this.set.kits.length;
    $('loadH').textContent = !this.quick
      ? `Keys 1 to ${n} switch between your loadouts.${key ? ` During a match ${key} opens this page.` : ''}`
      : `1 to ${n} picks a loadout and takes you straight back.` + (G.me?.alive && !G.wait ? ' It counts from your next life.' : '');
  }
  card({ key, info }, id) {
    const on = !!key && this.kit[key] === id,
      name = esc(info[id].name);
    return `<div class="card${on ? ' on' : ''}"><button class="look" data-id="${id}"${key ? ` aria-pressed="${on}"` : ''}>${picture(id, this.hud.icons)}<span>${name}</span></button>${on ? `<i class="eq">${icon('check')}</i>` : ''}<button class="insp" data-id="${id}" aria-label="Inspect ${name}">Inspect</button></div>`;
  }
  kits() {
    const guns = PARTS.filter(p => p.info === WEAPONS);
    $('kits').innerHTML = this.set.kits
      .map(
        (kit, i) =>
          `<button data-kit="${i}" class="${i === this.set.kit ? 'on' : ''}" aria-pressed="${i === this.set.kit}"><b><kbd>${i + 1}</kbd><span>${esc(kit.name)}</span></b><em>${guns.map(({ key }) => picture(kit[key], this.hud.icons)).join('')}</em></button>`
      )
      .join('');
  }
  get heading() {
    return this.partOf(this.seen.id).info[this.seen.id].name.toUpperCase();
  }
  /** puts something on the stage and its figures into the panel */
  display(id) {
    const same = this.seen?.id === id;
    this.seen = { id, part: this.partOf(id) };
    this.stage.show(id);
    this.panel();
    if (same) return;
    replay($('shN'), 'go');
    if (this.near) this.title.set(this.heading);
  }
  panel() {
    const { id, part } = this.seen,
      thing = part.info[id],
      own = part.key && this.kit[part.key],
      rival = own && own !== id && figures(own),
      lines = figures(id);
    $('shT').textContent = thing.type || `Streak, ${part.name.toLowerCase()}`;
    $('shN').textContent = thing.name;
    $('shD').textContent = thing.desc;
    // the same lines stay where they are, so their bars move from one value to the next
    const names = lines.map(l => l[0]).join();
    if (this.lines !== names) $('shB').innerHTML = lines.map(([name]) => `<span>${name}</span><i></i><b></b>`).join('');
    this.lines = names;
    lines.forEach(([name, text, v], i) => {
      const [, bar, value] = [...$('shB').children].slice(i * 3),
        other = rival && rival.find(l => l[0] === name);
      bar.style.setProperty('--v', v);
      bar.style.setProperty('--own', other ? other[2] : 0);
      bar.classList.toggle('mark', !!other);
      value.textContent = text;
    });
    $('shC').hidden = !rival;
    $('shC').textContent = rival ? `${part.info[own].name}, equipped` : '';
    const ids = this.parts.flatMap(p => p.ids);
    $('vN').textContent = `${ids.indexOf(id) + 1} / ${ids.length}`;
    $('vEq').hidden = !part.key;
    $('vEq').disabled = own === id;
    $('vEq').textContent = own === id ? 'Equipped' : 'Equip';
  }
}
