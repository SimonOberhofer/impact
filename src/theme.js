// Look of a map: material slots, default colours and light. Maps only name what differs.

/** Material slots. The collider stores the index, so only append. */
export const MATS = [
  'stone',
  'floor',
  'copper',
  'dark',
  'rock',
  'glow',
  'cloth',
  'trim',
  'paint',
  'paint2',
  'wood',
  'leaf',
  'water',
  'facade',
  'lamp',
  'accent',
  'paint3',
  'paint4'
];
/** Slots that shine by themselves, and the colour a theme gives them. `glow` is the signal light of a map, `lamp` its warm light over doors and walls. */
export const LIGHTS = { glow: 'glowCol', lamp: 'lampCol' };

/**
 * Every texture a map can put on a slot, and all that follows from it: `kind` and `bump` for its look (see surfaces.js), `sound` for steps and hits,
 * and it always has one, so that whatever looks like a thing is heard as that thing; `clear` for a liquid one can see through, `grain` for one that runs along whatever is made of it, so that it lies down with a log, `grows` for what sprouts from it (flora.js). What looks alike but sounds different is an entry each with the same `kind`.
 */
export const MATERIALS = {
  brick: { kind: 0, bump: 3, sound: 'stone' },
  tile: { kind: 1, bump: 2.4, sound: 'stone' },
  copper: { kind: 2, bump: 3, sound: 'metal' },
  cast: { kind: 3, bump: 3, sound: 'metal' },
  rock: { kind: 4, bump: 3.2, sound: 'stone' },
  // smooth and a little shiny: sheet metal painted or bare, cloth and cushions, smoothed stone, lacquered wood, a pane
  enamel: { kind: 5, bump: 3, sound: 'metal' },
  fabric: { kind: 5, bump: 3, sound: 'soft' },
  render: { kind: 5, bump: 3, sound: 'stone' },
  lacquer: { kind: 5, bump: 3, sound: 'wood' },
  pane: { kind: 5, bump: 3, sound: 'glass' },
  concrete: { kind: 6, bump: 2.2, sound: 'stone' },
  ribbed: { kind: 7, bump: 5, sound: 'metal' },
  asphalt: { kind: 8, bump: 2.6, sound: 'stone' },
  plate: { kind: 9, bump: 2.6, sound: 'metal' },
  grass: { kind: 10, bump: 4, sound: 'soft', grows: 'blades' },
  planks: { kind: 11, bump: 3, sound: 'wood' },
  leaves: { kind: 12, bump: 3, sound: 'soft', grows: 'leaves' },
  plaster: { kind: 13, bump: 2.4, sound: 'stone' },
  snow: { kind: 14, bump: 2.6, sound: 'soft', heaps: 0.13 },
  sand: { kind: 14, bump: 2.6, sound: 'soft', heaps: 0.09 },
  water: { kind: 15, bump: 1.1, sound: 'water', clear: true },
  facade: { kind: 16, bump: 2.4, sound: 'stone' },
  pavers: { kind: 17, bump: 3, sound: 'stone' },
  // one dull coat of paint: on a wall, on boards, on metal, and felt
  gypsum: { kind: 18, bump: 0.6, sound: 'stone' },
  board: { kind: 18, bump: 0.6, sound: 'wood' },
  sheet: { kind: 18, bump: 0.6, sound: 'metal' },
  felt: { kind: 18, bump: 0.6, sound: 'soft' },
  marble: { kind: 19, bump: 1.2, sound: 'stone' },
  bark: { kind: 20, bump: 1.6, sound: 'wood', grain: true },
  siding: { kind: 21, bump: 2.6, sound: 'wood' },
  shingle: { kind: 22, bump: 3, sound: 'stone' },
  pool: { kind: 23, bump: 1.1, sound: 'water', clear: true },
  deck: { kind: 24, bump: 2, sound: 'metal' },
  /** rows of books, one every half metre: boards belong at multiples of that */
  books: { kind: 25, bump: 3, sound: 'wood' },
  straw: { kind: 26, bump: 1.4, sound: 'soft' }
};

/** Bounce colour per slot for the light bake. Values above 1 brighten interiors. */
const ALBEDO = {
  stone: [0.62, 0.62, 0.62],
  floor: [0.5, 0.5, 0.5],
  copper: [0.35, 0.36, 0.38],
  dark: [0.16, 0.16, 0.17],
  rock: [0.32, 0.32, 0.33],
  glow: [0.9, 0.9, 0.9],
  cloth: [0.5, 0.5, 0.5],
  trim: [0.6, 0.6, 0.6],
  paint: [0.5, 0.2, 0.15],
  paint2: [0.15, 0.3, 0.5],
  wood: [0.4, 0.28, 0.18],
  leaf: [0.2, 0.32, 0.12],
  water: [0.15, 0.25, 0.25],
  facade: [0.2, 0.22, 0.28],
  lamp: [0.9, 0.9, 0.9],
  accent: [0.5, 0.5, 0.5],
  paint3: [0.5, 0.45, 0.2],
  paint4: [0.5, 0.5, 0.5]
};

/** Two colours per slot, mixed by the texture. */
const PAL = {
  stone: [
    [0.62, 0.62, 0.62],
    [0.46, 0.46, 0.47]
  ],
  floor: [
    [0.5, 0.5, 0.51],
    [0.38, 0.38, 0.4]
  ],
  copper: [
    [0.34, 0.35, 0.37],
    [0.24, 0.25, 0.27]
  ],
  dark: [
    [0.16, 0.16, 0.17],
    [0.12, 0.12, 0.13]
  ],
  rock: [
    [0.4, 0.4, 0.41],
    [0.26, 0.26, 0.27]
  ],
  cloth: [
    [0.5, 0.5, 0.5],
    [0.38, 0.38, 0.38]
  ],
  trim: [
    [0.72, 0.72, 0.74],
    [0.55, 0.55, 0.58]
  ],
  paint: [
    [0.55, 0.12, 0.08],
    [0.3, 0.16, 0.1]
  ],
  paint2: [
    [0.1, 0.26, 0.48],
    [0.22, 0.18, 0.16]
  ],
  wood: [
    [0.46, 0.31, 0.19],
    [0.34, 0.24, 0.16]
  ],
  leaf: [
    [0.2, 0.34, 0.1],
    [0.36, 0.44, 0.12]
  ],
  water: [
    [0.05, 0.13, 0.13],
    [0.08, 0.18, 0.16]
  ],
  facade: [
    [0.2, 0.22, 0.28],
    [0.2, 0.22, 0.28]
  ],
  accent: [
    [0.7, 0.7, 0.72],
    [0.6, 0.6, 0.62]
  ],
  paint3: [
    [0.6, 0.5, 0.12],
    [0.5, 0.4, 0.1]
  ],
  paint4: [
    [0.6, 0.56, 0.48],
    [0.48, 0.45, 0.4]
  ]
};
/** Texture, one of MATERIALS, and metalness per slot. */
const TEX = {
  stone: 'brick',
  floor: 'tile',
  copper: 'copper',
  dark: 'cast',
  rock: 'rock',
  cloth: 'fabric',
  trim: 'enamel',
  paint: 'ribbed',
  paint2: 'ribbed',
  wood: 'planks',
  leaf: 'leaves',
  water: 'water',
  facade: 'facade',
  accent: 'gypsum',
  paint3: 'gypsum',
  paint4: 'gypsum'
};
const METAL = {
  stone: 0,
  floor: 0,
  copper: 0.75,
  dark: 0.1,
  rock: 0,
  cloth: 0,
  trim: 0.95,
  paint: 0.25,
  paint2: 0.25,
  wood: 0,
  leaf: 0,
  water: 0.1,
  facade: 0.3,
  accent: 0,
  paint3: 0,
  paint4: 0
};

const THEME = {
  sun: [0.62, 0.4, 0.36],
  sunCol: [2.6, 2.5, 2.4],
  sky: {
    horizon: [0.7, 0.72, 0.75],
    mid: [0.42, 0.46, 0.52],
    zenith: [0.16, 0.2, 0.27],
    ground: [0.36, 0.37, 0.4],
    glow: [0.8, 0.8, 0.8],
    halo: [0.8, 0.8, 0.8],
    cloudLo: [0.5, 0.5, 0.52],
    cloudHi: [1.1, 1.1, 1.1],
    planet: 0,
    stars: 0,
    /** heaps of cloud, 0 to 1 */
    puffs: 0
  },
  sea: { lo: [0.35, 0.37, 0.4], hi: [0.9, 0.9, 0.92] },
  /** density: thickens with the square of the distance. haze: share of light lost per metre, `thin` per metre of height. shafts: sunbeams in the air */
  fog: { col: [0.62, 0.64, 0.67], density: 0.004, haze: 0.0022, thin: 0.05, shafts: 0 },
  glowCol: [3.2, 3.2, 3.2],
  lampCol: [4, 2.7, 1.3],
  /** opacity of water */
  clear: 0.78,
  /** how much light the lamps throw on their surroundings, only for the bake */
  lamps: 1,
  bannerCol: [0.45, 0.45, 0.46],
  far: [0.3, 0.31, 0.33],
  /** what drifts through the air: [kind of DRIFT in drift.js, colour, how much of it] */
  drift: [['dust', [1, 1, 1], 1]],
  /** what the dark and the bright parts of the picture are multiplied with, to give a map its mood */
  grade: { lo: [0.97, 1, 1.04], hi: [1.01, 1, 0.985] },
  windowCol: [2.2, 1.5, 0.8],
  /** what stands on the horizon, see LANDS in backdrop.js: islands, gardens, mountains, mesas, city, harbour, town or null */
  land: 'islands',
  pal: {},
  albedo: {},
  tex: {},
  metal: {}
};
export const themeOf = def => {
  const t = def.theme || {},
    out = { ...THEME, ...t };
  for (const k of ['sky', 'sea', 'fog', 'grade']) out[k] = { ...THEME[k], ...t[k] };
  for (const [k, base] of [
    ['pal', PAL],
    ['albedo', ALBEDO],
    ['tex', TEX],
    ['metal', METAL]
  ])
    out[k] = { ...base, ...t[k] };
  return out;
};

/** Slots one can see through. Nothing but the sheets of water of the kit may use them, and no other slot may have a clear texture. */
export const isClear = (theme, slot) => !!MATERIALS[theme.tex[slot]]?.clear;
/** what a slot sounds like on this map, to feet and to bullets: stone, metal, wood, soft, glass or water */
export const soundOf = (theme, slot) => (LIGHTS[slot] ? 'glass' : MATERIALS[theme.tex[slot]].sound);
/** the same for `mat`, an index in MATS */
export const surfaceOf = (theme, mat) => soundOf(theme, MATS[mat]);
