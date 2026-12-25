// Reloading, cocking, pumping: real recordings, cut into single movements, every weapon with those that fit how it is built.
// All of them are in the public domain (CC0): BigSoundBank (bsb, the number is theirs), zer0_sol (reload, First Shell),
// SpringySpringo (assaultriflereload1_0, gunreload1, shotguncock_0), LFA (equipmentclicks, equipment_clicks3) and
// BMacZero (clipload, singlebullet1), the last four from opengameart.org, like the match by qubodup (ignition).
import DATA from './recordings.bake.js';
import { reader } from './recorded.js';
import { SR, level } from './synth.js';

/** name: [recording, from, to] in seconds. After a change: node recordings.mjs <folder with the recordings> */
export const CUTS = {
  stanagOut: ['assaultriflereload1_0.wav', 0.273, 0.38],
  stanagIn: ['assaultriflereload1_0.wav', 1.054, 1.195],
  rifleBack: ['assaultriflereload1_0.wav', 1.199, 1.274],
  rifleShut: ['assaultriflereload1_0.wav', 1.275, 1.52],
  rockOut: ['gunreload1.wav', 0.127, 0.25],
  heavyShut: ['gunreload1.wav', 1.29, 1.5],
  pistolOut: ['reload.wav', 0.106, 0.2],
  pistolIn: ['reload.wav', 0.652, 0.82],
  slideBack: ['reload.wav', 1.056, 1.2],
  slideShut: ['reload.wav', 1.211, 1.45],
  smallOut: ['bsb1988.flac', 0.379, 0.47],
  smallIn: ['bsb1989.flac', 0.36, 0.48],
  smallBack: ['bsb1985.flac', 0.081, 0.22],
  smallShut: ['bsb1985.flac', 0.34, 0.44],
  hammer: ['bsb1992.flac', 0.083, 0.16],
  hammerSoft: ['bsb1995.flac', 0.085, 0.13],
  leverUp: ['equipment_clicks3.wav', 3.732, 3.79],
  boltPull: ['equipment_clicks3.wav', 2.82, 2.96],
  boltPush: ['equipment_clicks3.wav', 3.325, 3.46],
  hook: ['equipment_clicks3.wav', 0.418, 0.5],
  handleBack: ['equipment_clicks3.wav', 2.183, 2.35],
  handleShut: ['equipment_clicks3.wav', 0.21, 0.36],
  latch: ['equipment_clicks3.wav', 0.886, 1],
  clack: ['equipment_clicks3.wav', 1.523, 1.588],
  clackLong: ['equipment_clicks3.wav', 1.523, 1.66],
  clipOut: ['clipload2.wav', 0.072, 0.13],
  clipIn: ['clipload2.wav', 0.072, 0.2],
  boxIn: ['clipload1.wav', 0.07, 0.24],
  boxInLong: ['clipload1.wav', 0.03, 0.24],
  pumpBack: ['shotguncock_0.wav', 0.05, 0.23],
  pumpShut: ['shotguncock_0.wav', 0.237, 0.45],
  shell: ['First Shell.mp3', 0.363, 0.47],
  shellDeep: ['First Shell.mp3', 0.5, 0.6],
  bullet: ['singlebullet1.wav', 0.128, 0.28],
  lidOpen: ['bsb0053.wav', 1.012, 1.2],
  lidShut: ['bsb0053.wav', 3.795, 4],
  lidDrop: ['bsb0053.wav', 4.814, 4.95],
  chain: ['bsb0358.wav', 0.02, 0.3],
  brass: ['bsb1356.flac', 0.055, 0.5],
  brassBig: ['bsb1367.flac', 0.066, 0.5],
  cellCase: ['equipmentclicks.wav', 2.385, 2.5],
  cellOut: ['equipmentclicks.wav', 2.06, 2.17],
  cellIn: ['equipmentclicks.wav', 3.925, 4.1],
  cellShut: ['equipmentclicks.wav', 1.135, 1.26],
  coilOut: ['equipmentclicks.wav', 0.157, 0.24],
  coilIn: ['equipmentclicks.wav', 5.46, 5.66],
  velcro: ['bsb0629.mp3', 12.945, 13.13],
  ignition: ['ignition.flac', 0.27, 0.95]
};
export const lengthOf = c => Math.round((CUTS[c][2] - CUTS[c][1]) * SR);

/** how loud each movement is, in dB as the ear weighs it */
const LOUD = {
  magout: -19,
  magin: -15.5,
  boltback: -17,
  boltfwd: -15,
  cylopen: -18,
  cylclose: -15.5,
  shell: -18.5,
  pump1: -15.5,
  pump2: -15,
  levershut: -15,
  casing: -26,
  magdrop: -22,
  slapm: -18,
  spin: -28,
  boxdown: -15,
  caseopen: -16,
  pouch: -19,
  ignite: -17,
  dry: -24
};
/** corrections by hand for single movements, in dB: in the game they stood out of their reload or got lost in it */
const TRIM = {
  ak: { magout: -4, magin: -4, boltback: -3 },
  fal: { magout: -4, magin: -4, boltback: -3 },
  mp5: { magout: 4, magin: 0, boltback: -2, boltfwd: 4 },
  vector: { magout: 3, boltback: -1, boltfwd: 3 },
  m249: { boltback: -4 },
  aa12: { boltback: -4 },
  awm: { magin: -3, cylopen: 2 },
  r870: { pump1: -3, pump2: 2 },
  lever: { shell: 3, levershut: 2 },
  python: { cylopen: 4, cylclose: 3 },
  m79: { cylopen: 2 },
  rpg: { magin: -5 },
  fusion: { cylopen: 2, magout: 3 },
  beam: { cylopen: 3, magout: 3, magin: -2 },
  all: { dry: 6 }
};
/** a light magazine that clicks in, a bolt that snaps shut by itself */
const stanag = speed => ({ magout: [speed, 'stanagOut'], magin: [speed, 'stanagIn'], boltback: [speed, 'rifleBack'], boltfwd: [speed, 'rifleShut'] });
/** a steel magazine: hooked in at the front, then swung back until it locks */
const rocked = speed => ({
  magout: [speed, 'rockOut'],
  magin: [speed, ['hook', 0, 0.45], ['clackLong', 0.05, 1]],
  boltback: [speed * 1.05, 'handleBack'],
  boltfwd: [speed * 0.95, 'handleShut']
});
/** weapon: { movement: [speed, cut or [cut, start, volume], ...] }, slower is bigger and heavier; `all` is for every weapon without its own */
const WEAPON = {
  m4: stanag(1),
  m16: stanag(0.93),
  ak: rocked(0.95),
  fal: rocked(0.86),
  mp5: { magout: [1.05, 'smallOut'], magin: [0.95, 'smallIn'], boltback: [1, 'smallBack'], boltfwd: [0.95, 'smallShut'] },
  vector: { magout: [1.05, 'pistolOut'], magin: [1.05, 'pistolIn'], boltback: [1.05, 'slideBack'], boltfwd: [1.05, 'slideShut'] },
  m249: {
    cylopen: [1, 'lidOpen'],
    magout: [0.78, 'stanagOut'],
    magin: [0.8, 'heavyShut'],
    casing: [1.1, 'chain'],
    cylclose: [0.95, 'lidShut'],
    boltback: [0.85, 'handleBack'],
    boltfwd: [0.75, 'handleShut']
  },
  aa12: { magout: [0.66, 'stanagOut'], magin: [0.62, 'stanagIn'], boltback: [0.9, 'pumpBack'], boltfwd: [0.85, 'pumpShut'] },
  awm: {
    magout: [0.85, 'clipOut'],
    magin: [0.9, 'boxIn'],
    cylopen: [1.05, 'leverUp'],
    boltback: [0.95, 'boltPull'],
    boltfwd: [0.95, 'boltPush'],
    cylclose: [0.9, 'leverUp'],
    casing: [0.9, 'brassBig']
  },
  r870: { shell: [0.95, 'shell'], pump1: [1, 'pumpBack'], pump2: [0.96, 'pumpShut'], casing: [0.8, 'brassBig'] },
  lever: { shell: [1, 'bullet'], levershut: [0.88, 'clack'] },
  python: { cylopen: [0.9, 'hammerSoft'], magin: [1, 'clipIn'], cylclose: [0.9, 'latch'] },
  m79: { cylopen: [0.75, 'latch'], magin: [0.62, 'shellDeep'], cylclose: [0.72, 'heavyShut'], casing: [0.62, 'brassBig'] },
  rpg: { magin: [0.62, 'boxInLong'], cylclose: [0.66, 'clackLong'] },
  fusion: { cylopen: [1, 'cellCase'], magout: [1, 'cellOut'], magin: [0.85, 'cellIn'], cylclose: [0.8, 'cellShut'] },
  beam: { cylopen: [1.2, 'cellCase'], magout: [1.1, 'coilOut'], magin: [1, 'coilIn'], cylclose: [1, 'cellShut'] },
  all: {
    magin: [1, 'stanagIn'],
    magdrop: [0.85, 'lidDrop'],
    slapm: [0.9, 'boxIn'],
    casing: [1, 'brass'],
    spin: [1.1, ['hammer', 0, 1], ['hammer', 0.05, 0.7], ['hammer', 0.11, 0.5], ['hammer', 0.18, 0.3]],
    dry: [1, 'hammer'],
    // the case of the Sentry Gun: put down, and its two catches
    boxdown: [0.62, 'lidDrop', ['boxIn', 0.03, 0.6]],
    caseopen: [0.85, ['latch', 0, 1], ['latch', 0.07, 0.8], ['lidOpen', 0.13, 0.9]],
    pouch: [0.95, 'velcro'],
    ignite: [0.9, 'ignition']
  }
};

const cut = reader(DATA, Object.keys(CUTS), lengthOf);
/** the finished sounds as `weapon.movement`. `speed` on the samples says how much faster than recorded they play */
export const HANDLING = {};
for (const w in WEAPON)
  for (const n in WEAPON[w])
    HANDLING[`${w}.${n}`] = () => {
      const [speed, ...parts] = WEAPON[w][n],
        layers = parts.map(p => (Array.isArray(p) ? p : [p, 0, 1])).map(([c, at, v]) => [cut(c), Math.round(at * speed * SR), v]),
        b = new Float32Array(Math.max(...layers.map(([x, at]) => at + x.length)));
      for (const [x, at, v] of layers) for (let i = 0; i < x.length; i++) b[at + i] += x[i] * v;
      level(b, Math.pow(10, (LOUD[n] + (TRIM[w]?.[n] || 0)) / 20), 0.05 * speed);
      b.speed = speed;
      return b;
    };
