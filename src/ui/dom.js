import { esc } from '../util.js';

export const $ = id => document.getElementById(id);
/** the colour of a player as a small slanted square */
export const swatch = c => `<i class="sw" style="background:${esc(c)}"></i>`;

/** palette of the canvas overlay; the style sheet uses the same values */
export const WHITE = '#f5f6f7',
  RED = '#ff3d3d',
  BLUE = '#5aa2ff',
  SHIELD = '#8fd0ff',
  /** a hit to the head */
  AMBER = '#ffc04a';
export const FONT = 'Anybody';
/** canvas font string: weight, size in px, width in percent */
export const font = (w, s) => `${w} ${s}px ${FONT}`;

/** restarts a CSS animation by taking its class off and putting it back */
export function replay(el, cls = 'on') {
  el.className = '';
  void el.offsetWidth;
  el.className = cls;
}
