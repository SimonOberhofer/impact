// Shooting Range: a hall, a long lane with targets that stand still, and a wall with every material to shoot at and walk on.
// Not one of the maps in a match: it has `posts`, which makes it a place to practise (see game/range.js).
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
/** where the shooter stands; every distance on the lane is measured from here */
const LINE = 34,
  W = 13,
  END = -42,
  BACK = 42;
/** targets: [metres from the line, x, height of the ground, what is special about it] */
const POSTS = [
  [8, -2.5, 0],
  [14, -8.5, 0, { crouch: true }],
  [18, 3, 0, { to: 9.5 }],
  [25, -4.5, 1.2],
  [35, 2.5, 0],
  [50, -3, 0],
  [70, 3, 0]
];
export default {
  id: 'range',
  name: 'Shooting Range',
  desc: 'Targets from 8 to 70 metres and every material to shoot at.',
  players: [1, 1],
  view: [
    [8, 3.4, 40],
    [-3, 0.6, 14]
  ],
  detail: 1.2,
  sounds: 'gallery', // the quiet air of a large room
  theme: {
    sun: [0.5, 0.72, 0.42],
    sunCol: [2.3, 2.12, 1.86],
    land: 'mountains',
    fog: { col: [0.64, 0.67, 0.7], density: 0.0022 },
    glowCol: [3.4, 1.5, 0.4],
    tex: { stone: 'concrete', floor: 'concrete', copper: 'plate', rock: 'rock', leaf: 'grass', paint: 'gypsum', dark: 'cast', cloth: 'fabric' },
    metal: { copper: 0.5, paint: 0 },
    pal: {
      stone: [
        [0.66, 0.65, 0.63],
        [0.54, 0.53, 0.52]
      ],
      floor: [
        [0.5, 0.5, 0.49],
        [0.42, 0.42, 0.42]
      ],
      rock: [
        [0.5, 0.42, 0.33],
        [0.36, 0.3, 0.24]
      ],
      paint: [
        [0.85, 0.34, 0.06],
        [0.78, 0.3, 0.05]
      ],
      leaf: [
        [0.22, 0.34, 0.12],
        [0.3, 0.38, 0.14]
      ]
    }
  },
  build(kit) {
    const { box, glow, water } = kit,
      { mass, flat, cover, crate, pillar } = parts(kit),
      one = { sym: false },
      deco = { sym: false, solid: false };
    // ground in one piece, with a hole for the basin at the end of the material wall
    flat(-W, W, END, 29.6, 0, 0.6, 'floor', { ...one, seg: 2 });
    flat(-W, 10.4, 29.6, BACK, 0, 0.6, 'floor', { ...one, seg: 1.6 });
    flat(10.4, W, 32.4, BACK, 0, 0.6, 'floor', { ...one, seg: 1.6 });
    flat(10.4, W, 29.6, 32.4, -0.45, 0.3, 'dark', one);
    water(10.4, W, 29.6, 32.4, -0.12, { sym: false });
    // walls along the lane, and behind it a bank of earth that nothing gets over
    for (const s of [-1, 1]) {
      mass(s > 0 ? W : -W - 0.6, s > 0 ? W + 0.6 : -W, END - 1, BACK + 0.6, -0.6, 4.2, 'stone', { ...one, seg: 2.4 });
      mass(s > 0 ? W - 0.05 : -W - 0.65, s > 0 ? W + 0.65 : -W + 0.05, END - 1, BACK + 0.65, 4.2, 4.4, 'dark', { ...one, seg: 5 });
    }
    mass(-W, W, END - 1, END, -0.6, 6, 'rock', { ...one, seg: 2 });
    box(0, -0.4, END + 0.9, W * 2, 3.4, 2.4, 'rock', { ...one, seg: 1.5, rx: -0.5 });
    // the hall: back wall, roof on pillars, warm light
    mass(-W, W, BACK, BACK + 0.6, -0.6, 4.2, 'stone', { ...one, seg: 2 });
    flat(-W - 0.6, W + 0.6, LINE - 1.4, BACK + 0.6, 4.6, 0.4, 'stone', { ...one, seg: 2 });
    for (const x of [-8.7, -2.9, 2.9, 8.7]) pillar(x, LINE - 0.9, 0, 4.2, 0.45, one);
    for (const x of [-7, 0, 7]) {
      box(x, 4.02, 38, 3.4, 0.1, 0.3, 'dark', { ...deco, seg: 4 });
      glow(x, 3.98, 38, 3.2, 0.05, 0.2, { sym: false, mat: 'lamp' });
    }
    // the counter one shoots from, open in the middle
    for (const x of [-7.4, 7.4]) cover(x, LINE - 1.5, 9.2, 0.6, 1.05, 0, one);
    // every ten metres a line, brighter every twenty
    for (let d = 10; d <= 70; d += 10) {
      box(0, 0.001, LINE - d, W * 2 - 0.4, 0.012, 0.1, d % 20 ? 'accent' : 'paint', { ...deco, b: 0, seg: 6 });
      for (const s of [-1, 1]) {
        box(s * (W - 0.03), 1.5, LINE - d, 0.08, 1.1, 0.5, 'paint', { ...deco, seg: 3 });
        glow(s * (W - 0.09), 1.55, LINE - d, 0.04, 1, 0.08, { sym: false });
      }
    }
    // one material beside the other, on the wall and on the ground: stone, metal, wood, soft, glass; the basin comes last
    [
      ['stone', 'rock'],
      ['copper', 'copper'],
      ['wood', 'wood'],
      ['leaf', 'leaf'],
      ['glow', 'dark']
    ].forEach(([wall, ground], i) => {
      const z = 14.6 + i * 3;
      if (wall === 'glow') box(W - 0.12, 0.3, z, 0.16, 2.4, 2.6, 'lamp', { ...one, b: 0.02, seg: 3 });
      else box(W - 0.12, 0, z, 0.24, 2.9, 2.8, wall, { ...one, seg: 1 });
      box(W - 1.6, -0.5, z, 2.6, 0.53, 2.8, ground, { ...one, seg: 1 });
    });
    // things to throw grenades behind: a corner, a low wall in front of the one who ducks, a deck for the one above
    mass(-W, -10.4, 17.4, 17.8, 0, 2.6, 'stone', one);
    cover(-8.5, LINE - 14 + 1.1, 2.6, 0.5, 0.75, 0, one);
    mass(-6.4, -2.6, LINE - 26.6, LINE - 23.4, 0, 1.2, 'wood', one);
    for (const d of [35, 50, 70]) for (const s of [-1, 1]) crate(s * 8, 0, LINE - d + 2, 1.4, 1.3, 1.4, one);
    return {
      spawns: spawns([
        [0, 0, LINE + 2, 0],
        [-3, 0, LINE + 3, 0]
      ]),
      posts: POSTS.map(([d, x, y, o]) => ({
        p: V(x, y + 0.02, LINE - d),
        yaw: Math.PI,
        name: `${d} m`,
        ...o,
        to: o?.to && V(o.to, y + 0.02, LINE - d)
      })),
      bounds: { x: W, z: BACK },
      center: V(0, 0, LINE)
    };
  }
};
