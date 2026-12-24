// Depot: container yard on a strict grid. Three lanes, a tunnel in the middle and a second route across the container roofs.
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'depot',
  name: 'Depot',
  desc: 'Compact container yard. Three lanes below, one route on top.',
  players: [2, 6],
  view: [
    [-21, 9, -14],
    [0, 1.5, 0]
  ],
  theme: {
    sun: [0.42, 0.72, 0.34],
    sunCol: [2.1, 2.05, 1.95],
    sky: {
      horizon: [0.66, 0.72, 0.78],
      mid: [0.4, 0.48, 0.57],
      zenith: [0.17, 0.24, 0.34],
      ground: [0.33, 0.36, 0.4],
      glow: [0.75, 0.78, 0.8],
      halo: [0.55, 0.55, 0.5],
      cloudLo: [0.38, 0.43, 0.5],
      cloudHi: [0.95, 1.0, 1.05],
      planet: 0,
      stars: 0
    },
    sea: { lo: [0.32, 0.38, 0.44], hi: [0.82, 0.88, 0.94] },
    fog: { col: [0.56, 0.62, 0.68], density: 0.0045 },
    glowCol: [3.2, 3.5, 3.8],
    bannerCol: [0.75, 0.55, 0.05],
    land: 'city',
    far: [0.28, 0.32, 0.37],
    ember: [0.35, 0.38, 0.42],
    tex: { stone: 'concrete', floor: 'asphalt', copper: 'ribbed', dark: 'smooth', trim: 'plate' },
    metal: { copper: 0.3, trim: 0.8 },
    pal: {
      stone: [
        [0.56, 0.57, 0.57],
        [0.42, 0.43, 0.44]
      ],
      floor: [
        [0.3, 0.31, 0.33],
        [0.22, 0.23, 0.25]
      ],
      copper: [
        [0.4, 0.43, 0.46],
        [0.3, 0.24, 0.2]
      ],
      dark: [
        [0.15, 0.16, 0.17],
        [0.12, 0.12, 0.13]
      ],
      trim: [
        [0.8, 0.62, 0.12],
        [0.55, 0.42, 0.1]
      ],
      paint: [
        [0.48, 0.08, 0.04],
        [0.34, 0.17, 0.1]
      ],
      paint2: [
        [0.07, 0.27, 0.5],
        [0.26, 0.19, 0.15]
      ],
      wood: [
        [0.5, 0.37, 0.23],
        [0.38, 0.28, 0.18]
      ],
      rock: [
        [0.36, 0.37, 0.39],
        [0.26, 0.27, 0.29]
      ]
    },
    albedo: { stone: [1.0, 1.0, 1.0], floor: [0.62, 0.64, 0.68], paint: [1.0, 0.35, 0.25], paint2: [0.3, 0.6, 1.0], copper: [0.7, 0.74, 0.8] }
  },
  build(kit) {
    const { box, ramp, glow } = kit,
      { container, barrier, pillar, rock } = parts(kit),
      C = { sym: false },
      deco = { solid: false };
    // yard and boundary walls, too high to climb from any roof
    box(0, -2.1, 0, 46.8, 2.1, 32.8, 'floor', { ...C, b: 0.1, seg: 1 });
    box(0, -2, -15.75, 47, 13.2, 1.5, 'stone', { b: 0.1, seg: 1.4 });
    box(23, -2, 0, 1.6, 13.2, 31, 'stone', { b: 0.1, seg: 1.4 });
    box(0, 11, -15.75, 47.9, 0.3, 1.8, 'copper', { b: 0.05, seg: 3 });
    box(23, 11, 0, 1.9, 0.3, 29.7, 'copper', { b: 0.05, seg: 3 });
    // lane markings and roller doors along the long wall
    for (const x of [-17, -8.5, 0, 8.5, 17]) {
      box(x, 0, -14.98, 4.4, 4.2, 0.16, 'copper', { b: 0.03, seg: 1.4, ...deco });
      box(x, 4.2, -14.95, 4.9, 0.35, 0.36, 'dark', { b: 0.04, seg: 3, ...deco });
      for (const s of [-1, 1]) box(x + s * 2.32, 0, -14.95, 0.28, 4.3, 0.34, 'trim', { b: 0.03, seg: 3, ...deco });
      glow(x, 4.75, -14.9, 1.8, 0.12, 0.16);
    }
    for (const x of [-12.75, -4.25, 4.25, 12.75]) box(x, 0, -14.9, 0.8, 11, 0.5, 'stone', { b: 0.06, seg: 1.4 });
    // centre: container tunnel with the heavy weapon, another container on the crane hook above it
    container(0, 0, 'x', { open: true, len: 8, mat: 'paint2', ...C });
    container(0, 0, 'z', { y: 7.65, ...C });
    for (const s of [-1, 1]) for (const e of [-1, 1]) box(s * 1.2, 10.5, e * 2.6, 0.07, 1.2, 0.07, 'dark', { ...C, ...deco, b: 0.01, seg: 3 });
    box(5.2, 11.5, 0, 0.8, 0.9, 31, 'trim', { b: 0.06, seg: 2 });
    box(0, 11.65, 0, 10.6, 0.5, 1.4, 'trim', { ...C, b: 0.05, seg: 2 });
    for (const z of [-13.7, 13.7]) {
      box(5.2, 0, z, 0.8, 11.6, 0.8, 'trim', { b: 0.06, seg: 1.4 });
      box(5.2, 0, z, 1.2, 0.5, 1.2, 'dark', { b: 0.05, seg: 3, ...deco });
    }
    // container grid (east half, the west half is rotated)
    container(8, -3.5, 'z');
    container(0, -9, 'x', { mat: 'paint' });
    container(0, -9, 'x', { y: 2.9, mat: 'paint2' });
    container(12, -11.2, 'x', { open: true });
    container(14, 0, 'z', { mat: 'paint2' });
    container(10, 9.5, 'x');
    // way up: stacked pallets at the container ends, planks between the roofs
    const pallet = (x, z, h) => {
      box(x, 0, z, 1.5, h, 1.5, 'wood', { b: 0.03, seg: 0.8 });
    };
    pallet(8, 0.8, 1.45);
    pallet(14, 4.35, 1.45);
    pallet(5.7, 9.5, 1.45);
    box(11, 2.78, -2, 3.6, 0.2, 1.8, 'wood', { b: 0.03, seg: 0.8 });
    box(5.2, 2.78, -0.55, 3, 0.2, 1.8, 'wood', { b: 0.03, seg: 0.8 });
    // loading dock on the short side with a canopy
    box(20.35, 0, 3, 3.7, 1.2, 24, 'stone', { b: 0.06, seg: 1 });
    box(18.46, 0.84, 3, 0.14, 0.3, 24, 'trim', { b: 0.03, seg: 3, ...deco });
    ramp(20.3, -13.6, 0, 20.3, -9, 1.2, 3.2, 'stone', { filled: true });
    ramp(15, 12.9, 0, 18.5, 12.9, 1.2, 2.6, 'stone', { filled: true });
    box(20.2, 5.0, 3, 4.0, 0.3, 22, 'copper', { b: 0.05, seg: 1.2 });
    for (const z of [-6.6, 0.2, 7]) pillar(18.9, z, 1.2, 3.8, 0.5);
    for (const z of [-3, 3.6, 10]) {
      box(22.12, 1.2, z, 0.16, 3, 3.6, 'copper', { b: 0.03, seg: 1.4, ...deco });
      glow(22.14, 4.6, z, 0.16, 0.1, 2.6);
    }
    box(20.9, 1.2, 0.2, 2.4, 2.4, 0.5, 'stone', { b: 0.05, seg: 1 });
    // barriers line up with the lane edges
    barrier(16.9, -5.4, 'z');
    barrier(4.6, -5.4, 'x');
    barrier(16.9, 8, 'z');
    barrier(3.6, -12.6, 'z', 2.2);
    rock(0, -9, -6, 26, 22, 14);
    rock(0, -9, 6, 26, 22, 14);
    const pads = [kit.pad(V(17, 0, -8.6), V(2, 5.8, -9), 1.6), kit.pad(V(-17, 0, 8.6), V(-2, 5.8, 9), 1.6)];
    return {
      spawns: spawns(
        [
          [20.3, 1.2, -4.2, Math.PI / 2, 0],
          [20.3, 1.2, 4.4, Math.PI / 2, 0],
          [20.3, 1.2, 13, Math.PI / 2, 0],
          [12, 0, -11, Math.PI / 2, 0],
          [8.4, 0, -13.9, Math.PI / 2, 0],
          [10, 0, 13, Math.PI / 2, 0],
          [16.8, 0, 1, 0, 0],
          [-1, 0, -12.6, Math.PI / 2, 0]
        ],
        true
      ),
      pads,
      heavy: V(0, 0.02, 0),
      zones: [V(12, 0, -6), V(0, 0, 0), V(-12, 0, 6)],
      ammo: [V(11, 0, 5), V(-11, 0, -5), V(20.4, 1.2, 8.6), V(-20.4, 1.2, -8.6)],
      bounds: { x: 22, z: 15 },
      killY: -14,
      center: V(5.4, 0, 3.4),
      banners: []
    };
  }
};
