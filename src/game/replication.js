// Player state on the wire: 25 bytes per player, about 60 times a second, smoothed on arrival.
import { V, clamp, lerp, damp, angDiff } from '../util.js';
import { DEFAULT_LOADOUT, WEAPON_IDS } from '../weapons/data.js';
const REC = 25;

export const Replication = {
  write(dv, o, p, s, t) {
    dv.setUint8(o, p.id);
    dv.setUint16(o + 1, t & 65535);
    const q = (x, k) => clamp(Math.round(x * k), -32767, 32767);
    dv.setInt16(o + 3, q(s.p.x, 500));
    dv.setInt16(o + 5, q(s.p.y, 500));
    dv.setInt16(o + 7, q(s.p.z, 500));
    dv.setInt16(o + 9, q(s.v.x, 500));
    dv.setInt16(o + 11, q(s.v.y, 500));
    dv.setInt16(o + 13, q(s.v.z, 500));
    const y = (((s.yaw / (Math.PI * 2)) % 1) + 1) % 1;
    dv.setUint16(o + 15, Math.round(y * 65535));
    dv.setInt16(o + 17, q(s.pitch, 20000));
    dv.setUint8(o + 19, (s.grounded ? 1 : 0) | (s.sliding ? 2 : 0) | (s.sprint ? 4 : 0) | (s.ads ? 8 : 0) | (p.alive ? 16 : 0) | (s.climb ? 32 : 0));
    dv.setUint8(o + 20, Math.round(s.crouch * 255));
    dv.setUint8(o + 21, WEAPON_IDS.indexOf(s.weapon));
    dv.setUint8(o + 22, Math.round(p.hp));
    dv.setUint8(o + 23, Math.round(p.sh));
    dv.setUint8(o + 24, s.act || 0);
  },
  read(dv, o) {
    const f = dv.getUint8(o + 19);
    return {
      id: dv.getUint8(o),
      t: dv.getUint16(o + 1),
      p: V(dv.getInt16(o + 3) / 500, dv.getInt16(o + 5) / 500, dv.getInt16(o + 7) / 500),
      v: V(dv.getInt16(o + 9) / 500, dv.getInt16(o + 11) / 500, dv.getInt16(o + 13) / 500),
      yaw: (dv.getUint16(o + 15) / 65535) * Math.PI * 2,
      pitch: dv.getInt16(o + 17) / 20000,
      grounded: !!(f & 1),
      sliding: !!(f & 2),
      sprint: !!(f & 4),
      ads: !!(f & 8),
      alive: !!(f & 16),
      climb: !!(f & 32),
      crouch: dv.getUint8(o + 20) / 255,
      weapon: WEAPON_IDS[dv.getUint8(o + 21)] || DEFAULT_LOADOUT.pri,
      hp: dv.getUint8(o + 22),
      sh: dv.getUint8(o + 23),
      act: dv.getUint8(o + 24)
    };
  },
  sendState() {
    if (!this.net.role) return;
    const t = Math.round(this.now());
    if (!this.isHost) {
      const me = this.me;
      if (!me?.alive) return;
      const b = new ArrayBuffer(REC);
      this.write(new DataView(b), 0, me, me.s, t);
      this.net.allU(b);
      return;
    }
    const L = [...this.players.values()].filter(p => p.alive && (p.bot || p.id === this.myId || p.raw)),
      b = new ArrayBuffer(4 + L.length * REC),
      d = new DataView(b);
    d.setUint8(0, clamp(Math.round(this.wait * 50), 0, 255));
    d.setUint16(1, Math.round(this.left * 10));
    d.setUint8(3, L.length);
    L.forEach((p, i) => {
      // people get passed on exactly as they came in, with their own time
      const own = p.bot || p.id === this.myId;
      this.write(d, 4 + i * REC, p, own ? p.s : p.raw, own ? t : p.raw.t);
    });
    this.net.allU(b);
  },
  gotState(from, b) {
    const d = new DataView(b);
    if (this.isHost) {
      if (b.byteLength !== REC) return;
      const r = this.read(d, 0),
        p = this.players.get(from);
      if (!p || !p.alive) return;
      this.push(p, r);
      if (p.buf.includes(r)) p.raw = r;
      return;
    }
    if (b.byteLength < 4) return;
    this.wait = d.getUint8(0) / 50;
    this.left = d.getUint16(1) / 10;
    const n = d.getUint8(3);
    if (b.byteLength !== 4 + n * REC) return;
    for (let i = 0; i < n; i++) {
      const r = this.read(d, 4 + i * REC),
        p = this.players.get(r.id);
      if (!p) continue;
      // own hits on their way to the host are already counted; a lower value here would count them twice and fake a kill
      if (!this.local.awaits(p) || r.hp + r.sh > p.hp + p.sh) {
        p.hp = r.hp;
        p.sh = r.sh;
      }
      if (p.id === this.myId || !p.alive) continue;
      this.push(p, r);
    }
  },
  push(p, r) {
    const now = this.now();
    // the time on the wire starts over every 65 seconds; after a long silence, as in the lobby, nobody knows how often it did
    if (now - p.heard > 10000) p.resync();
    p.heard = now;
    const last = p.buf[p.buf.length - 1];
    let t = r.t;
    if (p.lastT !== undefined) {
      const dt = ((t - (p.lastT & 65535) + 65536 + 32768) % 65536) - 32768;
      t = p.lastT + dt;
      if (dt <= 0) return;
    }
    if (now - (p.spAt || 0) < 700 && r.p.distanceTo(p.s.p) > 9 && !p.buf.length) return;
    p.lastT = t;
    r.T = t;
    const off = now - t;
    if (p.off == null || off < p.off || Math.abs(off - p.off) > 1500) p.off = off;
    else p.off += Math.min(1, off - p.off) * 0.01;
    const late = off - p.off;
    p.jit = Math.max(late, p.jit * 0.985);
    if (last) p.iv = p.iv ? p.iv + (clamp(r.T - last.T, 4, 80) - p.iv) * 0.06 : clamp(r.T - last.T, 4, 80);
    if (last && last.p.distanceTo(r.p) > 7) p.buf.length = 0;
    p.buf.push(r);
    if (p.buf.length > 40) p.buf.shift();
  },
  interp(p, dt) {
    const B = p.buf;
    if (!B.length) return;
    const want = clamp((p.iv || 30) * 1.15 + 3 + p.jit * 1.1, 18, 200);
    p.dl = p.dl ? damp(p.dl, want, 2.5, dt) : want;
    const T = this.now() - p.off - p.dl,
      s = p.s;
    while (B.length > 2 && B[1].T <= T) B.shift();
    const a = B[0],
      b = B[1];
    const set = (x, y, k) => {
      s.yaw = x.yaw + angDiff(x.yaw, y.yaw) * k;
      s.pitch = lerp(x.pitch, y.pitch, k);
      s.crouch = lerp(x.crouch, y.crouch, k);
      const n = k > 0.5 ? y : x;
      s.grounded = n.grounded;
      s.sliding = n.sliding;
      s.sprint = n.sprint;
      s.ads = n.ads;
      s.climb = n.climb;
      s.act = n.act;
      s.weapon = n.weapon;
      s.v.lerpVectors(x.v, y.v, k);
    };
    if (b && T >= a.T) {
      const L = (b.T - a.T) / 1000,
        k = clamp((T - a.T) / (b.T - a.T), 0, 1),
        k2 = k * k,
        k3 = k2 * k;
      s.p
        .set(0, 0, 0)
        .addScaledVector(a.p, 2 * k3 - 3 * k2 + 1)
        .addScaledVector(a.v, (k3 - 2 * k2 + k) * L)
        .addScaledVector(b.p, -2 * k3 + 3 * k2)
        .addScaledVector(b.v, (k3 - k2) * L);
      set(a, b, k);
    } else {
      const l = b || a,
        e = clamp((T - l.T) / 1000, 0, 0.12);
      s.p.copy(l.p).addScaledVector(l.v, e);
      set(l, l, 1);
    }
  }
};
