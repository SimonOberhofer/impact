// Mondschacht: tight two-storey ring around an open shaft. Made for 1v1.
import * as THREE from 'three';
import { V } from '../util.js';
import { launchVel } from '../physics.js';
import { parts, spawns, face } from './parts.js';
export default {
  id: 'mondschacht', name: 'Mondschacht', desc: 'Enger Ring um einen bodenlosen Schacht. Gemacht für Duelle.', players: [2, 4],
  theme: {
    sun: [.34, .84, .42], sunCol: [1.75, 2.1, 3.05],
    sky: { horizon: [.20, .17, .36], mid: [.075, .10, .24], zenith: [.018, .03, .085], ground: [.09, .08, .19], glow: [.32, .34, .62], halo: [.35, .45, .85], cloudLo: [.10, .10, .22], cloudHi: [.42, .46, .78], planet: .8, stars: 1 },
    sea: { lo: [.05, .05, .13], hi: [.26, .28, .52] }, ember: [1.3, .7, 2.4],
    fog: { col: [.13, .13, .28], density: .006 },
    pal: { stone: [[.50, .49, .60], [.34, .37, .50]], floor: [[.42, .41, .53], [.27, .30, .42]], copper: [[.44, .33, .56], [.22, .26, .48], .7], dark: [[.13, .125, .19], [.10, .11, .17], .1], rock: [[.27, .26, .37], [.18, .20, .30]], trim: [[.78, .74, .92], [.58, .56, .80], .95], cloth: [[.45, .10, .48], [.30, .07, .40]] },
    // above 1 on purpose: lifts the bounce light so nobody hides in black corners
    albedo: { stone: [1.2, 1.12, 1.6], floor: [1.1, 1.06, 1.5], copper: [1.3, 1.1, 1.8], dark: [.7, .65, 1.0], rock: [.5, .5, .7], cloth: [1.2, .5, 1.3], trim: [1.4, 1.3, 1.8] },
    glowCol: [3.6, .9, 4.6], bannerCol: [.42, .09, .52], far: [.24, .23, .38],
  },
  build(kit) {
    const { box, ramp, cyl, glow } = kit, { cover, pillar, wall, rock, arch } = parts(kit), C = { sym: false }, H = 3.4;
    // floor around the shaft
    box(9.75, -2, 0, 10.5, 2, 27, 'floor', { b: .1, seg: .8 }); box(0, -2, -9, 9, 2, 9, 'floor', { b: .1, seg: .8 });
    box(4.42, -.42, 0, .3, .5, 9.3, 'copper', { b: .05 }); box(0, -.42, -4.42, 8.9, .5, .3, 'copper', { b: .05 });
    glow(4.24, -.3, 0, .06, .09, 7.6); glow(-2.9, -.3, -4.24, 2.6, .09, .06); glow(2.9, -.3, -4.24, 2.6, .09, .06);
    // island and narrow bridges across the shaft
    cyl(0, -1.4, 0, 1.3, 2.35, 1.45, 8, 'dark', { ...C, ry: Math.PI / 8 }); cyl(0, .05, 0, 1.2, 1.2, .04, 32, 'trim', { ...C, solid: false });
    box(0, -.55, -3.25, 2.5, .55, 3.0, 'stone', { b: .06, seg: .5 }); for (const s of [-1, 1]) glow(s * 1.27, -.3, -3.3, .05, .08, 2.2);
    // outer walls: solid base, slit windows above the gallery
    box(15, -2, 0, 2, 6.7, 28, 'stone', { b: .1, seg: 1 }); box(0, -2, -13, 28, 6.7, 2, 'stone', { b: .1, seg: 1 });
    { const slits = (n, L, f) => { const w = (L - (n - 1) * .56) / n; for (let i = 0; i < n; i++) f(-L / 2 + w / 2 + i * (w + .56), w); };
      slits(6, 28, (p, w) => box(15, 4.7, p, 1.7, 4.7, w, 'stone', { b: .12, seg: 1 })); slits(6, 28, (p, w) => box(p, 4.7, -13, w, 4.7, 1.7, 'stone', { b: .12, seg: 1 })); }
    box(15, 9.4, 0, 2.1, 1.1, 28.2, 'stone', { b: .1, seg: 1 }); box(0, 9.4, -13, 28, 1.1, 2.1, 'stone', { b: .1, seg: 1 });
    box(13.93, 9.2, 0, .3, .4, 24, 'copper', { b: .05, solid: false }); box(0, 9.2, -11.93, 27.6, .4, .3, 'copper', { b: .05, solid: false });
    glow(13.96, 4.35, 0, .06, .08, 22); glow(0, 4.35, -11.96, 26, .08, .06);
    // gallery ring: long east deck, north arm, and a ramp that closes the loop
    box(11.75, H - .45, 0, 4.5, .45, 24, 'stone', { b: .06, seg: .7 }); box(3.5, H - .45, -10.5, 12, .45, 3, 'stone', { b: .06, seg: .7 });
    box(9.46, H - .5, .2, .24, .42, 17, 'copper', { b: .05, solid: false }); box(3.4, H - .5, -8.97, 11.7, .42, .24, 'copper', { b: .05, solid: false });
    glow(9.32, H - .3, 0, .05, .07, 15); glow(3.4, H - .3, -8.83, 10, .07, .05);
    ramp(3.2, 10.5, 0, 9.55, 10.5, H, 2.7);
    // ground floor: broken wall between outer corridor and shaft
    wall('z', 9.6, -5.2, -1.4, 0, H - .45, .7); wall('z', 9.6, 3.0, 6.4, 0, H - .45, .7); wall('x', -9.1, .4, 4.8, 0, H - .45, .7);
    for (const [x, z] of [[9.6, -8.9], [9.6, 8.75], [-2.2, -9.1]]) pillar(x, z, 0, H - .45, .85);
    glow(9.22, 1.5, -3.3, .05, .09, 2.6); glow(9.22, 1.5, 4.7, .05, .09, 2.4); glow(2.6, 1.5, -8.73, 3.2, .09, .05);
    cover(6.7, 3.4, 1.1, 2.6, 1.2); cover(3.5, -7.0, 1.8, 1.0, 1.2); box(12.95, 0, -5.6, 2.1, H - .45, .7, 'stone', { b: .06, seg: .7 }); box(10.75, 0, 4.7, 1.7, H - .45, .7, 'stone', { b: .06, seg: .7 }); cover(12.9, -.9, 1.3, 1.3, 1.2); box(-.6, 0, -11.2, .7, H - .45, 1.6, 'stone', { b: .06, seg: .7 });
    for (const [z, d] of [[-9, 4], [-1.6, 5], [8.5, 5]]) { glow(13.95, 2.3, z, .06, .1, d); glow(13.95, .35, z, .06, .06, d); } glow(5, 2.3, -11.95, 7, .1, .06);
    // four columns carry the cross beams and split the view across the shaft
    for (const [x, z] of [[7.2, 0], [0, -7.3]]) { box(x, 0, z, 1.5, 9.0, 1.5, 'stone', { b: .12, seg: .8 }); box(x, 0, z, 1.85, .35, 1.85, 'dark', { b: .05, ...{ solid: false } }); box(x, 8.6, z, 1.9, .4, 1.9, 'copper', { b: .06, solid: false }); }
    glow(6.42, 2.2, 0, .05, 2.6, .1); glow(0, 2.2, -6.52, .1, 2.6, .05);
    // gallery cover and the pier that cuts the long sight line
    box(12.95, H, 1.9, 2.1, 6, 1.3, 'stone', { b: .1, seg: .8 }); box(12.95, H, 1.9, 2.3, .35, 1.55, 'dark', { b: .05, solid: false }); glow(11.86, H + 1.2, 1.9, .05, 2.2, .12);
    cover(9.85, -3.2, .5, 3.6, 1.05, H); cover(9.85, 6.4, .5, 2.6, 1.05, H); cover(2.4, -9.3, 3.2, .5, 1.05, H); cover(12.9, -7.2, 1.2, 1.2, 1.3, H);
    // hanging moon clock above the island
    cyl(0, 3.3, 0, 1.0, 1.3, 5.8, 8, 'dark', { ...C, ry: Math.PI / 8 }); for (const y of [3.65, 5.4, 7.2, 8.6]) cyl(0, y, 0, 1.42, 1.42, .16, 8, 'copper', { ...C, solid: false, ry: Math.PI / 8 });
    for (const [x, z] of [[1.2, 0], [0, 1.2]]) { glow(x, 4.1, z, x ? .16 : .1, 1.1, z ? .16 : .1); glow(x, 5.8, z, x ? .16 : .1, 1.1, z ? .16 : .1); }
    box(0, 9.0, 0, 28.4, .7, .8, 'copper', { ...C, b: .08 }); box(0, 9.02, -6.3, .8, .66, 12, 'copper', { b: .08 });
    { const g = new THREE.TorusGeometry(3.3, .16, 8, 48); kit.add(kit.xf(g, 0, 9.35, 0, 0, Math.PI / 2), 'trim', C); }
    // outside: silhouettes seen through the slits and above the rim
    cyl(20, -8, -9, 1.7, 1.0, 27, 6, 'stone'); cyl(20, 19, -9, 1.3, .05, 4, 6, 'copper'); arch(18.6, 5, 4.6, Math.PI / 2, 3, 8.5, .5);
    rock(0, -9, -11, 17, 22, 8); rock(0, -9, 11, 17, 22, 8); rock(13, -8, 0, 7, 19, 13); rock(-13, -8, 0, 7, 19, 13);
    const pads = []; for (const s of [1, -1]) { const a = V(7.3 * s, 0, -6.4 * s), b = V(-11.0 * s, H, .3 * s); pads.push({ a, b, v: launchVel(a, b, 1.9), r: 1.05 }); }
    return {
      spawns: spawns([[12.4, 0, -10.6, Math.PI, 0], [12.3, 0, 10.5, 0, 0], [6.6, 0, -10.7, Math.PI / 2, 0], [12.7, H, -10.4, Math.PI, 0], [12.7, H, 10.2, 0, 0], [12.4, 0, .8, Math.PI / 2, 0], [2.6, H, -10.9, -Math.PI / 2, 0]], true),
      pads, heavy: V(0, .1, 0), ammo: [V(12.2, 0, -2.6), V(-12.2, 0, 2.6), V(12.2, H, -4.6), V(-12.2, H, 4.6)], bounds: { x: 15, z: 13 }, killY: -14, center: V(0, 0, 0),
      banners: [[11.75, 9.1, -11.85, 1.3, 3.6, 0], [-11.75, 9.1, 11.85, 1.3, 3.6, Math.PI], [13.88, 9.1, -6, 1.2, 3.4, -Math.PI / 2], [-13.88, 9.1, 6, 1.2, 3.4, Math.PI / 2]],
    };
  },
};
