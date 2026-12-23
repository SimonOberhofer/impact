// Weapon and hand models, built from bevelled profiles. Gun space: grip top at the origin, -z is forward, "f" means forward distance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V } from './util.js';

const OBJN = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** Standard material with object-space wear so bare primitives read as machined, used metal. */
export function wearMat(o, wear = 1, scale = 1) {
  const m = new THREE.MeshStandardMaterial(o);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOp;float wn;${OBJN}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n{vec3 q=vOp*${(60 * scale).toFixed(1)};wn=n3(q)*.5+n3(q*3.1)*.3+n3(q*vec3(14.,14.,2.))*.2;diffuseColor.rgb*=1.+(wn-.5)*${(.55 * wear).toFixed(2)};}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(wn-.5)*${(.5 * wear).toFixed(2)},.08,1.);`);
  };
  m.customProgramCacheKey = () => 'wear' + wear + '_' + scale; return m;
}
export const MAT = {
  steel: wearMat({ color: 0x9aa0a6, metalness: 1, roughness: .42 }), dark: wearMat({ color: 0x2b2e33, metalness: .85, roughness: .42 }), black: wearMat({ color: 0x0d0e10, metalness: .3, roughness: .6 }),
  brass: wearMat({ color: 0xd99a4e, metalness: 1, roughness: .28 }), grip: wearMat({ color: 0x4a2617, metalness: 0, roughness: .62 }, 1.4), rubber: wearMat({ color: 0x1b1c1f, metalness: 0, roughness: .85 }, 1.2),
  bone: wearMat({ color: 0xcabfa8, metalness: .05, roughness: .42 }, .6), rust: wearMat({ color: 0xc4472a, metalness: .25, roughness: .42 }, .8), teal: wearMat({ color: 0x1b5c66, metalness: .35, roughness: .4 }, .8), navy: wearMat({ color: 0x2c3e58, metalness: .4, roughness: .4 }, .8), wine: wearMat({ color: 0x6e1a26, metalness: .35, roughness: .36 }, .8), ochre: wearMat({ color: 0xd98a1f, metalness: .2, roughness: .45 }, .8), olive: wearMat({ color: 0x5b6440, metalness: .2, roughness: .55 }, .9),
  glove: wearMat({ color: 0x2a2523, metalness: 0, roughness: .78 }, 1.5, 2.2), cloth: wearMat({ color: 0x54473c, metalness: 0, roughness: .95 }, 1.6, 2), plate: wearMat({ color: 0xd9d0bf, metalness: .15, roughness: .4 }, .7),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a1a1e, metalness: 1, roughness: .05 })
};
export const glowMat = (r, g, b) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) }); m.userData.base = m.color.clone(); return m; };

class Build {
  constructor(glow) { this.parts = {}; this.glow = glow; this.cur = null; this.part('body'); }
  part(name, piv = [0, 0, 0], parent = 'body') { this.cur = this.parts[name] ||= { piv: V(piv[0], piv[1], -piv[2]), geo: {}, parent: name === 'body' ? null : parent }; return this; }
  add(mat, g) { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const p = this.cur.piv; g.translate(-p.x, -p.y, -p.z); (this.cur.geo[mat] ||= []).push(g); return this; }
  prof(mat, pts, w, bev = .003, o = {}) {
    const s = new THREE.Shape(); pts.forEach(([x, y, cx, cy], i) => i ? (cx !== undefined ? s.quadraticCurveTo(cx, cy, x, y) : s.lineTo(x, y)) : s.moveTo(x, y)); s.closePath();
    for (const h of o.holes || []) { const q = new THREE.Path(); h.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); s.holes.push(q); }
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(w - bev * 2, .0005), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(Math.PI / 2); g.translate(o.x || 0, 0, 0); return this.add(mat, g);
  }
  box(mat, x, y, f, w, h, l, b = .002, r) { const s = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; s.moveTo(-a, -c); s.lineTo(a, -c); s.lineTo(a, c); s.lineTo(-a, c); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: l - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 }); g.translate(0, 0, -(l - 2 * b) / 2); if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2]))); g.translate(x, y, -f); return this.add(mat, g); }
  /** cylinder along the barrel, from f to f+l */
  cyl(mat, x, y, f, r, l, o = {}) { const n = o.seg || 24, b = Math.min(o.b ?? .0015, r * .4, l * .3), r2 = o.r2 ?? r; const p = [[0, 0], [r - b, 0], [r, b], [r2, l - b], [r2 - b, l], [0, l]].map(q => new THREE.Vector2(q[0], q[1])); if (o.bore) { p[4].x = r2 - b; p.splice(5, 1, new THREE.Vector2(o.bore, l), new THREE.Vector2(o.bore, l - (o.deep || .03)), new THREE.Vector2(0, l - (o.deep || .03))); } let g = new THREE.LatheGeometry(p, n); g = g.toNonIndexed(); g.computeVertexNormals(); if (n > 10) this.smoothN(g); g.rotateX(-Math.PI / 2); if (o.axis === 'x') g.rotateY(-Math.PI / 2); if (o.axis === 'y') g.rotateX(Math.PI / 2); g.translate(x, y, -f); return this.add(mat, g); }
  smoothN(g) { const P = g.attributes.position, N = g.attributes.normal, m = new Map(), k = i => Math.round(P.getX(i) * 2e4) + '_' + Math.round(P.getY(i) * 2e4) + '_' + Math.round(P.getZ(i) * 2e4); const a = V(), b = V(); for (let i = 0; i < P.count; i++) { const q = k(i); (m.get(q) || m.set(q, []).get(q)).push(i); } const src = N.array.slice(); for (const L of m.values()) for (const i of L) { a.fromArray(src, i * 3); const s = V(); for (const j of L) { b.fromArray(src, j * 3); if (a.dot(b) > .8) s.add(b); } s.normalize(); N.setXYZ(i, s.x, s.y, s.z); } }
  tor(mat, x, y, f, r, t, o = {}) { const g = new THREE.TorusGeometry(r, t, 8, o.seg || 28, o.arc || Math.PI * 2); if (o.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot))); g.translate(x, y, -f); return this.add(mat, g); }
  tube(mat, pts, r, seg = 16) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], -p[2]))), seg, r, 7); return this.add(mat, g); }
  label(text, x, y, f, h, col = '#e9dcc3', side = -1) { (this.labels ||= []).push({ text, x, y, f, h, col, side }); return this; }
  done(meta) {
    const g = new THREE.Group(), parts = {};
    for (const [n, p] of Object.entries(this.parts)) { const o = new THREE.Group(); o.name = n; for (const [m, L] of Object.entries(p.geo)) { const k = new THREE.Mesh(mergeGeometries(L), m === 'glow' ? this.glow : MAT[m]); k.castShadow = true; o.add(k); } parts[n] = o; o.userData.rest = p.parent && p.parent !== 'body' ? p.piv.clone().sub(this.parts[p.parent].piv) : p.piv.clone(); o.position.copy(o.userData.rest); }
    for (const [n, p] of Object.entries(this.parts)) (p.parent ? parts[p.parent] : g).add(parts[n]);
    if (typeof document !== 'undefined') for (const L of this.labels || []) {
      const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '700 48px "Barlow Condensed",sans-serif'; x.letterSpacing = '6px'; const w = Math.ceil(x.measureText(L.text).width) + 8; c.width = w; c.height = 56; x.font = '700 48px "Barlow Condensed",sans-serif'; x.letterSpacing = '6px'; x.fillStyle = L.col; x.fillText(L.text, 4, 44);
      const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(L.h * w / 56, L.h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, metalness: .3, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(L.x, L.y, -L.f); m.rotation.y = L.side * Math.PI / 2; m.userData.label = true; g.add(m); }
    g.userData.parts = parts; return { group: g, parts, glow: this.glow, ...meta };
  }
}
const mir = f => { for (const s of [-1, 1]) f(s); };
const gripProf = (k = 1) => [[.016, .004], [.022, -.03 * k, .014, -.012], [.012, -.075 * k, .03, -.05 * k], [.004, -.112 * k], [-.044, -.118 * k], [-.04, -.07 * k], [-.03, -.03 * k, -.026, -.05 * k], [-.044, .006, -.032, -.01]];
// hand anchors: [x, y, f, basis, rx, ry, rz]; basis 'R' = right hand on a pistol grip, 'U' = left palm under a handguard, 'M' = left hand around a vertical magazine
export const MODELS = {
  sonntag() {
    const b = new Build(glowMat(4.5, 1.6, .4));
    b.prof('grip', gripProf(), .034, .008).box('brass', 0, -.118, -.022, .036, .012, .052, .004, [-.1, 0, 0]);
    mir(s => b.cyl('brass', s * .0165, -.055, -.012, .009, .003, { axis: 'x' }).cyl('brass', s * .017, .012, .1, .004, .002, { axis: 'x' }));
    b.prof('steel', [[-.05, -.004], [-.062, .024, -.05, .012], [-.05, .05], [-.03, .064], [.018, .064], [.018, .008], [.094, .004], [.094, -.004], [.03, -.008], [.016, -.004]], .034, .004);
    b.prof('steel', [[-.03, .064], [-.026, .074], [.094, .078], [.094, .066], [.018, .064]], .026, .003);
    b.prof('dark', [[.03, -.008], [.062, -.012], [.058, -.036, .066, -.03], [.024, -.036, .04, -.044], [.02, -.03], [.052, -.028], [.055, -.012], [.03, -.004]], .008, .002); // guard
    b.prof('bone', [[.094, .0], [.094, .078], [.27, .078], [.292, .07], [.292, .044], [.278, .03], [.17, .028], [.15, .012], [.12, .002]], .036, .005, { holes: [[[.125, .06], [.165, .06], [.158, .05], [.118, .05]], [[.18, .06], [.22, .06], [.213, .05], [.173, .05]]] });
    b.box('dark', 0, .055, .17, .026, .016, .12, .002).cyl('dark', 0, .057, .284, .0145, .02, { bore: .008 }).box('brass', 0, .081, .19, .012, .006, .17, .002);
    b.box('steel', 0, .0215, .215, .02, .014, .11, .004).box('glow', .0186, .036, .16, .0015, .004, .05, .0005).box('glow', -.0186, .036, .16, .0015, .004, .05, .0005);
    mir(s => b.box('dark', s * .0095, .088, -.022, .006, .014, .014, .0015)); b.box('dark', 0, .081, -.022, .024, .006, .016, .001);
    b.box('dark', 0, .0885, .264, .004, .013, .02, .001).box('glow', 0, .0935, .2535, .0034, .0034, .002, .0005);
    b.label('SONNTAGSRUHE', -.0186, .0405, .232, .0085, '#3a2a20');
    b.part('hammer', [0, .05, -.044]).prof('dark', [[-.04, .044], [-.05, .05], [-.066, .078], [-.076, .08], [-.074, .068], [-.06, .046]], .01, .002);
    b.part('trigger', [0, -.006, .034]).prof('brass', [[.028, -.004], [.038, -.004], [.034, -.018], [.042, -.028], [.036, -.029], [.028, -.016]], .006, .0015);
    b.part('crane', [-.004, .012, .06]).box('steel', -.004, .014, .088, .012, .012, .012, .002);
    b.part('drum', [0, .037, .056], 'crane').cyl('steel', 0, .037, .022, .0275, .068, { seg: 36, b: .003 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .52; b.cyl('black', Math.cos(a) * .0222, .037 + Math.sin(a) * .0222, .044, .0068, .05, { seg: 12 }); b.cyl('brass', Math.cos(a - .52) * .0175, .037 + Math.sin(a - .52) * .0175, .0195, .0066, .004, { seg: 14 }); }
    b.part('loader', [0, .037, .02]).cyl('dark', 0, .037, -.012, .02, .012).cyl('brass', 0, .037, -.03, .008, .018); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.cyl('brass', Math.cos(a) * .0165, .037 + Math.sin(a) * .0165, 0, .0062, .024, { seg: 12 }); b.cyl('rust', Math.cos(a) * .0165, .037 + Math.sin(a) * .0165, .024, .006, .012, { seg: 12, r2: .003 }); }
    return b.done({ muzzle: V(0, .057, -.305), sight: V(0, .0935, 0), eject: V(-.03, .03, -.05), R: [0, -.045, -.006, 'R', 0, 0, -14], L: [-.012, -.07, .004, 'H', 0, 0, -14], Lm: [0, .035, -.03, 'P', 0, 0, 0], hip: [.15, -.142, -.41], ads: .33, len: .36 });
  },
  dauer() {
    const b = new Build(glowMat(.5, 3.2, 2.8));
    b.prof('rubber', gripProf(.95), .033, .008);
    b.prof('bone', [[-.05, .006], [-.07, .03], [-.075, .07], [-.03, .088], [.2, .088], [.235, .078], [.235, .03], [.2, .016], [.13, .01], [.12, -.004], [.055, -.004], [.05, .004]], .046, .006, { holes: [[[.02, .062], [.1, .062], [.1, .04], [.02, .04]]] });
    b.box('dark', 0, .051, .06, .036, .024, .085, .001);
    b.prof('teal', [[.215, .084], [.4, .078], [.43, .066], [.43, .044], [.4, .028], [.25, .024], [.215, .032]], .042, .007, { holes: [0, 1, 2, 3].map(i => [[.255 + i * .036, .066], [.279 + i * .036, .066], [.271 + i * .036, .044], [.247 + i * .036, .044]]) });
    b.cyl('dark', 0, .055, .23, .0145, .19).cyl('steel', 0, .055, .42, .0105, .06).cyl('dark', 0, .055, .47, .0165, .062, { seg: 8, bore: .008 }); for (let i = 0; i < 3; i++) b.box('glow', 0, .055, .488 + i * .014, .034, .0026, .005, .0005);
    b.prof('dark', [[-.07, .066], [-.2, .066], [-.245, .056], [-.25, -.024], [-.225, -.03], [-.21, .01], [-.12, .026], [-.07, .034]], .03, .006, { holes: [[[-.19, .05], [-.11, .052], [-.11, .036], [-.185, .024]]] }).box('rubber', 0, .012, -.25, .034, .09, .016, .005);
    b.box('dark', 0, .094, .09, .022, .012, .26, .002); for (let i = 0; i < 10; i++) b.box('black', 0, .1, -.02 + i * .024, .024, .004, .01, .001);
    mir(s => b.box('dark', s * .0185, .119, .022, .004, .036, .046, .0015)); b.box('dark', 0, .138, .022, .042, .005, .05, .002).box('dark', 0, .1015, .022, .04, .005, .05, .002);
    b.prof('dark', [[.03, -.004], [.066, -.006], [.06, -.034, .07, -.028], [.022, -.034, .04, -.042], [.02, -.028], [.053, -.026], [.057, -.006]], .008, .002);
    mir(s => b.box('glow', s * .0232, .024, .155, .0014, .003, .07, .0005).cyl('steel', s * .023, .074, .2, .005, .002, { axis: 'x' })); b.label('DAUERWELLE', -.0237, .0745, .1, .011, '#1c4b48');
    b.part('trigger', [0, -.002, .034]).prof('steel', [[.028, -.002], [.037, -.002], [.034, -.016], [.041, -.026], [.035, -.027], [.028, -.014]], .006, .0015);
    b.part('mag', [0, .0, .09]).prof('dark', [[.062, .02], [.116, .02], [.122, -.05, .114, -.02], [.146, -.128, .13, -.09], [.096, -.14], [.07, -.06, .078, -.1], [.062, .0, .062, -.03]], .026, .004).box('teal', 0, -.134, .121, .03, .012, .054, .004, [-.24, 0, 0]); for (let i = 0; i < 3; i++) b.box('glow', -.0132, -.03 - i * .026, .094 + i * .006, .001, .012, .02, .0004, [-.15, 0, 0]);
    b.part('bolt', [.024, .051, .05]).box('steel', .0215, .051, .05, .006, .018, .06, .0015).box('steel', .032, .054, .07, .018, .01, .012, .003);
    b.part('dot', [0, .119, .022]);
    return b.done({ dot: [0, .119, .03, 1], muzzle: V(0, .055, -.545), sight: V(0, .119, 0), eject: V(.03, .055, -.05), R: [0, -.045, -.006, 'R', 0, 0, -12], L: [0, .03, .31, 'U', 0, 0, 0], Lm: [0, -.07, .1, 'M', -12, 0, 0], Lb: [-.03, .05, .05, 'P', 0, 0, 0], hip: [.15, -.185, -.33], ads: .24, len: .62 });
  },
  amts() {
    const b = new Build(glowMat(3.8, .9, .35));
    b.prof('rubber', gripProf(.95), .033, .008);
    b.prof('navy', [[-.3, -.03], [-.305, .06], [-.27, .078], [-.05, .084], [.16, .084], [.19, .07], [.19, .03], [.15, .01], [.06, .002], [-.04, .002], [-.07, -.012], [-.09, -.006], [-.17, -.004], [-.21, -.03]], .044, .006);
    b.box('rubber', 0, .016, -.309, .04, .1, .016, .005).prof('bone', [[-.26, .05], [-.25, .068], [-.12, .072], [-.1, .05], [-.14, .034], [-.24, .034]], .049, .004).prof('bone', [[.02, .03], [.03, .064], [.13, .068], [.15, .05], [.13, .03]], .049, .004);
    b.prof('dark', [[.18, .078], [.36, .07], [.385, .06], [.385, .04], [.36, .028], [.18, .022]], .036, .006, { holes: [0, 1, 2].map(i => [[.21 + i * .05, .058], [.245 + i * .05, .058], [.235 + i * .05, .04], [.2 + i * .05, .04]]) });
    b.cyl('steel', 0, .05, .2, .012, .28).cyl('steel', 0, .05, .3, .0085, .3).cyl('dark', 0, .05, .54, .0145, .075, { bore: .0075, seg: 6 }).box('dark', 0, .073, .5, .008, .05, .02, .002).cyl('dark', 0, .05, .492, .017, .016);
    b.box('glow', 0, .0505, .3, .0385, .003, .14, .0005);
    // scope
    b.box('dark', 0, .092, .03, .02, .018, .1, .003).cyl('dark', 0, .121, -.04, .0215, .03, { bore: .017, deep: .01, r2: .018 }).cyl('dark', 0, .121, -.055, .0215, .02, {}).cyl('dark', 0, .121, -.012, .016, .1).cyl('dark', 0, .121, .08, .018, .05, { r2: .025, bore: .021, deep: .008 }).cyl('glass', 0, .121, .119, .021, .003).cyl('brass', 0, .121, .078, .0185, .006).cyl('dark', 0, .137, .03, .008, .012, { axis: 'y' }).cyl('brass', .014, .121, .03, .008, .012, { axis: 'x' });
    b.prof('dark', [[.03, .002], [.066, .0], [.06, -.032, .07, -.026], [.022, -.032, .04, -.04], [.02, -.026], [.053, -.024], [.057, .0]], .008, .002);
    b.label('AMTSSCHIMMEL', -.0227, .016, -.02, .012, '#d9c9a5');
    b.part('trigger', [0, .002, .034]).prof('brass', [[.028, .002], [.037, .002], [.034, -.012], [.041, -.022], [.035, -.023], [.028, -.01]], .006, .0015);
    b.part('mag', [0, -.02, -.13]).prof('dark', [[-.158, .01], [-.1, .01], [-.098, -.1], [-.094, -.118], [-.152, -.13], [-.158, -.05]], .028, .004).box('rust', 0, -.126, -.123, .032, .014, .064, .004, [.2, 0, 0]); for (let i = 0; i < 4; i++) b.box('steel', 0, -.03 - i * .02, -.128, .031, .004, .05, .001);
    b.part('bolt', [-.022, .06, -.02]).box('steel', -.022, .062, -.02, .005, .01, .05, .0015).box('steel', -.034, .064, -.002, .02, .009, .012, .003);
    return b.done({ muzzle: V(0, .05, -.63), sight: V(0, .121, 0), scope: { r: .0168, f: -.052 }, eject: V(.03, .055, .1), R: [0, -.043, -.006, 'R', 0, 0, -12], L: [0, .034, .27, 'U', 0, 0, 0], Lm: [0, -.075, -.128, 'M', 0, 0, 0], Lb: [-.045, .062, 0, 'P', 0, 0, 0], hip: [.15, -.19, -.30], ads: .16, len: .75 });
  },
  tuer() {
    const b = new Build(glowMat(4.8, 1.0, .3));
    b.prof('grip', gripProf(), .036, .009).prof('grip', [[-.03, .02], [-.05, .046], [-.12, .044], [-.29, .034], [-.305, .02], [-.31, -.08], [-.29, -.088], [-.2, -.052, -.24, -.074], [-.09, -.006, -.14, -.03]], .036, .009).box('brass', 0, -.026, -.312, .04, .118, .012, .004, [.04, 0, 0]);
    b.prof('steel', [[-.05, .0], [-.062, .03], [-.04, .074], [.02, .086], [.17, .086], [.18, .07], [.18, .004], [.05, -.002]], .046, .006); mir(s => b.prof('brass', [[-.02, .02], [-.01, .05], [.09, .054], [.11, .036], [.09, .018]], .002, .0008, { x: s * .0236 }));
    b.box('black', .0225, .062, .115, .004, .022, .07, .001);
    b.cyl('dark', 0, .068, .17, .0165, .36, { bore: .0125, deep: .06 }).cyl('dark', 0, .034, .17, .0135, .29).cyl('brass', 0, .034, .455, .015, .014).box('dark', 0, .051, .47, .034, .05, .018, .004).cyl('steel', 0, .068, .505, .021, .032, { bore: .0125, deep: .04 });
    b.box('dark', 0, .088, .34, .009, .006, .34, .001); for (let i = 0; i < 12; i++) b.box('steel', 0, .0925, .19 + i * .027, .01, .004, .016, .001); b.cyl('glow', 0, .098, .5, .0032, .008).box('dark', 0, .093, .5, .004, .008, .014, .001);
    mir(s => b.box('dark', s * .008, .094, .0, .005, .012, .012, .001));
    b.prof('dark', [[.03, -.002], [.07, -.004], [.064, -.036, .074, -.03], [.022, -.036, .04, -.044], [.02, -.03], [.057, -.028], [.061, -.004]], .009, .002); b.label('TÜRSTEHER', -.0252, .036, .04, .0115, '#4b2413');
    for (let i = 0; i < 4; i++) { b.cyl('rust', -.029, .018 + i * .0165 - .002, .1, .0072, .045, { seg: 14 }); b.cyl('brass', -.029, .018 + i * .0165 - .002, .092, .0077, .012, { seg: 14 }); }
    b.part('trigger', [0, -.002, .036]).prof('brass', [[.03, -.002], [.039, -.002], [.036, -.017], [.043, -.027], [.037, -.028], [.03, -.015]], .006, .0015);
    b.part('pump', [0, .034, .33]).prof('grip', [[.25, .052], [.4, .052], [.408, .04], [.4, .014], [.38, .008], [.27, .008], [.25, .016]], .044, .009); for (let i = 0; i < 6; i++) b.box('black', 0, .03, .275 + i * .02, .0452, .034, .005, .001);
    b.part('shell', [0, 0, .1]).cyl('rust', 0, .0, .09, .0095, .045, { seg: 16 }).cyl('brass', 0, .0, .08, .0102, .014, { seg: 16 });
    return b.done({ muzzle: V(0, .068, -.545), sight: V(0, .1005, 0), eject: V(.035, .062, -.11), R: [0, -.045, -.006, 'R', 0, 0, -14], L: [0, .026, .33, 'U', 0, 0, 0], Lm: [-.004, -.01, .1, 'S', 0, 0, 0], hip: [.155, -.18, -.33], ads: .30, len: .6 });
  },
  gluh() {
    const b = new Build(glowMat(6, 1.7, .3));
    b.prof('rubber', gripProf(.95), .034, .008);
    b.prof('wine', [[-.24, -.02], [-.25, .05], [-.21, .082], [-.05, .094], [.1, .094], [.14, .078], [.14, .006], [.05, .0], [-.05, .002], [-.1, .012], [-.16, -.012]], .05, .008, { holes: [[[-.2, .056], [-.12, .066], [-.1, .044], [-.16, .02], [-.205, .018]]] });
    b.prof('brass', [[-.02, .09], [.0, .102], [.09, .102], [.11, .09]], .034, .004).box('rubber', 0, .016, -.248, .044, .08, .014, .005);
    mir(s => b.prof('dark', [[.13, .092], [.4, .08], [.44, .062], [.44, .05], [.4, .056], [.14, .066]], .012, .003, { x: s * .014 }).prof('dark', [[.13, .008], [.38, .016], [.44, .034], [.44, .046], [.4, .04], [.14, .034]], .012, .003, { x: s * .014 }).box('glow', s * .0265, .03, .02, .0015, .004, .12, .0005));
    b.cyl('glow', 0, .05, .13, .0095, .27); for (let i = 0; i < 8; i++) b.tor('brass', 0, .05, .155 + i * .031, .0185 - i * .0004, .0035); b.cyl('steel', 0, .05, .4, .02, .05, { bore: .012, deep: .05, seg: 8 }).tor('brass', 0, .05, .448, .019, .004);
    b.prof('wine', [[.15, .012], [.3, .016], [.32, .004], [.3, -.014], [.17, -.018], [.14, -.004]], .038, .008);
    mir(s => b.box('dark', s * .013, .118, .015, .004, .03, .02, .001)); b.box('dark', 0, .134, .015, .03, .004, .02, .001).box('dark', 0, .096, .34, .003, .024, .008, .001);
    b.prof('dark', [[.03, .0], [.066, -.002], [.06, -.034, .07, -.028], [.022, -.034, .04, -.042], [.02, -.028], [.053, -.026], [.057, -.002]], .008, .002); b.label('GLÜHWEIN', -.0257, .073, .045, .013, '#f0c98c');
    b.part('trigger', [0, .0, .034]).prof('brass', [[.028, .0], [.037, .0], [.034, -.014], [.041, -.024], [.035, -.025], [.028, -.012]], .006, .0015);
    b.part('mag', [-.012, .05, .06]).cyl('steel', -.018, .05, .02, .0155, .085, { seg: 20 }).cyl('glow', -.0185, .05, .034, .0158, .05, { seg: 20 }).cyl('brass', -.018, .05, .01, .013, .014, { seg: 20 });
    b.part('vent', [.026, .07, .06]).prof('dark', [[.02, .04], [.02, .078], [.1, .078], [.1, .04]], .006, .002, { x: .026 }); for (let i = 0; i < 4; i++) b.box('glow', .0298, .06, .034 + i * .017, .001, .024, .005, .0004);
    return b.done({ dot: [0, .118, .015, 0], muzzle: V(0, .05, -.455), sight: V(0, .118, 0), eject: V(.03, .055, -.05), R: [0, -.045, -.006, 'R', 0, 0, -12], L: [0, .0, .235, 'U', 0, 0, 0], Lm: [-.04, .05, .05, 'P', 0, 0, 0], hip: [.15, -.185, -.33], ads: .25, len: .6 });
  },
  fern() {
    const b = new Build(glowMat(.6, 2.6, 3.6));
    b.prof('grip', gripProf(), .034, .008).prof('teal', [[-.02, .03], [-.05, .062], [-.17, .066], [-.31, .056], [-.325, .04], [-.33, -.05], [-.31, -.058], [-.22, -.04], [-.15, .006], [-.06, .012]], .038, .007, { holes: [[[-.27, .02], [-.18, .034], [-.16, .02], [-.21, -.014], [-.27, -.02]]] }).box('bone', 0, .07, -.2, .034, .014, .13, .005).box('rubber', 0, .0, -.332, .038, .104, .014, .005);
    b.prof('steel', [[-.05, .008], [-.055, .05], [-.035, .078], [.2, .08], [.22, .066], [.22, .03], [.18, .012], [.06, .004]], .04, .006).prof('teal', [[.17, .058], [.4, .054], [.43, .046], [.42, .024], [.2, .012], [.17, .02]], .042, .008, { holes: [0, 1, 2].map(i => [[.23 + i * .055, .044], [.262 + i * .055, .044], [.255 + i * .055, .03], [.223 + i * .055, .03]]) });
    b.cyl('dark', 0, .058, .21, .0135, .5, { r2: .0105 }).cyl('dark', 0, .058, .7, .0175, .085, { bore: .007, seg: 8, deep: .05 }); for (let i = 0; i < 3; i++) b.box('black', 0, .058, .72 + i * .02, .036, .012, .008, .001); b.tor('brass', 0, .058, .43, .0135, .004).tor('brass', 0, .058, .69, .012, .004);
    b.box('black', .019, .06, .06, .005, .022, .085, .001);
    for (const f of [.0, .11]) b.box('dark', 0, .092, f, .02, .026, .018, .003).tor('dark', 0, .124, f, .0195, .005); b.cyl('dark', 0, .124, -.06, .017, .2).cyl('dark', 0, .124, -.105, .023, .05, { r2: .02 }).cyl('dark', 0, .124, .13, .018, .075, { r2: .031, bore: .027, deep: .01 }).cyl('glass', 0, .124, .19, .0265, .004).cyl('glass', 0, .124, -.107, .019, .003).cyl('brass', 0, .14, .055, .0095, .016, { axis: 'y' }).cyl('brass', .016, .124, .055, .009, .014, { axis: 'x' }).tor('glow', 0, .124, .13, .0215, .0012);
    b.prof('dark', [[.03, .004], [.066, .002], [.06, -.03, .07, -.024], [.022, -.03, .04, -.038], [.02, -.024], [.053, -.022], [.057, .002]], .008, .002); b.label('FERNWEH', -.0207, .052, .13, .013, '#25403d');
    mir(s => b.box('dark', s * .017, .02, .4, .008, .01, .14, .002));
    b.part('trigger', [0, .004, .034]).prof('brass', [[.028, .004], [.037, .004], [.034, -.01], [.041, -.02], [.035, -.021], [.028, -.008]], .006, .0015);
    b.part('mag', [0, .0, .11]).prof('dark', [[.07, .02], [.15, .02], [.152, -.052], [.076, -.06]], .028, .004).box('brass', 0, -.056, .113, .032, .01, .08, .003, [.1, 0, 0]);
    b.part('bolt', [0, .06, -.02]).cyl('steel', 0, .06, -.075, .0085, .13).cyl('steel', .008, .058, -.03, .005, .034, { axis: 'x' }).cyl('black', .038, .054, -.03, .0095, .02, { axis: 'x', b: .004 });
    return b.done({ muzzle: V(0, .058, -.8), sight: V(0, .124, 0), eject: V(.03, .06, -.06), R: [0, -.045, -.006, 'R', 0, 0, -12], L: [0, .026, .3, 'U', 0, 0, 0], Lm: [0, -.035, .11, 'M', 0, 0, 0], Rb: [.055, .05, -.03, 'B', 0, 0, 0], hip: [.155, -.19, -.31], ads: .2, len: .95 });
  },
  polter() {
    const b = new Build(glowMat(5.5, 1.3, .3));
    b.prof('rubber', gripProf(.95), .034, .008);
    b.cyl('olive', 0, .085, -.3, .052, .72, { seg: 10, b: .004 }).cyl('dark', 0, .085, -.35, .064, .06, { seg: 10, b: .006, r2: .054 }).cyl('dark', 0, .085, .4, .056, .05, { seg: 10, r2: .066, b: .005 }).cyl('black', 0, .085, .448, .058, .004, { seg: 10 });
    for (const f of [-.18, .02, .2, .34]) b.cyl('brass', 0, .085, f, .055, .014, { seg: 10 }); b.prof('dark', [[-.06, .0], [-.07, .04], [.1, .04], [.11, .012], [.07, -.002]], .04, .006).prof('ochre', [[-.12, .13], [-.1, .15], [.12, .15], [.14, .13]], .05, .005).prof('grip', [[.18, .036], [.32, .036], [.31, .0], [.2, -.006]], .036, .008);
    mir(s => { b.box('glow', s * .0535, .085, .11, .002, .008, .12, .0005); b.prof('bone', [[-.26, .11], [-.2, .115], [-.2, .055], [-.26, .06]], .002, .0008, { x: s * .0525 }); });
    b.box('dark', -.066, .13, .04, .03, .012, .05, .003).prof('dark', [[.03, .13], [.032, .19], [.052, .19], [.054, .13]], .006, .002, { x: -.082 }).prof('dark', [[.03, .13], [.032, .19], [.052, .19], [.054, .13]], .006, .002, { x: -.042 }).box('dark', -.062, .19, .042, .046, .006, .022, .002).box('dark', -.062, .134, .042, .046, .006, .022, .002);
    b.prof('dark', [[.03, .0], [.066, -.002], [.06, -.034, .07, -.028], [.022, -.034, .04, -.042], [.02, -.028], [.053, -.026], [.057, -.002]], .008, .002); b.label('POLTERABEND', -.0515, .104, .08, .02, '#e9dcc3');
    b.part('trigger', [0, .0, .034]).prof('brass', [[.028, .0], [.037, .0], [.034, -.014], [.041, -.024], [.035, -.025], [.028, -.012]], .006, .0015);
    b.part('mag', [0, .085, .4]).cyl('dark', 0, .085, .37, .036, .05, { seg: 12 }).cyl('rust', 0, .085, .415, .04, .06, { seg: 16, r2: .026 }).cyl('brass', 0, .085, .474, .026, .03, { seg: 16, r2: .006 }).tor('glow', 0, .085, .416, .0405, .003);
    return b.done({ dot: [-.062, .162, .042, 0], muzzle: V(0, .085, -.5), sight: V(-.062, .162, 0), eject: V(0, .085, .35), R: [0, -.045, -.006, 'R', 0, 0, -12], L: [0, .014, .25, 'U', 0, 0, 0], Lm: [0, .06, .43, 'U', 0, 0, 0], hip: [.17, -.22, -.30], ads: .26, len: .85 });
  }
};

/** Glove in a posed grip around a vertical post at the origin. Right hand; mirror for left. curl: 0 open .. 1 closed. */
export function buildHand(left, pose = 'grip') {
  const s = left ? -1 : 1, g = {}, add = (m, geo) => { if (geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv'); (g[m] ||= []).push(geo); };
  const bone = (m, a, b, r0, r1) => { const A = V(a[0] * s, a[1], a[2]), B = V(b[0] * s, b[1], b[2]), d = B.clone().sub(A), L = d.length(); const c = new THREE.CapsuleGeometry(1, L / ((r0 + r1) / 2), 5, 10); c.scale((r0 + r1) / 2, (r0 + r1) / 2, (r0 + r1) / 2); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); c.applyQuaternion(q); const M = A.add(B).multiplyScalar(.5); c.translate(M.x, M.y, M.z); add(m, c); };
  const rb = (m, x, y, z, w, h, d, b, r = [0, 0, 0]) => { const c = new THREE.BoxGeometry(w, h, d, 4, 4, 4), P = c.attributes.position, v = V(), H = V(w / 2 - b, h / 2 - b, d / 2 - b); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = v.clone().clamp(H.clone().negate(), H); v.sub(k); const l = v.length(); if (l > 0) v.multiplyScalar(b / l); v.add(k); P.setXYZ(i, v.x, v.y, v.z); } c.computeVertexNormals(); c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1] * s, r[2] * s))); c.translate(x * s, y, z); add(m, c); };
  rb('glove', .03, -.006, .03, .032, .086, .074, .014, [0, .28, 0]); rb('glove', .024, .008, .052, .038, .062, .05, .016, [0, .2, 0]);
  rb('plate', .0465, -.004, .026, .008, .06, .046, .0038, [0, .28, 0]);
  const Y = [.03, .0085, -.013, -.034], R = [.0108, .0112, .0106, .0094], c = pose === 'pinch' ? .55 : pose === 'open' ? .25 : 1;
  for (let i = 0; i < 4; i++) {
    const y = Y[i], r = R[i], idx = i === 0 && !left && pose === 'grip'; if (idx) continue;
    const k0 = [.037, y, -.004], a1 = Math.PI / 2 + .25 * c, l = .034 - Math.abs(i - 1.2) * .002, k1 = [k0[0] - Math.cos(a1 - Math.PI / 2 + .1) * 0 - .012 * c, y, k0[2] - l * (1 - .1 * c)], ang = 1.5 * c, k2 = [k1[0] - Math.sin(ang) * l * .95, y, k1[2] - Math.cos(ang) * l * .95 + .001], ang2 = 2.75 * c, k3 = [k2[0] - Math.sin(ang2) * l * .72, y, k2[2] - Math.cos(ang2) * l * .72];
    bone('glove', k0, k1, r * 1.05, r); bone('glove', k1, k2, r, r * .95); bone('glove', k2, k3, r * .92, r * .85); rb('plate', k0[0] + .0085, y, (k0[2] + k1[2]) / 2 + .002, .006, r * 1.5, l * .62, .0028, [0, .3 * c, 0]);
  }
  bone('glove', [.012, .03, .052], [-.012, .036, .03], .0145, .013); if (pose === 'pinch') bone('glove', [-.012, .036, .03], [-.006, .03, -.012], .0125, .011); else bone('glove', [-.012, .036, .03], [-.024, .03, -.004], .0125, .011);
  const grp = new THREE.Group(); const wrist = V(.02 * s, -.004, .078);
  // cuff and forearm hang off the wrist and are aimed at the elbow each frame
  const arm = new THREE.Group(); arm.position.copy(wrist); const ag = {}, aa = (m, q) => (ag[m] ||= []).push(q.toNonIndexed());
  const lathe = (m, pts) => { const q = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 18); q.rotateX(Math.PI / 2); q.deleteAttribute('uv'); aa(m, q); };
  lathe('glove', [[.0, -.03], [.024, -.028], [.027, -.01], [.0275, .02], [.033, .034], [.034, .05], [.03, .052]]); lathe('cloth', [[.029, .04], [.034, .06], [.041, .1], [.044, .16], [.05, .24], [.056, .42], [.0, .42]]);
  for (const [a, w] of [[0, 1.5]]) { const q = new THREE.CylinderGeometry(.056, .043, .2, 18, 1, false, -w / 2, w); const pr = q.toNonIndexed(); pr.rotateX(Math.PI / 2); pr.rotateZ(Math.PI + a); pr.scale(1, 1, 1); pr.translate(0, .001, .17); pr.deleteAttribute('uv'); aa('plate', pr); const t = new THREE.TorusGeometry(.0445, .004, 6, 22); t.translate(0, 0, .075); t.deleteAttribute('uv'); aa('brass', t); }
  for (const [m, L] of Object.entries(ag)) arm.add(new THREE.Mesh(mergeGeometries(L), m === 'plate' ? HANDPLATE : MAT[m]));
  for (const [m, L] of Object.entries(g)) grp.add(new THREE.Mesh(mergeGeometries(L), m === 'plate' ? HANDPLATE : MAT[m]));
  grp.add(arm); grp.userData.arm = arm;
  if (!left && pose === 'grip') { const ix = new THREE.Group(); ix.position.set(.037, .03, -.004); const f = {}, t = g; for (const k in g) delete g[k]; bone('glove', [0, 0, 0], [-.004, .002, -.034], .0112, .0108); bone('glove', [-.004, .002, -.034], [-.017, -.002, -.056], .0106, .010); bone('glove', [-.017, -.002, -.056], [-.034, -.006, -.058], .0098, .009); for (const [m, L] of Object.entries(g)) ix.add(new THREE.Mesh(mergeGeometries(L), MAT[m])); grp.add(ix); grp.userData.index = ix; }
  return grp;
}
export const HANDPLATE = wearMat({ color: 0xd9d0bf, metalness: .15, roughness: .4 }, .7);
const B = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
/** Hand bases: how the grip post (local y) and wrist direction (local z) sit in gun space. */
export const BASIS = {
  R: B([1, 0, 0], [0, 1, 0], [0, 0, 1]),
  U: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]),                       // left palm below, fingers up the right side
  M: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.7, 0)), // left hand around a magazine, wrist to the left/back
  H: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.55, 0)), // support hand over the right hand
  P: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.5, -1.0, .5)), // pinch from the left
  S: B([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
  B: new THREE.Quaternion().setFromEuler(new THREE.Euler(.2, .5, -.3))
};
export function anchor(a, out = {}) { const q = BASIS[a[3]].clone(), e = new THREE.Quaternion().setFromEuler(new THREE.Euler(a[4] * Math.PI / 180, a[5] * Math.PI / 180, 0)); q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (a[3] === 'R' || a[3] === 'H' ? -a[6] : 0) * Math.PI / 180 * -1)).premultiply(e); out.p = V(a[0], a[1], -a[2]); out.q = q; return out; }
