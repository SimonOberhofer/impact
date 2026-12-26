// The loadout page: five loadouts to switch between, an overview of everything in the one that is on, a page with cards for each of its
// slots, and a look at a thing up close with its figures. Slots, cards and lines all come from PARTS, EXTRAS and figures(), so new weapons
// and streaks show up by themselves.
// The same page opens from the menu and over the running match, where a single key picks a loadout and leads straight back.
import { esc } from '../util.js';
import { EXTRAS, NAME_LENGTH, PARTS, barOf, cleanLoadout, groupsOf, kitOf, sameLoadout, withPart } from '../game/loadout.js';
import { figures } from '../game/figures.js';
import { colourOf } from '../game/perks.js';
import { BONUS, PERKS, WEAPONS, WILDS } from '../weapons/data.js';
import { $, replay } from './dom.js';
import { icon } from './icons.js';

/** picture of a weapon, or the icon of anything else */
export const picture = (id, icons) => (WEAPONS[id] ? `<img src="${icons[id] || ''}" alt="">` : icon(id));

export const HEADING = 'LOADOUT';
/** cards side by side; four of them stay in one line, or the last would be alone in the next */
const cols = n => (n === 4 ? 4 : Math.min(3, n));
/** does it have a model to look at? Everything else has a sentence instead */
const solid = info => info !== PERKS && info !== WILDS;

export class Loadout {
  constructor({ set, save, sound, game, local, hud, stage, input, title }) {
    Object.assign(this, { set, save, sound, game, local, hud, stage, input, title });
    this.quick = false; // opened with its key during a match
    this.slot = -1; // the part of PARTS whose page is open, -1: the overview
    this.seen = null; // what is on display: { part, id }
    this.near = false; // up close, alone on the screen
    const click = (id, data, then) =>
      ($(id).onclick = e => {
        const b = e.target.closest(`[data-${data}]`);
        if (b) then(b.dataset[data], b);
      });
    click('kits', 'kit', i => this.choose(+i));
    click('sum', 'slot', i => this.open(+i));
    click('tabs', 'slot', i => this.open(+i));
    // a click on a card takes the thing, one more leads back; where there is nothing to choose, it shows it up close like the button does
    click('load', 'id', (id, b) => {
      const { key } = this.partOf(id);
      if (b.className !== 'look' || !key) this.inspect(id);
      else if (this.kit[key] === id) this.open(-1);
      else this.equip(id);
    });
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
  /** what is on the open page: the part, and what belongs to it without a choice */
  get parts() {
    const part = PARTS[this.slot];
    return part ? [part, ...EXTRAS.filter(p => p.on === part.key)] : [];
  }
  /** everything on it, also what a perk bars: one sees why it is not there to take */
  get ids() {
    return this.parts.flatMap(p => this.shown(p));
  }
  shown(part) {
    return groupsOf(part, this.kit).flatMap(g => g.ids);
  }
  /** the page of a perk is wide: its cards say everything, and beside each colour stands what three of it bring */
  get rows() {
    return PARTS[this.slot]?.info === PERKS;
  }
  partOf(id) {
    return this.parts.find(p => this.shown(p).includes(id));
  }

  // ---------- the way through the page
  enter(quick) {
    this.quick = quick;
    this.before = { ...this.kit };
    this.open(-1);
  }
  /** tells a player in the middle of a match when the new choice arrives */
  leave() {
    this.inspect(null);
    this.stage.inFrame(null);
    document.body.classList.remove('sum', 'rows');
    $('shI').hidden = true;
    const G = this.game;
    if (G.phase !== 'play' || sameLoadout(this.before, this.kit)) return;
    this.hud.toast(this.kit.name, G.me?.alive && !G.wait && !G.practice ? 'From your next life' : '');
  }
  /** the page of a slot, or the overview with -1 */
  open(slot) {
    const last = this.slot;
    this.slot = slot;
    document.body.classList.toggle('sum', slot < 0);
    document.body.classList.toggle('rows', this.rows);
    $('show').hidden = slot < 0 || this.rows;
    this.title.set(slot < 0 ? HEADING : PARTS[slot].name.toUpperCase());
    this.draw();
    if (slot < 0) {
      $('shI').hidden = true;
      this.seen = null;
      if (last >= 0) $('sum').querySelector(`[data-slot="${last}"]`).focus({ preventScroll: true });
      return;
    }
    this.stage.inFrame(null);
    $('load').scrollTop = 0;
    $('load').querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    this.display(this.kit[PARTS[slot].key]);
  }
  /** one step out: from up close to the cards, from the cards to the overview; returns whether there was one */
  up() {
    if (this.inspect(null)) return true;
    if (this.slot < 0 || $('loadout').hidden) return false;
    this.open(-1);
    return true;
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
    this.title.set((this.near ? this.info.name : PARTS[this.slot].name).toUpperCase());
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
    const ids = this.ids.filter(id => solid(this.partOf(id).info));
    this.display(ids[(ids.indexOf(this.seen.id) + by + ids.length) % ids.length]);
  }
  /** a key while the page is open; returns whether the page has done its job */
  key(e) {
    const by = { KeyQ: -1, KeyE: 1, ArrowLeft: this.near && -1, ArrowRight: this.near && 1 }[e.code];
    if (by) {
      if (this.near) this.turn(by);
      else {
        this.sound.ui('move');
        this.open(this.slot < 0 ? (by > 0 ? 0 : PARTS.length - 1) : (this.slot + by + PARTS.length) % PARTS.length);
      }
      return false;
    }
    const i = +/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] - 1;
    if (!this.set.kits[i]) return false;
    this.choose(i);
    if (this.quick) while (this.up());
    return this.quick;
  }

  // ---------- the choice
  choose(i) {
    if (!this.set.kits[i]) return;
    this.set.kit = i;
    this.changed();
    if (this.near || this.slot < 0) return;
    this.display(this.kit[PARTS[this.slot].key]);
  }
  step(by) {
    const n = this.set.kits.length;
    this.choose((this.set.kit + by + n) % n);
  }
  equip(id) {
    const { key } = this.partOf(id);
    if (!key || this.kit[key] === id || barOf(id, this.kit)) return;
    Object.assign(this.kit, withPart(this.kit, key, id));
    this.changed();
  }
  changed() {
    this.save();
    this.sound.ui('equip');
    if (this.game.phase !== 'menu') this.game.req({ k: 'load', ...cleanLoadout(this.kit) });
    this.draw();
    if (this.seen) this.panel();
  }

  // ---------- looks
  draw() {
    this.kits();
    if (document.activeElement !== $('kitN')) $('kitN').value = this.kit.name;
    const all = this.slot < 0;
    $('sum').hidden = !all;
    $('tabs').hidden = $('load').hidden = all;
    $('sumB').textContent = all ? 'Done' : 'Back';
    if (all) this.overview();
    else this.cards();
    const G = this.game,
      key = this.input.keys.name(this.input.keys.of('loadout')),
      n = this.set.kits.length;
    $('loadH').textContent = !this.quick
      ? `Keys 1 to ${n} switch between your loadouts.${key ? ` During a match ${key} opens this page.` : ''}`
      : `1 to ${n} picks a loadout and takes you straight back.` + (G.me?.alive && !G.wait ? ' It counts from your next life.' : '');
  }
  /** everything that is carried, on one screen. The first weapon stands in its frame as the model, see Stage.inFrame */
  overview() {
    const { kit } = this,
      col = colourOf(kit),
      own = Object.fromEntries(PARTS.map(p => [p.key, p.info[kit[p.key]]])),
      focus = document.activeElement?.closest?.('#sum [data-slot]')?.dataset.slot,
      slot = (key, more = '') => {
        const i = PARTS.findIndex(p => p.key === key),
          { info, name, more: extra, moreName } = PARTS[i],
          id = kit[key],
          say = !solid(info);
        return `<button class="slot ${say ? 'say' : ''}" style="grid-area:${key}" data-slot="${i}"${own[key].col ? ` data-col="${own[key].col}"` : ''}>${
          key === 'pri' ? '<i id="sumG"></i>' : picture(id, this.hud.icons)
        }<small>${extra?.includes(id) ? moreName : name}</small><b>${esc(own[key].name)}</b>${say ? `<span>${esc(own[key].desc)}</span>` : more}</button>`;
      },
      // the three colours: the one that is complete says what it brings, the others only how far they are
      bonus = Object.keys(BONUS)
        .filter(c => !col || c === col)
        .map(c => this.bonus(c, !!col))
        .join('');
    $('sum').innerHTML =
      slot('pri', `<span>${esc(own.pri.desc)}</span>`) +
      PARTS.filter(p => p.key !== 'pri')
        .map(p => slot(p.key))
        .join('') +
      `<div id="bonus">${bonus}</div>`;
    if (focus) $('sum').querySelector(`[data-slot="${focus}"]`).focus({ preventScroll: true });
    this.stage.show(kit.pri);
    this.stage.inFrame($('sumG'), this.quick ? 0.25 : 0);
  }
  /** how many perks of a colour are in, and with `say` what three of them bring */
  bonus(col, say) {
    const { name, desc } = BONUS[col],
      n = [this.kit.p1, this.kit.p2, this.kit.p3].filter(id => PERKS[id].col === col).length;
    return `<div class="bonus${say ? ' full' : ''}${n === 3 ? ' all' : ''}" data-col="${col}">${icon(col)}<b>${name}</b><i>${'<u></u>'.repeat(n)}${'<s></s>'.repeat(3 - n)}</i>${say ? `<span>${esc(desc)}</span>` : ''}</div>`;
  }
  /** the page of a slot: the way to all the others, and a card for everything that fits */
  cards() {
    const { kit, parts } = this;
    $('tabs').innerHTML = PARTS.map(({ key, name, info }, i) => {
      const { col, name: what } = info[kit[key]],
        on = i === this.slot;
      return `<button data-slot="${i}" class="${on ? 'on' : ''}"${col ? ` data-col="${col}"` : ''} aria-pressed="${on}" title="${name}: ${esc(what)}" aria-label="${name}: ${esc(what)}">${picture(kit[key], this.hud.icons)}</button>`;
    }).join('');
    const focus = document.activeElement?.closest?.('#load [data-id]'),
      where = focus && `.${focus.className}[data-id="${focus.dataset.id}"]`,
      html = (part, { name, ids, col }) =>
        `<div class="part" style="--rows:${Math.ceil(ids.length / cols(ids.length))};--cols:${cols(ids.length)}"${col ? ` data-col="${col}"` : ''}>${name ? `<h2>${name}</h2>` : ''}<div class="lg">${ids.map(id => this.card(part, id)).join('')}</div>${col ? this.bonus(col, true) : ''}</div>`,
      [part, ...ones] = parts;
    $('load').innerHTML =
      groupsOf(part, kit)
        .map(g => html(part, g))
        .join('') + (ones.length ? `<div class="ones">${ones.map(p => html(p, p)).join('')}</div>` : '');
    if (where) ($('load').querySelector(where) || $('load').querySelector(`.look[data-id="${focus.dataset.id}"]`))?.focus();
  }
  card({ key, info, alike }, id) {
    const on = !!key && this.kit[key] === id,
      name = esc(info[id].name),
      // it is in another slot already, and the two would change places
      other = !on && alike && PARTS.find(p => p.alike === alike && this.kit[p.key] === id),
      bar = !!key && barOf(id, this.kit),
      say = on ? icon('check') : other ? other.name : bar ? 'Not with ' + bar : '';
    return `<div class="card${on ? ' on' : other ? ' too' : bar ? ' off' : ''}${solid(info) ? '' : ' say'}"><button class="look" data-id="${id}"${key ? ` aria-pressed="${on}"` : ''}${bar ? ' aria-disabled="true"' : ''}>${picture(id, this.hud.icons)}<span>${name}</span>${solid(info) ? '' : `<small>${esc(info[id].desc)}</small>`}</button>${say ? `<i class="eq">${say}</i>` : ''}${solid(info) ? `<button class="insp" data-id="${id}" aria-label="Inspect ${name}">Inspect</button>` : ''}</div>`;
  }
  kits() {
    const guns = PARTS.filter(p => p.info === WEAPONS);
    $('kits').innerHTML = this.set.kits
      .map(
        (kit, i) =>
          `<button data-kit="${i}" class="${i === this.set.kit ? 'on' : ''}" aria-pressed="${i === this.set.kit}"><b><kbd>${i + 1}</kbd><span>${esc(kit.name)}</span></b><em>${guns.map(({ key }) => picture(kit[key], this.hud.icons)).join('')}<i>${[kit.p1, kit.p2, kit.p3].map(id => `<u data-col="${PERKS[id].col}"></u>`).join('')}</i></em></button>`
      )
      .join('');
  }
  /** what is said about the thing on display */
  get info() {
    return this.seen.part.info[this.seen.id];
  }
  /** puts something on the stage and its figures into the panel */
  display(id) {
    const same = this.seen?.id === id;
    this.seen = { id, part: this.partOf(id) };
    this.stage.show(solid(this.seen.part.info) ? id : null);
    this.panel();
    if (same) return;
    replay($('shN'), 'go');
    if (this.near) this.title.set(this.info.name.toUpperCase());
  }
  panel() {
    const { id, part } = this.seen,
      thing = this.info,
      flat = !solid(part.info),
      own = part.key && this.kit[part.key],
      rival = own && own !== id && !flat && figures(own),
      lines = flat ? [] : figures(id);
    $('shI').hidden = !flat || this.rows;
    $('shI').innerHTML = flat ? icon(id) : '';
    $('shI').dataset.col = thing.col || '';
    $('shT').textContent =
      thing.type || (thing.col ? `Perk, ${BONUS[thing.col].name}` : part.streak ? `Streak, ${part.name.toLowerCase()}` : part.name);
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
    const { ids } = this;
    $('vN').textContent = `${ids.indexOf(id) + 1} / ${ids.length}`;
    $('vEq').hidden = !part.key || !!barOf(id, this.kit);
    $('vEq').disabled = own === id;
    $('vEq').textContent = own === id ? 'Equipped' : 'Equip';
  }
}
