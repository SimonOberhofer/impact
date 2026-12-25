// The game's own icon set. All icons are drawn on a 24 px grid from flat pieces with clipped corners,
// so they work as inline SVG in menus and as Path2D on the HUD canvas.
const D = {
  arrow: 'M3 10h11l-4-5h5l6 7-6 7h-5l4-5H3z',
  back: 'M21 10H10l4-5H9l-6 7 6 7h5l-4-5h11z',
  show: 'M1 12l5-6h12l5 6-5 6H6zM12 7.5L8.5 10v4l3.5 2.5 3.5-2.5v-4zM12 10l2 1.5v1L12 14l-2-1.5v-1z',
  hide: 'M1 12l5-6h12l5 6-5 6H6zM12 7.5L8.5 10v4l3.5 2.5 3.5-2.5v-4zM12 10l2 1.5v1L12 14l-2-1.5v-1zM2 20L19 2l3 2L5 22z',
  star: 'M12 1.5l3 6.5 7 .8-5.2 4.8L18.2 21 12 17.4 5.8 21l1.4-7.4L2 8.8 9 8z',
  // two players and a bridge between them
  room: 'M4 4h5v5H4zM15 4h5v5h-5zM2 11h9l-2 9H4zM13 11h9l-2 9h-5zM10 5.5h4v2h-4z',
  // a door with the way in
  join: 'M10 2h11v20H10v-5h3v2h5V5h-5v2h-3zM2 10h8V6.5l6 5.5-6 5.5V14H2z',
  loadout: 'M2 7h14V5h2v2h4v3h-5l-1 2h-4l-1.5 7H6l1.5-7H2zM11 10l-.4 2h2.2l.8-2z',
  map: 'M2 5l5.5-2.5V19L2 21.5zM9 2.500l6 2.500v16.500L9 19zM16.500 5L22 2.500V19l-5.500 2.500z',
  settings: 'M3 5h7V3h4v2h7v3h-7v2h-4V8H3zM3 15h2v-2h4v2h12v3H9v2H5v-2H3z',
  controls: 'M2 6h20v12H2zM4.5 8.5V11H7V8.5zM8.5 8.5V11H11V8.5zM13 8.5V11h2.5V8.5zM17 8.5V11h2.5V8.5zM6.5 13v2.5h11V13z',
  // two arrows in a circle: once more
  again:
    'M12 3a9 9 0 0 1 8.200 5.300L22.500 7 22 14.500 15 12l2.300-1.500A6 6 0 0 0 6.500 9.700L3.700 8.500A9 9 0 0 1 12 3zM12 21a9 9 0 0 1-8.200-5.300L1.500 17 2 9.500 9 12l-2.300 1.500a6 6 0 0 0 10.800.800l2.800 1.200A9 9 0 0 1 12 21z',
  close: 'M4 6.500L6.500 4 12 9.500 17.500 4 20 6.500 14.500 12 20 17.500 17.500 20 12 14.500 6.500 20 4 17.500 9.500 12z',
  leave: 'M3 2h11v5h-3V5H6v14h5v-2h3v5H3zM14 6.5L20 12l-6 5.5V14H8v-4h6z',
  host: 'M3 6l5 4 4-7 4 7 5-4-2 11H5zM5 19h14v2.5H5z',
  bot: 'M11 1h2v3h6l2 2v10l-2 2H5l-2-2V6l2-2h6zM7 8v4h3.5V8zM13.5 8v4H17V8zM8 14v1.8h8V14zM7 20h10v2H7z',
  you: 'M12 2l4 3v5l-4 3-4-3V5zM4 22l1.5-6 4-2h5l4 2L20 22z',
  // abilities and causes
  grenade:
    'M9 1.5h6V5h-1.5v1.2l4 2.3 1.5 4.5-1.5 5.5L13.5 22h-4L6 18.5 4.5 13 6 8.5l4-2.3V5H9zM16 2l5 3.5-1 6-1.8-.4.7-4.6-3.9-2.7zM8 11.5v2h7.5v-2z',
  sticky:
    'M9 1.500h6V4.500h-1.500V6H17l2.500 3v7.500L17 19.500H7L4.500 16.500V9L7 6h3.500V4.500H9zM1.500 8h1.800v3H1.500zM1.500 14h1.800v3H1.500zM20.700 8h1.800v3h-1.800zM20.700 14h1.800v3h-1.800zM7.500 11.200v3h9v-3zM5.500 20.700h3.500v1.800H5.500zM15 20.700h3.500v1.800H15z',
  fire: 'M12.500 0.500c2.700 2.300 3.400 4 2.400 6L13.700 8.300v1.900l3.300 3.600V22l-1.200 1.500H8.200L7 22v-8.200l3.300-3.600V8.500C8.300 6.500 11.500 4.500 12.500 0.500zM9.300 15.300v4.700h5.400v-4.700z',
  dagger:
    'M23 1l-2 7-9.200 9.200-5-5L16 3zM5.500 13.500l5 5-1.700 1.700-1.500-1.500-3.600 3.600-2-2 3.600-3.600-1.500-1.500zM2 4.500h8v1.800H2zM1 8.300h5.500v1.800H1z',
  flash:
    'M12 0l1.900 6L19 2.200 16.800 8H23l-5.300 4L23 16h-6.200l2.200 5.800L13.900 18 12 24l-1.900-6L5 21.800 7.200 16H1l5.300-4L1 8h6.200L5 2.200 10.100 6zM12 8.300L8.800 12l3.200 3.700 3.200-3.700z',
  smoke:
    'M7 3.700A4 4 0 0 1 14 2.300 4 4 0 0 1 20.500 5.800 3.700 3.700 0 0 1 20 13H5A4.200 4.200 0 0 1 4 4.900 4 4 0 0 1 7 3.700zM9 14.500h6v2H9zM8.500 17.500h7v6h-7z',
  melee: 'M3 9.5L6 6l3 .8L11.5 5l3 .9L17 5l4 4v6l-3.5 4H8l-5-4zM7 9v4.5h1.6V9zM11 9v4.5h1.6V9zM15 9v4.5h1.6V9z',
  slam: 'M9.5 1h5v8H19l-7 8-7-8h4.5zM1 16l5 1.5 1.5 3L5 22.5l-4-2zM23 16l-5 1.5-1.5 3 2.5 2 4-2zM9 20l3-1.5 3 1.5-3 3z',
  strike:
    'M10.5 1h3v3.2A8 8 0 0 1 19.8 10.5H23v3h-3.2A8 8 0 0 1 13.5 19.8V23h-3v-3.2A8 8 0 0 1 4.2 13.5H1v-3h3.2A8 8 0 0 1 10.5 4.2zM12 7l-3 4v5h1.5l1.5-2 1.5 2H15v-5z',
  uav: 'M12 1l1.8 5.5L23 10v2.6l-9.2-1.4-.6 6.3 3.3 2.2V22L12 20.8 7.5 22v-2.3l3.3-2.2-.6-6.3L1 12.6V10l9.2-3.5z',
  jam: 'M12 3l1.4 4.3L21 10v2.2l-7.6-1.1-.4 4.6 2.6 1.8v2L12 18.6l-3.6.9v-2l2.6-1.8-.4-4.6L3 12.2V10l7.6-2.7zM2 21L20 1l2.4 2L4.4 23z',
  ammo: 'M3 8l1.8-5h1.4L8 8v13H3zM9.5 8l1.8-5h1.4l1.8 5v13h-5zM16 8l1.8-5h1.4L21 8v13h-5zM3 16.4v1.6h5v-1.6zM9.5 16.4v1.6h5v-1.6zM16 16.4v1.6h5v-1.6z',
  crate:
    'M12 1c5 0 9 3 9.5 7h-19C3 4 7 1 12 1zM3 9h1.6L9 13.5H7.4zM21 9h-1.6L15 13.5h1.6zM11.3 9h1.4v4.5h-1.4zM6 14h12v9H6zM8 16v5h3v-1.8h2V21h3v-5h-3v1.8h-2V16z',
  sentry: 'M4 4h10v2h8v2.6h-8V11h-3v2.4l1.6.6 5 8h-3l-3.8-6h-.9V22H7.3v-6h-.4L3.6 22H.8l4.6-8 1.6-.6V11H4z',
  drone: 'M1 3h9v2H6.8v2.2L9 9h6l2.2-1.8V5H14V3h9v2h-3.7v3.3L16.5 11v3L14 16h-1v3h-2v-3h-1l-2.5-2v-3L4.7 8.3V5H1zM10.5 11v2.5h3V11z',
  drive: 'M12 2L21 11.5 18 14.5 12 8.5 6 14.5 3 11.5zM12 11L19 18.5 16.5 21 12 16.5 7.5 21 5 18.5z',
  // head first past the edge
  fall: 'M0 2h8.5v3H3v17H0zM13 18.300h4.5v4.5H13zM11.5 16.5V11L7.5 7.5 9.300 5.300 13 8.200h3.800L20.800 3l2 1.700L19 10.5v6z',
  // how somebody was killed: a bullet in the head, without the scope, in the middle of a jump
  headshot: 'M9.5 1.5H17L21.5 6v6.5l-2 2.5v3.5H16V22.5H8.5V17L6 13.5V12h4.5v3L16.5 10 10.5 5v3H6V5zM0 8h4.5v4H0z',
  noscope:
    'M20.5 1L23 3.5 3.5 23 1 20.5zM11 1.5h2v3.100A7.5 7.5 0 0 1 14.800 5L12.700 7.100A5 5 0 0 0 7.100 12.700L5 14.800A7.5 7.5 0 0 1 4.600 13H1.5v-2h3.100A7.5 7.5 0 0 1 11 4.600zM19 9.200A7.5 7.5 0 0 1 19.400 11h3.100v2h-3.100A7.5 7.5 0 0 1 13 19.400v3.100h-2v-3.100A7.5 7.5 0 0 1 9.200 19L11.300 16.900A5 5 0 0 0 16.900 11.300z',
  air: 'M9.800 0.5h4.400v4.400H9.800zM2 2.5l2.5-1.300L8.5 6h7l4-4.800L22 2.5 16.5 9.5V12l4.5 1.5-1 5.5-2.700-.5.5-3.200L12 13.800 6.200 15.300l.5 3.200-2.700.5-1-5.5L7.5 12V9.5zM8 19h8v2H8zM10 22h4v2h-4z',
  skull:
    'M12 0.4L16.7 0.9L20.3 3.9L21.5 8.5L20.8 12.6L19.4 14.5L19.1 16.8L16.8 18.1L16.6 21.1L14.6 23.6L9.4 23.6L7.4 21.1L7.2 18.1L4.9 16.8L4.6 14.5L3.2 12.6L2.5 8.5L3.7 3.9L7.3 0.9ZM13.7 12.1L18.9 9.5L19.1 12.6L17.2 14.7L14.6 14.5ZM10.3 12.1L5.1 9.5L4.9 12.6L6.8 14.7L9.4 14.5ZM12 14.5L13.5 17.4L12 16.8L10.5 17.4ZM9.1 19.5L9.7 19.5L9.7 23.6L9.1 23.6ZM10.7 19.5L11.3 19.5L11.3 23.6L10.7 23.6ZM12.7 19.5L13.3 19.5L13.3 23.6L12.7 23.6ZM14.3 19.5L14.9 19.5L14.9 23.6L14.3 23.6Z',
  // what modes are about
  tag: 'M12 0a4 4 0 0 1 4 4v1.500h1.500L19 7v14.500L16.500 24h-9L5 21.500V7l1.500-1.500H8V4a4 4 0 0 1 4-4zM12 2.200A1.800 1.800 0 0 0 10.200 4v1.500h3.600V4A1.800 1.800 0 0 0 12 2.200zM8 10.500v2.200h8v-2.200zM8 14.500v2.200h8v-2.200zM8 18.500v2.200h5v-2.200z',
  crown: 'M1 6L7 11.500 12 2 17 11.500 23 6 20.500 18H3.500zM3.500 19.500H20.500V22.500H3.500z',
  bomb: 'M1 8h22v13H1zM3.500 10.500v3.200h17v-3.200zM5 16h3v2.500H5zM10.500 16h3v2.500h-3zM16 16h3v2.500h-3zM6 3h2.500v4H6zM10.800 3h2.500v4h-2.500zM15.500 3H18v4h-2.500zM8.500 4h2.300v1.500H8.500zM13.300 4h2.200v1.500h-2.200z',
  chat: 'M2 3h20v13H11l-6 5v-5H2zM6 7v2h12V7zM6 11v2h8v-2z'
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${D[n]}"/></svg>`;
const paths = {};
export const iconPath = n => (paths[n] ||= new Path2D(D[n]));
/** cause of death as an image for the kill feed */
export const iconUrl = n =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#fff" fill-rule="evenodd" d="${D[n]}"/></svg>`)}`;

/** skull for the kill badge, centred on 0/0, 27 high: outline, the side in the shade, and what is dark in it */
export const SKULL = new Path2D(
  'M0 -13L5.5 -12.4L9.6 -9L11 -3.6L10.2 1.2L8.6 3.4L8.2 6L5.6 7.6L5.4 11L3 14L-3 14L-5.4 11L-5.6 7.6L-8.2 6L-8.6 3.4L-10.2 1.2L-11 -3.6L-9.6 -9L-5.5 -12.4Z'
);
export const SKULL_SHADE = new Path2D('M0 -13L5.5 -12.4L9.6 -9L11 -3.6L10.2 1.2L8.6 3.4L8.2 6L5.6 7.6L5.4 11L3 14L0 14L2.4 5L1.5 -1L4 -6Z');
export const SKULL_FACE = new Path2D(
  'M2 0.6L8 -2.4L8.2 1.2L6 3.6L3 3.4ZM-2 0.6L-8 -2.4L-8.2 1.2L-6 3.6L-3 3.4ZM0 3.4L1.7 6.8L0 6.1L-1.7 6.8ZM-3.4 9.2L-2.7 9.2L-2.7 13.6L-3.4 13.6ZM-1.5 9.2L-0.8 9.2L-0.8 14L-1.5 14ZM0.8 9.2L1.5 9.2L1.5 14L0.8 14ZM2.7 9.2L3.4 9.2L3.4 13.6L2.7 13.6ZM-5.4 11.2L5.4 11.2L5.4 11.9L-5.4 11.9Z'
);
/** a hit to the head: it breaks open from the top down to the nose, with two smaller cracks to the sides */
export const SKULL_CRACK = new Path2D(
  'M-1.8-14L3.4-14 4.6-9.2 2.6-7.6 4.4-3.8 1.3-1.8 2 2.8-1.7-2.6 .9-4.6-1.7-7.8 .5-9.8ZM-1.2-8L-6.6-6.4-.6-5.9ZM3.6-6L8.6-6.8 4.2-4.2Z'
);
