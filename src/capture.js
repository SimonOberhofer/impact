// The mouse and the screen while playing: takes both, gives the mouse back, and keeps them in step.
//
// Browsers hand out both only right after a click or a key press, and full screen uses that click up. So the mouse always
// comes first; the other way round the match would start in full screen, but without the mouse. In full screen Esc is ours
// as well: it opens the pause menu, and only holding it down leaves full screen.

/** after somebody has freed the mouse with Esc, browsers refuse to take it again for this long (ms) */
const COOL = 1350,
  /** going to full screen may shake the mouse loose on some systems; within this time (ms) that is not a wish to pause */
  SETTLE = 900;
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Capture {
  /** onLost: the player has let go of the mouse, onFail: the browser does not hand it out without another click */
  constructor({ input, set, onLost, onFail }) {
    Object.assign(this, { input, set, onLost, onFail });
    this.wanted = false;
    this.freed = this.turned = -1e9;
    input.onLock = on => this.changed(on);
    document.addEventListener('fullscreenchange', () => {
      this.turned = performance.now();
      this.keepKeys();
    });
  }
  get full() {
    return !!document.fullscreenElement;
  }
  /** mouse first, then the screen; call it from a click or a key press */
  async take() {
    this.wanted = true;
    let ok = await this.input.lock();
    if (!ok && this.wanted && this.input.tooSoon) {
      await wait(COOL);
      ok = this.wanted && (await this.input.lock());
    }
    if (!this.wanted) return this.input.unlock();
    if (this.set.full) await this.enter();
    if (!ok && this.wanted) this.onFail();
  }
  /** gives the mouse back and stays in full screen */
  release() {
    this.wanted = false;
    this.input.unlock();
  }
  async enter() {
    if (this.full) return this.keepKeys();
    this.turned = performance.now();
    try {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    } catch {
      // refused, or too long since the last click: the game runs in the window
    }
  }
  leave() {
    if (this.full) document.exitFullscreen().catch(() => {});
  }
  /** in full screen even Ctrl+W can belong to the game */
  keepKeys() {
    if (this.full) navigator.keyboard?.lock?.(['Escape', ...this.input.keys.codes()]).catch(() => {});
  }
  changed(on) {
    if (on) return this.wanted || this.input.unlock(); // came too late, a menu is open again
    if (!this.wanted) return;
    if (performance.now() - this.turned < SETTLE) return this.again();
    this.wanted = false;
    this.freed = performance.now();
    this.onLost();
  }
  async again() {
    await wait(120);
    if (this.wanted && !this.input.locked && !(await this.input.lock()) && this.wanted) this.onFail();
  }
}
