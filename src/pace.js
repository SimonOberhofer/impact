// The pace of the picture: how fast the monitor is, which of its refreshes get a new picture, and the counter in the corner.
// A limit leaves out whole refreshes (every second, every third). Any other number would show some pictures longer than others,
// which looks like stutter: 60 on a monitor with 144, for example.
const USUAL = [60, 75, 90, 100, 120, 144, 165, 170, 180, 200, 240, 280, 300, 360, 480, 500],
  NAMES = ['Monitor', 'Half', 'Third', 'Quarter'],
  /** nobody gets fewer pictures per second than this from the limit alone */
  LEAST = 29;

export class Pace {
  constructor(set) {
    this.set = set;
    this.rate = 0; // refreshes per second of the monitor, 0 until measured
    this.fps = 0; // pictures per second
    this.n = this.ticks = this.pics = 0;
    this.begun = this.shown = undefined;
  }
  /** one picture for so many refreshes; a limit chosen on a faster monitor is eased on a slower one */
  get every() {
    let n = this.set.pace;
    while (n > 1 && this.rate && this.rate / n < LEAST) n--;
    return n;
  }
  /** below this the machine cannot keep up, as opposed to being held back by the limit */
  get slow() {
    return this.every === 1 ? 48 : Math.min(48, (0.8 * (this.rate || 60)) / this.every);
  }
  /** called on every refresh; true when it gets a new picture */
  tick(now) {
    this.begun ??= this.shown ??= now;
    if (now - this.begun >= 500) {
      // the best half second counts, because a busy machine misses refreshes
      const r = (this.ticks * 1000) / (now - this.begun);
      const near = USUAL.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
      // no monitor is slower than 50: until the machine has shown more, the rate stays unknown
      if (r > 48) this.rate = Math.max(this.rate, Math.abs(r / near - 1) < 0.04 ? near : Math.round(r));
      this.begun = now;
      this.ticks = 0;
    }
    this.ticks++;
    if (++this.n < this.every) return false;
    this.n = 0;
    if (now - this.shown >= 500) {
      this.fps = Math.round((this.pics * 1000) / (now - this.shown));
      this.shown = now;
      this.pics = 0;
    }
    this.pics++;
    return true;
  }
  /** what the settings offer: [refreshes per picture, text] */
  choices() {
    const r = this.rate;
    return NAMES.map((name, i) => [i + 1, r ? `${name}, ${Math.round(r / (i + 1))} FPS` : name]).filter(([n]) => n === 1 || !r || r / n >= LEAST);
  }
}
