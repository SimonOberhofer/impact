import { parts } from './parts.js';
// Citadel: two bases, a raised sundial in the middle and a gallery over the side lane.
export default {
  id: 'citadel',
  name: 'Citadel',
  desc: 'Marble fortress in the clouds. Hold the high middle.',
  players: [4, 8],
  detail: 1.12,
  theme: {
    sun: [0.62, 0.52, 0.36],
    sunCol: [2.25, 2.0, 1.7],
    sky: {
      horizon: [0.74, 0.8, 0.86],
      mid: [0.36, 0.52, 0.72],
      zenith: [0.07, 0.18, 0.38],
      ground: [0.44, 0.48, 0.56],
      glow: [0.95, 0.88, 0.8],
      halo: [0.9, 0.75, 0.55],
      cloudLo: [0.55, 0.62, 0.72],
      cloudHi: [1.35, 1.3, 1.25],
      planet: 1,
      stars: 0.3
    },
    sea: { lo: [0.42, 0.5, 0.62], hi: [1.05, 1.05, 1.08] },
    fog: { col: [0.6, 0.67, 0.76], density: 0.0034 },
    glowCol: [3.4, 3.0, 2.3],
    bannerCol: [0.5, 0.04, 0.06],
    far: [0.42, 0.46, 0.52],
    ember: [0.9, 0.9, 1.0],
    tex: { stone: 'pavers' },
    pal: {
      stone: [
        [0.52, 0.51, 0.49],
        [0.4, 0.41, 0.43]
      ],
      floor: [
        [0.4, 0.41, 0.43],
        [0.26, 0.29, 0.34]
      ],
      copper: [
        [0.36, 0.27, 0.16],
        [0.12, 0.38, 0.33]
      ],
      dark: [
        [0.2, 0.21, 0.24],
        [0.15, 0.16, 0.19]
      ],
      rock: [
        [0.42, 0.43, 0.46],
        [0.28, 0.3, 0.34]
      ],
      trim: [
        [0.86, 0.66, 0.32],
        [0.7, 0.5, 0.24]
      ]
    },
    albedo: { stone: [1.0, 1.0, 1.0], floor: [0.85, 0.86, 0.9], copper: [0.35, 0.5, 0.48], dark: [0.4, 0.42, 0.46] }
  },
  build(kit) {
    const { THREE, V, launchVel, add, xf, box, ramp, cyl, glow, rockAt, both } = kit,
      { cover, wall } = parts(kit);
    const C = { sym: false };
    // ---------- floor plates
    box(0, -2, 0, 64, 2, 32, 'floor', { ...C, b: 0.12, seg: 0.8 });
    box(-14, -2, -20.04, 20, 2, 8.1, 'floor', { b: 0.12, seg: 0.8 });
    box(14, -2, -20.04, 20, 2, 8.1, 'floor', { b: 0.12, seg: 0.8 });
    box(0, -0.7, -17, 8.2, 0.7, 2.1, 'stone', { b: 0.06 }); // narrow bridge over the gap
    // edge trims
    box(-14, -0.55, -24.2, 20.4, 0.75, 0.35, 'copper', { b: 0.06 });
    box(14, -0.55, -24.2, 20.4, 0.75, 0.35, 'copper', { b: 0.06 });
    box(-32.15, -0.55, 0, 0.35, 0.75, 32.4, 'copper', { b: 0.06 });
    glow(-14, -0.9, -24.13, 19, 0.08, 0.1);
    glow(14, -0.9, -24.13, 19, 0.08, 0.1);
    glow(-32.05, -0.9, 0, 0.1, 0.08, 31);
    // ---------- centre: raised sundial
    box(0, 2.55, 0, 14, 0.65, 9.4, 'stone', { ...C, b: 0.08, seg: 0.7 });
    box(0, 2.35, 4.45, 14.2, 0.35, 0.5, 'copper', { b: 0.05 });
    box(6.8, 2.35, 0, 0.5, 0.35, 8.6, 'copper', { b: 0.05 });
    glow(0, 2.42, 4.74, 11, 0.07, 0.06);
    for (const s of [-1, 1]) {
      box(s * 5.6, 0, 3.5, 1.5, 2.6, 1.5, 'stone', { b: 0.12, seg: 0.6 });
      box(s * 5.6, 0, 3.5, 1.9, 0.35, 1.9, 'dark', { b: 0.06 });
      box(s * 5.6, 2.15, 3.5, 1.9, 0.25, 1.9, 'copper', { b: 0.05 });
    }
    box(0, 0, 0, 2.4, 2.6, 1.3, 'dark', { ...C, b: 0.15, seg: 0.6 }); // core under the platform blocks the straight shot
    glow(0, 1.2, 0.66, 1.6, 0.1, 0.05);
    glow(1.21, 1.2, 0, 0.05, 0.1, 0.8);
    ramp(14.2, 2.9, 0, 7, 2.9, 3.2, 3.2);
    // cover on the platform
    box(4.2, 3.2, -3.3, 3.2, 1.05, 0.7, 'stone', { b: 0.08, seg: 0.5 });
    box(4.2, 4.2, -3.3, 3.3, 0.12, 0.8, 'copper', { b: 0.03 });
    box(-1.2, 3.2, 3.9, 0.7, 1.05, 1.2, 'stone', { b: 0.08, seg: 0.5 });
    // dial plinth with the heavy weapon
    cyl(0, 3.2, 0, 1.5, 1.35, 0.32, 32, 'dark', C);
    cyl(0, 3.5, 0, 1.12, 1.12, 0.05, 32, 'trim', { ...C, solid: false });
    // sun ring
    {
      const g = new THREE.TorusGeometry(5.6, 0.34, 8, 56);
      g.scale(1, 1, 1.5);
      add(xf(g, 0, 11.6, 0, Math.PI / 2), 'copper', C);
      const i = new THREE.TorusGeometry(5.22, 0.07, 6, 64);
      add(xf(i, 0, 11.6, 0, Math.PI / 2), 'glow', { ...C, solid: false });
      for (let a = 0; a < 12; a++) {
        if (a === 9) continue;
        const t = (a / 12) * Math.PI * 2,
          r = 6.1;
        box(0, 11.6 + Math.sin(t) * r - 0.3, Math.cos(t) * r, 0.5, 0.6, 0.35, 'trim', { ...C, solid: false, rx: -t, b: 0.04 });
      }
    }
    for (const s of [1]) {
      box(0, 3.2, 4.35 * s, 0.9, 5.0, 0.7, 'copper', { b: 0.1, solid: true });
    }
    // ---------- mid cover
    // screens join the big pillars, each with one doorway; a balustrade marks the bridge head
    wall('x', -9.6, 8.4, 15.8, 0, 3.1, 0.7, [[10.6, 13, 2.5]]);
    wall('x', 9.4, 10, 15.8, 0, 3.1, 0.7, [[11.6, 14, 2.5]]);
    cover(3.4, -13.6, 2.6, 0.8, 1.2);
    cover(-3.4, -13.6, 2.6, 0.8, 1.2);
    for (const [x, z, h] of [
      [16.5, -9.6, 6.2],
      [16.5, 9.4, 4.4]
    ]) {
      box(x, 0, z, 1.7, h, 1.7, 'stone', { b: 0.14, seg: 0.6 });
      box(x, 0, z, 2.2, 0.45, 2.2, 'dark', { b: 0.08 });
      box(x, h, z, 2.1, 0.35, 2.1, 'copper', { b: 0.07 });
      glow(x - 0.87, 1.4, z, 0.05, 1.9, 0.12);
      glow(x + 0.87, 1.4, z, 0.05, 1.9, 0.12);
    }
    box(18.6, 0, -2.2, 0.9, 2.9, 6.2, 'stone', { b: 0.1, seg: 0.6 });
    box(18.6, 2.86, -2.2, 1.1, 0.16, 6.4, 'copper', { b: 0.04 });
    // ---------- base (x+ side; the other half is rotated)
    box(28.1, 0, 0, 7.8, 2.4, 18, 'stone', { b: 0.1, seg: 0.8 });
    box(24.15, 2.02, 0, 0.25, 0.36, 18.2, 'copper', { b: 0.04 });
    glow(24.17, 1.7, 7.0, 0.06, 0.07, 3.4);
    glow(24.17, 1.7, -5.9, 0.06, 0.07, 5.5);
    ramp(18.7, 3.3, 0, 24.2, 3.3, 2.4, 3.3);
    ramp(29.6, -15.2, 0, 29.6, -9, 2.4, 3.2);
    box(31.5, 2.4, 0, 0.9, 5.4, 16, 'stone', { b: 0.1 }); // back wall
    box(28.4, 7.6, 0, 7.2, 0.5, 13, 'stone', { b: 0.1 });
    box(24.9, 7.45, 0, 0.5, 0.8, 13.4, 'copper', { b: 0.08 });
    for (const z of [-5.8, 5.8]) {
      box(25.4, 2.4, z * 1.03, 1.0, 5.2, 1.0, 'stone', { b: 0.1, seg: 0.6 });
      box(25.4, 2.4, z * 1.03, 1.4, 0.38, 1.4, 'dark', { b: 0.06 });
      box(25.4, 6.9, z * 1.03, 1.4, 0.3, 1.4, 'copper', { b: 0.05 });
    }
    box(24.65, 2.4, -1.4, 0.5, 1.0, 5.2, 'stone', { b: 0.07, seg: 0.5 });
    box(24.65, 3.38, -1.4, 0.62, 0.1, 5.3, 'copper', { b: 0.03 });
    glow(31.03, 4.2, 0, 0.05, 0.1, 9);
    glow(31.03, 5.6, 0, 0.05, 0.1, 9);
    {
      const g = new THREE.TorusGeometry(1.25, 0.12, 8, 40);
      add(xf(g, 31.0, 4.95, 0, Math.PI / 2), 'trim', { solid: false });
    }
    // ---------- gallery over the lane (x+ team's left: z+ side)
    box(19.5, 4.0, 19.6, 15, 0.5, 5, 'stone', { b: 0.08, seg: 0.7 });
    box(19.5, 3.86, 17.05, 15.1, 0.4, 0.3, 'copper', { b: 0.05 });
    box(19.5, 3.86, 22.15, 15.1, 0.4, 0.3, 'copper', { b: 0.05 });
    glow(19.5, 3.92, 16.88, 13, 0.07, 0.05);
    for (const x of [13, 20])
      for (const z of [17.7, 21.5]) {
        box(x, 0, z, 0.9, 4.05, 0.9, 'stone', { b: 0.09, seg: 0.6 });
        box(x, 0, z, 1.25, 0.3, 1.25, 'dark', { b: 0.05 });
      }
    ramp(28.3, 9.0, 2.4, 28.3, 17.3, 4.5, 2.6, 'stone'); // from base deck up to the gallery
    box(28.3, 4.0, 19.6, 2.8, 0.5, 5, 'stone', { b: 0.08 });
    box(28.3, 0, 19.6, 1.6, 4.0, 1.6, 'stone', { b: 0.12 });
    box(28.3, -2, 19.2, 7, 2, 6.4, 'floor', { b: 0.12, seg: 0.8 });
    ramp(4.6, 18.6, 0, 12, 18.6, 4.5, 2.4);
    box(17.2, 4.5, 17.45, 4.2, 1.0, 0.45, 'stone', { b: 0.06, seg: 0.5 });
    box(24.2, 4.5, 17.45, 2.6, 1.0, 0.45, 'stone', { b: 0.06, seg: 0.5 });
    box(15, 4.5, 21.6, 1.4, 1.35, 1.0, 'stone', { b: 0.07, seg: 0.5 });
    // lanes: one gate across each, plus a line of low walls
    wall('z', 16.4, 17.0, 22.2, 0, 4.0, 0.6, [[18.6, 21, 2.7]]);
    cover(9.6, 22.6, 3, 0.8, 1.15);
    wall('z', 12.6, -24, -16, 0, 3.3, 0.7, [[-20.6, -18.2, 2.6]]);
    cover(18.4, -23.4, 3, 0.8, 1.15);
    cover(6.8, -23.4, 3, 0.8, 1.15);
    box(23.8, 0, -18, 0.4, 0.9, 7, 'stone', { b: 0.06, seg: 0.6 });
    // ---------- outer arches (landmarks) and spires
    const arch = (x, z, r, ry, y = 0) => {
      const g = new THREE.TorusGeometry(r, 0.42, 6, 22, Math.PI);
      g.scale(1, 1, 1.5);
      add(xf(g, x, y + 5.5, z, ry), 'stone', {});
      for (const s of [-1, 1]) box(x + Math.cos(ry) * r * s, y - 2, z - Math.sin(ry) * r * s, 1.0, 7.6, 1.3, 'stone', { ry, b: 0.1 });
      const k = new THREE.TorusGeometry(r - 0.5, 0.06, 5, 30, Math.PI);
      add(xf(k, x, y + 5.5, z, ry), 'glow', { solid: false });
    };
    arch(14, -25.2, 4.2, 0);
    arch(5.6, -25.4, 2.7, 0);
    cyl(33.6, -9, 13, 1.6, 0.9, 21, 6, 'stone');
    cyl(33.6, 12, 13, 1.25, 0.05, 3.2, 6, 'copper');
    cyl(34.2, -9, -12.5, 1.9, 1.1, 28, 6, 'stone');
    cyl(34.2, 19, -12.5, 1.45, 0.05, 4.2, 6, 'copper');
    // ---------- rock underneath
    rockAt(0, -7.9, 0, 32, 24, 17);
    rockAt(-22, -6.2, 15, 15, 17, 10);
    rockAt(22, -6.2, -15, 12, 17, 10);
    rockAt(-14, -5.5, -17, 12, 14, 9);
    rockAt(14, -5.5, 17, 12, 14, 9);
    rockAt(22, -6.2, 15, 15, 17, 10);
    rockAt(-22, -6.2, -15, 12, 17, 10);
    rockAt(-14, -5.5, 17, 12, 14, 9);
    rockAt(14, -5.5, -17, 12, 14, 9);
    // yaw 0 looks down -z; team 0 owns x+
    const spawns = both([
      [28, 2.4, -6, Math.PI / 2, 0],
      [28.5, 2.4, 0, Math.PI / 2, 0],
      [27.5, 2.4, 7.2, Math.PI / 2, 0],
      [29.5, 0, -14.6 - 0.8, Math.PI / 2 - 0.3, 0],
      [22.6, 0, -20 + 0.6, Math.PI / 2 + 0.2, 0],
      [22, 0, 20, Math.PI / 2, 0],
      [24, 4.5, 20, Math.PI / 2, 0]
    ]).map(s => ({ p: V(s[0], s[1] + 0.05, s[2]), yaw: s[3], team: s[4] ?? 0 }));
    const pads = [];
    for (const s of [1, -1]) {
      const a = V(18.6 * s, 0, -21 * s + 0 * s),
        b = V(3.8 * s, 3.2, -1.2 * s);
      pads.push({ a, b, v: launchVel(a, b, 3.2), r: 1.05 });
      const c = V(21.8 * s, 0, 12.6 * s),
        e = V(22 * s, 4.5, 19.8 * s);
      pads.push({ a: c, b: e, v: launchVel(c, e, 1.8), r: 1.05 });
    }
    const banners = [],
      P = (x, y, z, w, h, ry) => {
        banners.push([x, y, z, w, h, ry], [-x, y, -z, w, h, ry + Math.PI]);
      };
    P(24.6, 7.5, 2.6, 1.2, 2.0, -Math.PI / 2);
    P(24.6, 7.5, -2.6, 1.2, 2.0, -Math.PI / 2);
    P(16.5, 6.1, -8.68, 1.0, 3.6, 0);
    P(16, 3.95, 16.82, 1.6, 2.1, 0);
    P(23, 3.95, 16.82, 1.6, 2.1, 0);
    P(3.4, 2.6, 4.78, 1.2, 1.7, 0);
    P(-3.4, 2.6, 4.78, 1.2, 1.7, 0);
    P(14, -0.6, -24.42, 2.2, 6, Math.PI);
    P(-14, -0.6, -24.42, 2.2, 6, Math.PI);
    return {
      spawns,
      pads,
      heavy: V(0, 3.55, 0),
      ammo: [V(8, 0, -21), V(-8, 0, 21), V(-21.5, 0, 0), V(21.5, 0, 0)],
      bounds: { x: 33, z: 25 },
      killY: -14,
      center: V(8, 0, 8),
      banners
    };
  }
};
