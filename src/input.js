import { clamp } from './util.js';
/** Keyboard, mouse and gamepad folded into one per-frame state. */
export class Input {
  constructor(canvas, set) {
    this.set = set;
    this.k = new Set();
    this.edge = new Set();
    this.dx = this.dy = 0;
    this.mb = [0, 0, 0];
    this.wheel = 0;
    this.locked = false;
    this.typing = false;
    this.pad = null;
    this.padPrev = [];
    this.usingPad = false;
    this.canvas = canvas;
    addEventListener('keydown', e => {
      if (this.typing) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (this.locked && e.code !== 'F5' && e.code !== 'F11' && e.code !== 'F12' && e.code !== 'Escape') e.preventDefault();
      if (e.repeat) return;
      this.k.add(e.code);
      this.edge.add(e.code);
      this.usingPad = false;
      this.onKey?.(e);
    });
    addEventListener('keyup', e => this.k.delete(e.code));
    addEventListener('blur', () => {
      this.k.clear();
      this.mb = [0, 0, 0];
    });
    addEventListener('mousemove', e => {
      if (!this.locked) return;
      if (Math.abs(e.movementX) > 700 || Math.abs(e.movementY) > 700) return;
      this.dx += e.movementX;
      this.dy += e.movementY;
      this.usingPad = false;
    });
    addEventListener('mousedown', e => {
      if (!this.locked) return;
      e.preventDefault();
      this.mb[e.button] = 1;
      this.edge.add('M' + e.button);
    });
    addEventListener('mouseup', e => {
      this.mb[e.button] = 0;
      if (this.locked && e.button > 2) e.preventDefault();
    });
    addEventListener(
      'wheel',
      e => {
        if (this.locked) this.wheel += Math.sign(e.deltaY);
      },
      { passive: true }
    );
    addEventListener('contextmenu', e => {
      if (e.target.tagName !== 'INPUT') e.preventDefault();
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) {
        this.k.clear();
        this.mb = [0, 0, 0];
      }
      this.onLock?.(this.locked);
    });
  }
  async lock() {
    if (this.locked) return true;
    for (const o of [{ unadjustedMovement: true }, undefined]) {
      try {
        const r = this.canvas.requestPointerLock(o);
        if (r?.then) await r;
        return true;
      } catch (e) {
        if (e.name !== 'NotSupportedError') return false;
      }
    }
    return false;
  }
  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  poll() {
    const K = this.k,
      E = this.edge,
      d = (...c) => c.some(x => K.has(x)),
      e = (...c) => c.some(x => E.has(x)),
      o = {
        x: (d('KeyD', 'ArrowRight') ? 1 : 0) - (d('KeyA', 'ArrowLeft') ? 1 : 0),
        z: (d('KeyS', 'ArrowDown') ? 1 : 0) - (d('KeyW', 'ArrowUp') ? 1 : 0),
        jump: e('Space'),
        sprint: d('ShiftLeft', 'ShiftRight'),
        crouch: d('KeyC', 'ControlLeft'),
        crouchEdge: e('KeyC', 'ControlLeft'),
        fire: !!this.mb[0],
        fireEdge: e('M0'),
        ads: !!this.mb[2],
        adsEdge: e('M2'),
        reload: e('KeyR'),
        melee: e('KeyV', 'KeyE', 'M3', 'M4'),
        grenade: e('KeyQ', 'KeyG'),
        super: e('KeyF'),
        inspect: e('KeyX'),
        slot: e('Digit1') ? 0 : e('Digit2') ? 1 : e('Digit3') ? 2 : -1,
        vote: e('Digit1') ? 0 : e('Digit2') ? 1 : e('Digit3') ? 2 : -1,
        swap: this.wheel,
        score: d('Tab'),
        lx: this.dx,
        ly: this.dy,
        pad: false,
        px: 0,
        py: 0
      };
    this.dx = this.dy = 0;
    this.wheel = 0;
    E.clear();
    let g = null;
    try {
      for (const q of navigator.getGamepads?.() || [])
        if (q?.connected && q.mapping === 'standard') {
          g = q;
          break;
        }
    } catch {}
    if (g) {
      const P = this.padPrev,
        b = i => g.buttons[i]?.pressed || g.buttons[i]?.value > 0.3,
        be = i => b(i) && !P[i],
        dz = (x, y, z) => {
          const l = Math.hypot(x, y);
          if (l < z) return [0, 0];
          const k = Math.min(1, (l - z) / (1 - z - 0.04)) / l;
          return [x * k, y * k];
        };
      const [mx, my] = dz(g.axes[0], g.axes[1], 0.14),
        [rx, ry] = dz(g.axes[2], g.axes[3], 0.1);
      if (mx || my || rx || ry || g.buttons.some(x => x.pressed)) this.usingPad = true;
      if (this.usingPad) {
        o.pad = true;
        if (mx || my) {
          o.x = mx;
          o.z = my;
        }
        o.px = rx;
        o.py = ry;
        if (be(10)) this.ps = true;
        if (Math.hypot(mx, my) < 0.4 || my > -0.2) this.ps = false;
        o.sprint ||= !!this.ps;
        o.jump ||= be(0);
        o.crouch ||= b(1);
        o.crouchEdge ||= be(1);
        o.reload ||= be(2);
        if (be(3)) o.swap = 1;
        o.grenade ||= be(4);
        o.melee ||= be(5) || be(11);
        o.ads ||= b(6);
        o.adsEdge ||= be(6);
        o.fire ||= b(7);
        o.fireEdge ||= be(7);
        o.score ||= b(8);
        if (b(4) && b(5)) o.super = true;
        if (be(12)) o.inspect = true;
        if (be(9)) this.onPadStart?.();
        if (be(15)) o.slot = 2;
        [14, 12, 15].forEach((b, i) => be(b) && (o.vote = i));
      }
      this.padPrev = g.buttons.map((_, i) => b(i));
      this.pad = g;
    } else this.pad = null;
    return o;
  }
  /** the same state with everything released, for menus and chat; the scoreboard key stays */
  idle(o) {
    const n = { slot: -1, vote: -1, swap: 0, score: o.score, pad: o.pad };
    for (const k in o) if (!(k in n)) n[k] = typeof o[k] === 'number' ? 0 : false;
    return n;
  }
  rumble(s, w, ms) {
    if (this.usingPad && this.set.rumble !== false)
      this.pad?.vibrationActuator
        ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(s, 0, 1), weakMagnitude: clamp(w, 0, 1) })
        .catch?.(() => {});
  }
}
