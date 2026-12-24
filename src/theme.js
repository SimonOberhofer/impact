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
  'accent'
];
/** Slots that shine by themselves, and the colour a theme gives them. `glow` is the signal light of a map, `lamp` its warm light over doors and walls. */
export const LIGHTS = { glow: 'glowCol', lamp: 'lampCol' };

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
  accent: [0.5, 0.5, 0.5]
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
  ]
};
/** Texture (see surfaces.js) and metalness per slot. */
const TEX = {
  stone: 'brick',
  floor: 'tile',
  copper: 'copper',
  dark: 'cast',
  rock: 'rock',
  cloth: 'smooth',
  trim: 'smooth',
  paint: 'ribbed',
  paint2: 'ribbed',
  wood: 'planks',
  leaf: 'leaves',
  water: 'water',
  facade: 'facade',
  accent: 'matte'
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
  accent: 0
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
    stars: 0
  },
  sea: { lo: [0.35, 0.37, 0.4], hi: [0.9, 0.9, 0.92] },
  fog: { col: [0.62, 0.64, 0.67], density: 0.004 },
  glowCol: [3.2, 3.2, 3.2],
  lampCol: [4, 2.7, 1.3],
  /** opacity of water */
  clear: 0.78,
  /** how much light the lamps throw on their surroundings, only for the bake */
  lamps: 1,
  bannerCol: [0.45, 0.45, 0.46],
  far: [0.3, 0.31, 0.33],
  ember: [1, 1, 1],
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
  for (const k of ['sky', 'sea', 'fog']) out[k] = { ...THEME[k], ...t[k] };
  for (const [k, base] of [
    ['pal', PAL],
    ['albedo', ALBEDO],
    ['tex', TEX],
    ['metal', METAL]
  ])
    out[k] = { ...base, ...t[k] };
  return out;
};

const MADE_OF = {
    copper: 'metal',
    ribbed: 'metal',
    plate: 'metal',
    cast: 'metal',
    planks: 'wood',
    bark: 'wood',
    siding: 'wood',
    snow: 'soft',
    grass: 'soft'
  },
  ALWAYS = { cloth: 'soft', leaf: 'soft', water: 'water', glow: 'glass', lamp: 'glass', wood: 'wood' };
/** what a bullet hits on this map, for the sound of it: stone, metal, wood, soft, glass or water. `mat` is an index in MATS */
export const surfaceOf = (theme, mat) => ALWAYS[MATS[mat]] || MADE_OF[theme.tex[MATS[mat]]] || 'stone';
