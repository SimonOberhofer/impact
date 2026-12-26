// Domination: three circles on the ground. Standing in one alone takes it, every zone held brings points.
import * as THREE from 'three';
import { clamp, damp } from '../util.js';

/** r radius, take seconds for one player from neutral to owned, crew speed-up per extra player, fade seconds back when left alone, every seconds per point */
const ZONE = { r: 3.2, take: 3.5, crew: 0.5, most: 3, fade: 7, every: 2, worth: 2 };
export const LETTERS = ['A', 'B', 'C'];

/** is p in the circle, on the same floor? */
export const within = (z, p) => p.alive && Math.hypot(p.s.p.x - z.p.x, p.s.p.z - z.p.z) < ZONE.r && p.s.p.y > z.p.y - 1 && p.s.p.y < z.p.y + 2.4;

let geo;
const shapes = () =>
  (geo ||= {
    ring: new THREE.RingGeometry(ZONE.r - 0.09, ZONE.r, 72).rotateX(-Math.PI / 2),
    disc: new THREE.CircleGeometry(ZONE.r - 0.09, 72).rotateX(-Math.PI / 2),
    wall: new THREE.CylinderGeometry(ZONE.r, ZONE.r, 1.1, 72, 1, true).translate(0, 0.55, 0)
  });

/** who of the two teams is in it */
export const crewOf = (G, z) => [0, 1].map(t => G.roster.filter(p => p.team === t && within(z, p)));

/**
 * zones[i]: p centre, l letter, o owner (-1 nobody, 0 or 1 a team), c hold from -1 (all team 0) to 1 (all team 1), x contested.
 * Everybody has them; only the host changes them.
 */
export const Zones = {
  /** for the map just loaded; none in the other modes */
  setZones() {
    this.dropZones();
    this.zoneT = 0; // seconds since the last point
    const L = this.cfg.mode === 'zones' ? this.world.map.zones.map((p, i) => ({ p, l: LETTERS[i] })) : this.ask('spots') || [];
    this.zones = L.map(z => ({ o: -1, c: 0, x: 0, ...z, ...this.zoneMesh(z.p) }));
  },
  dropZones() {
    for (const z of this.zones || []) {
      this.world.scene.remove(z.g);
      for (const m of [z.mat, z.wallMat, z.disc.material]) m.dispose();
    }
    this.zones = [];
  },
  zoneMesh(p) {
    const G = shapes(),
      g = new THREE.Group(),
      soft = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }, // flat: back and front never cover each other
      mat = new THREE.MeshBasicMaterial({ ...soft, opacity: 0.85 }),
      wallMat = new THREE.ShaderMaterial({
        ...soft,
        uniforms: { col: { value: new THREE.Color(1, 1, 1) } },
        vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying float h;uniform vec3 col;void main(){gl_FragColor=vec4(col,pow(1.-h,2.)*.34);}'
      }),
      disc = new THREE.Mesh(G.disc, new THREE.MeshBasicMaterial({ ...soft, opacity: 0.16 }));
    disc.material.color = mat.color; // one colour for all parts
    wallMat.uniforms.col.value = mat.color;
    disc.position.y = 0.05;
    const ring = new THREE.Mesh(G.ring, mat);
    ring.position.y = 0.06;
    g.add(ring, disc, new THREE.Mesh(G.wall, wallMat));
    g.position.copy(this.world.afloat(p));
    this.world.scene.add(g);
    return { g, disc, mat, wallMat };
  },
  /** one that no match ever clears away, see stock.js */
  sampleZone() {
    return this.zoneMesh(new THREE.Vector3()).g;
  },
  /** what a new host or a late guest needs to know */
  modeState() {
    return { z: this.zones.map(z => [z.o, Math.round(z.c * 100) / 100, z.x]), t: this.zoneT, ms: this.ms };
  },
  setModeState(m) {
    if (m?.ms) this.setRuleState(m.ms, true);
    m?.z?.forEach((s, i) => this.zones[i] && ([this.zones[i].o, this.zones[i].c, this.zones[i].x] = s));
    this.zoneT = m?.t || 0;
  },
  // ---------- rules (host)
  tickZones(dt) {
    if (!this.zones.length) return;
    if (this.cfg.mode === 'zones') {
      this.zones.forEach((z, i) => this.tickZone(z, i, dt));
      this.zoneT += dt;
      if (this.zoneT >= ZONE.every) {
        this.zoneT -= ZONE.every;
        for (const z of this.zones) if (z.o >= 0) this.teamScore[z.o]++;
      }
    }
    this.zoneSend = (this.zoneSend || 0) - dt;
    if (this.zoneSend <= 0) {
      this.zoneSend = 0.15;
      const e = { k: 'zn', z: this.modeState().z, ts: this.teamScore },
        now = JSON.stringify(e);
      if (now !== this.zoneSent) this.emit(e);
      this.zoneSent = now;
    }
    this.checkEnd();
  },
  tickZone(z, i, dt) {
    const crew = crewOf(this, z),
      n = crew.map(c => c.length);
    z.x = n[0] && n[1] ? 1 : 0;
    if (z.x) return;
    if (!n[0] && !n[1]) {
      // left alone it slides back to its owner, or to neutral
      const home = z.o < 0 ? 0 : z.o * 2 - 1,
        d = home - z.c;
      z.c += clamp(d, -dt / ZONE.fade, dt / ZONE.fade);
      return;
    }
    const t = n[1] ? 1 : 0,
      side = t * 2 - 1,
      speed = (1 + ZONE.crew * (Math.min(n[t], ZONE.most) - 1)) / ZONE.take;
    z.c = clamp(z.c + side * speed * dt, -1, 1);
    if (z.o === 1 - t && z.c * side >= 0) z.o = -1;
    if (z.o === t || z.c !== side) return;
    z.o = t;
    for (const p of crew[t]) p.score += ZONE.worth;
    this.emit({ k: 'cap', z: i, t, by: crew[t].map(p => p.id) });
    for (const p of crew[t]) {
      this.advance(p); // as good as a kill
      this.helped(p);
    }
    this.scores();
  },
  // ---------- looks
  showZones(dt) {
    const me = this.me;
    for (const z of this.zones) {
      z.g.visible = this.phase === 'play' || (this.phase === 'end' && !this.winners.on);
      const col = z.o < 0 ? '#ffffff' : this.side(z.o).color;
      if (z.col !== col) z.mat.color.set((z.col = col));
      // the disc fills up while somebody takes the zone
      z.fill = damp(z.fill || 0, Math.abs(z.c), 10, dt);
      z.disc.scale.setScalar(Math.max(0.001, z.fill));
      z.mat.opacity = z.x ? 0.5 + 0.35 * Math.sin(this.time * 14) : 0.85;
      z.mine = !!me && within(z, me);
    }
  }
};
/** letter, colour and hold of every zone, for HUD and radar */
export const zoneView = G =>
  G.zones.map(z => ({ z, l: z.l, own: z.o < 0 ? '#f5f6f7' : G.side(z.o).color, to: G.side(z.c > 0 ? 1 : 0).color, k: Math.abs(z.c) }));
