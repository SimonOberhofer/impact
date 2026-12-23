// The game's own icon set. All icons are drawn on a 24 px grid from flat pieces with clipped corners,
// so they work as inline SVG in menus and as Path2D on the HUD canvas.
const D = {
  play: 'M5 3l15 9-15 9v-7l5-2-5-2z',
  arrow: 'M3 10h11l-4-5h5l6 7-6 7h-5l4-5H3z',
  back: 'M21 10H10l4-5H9l-6 7 6 7h5l-4-5h11z',
  minus: 'M4 10h16v4H4z',
  plus: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
  close: 'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z',
  copy: 'M3 3h11l2 2v2h-3V6H6v9h1v3H5l-2-2zM9 9h10l2 2v10H9zM12 12v6h6v-6z',
  check: 'M4 11l3-2 3 4 8-9 2.5 2L10 19z',
  // two players and a bridge between them
  room: 'M4 4h5v5H4zM15 4h5v5h-5zM2 11h9l-2 9H4zM13 11h9l-2 9h-5zM10 5.5h4v2h-4z',
  // a door with the way in
  join: 'M10 2h11v20H10v-5h3v2h5V5h-5v2h-3zM2 10h8V6.5l6 5.5-6 5.5V14H2z',
  loadout: 'M2 7h14V5h2v2h4v3h-5l-1 2h-4l-1.5 7H6l1.5-7H2zM11 10l-.4 2h2.2l.8-2z',
  settings: 'M3 5h7V3h4v2h7v3h-7v2h-4V8H3zM3 15h2v-2h4v2h12v3H9v2H5v-2H3z',
  controls: 'M2 6h20v12H2zM4.5 8.5V11H7V8.5zM8.5 8.5V11H11V8.5zM13 8.5V11h2.5V8.5zM17 8.5V11h2.5V8.5zM6.5 13v2.5h11V13z',
  leave: 'M3 2h11v5h-3V5H6v14h5v-2h3v5H3zM14 6.5L20 12l-6 5.5V14H8v-4h6z',
  host: 'M3 6l5 4 4-7 4 7 5-4-2 11H5zM5 19h14v2.5H5z',
  bot: 'M11 1h2v3h6l2 2v10l-2 2H5l-2-2V6l2-2h6zM7 8v4h3.5V8zM13.5 8v4H17V8zM8 14v1.8h8V14zM7 20h10v2H7z',
  you: 'M12 2l4 3v5l-4 3-4-3V5zM4 22l1.5-6 4-2h5l4 2L20 22z',
  // abilities and causes
  grenade:
    'M9 1.5h6V5h-1.5v1.2l4 2.3 1.5 4.5-1.5 5.5L13.5 22h-4L6 18.5 4.5 13 6 8.5l4-2.3V5H9zM16 2l5 3.5-1 6-1.8-.4.7-4.6-3.9-2.7zM8 11.5v2h7.5v-2z',
  melee: 'M3 9.5L6 6l3 .8L11.5 5l3 .9L17 5l4 4v6l-3.5 4H8l-5-4zM7 9v4.5h1.6V9zM11 9v4.5h1.6V9zM15 9v4.5h1.6V9z',
  slam: 'M9.5 1h5v8H19l-7 8-7-8h4.5zM1 16l5 1.5 1.5 3L5 22.5l-4-2zM23 16l-5 1.5-1.5 3 2.5 2 4-2zM9 20l3-1.5 3 1.5-3 3z',
  strike:
    'M10.5 1h3v3.2A8 8 0 0 1 19.8 10.5H23v3h-3.2A8 8 0 0 1 13.5 19.8V23h-3v-3.2A8 8 0 0 1 4.2 13.5H1v-3h3.2A8 8 0 0 1 10.5 4.2zM12 7l-3 4v5h1.5l1.5-2 1.5 2H15v-5z',
  drive: 'M12 2L21 11.5 18 14.5 12 8.5 6 14.5 3 11.5zM12 11L19 18.5 16.5 21 12 16.5 7.5 21 5 18.5z',
  fall: 'M10 1h4v9h4l-6 7-6-7h4zM2 19h5v2.5H2zM17 19h5v2.5h-5z',
  headshot:
    'M11 1h2v3.1A8 8 0 0 1 19.9 11H23v2h-3.1A8 8 0 0 1 13 19.9V23h-2v-3.1A8 8 0 0 1 4.1 13H1v-2h3.1A8 8 0 0 1 11 4.1zM12 6.5A5.5 5.5 0 1 0 12 17.5 5.5 5.5 0 1 0 12 6.5zM12 9.5l2.5 2.5-2.5 2.5L9.5 12z',
  overcharge: 'M14 1L4 13.5h6L8.5 23 20 9.5h-6.5z',
  skull: 'M5 1H19L23 6V14L19 17.5V23H5V17.5L1 14V6ZM4 9L9.5 10.5 9 14 5 13.5ZM20 9L14.5 10.5 15 14 19 13.5ZM12 14.5L10.3 17.5H13.7Z',
  chat: 'M2 3h20v13H11l-6 5v-5H2zM6 7v2h12V7zM6 11v2h8v-2z'
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${D[n]}"/></svg>`;
const paths = {};
export const iconPath = n => (paths[n] ||= new Path2D(D[n]));
/** cause of death as an image for the kill feed */
export const iconUrl = n =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#fff" fill-rule="evenodd" d="${D[n]}"/></svg>`)}`;

/** skull for the kill badge, centred on 0/0, about 22 px high: outline and outline with face */
export const SKULL_BACK = new Path2D('M-7-11H7L11-6V2L7 5.5V11H-7V5.5L-11 2V-6Z');
export const SKULL = new Path2D(SKULL_BACK);
SKULL.addPath(
  new Path2D('M-8-3L-2.5-1.5-3 2-7 1.5ZM8-3L2.5-1.5 3 2 7 1.5ZM0 2.5L1.7 5.5H-1.7ZM-4 7.5H-2.8V11H-4ZM-.6 7.5H.6V11H-.6ZM2.8 7.5H4V11H2.8Z')
);
