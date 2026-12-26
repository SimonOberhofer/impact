import { esc } from '../util.js';

export const $ = id => document.getElementById(id);
/** the colour of a player as a small slanted square */
export const swatch = c => `<i class="sw" style="background:${esc(c)}"></i>`;

/**
 * A row of choices, the same in the lobby and in the settings. list: [value, name, more for the button].
 * Whoever may not choose only sees what is chosen.
 */
export const seg = (k, now, list, may = true) =>
  `<div class="seg">${list
    .filter(([v]) => may || String(v) === String(now))
    .map(([v, name, more = '']) => {
      const on = String(v) === String(now);
      return may
        ? `<button data-k="${k}" data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${more}>${name}</button>`
        : `<b data-k="${k}" data-v="${v}" class="on">${name}</b>`;
    })
    .join('')}</div>`;
export const ON_OFF = [
  [1, 'On'],
  [0, 'Off']
];

/** palette of the canvas overlay; the style sheet uses the same values */
export const WHITE = '#f5f6f7',
  RED = '#ff3d3d',
  BLUE = '#5aa2ff',
  SHIELD = '#8fd0ff',
  /** a hit to the head */
  AMBER = '#ffc04a',
  /** somebody aims at us: between a warning and a hit */
  ORANGE = '#ff8f1f';
export const FONT = 'Anybody';
/** canvas font string: weight, size in px, width in percent */
export const font = (w, s) => `${w} ${s}px ${FONT}`;

const written = new WeakMap();
/** new content, but only if it is another: what is written again loses its focus and hover, and its animations start over */
export function fill(el, html) {
  if (written.get(el) === html) return;
  written.set(el, html);
  el.innerHTML = html;
}

/** restarts a CSS animation by taking its class off and putting it back */
export function replay(el, cls = 'on') {
  el.className = '';
  void el.offsetWidth;
  el.className = cls;
}
