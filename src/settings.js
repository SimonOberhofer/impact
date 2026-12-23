// Player settings, kept in localStorage. Unknown or outdated values fall back to the defaults.
import { COLORS, MODES } from './game/player.js';
import { DEFAULT_LOADOUT, ULTS, WEAPONS } from './weapons/data.js';
import { MAPS } from './maps/index.js';
import { ACTIONS, RESERVED } from './keys.js';
import { pick } from './util.js';
const KEY = 'impact',
  OLD = 'nachglut';

const DEFAULTS = {
  name: '',
  color: COLORS[1],
  ...DEFAULT_LOADOUT,
  sens: 1,
  adsSens: 1,
  padSens: 5,
  fov: 100,
  vol: 0.7,
  music: 0.5,
  quality: 'high',
  pace: 1, // a new picture on every, every second, third or fourth refresh of the monitor
  showFps: false,
  adsToggle: false,
  autoSprint: false,
  invert: false,
  rumble: true,
  shake: 1,
  killcam: true,
  full: true,
  mode: 'ffa',
  bots: 5, // against the computer
  roomBots: 0, // in a room with friends
  skill: 1,
  vote: false, // in a room: everybody chooses the next map
  map: '', // empty: a different one every round
  keys: {}, // see keys.js
  labels: {}
};

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
export function loadSettings() {
  const raw = read(KEY) || read(OLD) || {},
    S = { ...DEFAULTS };
  for (const k in DEFAULTS) if (typeof raw[k] === typeof DEFAULTS[k]) S[k] = raw[k];
  if (WEAPONS[S.pri]?.slot !== 0) S.pri = DEFAULT_LOADOUT.pri;
  if (WEAPONS[S.spe]?.slot !== 1) S.spe = DEFAULT_LOADOUT.spe;
  if (!Object.hasOwn(ULTS, S.ult)) S.ult = DEFAULT_LOADOUT.ult;
  if (![1, 2, 3, 4].includes(S.pace)) S.pace = 1;
  if (!COLORS.includes(S.color)) S.color = DEFAULTS.color;
  if (!MAPS.some(m => m.id === S.map)) S.map = '';
  if (!Object.hasOwn(MODES, S.mode)) S.mode = DEFAULTS.mode;
  const fits = c => typeof c === 'string' && c.length < 24 && !RESERVED.test(c);
  S.keys = Object.fromEntries(
    Object.entries(S.keys || {}).filter(([a, L]) => Object.hasOwn(ACTIONS, a) && Array.isArray(L) && L.length === 3 && L.every(fits))
  );
  S.labels = Object.fromEntries(Object.entries(S.labels || {}).filter(([, c]) => typeof c === 'string' && [...c].length === 1));
  S.named = !!S.name.trim(); // chosen by the player, not by us
  S.name = S.name.trim().slice(0, 16) || pick(['Ace', 'Viper', 'Echo', 'Nova', 'Ghost', 'Maverick']);
  return S;
}
export function saveSettings(S) {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {
    // private windows may refuse storage; the game runs without it
  }
}
