// Nordwacht: large polar fortress. Hollow keep in the middle, crevasses, long ramparts. For full lobbies.
import * as THREE from 'three';
import { V } from '../util.js';
import { parts, spawns } from './parts.js';
export default {
  id: 'nordwacht', name: 'Nordwacht', desc: 'Festung im Eis mit Bergfried, Spalten und Wehrgängen.', players: [4, 8],
  theme: {
    sun: [.58, .47, -.52], sunCol: [2.45, 1.8, 1.5],
    sky: { horizon: [.86, .62, .62], mid: [.30, .44, .58], zenith: [.05, .15, .30], ground: [.32, .38, .50], glow: [1.0, .55, .50], halo: [1.1, .62, .42], cloudLo: [.26, .52, .54], cloudHi: [.75, 1.25, 1.05], planet: .9, stars: .8 },
    sea: { lo: [.34, .44, .60], hi: [1.0, .82, .82] }, ember: [1.3, 1.7, 2.1], fog: { col: [.62, .60, .70], density: .0048 },
    pal: { stone: [[.47, .53, .60], [.34, .42, .50]], floor: [[.60, .66, .73], [.45, .53, .62]], copper: [[.20, .30, .38], [.16, .42, .44]], dark: [[.13, .16, .20], [.11, .14, .18]], rock: [[.62, .72, .80], [.40, .52, .62]], trim: [[.75, .80, .85], [.55, .62, .70]], cloth: [[.70, .30, .08], [.55, .22, .06]] },
    // slightly raised on purpose: keeps interiors readable
    albedo: { stone: [1.35, 1.45, 1.6], floor: [1.25, 1.35, 1.5], copper: [.6, .9, 1.0], dark: [.6, .7, .85], rock: [.65, .78, .9], cloth: [.7, .3, .1], trim: [.7, .75, .8] },
    glowCol: [.55, 3.4, 2.0], bannerCol: [.70, .27, .05], far: [.40, .46, .56],
  },
  build(kit) {
    const { box, ramp, cyl, glow, add, xf } = kit, { cover, pillar, wall, arch, rock } = parts(kit), C = { sym: false }, deco = { solid: false };
    const D = 4.6, R = 3.6;
    const flat = (x0, x1, z0, z1, top, th = .45, m = 'stone', o = {}) => box((x0 + x1) / 2, top - th, (z0 + z1) / 2, x1 - x0, th, z1 - z0, m, { b: .06, seg: 1, ...o });
    /** faceted ice column, h tall, flat top to stand on */
    const ice = (x, z, r, h, ry = 0, y = -.1) => cyl(x, y, z, r * 1.12, r * .9, h - y, 6, 'rock', { ry });
    // ---------- ground plates with a crevasse on each side of the keep
    box(0, -2, 0, 60, 2, 24, 'floor', { ...C, b: .12, seg: 1.05 }); box(0, -2, -19, 60, 2, 8, 'floor', { b: .12, seg: 1.05 });
    box(-17.5, -2, -13.5, 25, 2, 3.04, 'floor', { b: .1, seg: 1 }); box(22, -2, -13.5, 16, 2, 3.04, 'floor', { b: .1, seg: 1 }); box(5, -.6, -13.5, 2.6, .6, 3.3, 'stone', { b: .06, seg: .6 });
    glow(4.5, -.42, -12.06, 17, .1, .05, { ry: 0 }); glow(4.5, -.42, -14.94, 17, .1, .05); box(30.1, -.6, 0, .35, .8, 46.2, 'copper', { b: .06 }); box(0, -.6, -23.1, 60, .8, .35, 'copper', { b: .06 });
    // ---------- keep: hall with four gates, open roof hole, roof deck
    wall('z', 8.6, -7, 7, 0, D - .45, .8, [[.6, 3.6, 2.9]]); wall('x', -6.6, -9, 9, 0, D - .45, .8, [[-6, -3, 2.9]]);
    flat(-9, 9, -7, -2.6, D); flat(2.8, 9, -2.6, 2.6, D); box(9.02, D - .5, 0, .24, .4, 14.2, 'copper', { b: .05, ...deco }); box(0, D - .5, -7.02, 18, .4, .24, 'copper', { b: .05, ...deco });
    glow(9.16, D - .3, 0, .05, .08, 12); glow(-5, D - .3, -7.16, 6, .08, .05); glow(2.72, D - .3, 0, .05, .08, 4.6); glow(0, D - .3, -2.52, 5, .08, .05);
    pillar(3.4, -3.2, 0, D - .45, 1.0); pillar(-3.4, -3.2, 0, D - .45, 1.0); cyl(0, 0, 0, 1.5, 1.35, .3, 6, 'dark', C); cyl(0, .3, 0, 1.1, 1.1, .05, 28, 'trim', { ...C, ...deco });
    cover(6, -4.2, 1.1, 2.4, 1.2); cover(1.2, -4.7, 2.2, .8, 1.2); glow(8.16, 2.6, -3.2, .05, .1, 4.4); glow(3.4, 3.0, -6.16, 5, .1, .05);
    // battlements and a broken turret as cover on the roof
    for (const [x, w] of [[-7.6, 2.4], [-3.2, 2.4]]) cover(x, -6.75, w, .45, 1.05, D); for (const [z, w] of [[5.6, 2.2], [1.4, 2.4]]) cover(8.75, z, .45, w, 1.05, D); box(6.1, D, 3.9, .7, 3.2, 2.8, 'stone', { b: .08, seg: .8 }); cover(4.4, -4.6, 1.3, 1.3, 1.25, D);
    // beacon above the roof hole: landmark and view blocker between the towers
    cyl(0, 6.6, 0, .5, 1.5, 1.6, 6, 'dark', C); cyl(0, 8.2, 0, 1.5, 1.1, 5, 6, 'dark', C); cyl(0, 13.2, 0, 1.2, .05, 3.2, 6, 'trim', C); for (const y of [8.2, 10.6]) cyl(0, y, 0, 1.68, 1.6, .18, 6, 'copper', { ...C, ...deco }); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + Math.PI / 6; glow(Math.sin(a) * 1.22, 8.7, Math.cos(a) * 1.22, .12, 3.8, .12); }
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(.5, 6.2, .5, 1, 6, 1); add(xf(g, 2.35, D + 2.3, 2.1 * s, s > 0 ? Math.PI / 4 : Math.PI * 3 / 4, -.62), 'copper'); }
    // ramp up along the keep
    ramp(-1.3, -8.6, 0, 7.6, -8.6, D, 2.6); flat(7.5, 11, -9.95, -6, D, .5); pillar(10.4, -9.3, 0, D - .5, .9);
    // ---------- courtyard (east; west is the rotated copy)
    const guard = [17.8, 0]; cyl(...[guard[0], 0, guard[1]], 1.9, 1.7, .7, 6, 'stone'); cyl(guard[0], .7, guard[1], 1.0, .55, 5.2, 6, 'dark'); cyl(guard[0], 5.9, guard[1], .75, .05, 1.8, 6, 'trim'); for (const a of [0, 1, 2]) glow(guard[0] + Math.cos(a * 2.09 + .5) * .82, 1.4, guard[1] + Math.sin(a * 2.09 + .5) * .82, .1, 3.2, .1);
    box(13.2, 0, -5.2, .8, 3, 4.6, 'stone', { b: .08, seg: .8 }); box(13.2, 2.96, -5.2, 1.0, .2, 4.8, 'copper', { b: .04 }); cover(21.6, -5.4, 3.2, 1, 1.2); box(22.6, 0, 5, .8, 3, 4.4, 'stone', { b: .08, seg: .8 }); box(22.6, 2.96, 5, 1.0, .2, 4.6, 'copper', { b: .04 }); cover(14.4, 6.6, 2.6, 1.1, 1.2); cover(18.6, -9.6, 1.1, 2.6, 1.2); cover(12.6, 2.4, 1, 1.8, 1.2);
    // ---------- rampart along the outer edge, arcade below
    flat(26.4, 30, -12.2, 9.4, R); box(26.38, R - .5, -1.4, .24, .4, 21.6, 'copper', { b: .05, ...deco }); glow(26.24, R - .3, -1.4, .05, .08, 19); for (const z of [-9.6, -5.4, -1.2, 3, 7.2]) pillar(26.95, z, 0, R - .45, .9);
    wall('z', 29.7, -12.2, 9.4, 0, R - .45, .6); for (const z of [-7.5, 1]) box(28.6, 0, z, 1.7, R - .45, .6, 'stone', { b: .06 }); glow(29.36, 2.4, -3.2, .05, .1, 6); glow(29.36, 2.4, 5.2, .05, .1, 6);
    for (const [z, w] of [[-9, 3], [-4, 3], [1, 3], [6, 3]]) cover(29.75, z, .5, w, 1.05, R); for (const [z, w] of [[-3.4, 2.6], [5.6, 2.4]]) cover(26.6, z, .45, w, 1.0, R); box(28.7, R, -1.6, 1.5, 2.6, .7, 'stone', { b: .07, seg: .8 });
    ramp(28.2, 17.6, 0, 28.2, 9.4, R, 2.8);
    // ---------- corner tower, ground room with two gates, terrace level with the rampart and a perch
    wall('z', 20.35, -20.4, -13, 0, R - .45, .7, [[-18.4, -15.8, 2.7]]); wall('x', -20.05, 20, 28, 0, R - .45, .7); wall('x', -13, 20, 28.4, 0, R - .45, .7, [[23.6, 26.2, 2.7]]); wall('z', 28.05, -20.4, -13, 0, R - .45, .7);
    flat(20, 28.4, -20.4, -12.65, R); flat(26.4, 30, -13, -11.8, R - .02); box(24.2, R - .5, -20.42, 8.5, .4, .24, 'copper', { b: .05, ...deco }); box(19.98, R - .5, -16.6, .24, .4, 7.6, 'copper', { b: .05, ...deco });
    glow(20.76, 2.7, -14.4, .05, .1, 2); glow(25, 2.5, -19.66, 4, .1, .05); cover(24.6, -17.6, 1.4, 1.4, 1.2);
    box(26.2, R, -18.4, 3.6, 2.2, 3.4, 'stone', { b: .1, seg: .8 }); box(26.2, R + 2.0, -18.4, 3.8, .24, 3.6, 'copper', { b: .05 }); cover(20.3, -18.6, .5, 2.6, 1.05, R); cover(22.6, -20.1, 2.8, .5, 1.05, R); cover(20.3, -14.2, .5, 2, 1.05, R);
    cyl(26.2, R + 2.2, -19.6, .22, .12, 6.5, 8, 'dark'); glow(26.2, R + 8.7, -19.6, .4, .5, .4);
    // ---------- northern walk: ruined screens between the crevasse and the abyss
    wall('z', 13.6, -22.6, -15.4, 0, 3.6, .7, [[-20.4, -17.8, 2.7]]); wall('x', -17.6, 4.4, 9.4, 0, 3.0, .7); cover(10.6, -21.2, 2.4, 1, 1.2); cover(1.6, -20.6, 1.1, 2.6, 1.2); box(-3.6, 0, -18.2, .7, 3.2, 4.2, 'stone', { b: .07, seg: .8 }); cover(17, -19.4, 1.2, 2, 1.2); arch(5, -13.5, 1.9, 0, 0, 2.6, .34);
    for (const [a, b] of [[-28, -20], [-16, -9], [-5, 4], [8, 18]]) cover((a + b) / 2, -22.7, b - a, .5, 1.0); cover(29.75, 20.4, .5, 4.6, 1.0);
    // ---------- ice garden (north west; the rotated copy is south east)
    for (const [x, z, r, h, a] of [[-12.4, -16.6, 1.5, 2.2, .2], [-13.6, -19.0, 1.2, 1.2, .8], [-17.6, -15.2, 1.7, 3.1, .5], [-19.4, -17.4, 1.3, 1.5, .1], [-18.2, -20.6, 1.6, 3.4, .9], [-23.4, -14.0, 1.6, 2.4, .3], [-22.0, -12.4, 1.2, 1.2, .7], [-24.2, -19.4, 1.5, 1.4, .4], [-15.2, -12.4, 1.2, 1.3, .6], [-10.2, -20.8, 1.0, 1.1, .2]]) ice(x, z, r, h, a);
    for (const [x, z, h, rx, rz] of [[-19.0, -15.7, 5.4, .2, .25], [-17.4, -21.2, 5.8, -.15, -.2]]) cyl(x, 0, z, .62, .08, h, 6, 'rock', { rx, rz });
    for (const [x, z] of [[-14.9, -16.9], [-21.2, -16.2]]) { cyl(x, -.05, z, .3, .02, 1.0, 6, 'glow', deco); cyl(x + .4, -.05, z + .2, .2, .02, .6, 6, 'glow', { ...deco, rz: -.3 }); }
    // ---------- skyline and rock
    arch(12, -27.5, 6.5, 0, -8, 12, .7); cyl(35, -12, 6, 2.2, 1.2, 30, 6, 'stone'); cyl(35, 18, 6, 1.6, .05, 5, 6, 'copper'); cyl(36, -12, -13, 1.5, .8, 24, 6, 'stone'); cyl(36, 12, -13, 1.1, .05, 4, 6, 'copper'); for (const [x, z, h] of [[33, 15, 13], [35.5, 18, 9], [-13, -37, 14], [-19, -41, 20]]) cyl(x, -12, z, 2.4, .1, h + 12, 6, 'rock', { rz: x > 0 ? -.12 : .06 });
    rock(0, -7.5, 0, 31, 24, 13); for (const s of [-1, 1]) { rock(16 * s, -7, 18 * s, 17, 19, 9); rock(-16 * s, -7, 18 * s, 17, 19, 9); rock(23 * s, -7, 0, 12, 19, 15); }
    const pads = []; for (const s of [1, -1]) { pads.push(kit.pad(V(16.4 * s, 0, 10.2 * s), V(2.8 * s, D, 5.3 * s), 2.8)); pads.push(kit.pad(V(17.2 * s, 0, -15.2 * s), V(24 * s, R, -14.6 * s), 1.8)); }
    const banners = []; for (const b of [[9.12, 4, -3, 1.3, 2.8, Math.PI / 2], [9.12, 4, 5.4, 1.3, 2.8, Math.PI / 2], [-7.6, 4, -7.12, 1.2, 2.6, Math.PI], [24.3, 5.7, -16.62, 1.2, 1.9, 0], [19.9, 3.2, -14.4, 1.1, 2.2, -Math.PI / 2], [26.3, 3.1, 5.1, 1.2, 1.9, -Math.PI / 2]]) banners.push(b, [-b[0], b[1], -b[2], b[3], b[4], b[5] + Math.PI]);
    return {
      spawns: spawns([[22.3, 0, -14.8, Math.PI, 0], [28, 0, -10.2, Math.PI, 0], [28.2, 0, 5, 0, 0], [28, R, -6.4, Math.PI / 2, 0], [21.4, 0, 20.4, .5, 0], [16.8, 0, -21, Math.PI / 2, 0], [6.8, 0, -20, Math.PI, 0], [24.6, 0, 8.6, .8, 0], [-26.8, 0, -21, -2.4, 1], [6.4, 0, -1.6, Math.PI / 2, 0], [-9, 0, -16.8, Math.PI, 1]], true),
      pads, heavy: V(0, .35, 0), ammo: [V(28.2, 0, -4), V(-28.2, 0, 4), V(-1, 0, -17), V(1, 0, 17)], bounds: { x: 30, z: 23 }, killY: -14, center: V(11, 0, 5), banners,
    };
  },
};
