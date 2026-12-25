import { clamp } from './util.js';
import { CASTS, Keys, SLOTS, VOTES, VOTE_PAD } from './keys.js';
/** Keyboard, mouse and gamepad folded into one per-frame state. */
export class Input {
  constructor(canvas, set) {
    this.set = set;
    this.keys = new Keys(set);
    this.k = new Set();
    this.edge = new Set();
    this.dx = this.dy = 0;
    this.mb = [0, 0, 0];
    this.locked = false;
    this.typing = false;
    this.pad = null;
    this.padPrev = [];
    this.padHit = null; // buttons of the controller that went down in this frame
    this.usingPad = false;
    this.canvas = canvas;
    addEventListener('keydown', e => {
      if (this.typing) return;
      if (/^(INPUT|SELECT)$/.test(e.target.tagName) && e.code !== 'Escape') return;
      if (this.locked && e.code !== 'F5' && e.code !== 'F11' && e.code !== 'F12' && e.code !== 'Escape') e.preventDefault();
      if (e.repeat) return;
      this.k.add(e.code);
      this.edge.add(e.code);
      this.usingPad = false;
      this.onKey?.(e);
    });
    addEventListener('keyup', e => {
      this.k.delete(e.code);
      if (this.locked && e.key === 'Alt') e.preventDefault(); // or the menu bar of the browser opens
    });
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
        if (this.locked || e.ctrlKey) e.preventDefault(); // or crouching with Ctrl zooms the page
        const d = e.deltaY || (e.shiftKey && e.deltaX); // with Shift the browser scrolls sideways
        if (this.locked && d) this.edge.add(d > 0 ? 'WD' : 'WU');
      },
      { passive: false }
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
  /** true once the mouse is captured, false if the browser refuses; `tooSoon` then says that it only wants a moment */
  async lock() {
    this.tooSoon = false;
    if (this.locked) return true;
    for (const o of [{ unadjustedMovement: true }, undefined]) {
      try {
        const r = this.canvas.requestPointerLock(o);
        if (r?.then) await r;
        return true;
      } catch (e) {
        this.tooSoon = e.name === 'SecurityError';
        if (e.name !== 'NotSupportedError') return false;
      }
    }
    return false;
  }
  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  /** a key of this action is down; the wheel counts for one frame */
  held(action) {
    const [a, b] = this.keys.map[action];
    return this.down(a) || this.down(b);
  }
  down(c) {
    if (!c) return false;
    if (c === 'WU' || c === 'WD') return this.edge.has(c);
    return /^M\d$/.test(c) ? !!this.mb[c[1]] : this.k.has(c);
  }
  /** a key of this action went down since the last frame */
  hit(action) {
    const [a, b] = this.keys.map[action];
    return this.edge.has(a) || this.edge.has(b);
  }
  /** the key of an action as a small plate, for the device in use; empty when there is none */
  hint(action, short) {
    return this.keys.kbd(this.keys.of(action, this.usingPad), short);
  }
  /** the same as plain text */
  press(action) {
    const c = this.keys.of(action, this.usingPad);
    return c ? 'Press ' + this.keys.name(c) : 'No key set';
  }
  voteHint(i) {
    return this.usingPad ? this.keys.kbd(VOTE_PAD[i]) : this.hint(VOTES[i]);
  }
  poll() {
    const d = a => this.held(a),
      e = a => this.hit(a),
      o = {
        x: d('right') - d('left'),
        z: d('back') - d('forward'),
        jump: e('jump'),
        sprint: d('sprint'),
        crouch: d('crouch'),
        crouchEdge: e('crouch'),
        fire: d('fire'),
        fireEdge: e('fire'),
        ads: d('ads'),
        adsEdge: e('ads'),
        reload: e('reload'),
        melee: e('melee'),
        grenade: d('grenade'),
        grenadeEdge: e('grenade'),
        tactical: d('tactical'),
        tacticalEdge: e('tactical'),
        use: d('use'),
        useEdge: e('use'),
        ping: e('ping'),
        super: false, // these two only for the controller
        streak: false,
        cast: CASTS.findIndex(e),
        casting: CASTS.some(d), // one of them is still down
        inspect: e('inspect'),
        chat: e('chat'),
        loadout: e('loadout'),
        slot: SLOTS.findIndex(e),
        vote: VOTES.findIndex(e),
        swap: e('next') - e('prev'),
        score: d('score'),
        lx: this.dx,
        ly: this.dy,
        pad: false,
        px: 0,
        py: 0
      };
    this.dx = this.dy = 0;
    this.edge.clear();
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
        all = (c, f) => !!c && c.split('+').every(q => f(+q.slice(1))),
        down = a => all(this.keys.map[a][2], b),
        hit = a => down(a) && !all(this.keys.map[a][2], i => P[i]),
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
        if (hit('sprint')) this.ps = true;
        if (Math.hypot(mx, my) < 0.4 || my > -0.2) this.ps = false;
        o.sprint ||= !!this.ps;
        for (const a of ['jump', 'reload', 'melee', 'inspect', 'loadout', 'streak', 'ping']) o[a] ||= hit(a);
        for (const a of ['crouch', 'ads', 'fire', 'grenade', 'tactical', 'use']) {
          o[a] ||= down(a);
          o[a + 'Edge'] ||= hit(a);
        }
        for (const a of ['score', 'super']) o[a] ||= down(a);
        o.casting ||= o.super || CASTS.some(down);
        if (hit('next')) o.swap = 1;
        if (hit('prev')) o.swap = -1;
        SLOTS.forEach((a, i) => hit(a) && (o.slot = i));
        CASTS.forEach((a, i) => hit(a) && (o.cast = i));
        VOTE_PAD.forEach((c, i) => all(c, b) && !all(c, j => P[j]) && (o.vote = i));
        if (b(9) && !P[9]) this.onPadStart?.();
      }
      const now = g.buttons.map((_, i) => b(i));
      this.padHit = now.map((on, i) => on && !P[i]); // for the menus, whatever the buttons do in the match
      this.padPrev = now;
      this.pad = g;
    } else this.pad = this.padHit = null;
    return o;
  }
  /** the same state with everything released, for menus and chat; the scoreboard key stays */
  idle(o) {
    const n = { slot: -1, cast: -1, vote: -1, swap: 0, score: o.score, pad: o.pad };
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
