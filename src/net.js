// Peer-to-peer transport. Public relays are used only to swap the WebRTC handshake (encrypted on MQTT, plain PeerJS format on the PeerJS broker); all game traffic is direct.
import { SEATS } from './game/player.js';

const VERSION = BUILD, // a fingerprint of the source, see build.mjs: only equal versions play together
  ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const BROKERS = [
  ['mqtt', 'wss://broker.emqx.io:8084/mqtt'],
  ['mqtt', 'wss://broker.hivemq.com:8884/mqtt'],
  ['peer', 'wss://0.peerjs.com/peerjs'],
  ['mqtt', 'wss://broker-cn.emqx.io:8084/mqtt']
];
const brokers = () => {
  if (DEV) {
    const b = new URLSearchParams(location.search).get('broker');
    return b ? b.split(',').map(x => (x.startsWith('peer:') ? ['peer', x.slice(5)] : ['mqtt', x])) : []; // the tests leave the public ones alone
  }
  return BROKERS;
};
const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => AL[b % AL.length]).join('');
export const cleanCode = s =>
  (s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
const enc = new TextEncoder(),
  dec = new TextDecoder(),
  wait = ms => new Promise(r => setTimeout(r, ms));
const b64 = u => {
    let s = '';
    for (const b of u) s += String.fromCharCode(b);
    return btoa(s);
  },
  un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function keys(code) {
  if (!crypto.subtle) {
    let h = 5381;
    for (const c of 'impact' + code) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
    return { topic: 'x' + h.toString(36), key: null };
  }
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('impact-room-' + code))),
    k = await crypto.subtle.digest('SHA-256', enc.encode('impact-key-' + code));
  return {
    topic: [...h.slice(0, 10)].map(b => b.toString(16).padStart(2, '0')).join(''),
    key: await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt'])
  };
}
/** Smallest useful MQTT 3.1.1 client: connect, one subscription, QoS 0 publish. */
class Mqtt {
  constructor(url, topic, onMsg) {
    this.url = url;
    this.topic = topic;
    this.onMsg = onMsg;
    this.up = false;
    this.tries = 0;
    this.dead = false;
    this.open();
  }
  open() {
    if (this.dead) return;
    let w;
    try {
      w = this.ws = new WebSocket(this.url, 'mqtt');
    } catch {
      return;
    }
    w.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0);
    w.onopen = () => {
      const id = enc.encode('ng' + rid(14));
      this.pkt(0x10, [0, 4, 77, 81, 84, 84, 4, 2, 0, 50, 0, id.length, ...id]);
    };
    w.onmessage = e => {
      const n = new Uint8Array(e.data),
        m = new Uint8Array(buf.length + n.length);
      m.set(buf);
      m.set(n, buf.length);
      buf = m;
      for (;;) {
        if (buf.length < 2) break;
        let L = 0,
          k = 1,
          i = 1,
          b;
        do {
          if (i >= buf.length) return;
          b = buf[i++];
          L += (b & 127) * k;
          k *= 128;
        } while (b & 128);
        if (buf.length < i + L) break;
        this.recv(buf[0], buf.subarray(i, i + L));
        buf = buf.slice(i + L);
      }
    };
    w.onclose = () => {
      this.up = false;
      clearInterval(this.ping);
      if (!this.dead) setTimeout(() => this.open(), Math.min(20000, 1200 * 2 ** this.tries++));
    };
    w.onerror = () => {};
  }
  pkt(t, body) {
    const L = [];
    let n = body.length;
    do {
      let b = n % 128;
      n = (n / 128) | 0;
      if (n) b |= 128;
      L.push(b);
    } while (n);
    const u = new Uint8Array(1 + L.length + body.length);
    u[0] = t;
    u.set(L, 1);
    u.set(body, 1 + L.length);
    if (this.ws.readyState === 1) this.ws.send(u);
  }
  recv(t, b) {
    if (t >> 4 === 2) {
      if (b[1] !== 0) return this.ws.close();
      const s = enc.encode(this.topic);
      this.pkt(0x82, [0, 1, s.length >> 8, s.length & 255, ...s, 0]);
      this.ping = setInterval(() => this.pkt(0xc0, []), 25000);
    } else if (t >> 4 === 9) {
      this.up = true;
      this.tries = 0;
      this.onUp?.();
    } else if (t >> 4 === 3) {
      const l = (b[0] << 8) | b[1];
      this.onMsg(dec.decode(b.subarray(2 + l + ((t >> 1) & 3 ? 2 : 0))));
    }
  }
  send(topic, s) {
    if (!this.up) return;
    const a = enc.encode(topic),
      p = enc.encode(s),
      u = new Uint8Array(2 + a.length + p.length);
    u[0] = a.length >> 8;
    u[1] = a.length & 255;
    u.set(a, 2);
    u.set(p, 2 + a.length);
    this.pkt(0x30, u);
  }
  close() {
    this.dead = true;
    clearInterval(this.ping);
    try {
      this.ws.close();
    } catch {}
  }
}
/** The PeerJS cloud broker. It only forwards genuine PeerJS messages, so the handshake is translated to and from that format. It has no way to say 'full' or 'version'; MQTT covers that. */
class PeerBox {
  constructor(url, topic, onMsg) {
    this.url = url;
    this.id = topic.replace(/\//g, '-');
    this.pre = this.id.slice(0, this.id.lastIndexOf('-') + 1);
    this.onMsg = onMsg;
    this.up = false;
    this.dead = false;
    this.tries = 0;
    this.tok = rid(10);
    this.open();
  }
  open() {
    if (this.dead) return;
    let w;
    try {
      w = this.ws = new WebSocket(`${this.url}?key=peerjs&id=${this.id}&token=${this.tok}&version=1.5.5`);
    } catch {
      return;
    }
    w.onmessage = e => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'OPEN') {
        this.up = true;
        this.tries = 0;
        this.hb = setInterval(() => w.readyState === 1 && w.send('{"type":"HEARTBEAT"}'), 5000);
        this.onUp?.();
      } else this.recv(m);
    };
    w.onclose = () => {
      this.up = false;
      clearInterval(this.hb);
      if (!this.dead) setTimeout(() => this.open(), Math.min(20000, 1500 * 2 ** this.tries++));
    };
    w.onerror = () => {};
  }
  recv(m) {
    const p = m.payload;
    if (!p || typeof m.src !== 'string' || !m.src.startsWith(this.pre)) return;
    const c = m.src.slice(this.pre.length + 1);
    if (m.type === 'OFFER' && p.sdp) this.onMsg({ t: 'offer', v: p.metadata?.v, c, d: p.sdp });
    else if (m.type === 'ANSWER' && p.sdp) this.onMsg({ t: 'answer', d: p.sdp });
    else if (m.type === 'CANDIDATE' && p.candidate) this.onMsg({ t: 'ice', c, d: p.candidate });
  }
  send(to, m) {
    if (!this.up || this.ws.readyState !== 1) return;
    const id = this.id.endsWith('-h') ? to : this.id.slice(this.pre.length),
      base = { type: 'data', connectionId: 'dc_' + id.slice(1).toLowerCase() };
    const out =
      m.t === 'offer'
        ? ['OFFER', { sdp: m.d, ...base, metadata: { v: m.v }, label: base.connectionId, reliable: false, serialization: 'binary' }]
        : m.t === 'answer'
          ? ['ANSWER', { sdp: m.d, ...base, browser: 'chrome' }]
          : m.t === 'ice'
            ? ['CANDIDATE', { candidate: m.d, ...base }]
            : null;
    if (out) this.ws.send(JSON.stringify({ type: out[0], dst: this.pre + to, payload: out[1] }));
  }
  close() {
    this.dead = true;
    clearInterval(this.hb);
    try {
      this.ws.close();
    } catch {}
  }
}
class Signal {
  constructor(k, me, onMsg) {
    this.k = k;
    this.base = 'impact/' + k.topic + '/';
    this.seen = new Set();
    this.ch = [];
    const got = async s => {
      let m;
      try {
        if (k.key) {
          const [iv, c] = s.split('.');
          m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, k.key, un64(c))));
        } else m = JSON.parse(s);
      } catch {
        return;
      }
      if (!m || this.seen.has(m.i)) return;
      this.seen.add(m.i);
      if (this.seen.size > 600) this.seen.delete(this.seen.values().next().value);
      onMsg(m);
    };
    this.ready = new Promise(r => {
      for (const [t, u] of brokers()) {
        const c = t === 'mqtt' ? new Mqtt(u, this.base + me, got) : new PeerBox(u, this.base + me, onMsg);
        c.onUp = () => {
          r();
          this.onUp?.();
        };
        this.ch.push(c);
      }
    });
  }
  get up() {
    return this.ch.filter(c => c.up).length;
  }
  async send(to, m) {
    for (const c of this.ch) if (c instanceof PeerBox) c.send(to, m);
    m.i = rid(10);
    let s = JSON.stringify(m);
    if (this.k.key) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      s = b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.k.key, enc.encode(s))));
    }
    for (const c of this.ch) if (c instanceof Mqtt) c.send(this.base + to, s);
  }
  close() {
    for (const c of this.ch) c.close();
  }
}
const gathered = (pc, ms) =>
  new Promise(r => {
    if (pc.iceGatheringState === 'complete') return r();
    const f = () => {
      if (pc.iceGatheringState === 'complete') r();
    };
    pc.addEventListener('icegatheringstatechange', f);
    setTimeout(r, ms);
  });
class Link {
  constructor(net, id) {
    this.net = net;
    this.id = id;
    this.open = false;
    this.pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' });
    this.r = this.pc.createDataChannel('r', { negotiated: true, id: 1 });
    this.u = this.pc.createDataChannel('u', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 });
    this.u.binaryType = 'arraybuffer';
    this.rtt = 0;
    this.r.onopen = this.u.onopen = () => {
      if (this.r.readyState === 'open' && this.u.readyState === 'open') this.opened();
    };
    this.r.onmessage = e => {
      // the first message can overtake the open event of the other channel, and its answer must not get lost
      this.opened();
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m && typeof m === 'object') this.net._msg(this, m);
    };
    this.u.onmessage = e => {
      this.seen = performance.now();
      if (e.data instanceof ArrayBuffer) this.net.onState?.(this.id, e.data);
    };
    this.r.onclose = () => this.end();
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState;
      clearTimeout(this.dt);
      if (s === 'failed') this.end();
      else if (s === 'disconnected') this.dt = setTimeout(() => this.end(), 5000);
    };
  }
  opened() {
    if (this.open || this.gone) return;
    this.open = true;
    clearTimeout(this.to);
    this.net._open();
  }
  end() {
    if (this.gone) return;
    this.gone = true;
    clearTimeout(this.to);
    clearTimeout(this.dt);
    try {
      this.pc.close();
    } catch {}
    this.net._gone(this);
  }
  send(m) {
    if (this.open && this.r.readyState === 'open') this.r.send(typeof m === 'string' ? m : JSON.stringify(m));
  }
  sendU(b) {
    if (this.open && this.u.readyState === 'open' && this.u.bufferedAmount < 20000) this.u.send(b);
  }
}
export class Net {
  constructor() {
    this.links = new Map();
    this.role = null;
  }
  /** opens a room, or carries on with an existing one: gen counts how often it has changed hands */
  async host(code = rid(6), gen = 1, nextId = 1) {
    this.role = 'host';
    this.code = code;
    this.links.clear();
    this.sig?.close();
    this.sig = null;
    this.gen = gen;
    this.nextId = nextId;
    const uid = (this.uid = rid(8)),
      k = await keys(code);
    if (this.uid !== uid || this.role !== 'host') return;
    const byC = new Map();
    this.byC = byC;
    const early = new Map();
    this.sig = new Signal(k, 'h', async m => {
      if (this.uid !== uid) return;
      if (m.t === 'host') return this.rival(m);
      if (typeof m.c !== 'string') return;
      const e = byC.get(m.c);
      if (m.t === 'ice') {
        // candidates may overtake the offer or arrive while it is being applied
        if (e?.pc.remoteDescription) e.pc.addIceCandidate(m.d).catch(() => {});
        else if (early.size < 32 || early.has(m.c)) early.set(m.c, [...(early.get(m.c) || []), m.d].slice(-24));
        return;
      }
      if (m.t !== 'offer') return;
      if (m.v !== VERSION) return this.sig.send('c' + m.c, { t: 'no', r: 'version' });
      if (e) {
        if (e.ans) this.sig.send('c' + m.c, { t: 'answer', d: e.ans });
        return;
      }
      if (this.count >= SEATS) return this.sig.send('c' + m.c, { t: 'no', r: 'full' });
      const l = new Link(this, this.freshId());
      byC.set(m.c, l);
      l.c = m.c;
      l.to = setTimeout(() => l.end(), 25000);
      this.links.set(l.id, l);
      try {
        l.pc.onicecandidate = ev => {
          if (ev.candidate && l.ans) this.sig.send('c' + m.c, { t: 'ice', d: ev.candidate.toJSON() });
        };
        await l.pc.setRemoteDescription(m.d);
        for (const c of early.get(m.c) || []) l.pc.addIceCandidate(c).catch(() => {});
        early.delete(m.c);
        await l.pc.setLocalDescription(await l.pc.createAnswer());
        await gathered(l.pc, 900);
        l.ans = l.pc.localDescription.toJSON();
        this.sig.send('c' + m.c, { t: 'answer', d: l.ans });
      } catch {
        l.end();
      }
    });
    this.sig.onUp = () => {
      this.claim();
      this.onSignal?.(this.sig.up);
    };
    return code;
  }
  /** people have the numbers 1 to 99, bots the ones above */
  freshId() {
    while (this.links.has(this.nextId) || this.taken?.(this.nextId)) this.nextId = (this.nextId % 99) + 1;
    const id = this.nextId;
    this.nextId = (id % 99) + 1;
    return id;
  }
  /** says who runs this room. Somebody whose connection was gone for a while may still believe to be the host */
  claim() {
    this.sig?.send('h', { t: 'host', g: this.gen, u: this.uid });
  }
  rival({ g, u }) {
    if (u === this.uid || !Number.isFinite(g) || typeof u !== 'string') return;
    if (g > this.gen || (g === this.gen && u > this.uid)) this.onDeposed?.();
    else this.claim();
  }
  /** a player who comes back sits down on the old seat; whoever still holds it is sent away */
  reseat(from, to) {
    const l = this.links.get(from),
      old = this.links.get(to);
    if (!l || from === to) return;
    this.links.delete(from);
    l.id = to;
    this.links.set(to, l);
    old?.send({ k: '_bye', r: 'seat' });
    if (old) setTimeout(() => old.end(), 200);
  }
  /** nobody else is connected: no room, or one that is still empty */
  get alone() {
    return this.role !== 'client' && ![...this.links.values()].some(l => l.open);
  }
  get count() {
    return 1 + this.links.size;
  }
  /** patience: how long to wait for an answer, tries: how many connections to attempt, every: pause between two knocks */
  async join(code, { patience = 15000, tries = 3, every = 2200 } = {}) {
    this.role = 'client';
    this.code = code;
    const k = await keys(code),
      tok = (this.jt = {});
    this.links.clear();
    const say = s => this.jt === tok && this.onStatus?.(s);
    for (let tr = 0; tr < tries; tr++) {
      const c = rid(12);
      let answered = false,
        no = null,
        opened;
      const l = new Link(this, 0);
      this.links.set(0, l);
      const done = new Promise(r => {
        opened = r;
      });
      l.onEnd = () => opened(false);
      this._onopen = () => opened(true);
      say(tr ? 'Trying again' : 'Looking for the room');
      const pend = [];
      this.sig?.close();
      const sig = (this.sig = new Signal(k, 'c' + c, async m => {
        if (m.t === 'no') {
          no = m.r;
          opened(false);
        } else if (m.t === 'answer' && !answered) {
          answered = true;
          say('Room found, connecting');
          try {
            await l.pc.setRemoteDescription(m.d);
            for (const p of pend) l.pc.addIceCandidate(p).catch(() => {});
          } catch {
            opened(false);
          }
        } else if (m.t === 'ice') {
          if (l.pc.remoteDescription) l.pc.addIceCandidate(m.d).catch(() => {});
          else pend.push(m.d);
        }
      }));
      let sentOffer = false;
      l.pc.onicecandidate = ev => {
        if (ev.candidate && sentOffer) sig.send('h', { t: 'ice', c, d: ev.candidate.toJSON() });
      };
      await l.pc.setLocalDescription(await l.pc.createOffer());
      await Promise.all([gathered(l.pc, 900), Promise.race([sig.ready, wait(8000)])]);
      if (this.jt !== tok) {
        sig.close();
        l.onEnd = null;
        l.end();
        throw new Error('abort');
      }
      if (!sig.up) {
        sig.close();
        l.onEnd = null;
        l.end();
        throw new Error('offline');
      }
      const offer = () => {
        if (!answered && this.jt === tok) sig.send('h', { t: 'offer', v: VERSION, c, d: l.pc.localDescription.toJSON() });
      };
      offer();
      sentOffer = true;
      sig.onUp = offer;
      const iv = setInterval(offer, every);
      const to = setTimeout(() => {
          if (!answered) opened(false);
        }, patience),
        to2 = setTimeout(() => opened(false), 25000),
        to3 = setTimeout(() => {
          if (!answered) say('Still looking. Is the room still open?');
        }, 5000);
      const ok = await done;
      clearInterval(iv);
      clearTimeout(to);
      clearTimeout(to2);
      clearTimeout(to3);
      sig.close();
      l.onEnd = null;
      if (this.jt !== tok) {
        l.end();
        throw new Error('abort');
      }
      if (ok) return;
      l.end();
      this.links.delete(0);
      if (no) throw new Error(no);
      if (!answered) throw new Error('notfound');
    }
    throw new Error('nat');
  }
  _open() {
    if (this.role === 'client') this._onopen?.();
  }
  _msg(l, m) {
    l.seen = performance.now();
    if (m.k === '_p') return l.send({ k: '_q', t: m.t });
    if (m.k === '_q') {
      l.rtt = l.rtt ? l.rtt * 0.7 + (performance.now() - m.t) * 0.3 : performance.now() - m.t;
      return;
    }
    if (m.k === '_bye') {
      l.bye = m;
      return l.end();
    }
    this.onMsg?.(l.id, m);
  }
  _gone(l) {
    const had = this.links.get(l.id) === l;
    if (had) this.links.delete(l.id);
    if (l.c) this.byC?.delete(l.c);
    if (l.onEnd) return l.onEnd();
    if (!had || !l.open) return;
    if (this.role === 'host' && !l.bye) this.claim();
    this.onLeave?.(l.id, l.bye);
  }
  send(id, m) {
    this.links.get(id)?.send(m);
  }
  all(m, except) {
    const s = JSON.stringify(m);
    for (const l of this.links.values()) if (l.id !== except && l.ready) l.send(s);
  }
  allU(b) {
    for (const l of this.links.values()) if (l.ready || this.role === 'client') l.sendU(b);
  }
  ready(id) {
    const l = this.links.get(id);
    if (l) l.ready = true;
  }
  ping() {
    const n = performance.now(),
      gap = n - (this.lastPing || n);
    this.lastPing = n;
    for (const l of [...this.links.values()]) {
      if (!l.open) continue;
      if (gap < 4000 && l.seen && n - l.seen > (this.role === 'host' ? 9000 : 8000)) {
        l.end();
        continue;
      }
      l.send({ k: '_p', t: n });
    }
  }
  rtt(id = 0) {
    return Math.round(this.links.get(id)?.rtt || 0);
  }
  /** moved: the room goes on without this machine */
  close(moved) {
    this.jt = null;
    const L = [...this.links.values()];
    this.links.clear();
    for (const l of L) {
      l.send({ k: '_bye', moved });
      setTimeout(() => l.end(), 250);
    }
    this.sig?.close();
    this.sig = null;
    this.role = null;
    this.uid = null;
    this.code = '';
  }
}
