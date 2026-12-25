// Dead, or watching a replay: the picture gets black bars at the top and bottom. They fall shut like an eyelid for every cut
// between the match, the killcam and the next life, so the view never jumps. Drawn on the HUD canvas, texts sit in the bars.
import { clamp, damp, lerp, smooth } from '../util.js';

/** height of the open bars, in parts of the screen */
export const TOP = 0.095;
export const BOTTOM = 0.18;
/** seconds the lid takes to fall shut and to open */
export const CLOSE = 0.24;
const OPEN = 0.45,
  QUICK = 0.3; // back in the match

export class Frame {
  bars = 0;
  lid = 0;
  film = 0; // how much of the colour is gone, for the last pass of the renderer
  /** a cut happens now: whatever comes next opens up from black */
  cut() {
    this.lid = 1;
    this.fresh = true;
  }
  reset() {
    this.bars = this.lid = this.film = 0;
  }
  /** on: bars wanted, shut: a cut is about to happen, film: 0 colour, 1 grey */
  update(dt, on, shut, film) {
    this.bars = clamp(this.bars + (on ? dt / 0.45 : -dt / QUICK), 0, 1);
    this.lid = clamp(this.lid + (shut ? dt / CLOSE : this.fresh ? 0 : -dt / (on ? OPEN : QUICK)), 0, 1);
    this.film = this.fresh ? film : damp(this.film, film, 5, dt);
    this.fresh = false; // black for one whole picture
  }
  draw(x, { W, H }) {
    const b = smooth(this.bars),
      k = smooth(this.lid);
    if (b + k <= 0) return;
    const s = W * 0.008, // both edges lean by the same amount and meet without a gap
      y0 = lerp(H * TOP * b, H / 2 + 1, k),
      y1 = lerp(H * (1 - BOTTOM * b), H / 2 - 1, k),
      lean = s * Math.max(b, k);
    x.globalAlpha = 1;
    x.fillStyle = '#0b0b0c';
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(W, 0);
    x.lineTo(W, y0 - lean);
    x.lineTo(0, y0 + lean);
    x.fill();
    x.beginPath();
    x.moveTo(0, H);
    x.lineTo(W, H);
    x.lineTo(W, y1 - lean);
    x.lineTo(0, y1 + lean);
    x.fill();
  }
}
