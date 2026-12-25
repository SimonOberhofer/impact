// How much of the chosen graphics this machine can take. When the pictures come too slowly the resolution goes down in small steps, and only when that
// is used up the quality. What was found is remembered, so that the next match does not begin with stutter again. The setting itself is
// never touched, and choosing it once more starts from the top.
const KEY = 'impact-effort',
  FINER = { high: 'medium', medium: 'low' },
  /** the lowest resolution, as a share of the whole; the smallest and the largest step down, and the step back up */
  LEAST = 0.65,
  STEP = [0.94, 0.8],
  BACK = 1.07,
  /** seconds: one look at the pace, how long it has to be fine before a step back up, and how soon after that it may turn out to be too much */
  SPAN = 1.5,
  FINE = 20,
  TRIAL = 12,
  /** a single picture that took longer than this (seconds) is a hitch and says nothing about the graphics */
  HITCH = 0.2;

export class Effort {
  /** note() is told when the quality had to go down */
  constructor({ R, set, pace, note }) {
    Object.assign(this, { R, set, pace, note });
    this.trial = 0; // seconds in which a step up may still prove too much
    this.roof = 1; // no use trying a higher resolution than this one
    this.clear();
    let was;
    try {
      was = JSON.parse(localStorage.getItem(KEY));
    } catch {
      // nothing that could be read
    }
    if (was?.set !== set.quality || !(was.scale >= LEAST && was.scale <= 1)) return;
    if (was.quality !== R.quality && ['medium', 'low'].includes(was.quality)) R.setQuality(was.quality);
    this.scale(was.scale);
  }
  clear() {
    this.time = this.n = this.slow = this.fine = 0;
  }
  scale(v) {
    this.R.scale = v;
    this.R.resize();
  }
  /** the player has chosen a quality */
  chosen() {
    this.roof = 1;
    this.trial = 0;
    this.clear();
    this.R.setQuality(this.set.quality);
    this.scale(1);
    this.keep();
  }
  keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ set: this.set.quality, quality: this.R.quality, scale: +this.R.scale.toFixed(3) }));
    } catch {
      // then it is found out again next time
    }
  }
  /** called with every picture of a match */
  tick(dt) {
    const alone = dt > HITCH && !this.hitch;
    this.hitch = dt > HITCH;
    if (alone) return;
    this.time += dt;
    this.n++;
    this.trial = Math.max(0, this.trial - dt);
    if (this.time < SPAN) return;
    const fps = this.n / this.time,
      least = this.pace.slow;
    this.fine = fps > least * 1.15 ? this.fine + this.time : 0;
    this.time = this.n = 0;
    if (fps >= least) this.slow = 0;
    else if (++this.slow >= 2) this.down(fps / least);
    else return;
    if (this.fine >= FINE && this.R.scale * BACK <= this.roof) {
      this.clear();
      this.trial = TRIAL;
      this.scale(this.R.scale * BACK);
      this.keep();
    }
  }
  /** share: how much of the pace it should have there is */
  down(share) {
    const { R } = this;
    this.clear();
    if (this.trial) this.roof = R.scale * 0.99; // it was fine before the step back up
    this.trial = 0;
    if (R.scale > LEAST + 0.01) this.scale(Math.max(LEAST, R.scale * Math.min(STEP[0], Math.max(STEP[1], Math.sqrt(share)))));
    else if (FINER[R.quality]) {
      R.setQuality(FINER[R.quality]);
      this.roof = 1;
      this.scale(1);
      this.note('Graphics lowered to keep it smooth');
    }
    this.keep();
  }
}
