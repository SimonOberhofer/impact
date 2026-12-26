// The pace of the picture: how fast the monitor is, which of its refreshes get a new picture, and the counter in the corner.
// A limit leaves out whole refreshes (every second, every third). Any other number would show some pictures longer than others,
// which looks like stutter: 60 on a monitor with 144, for example.
/** refresh rates that monitors have */
const USUAL = [60, 72, 75, 85, 90, 100, 120, 144, 155, 160, 165, 170, 175, 180, 200, 240, 280, 300, 360, 390, 480, 500, 540],
  NAMES = ['Full', '1/2', '1/3', '1/4'],
  NOTES = ['As fast as the monitor', 'Every second picture', 'Every third picture', 'Every fourth picture'],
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
      // anything between the usual rates is a machine that did not keep up, and says nothing about the monitor
      if (Math.abs(r / near - 1) < 0.04) this.rate = Math.max(this.rate, near);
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
  /** what the settings offer: [refreshes per picture, pictures per second, what that means] */
  choices() {
    const r = this.rate;
    return NAMES.map((name, i) => [i + 1, r ? Math.round(r / (i + 1)) : name, `title="${NOTES[i]}"`]).filter(
      ([n]) => n === 1 || !r || r / n >= LEAST
    );
  }
}

/** milliseconds of one length each, the last box is for everything longer */
const BOXES = 400;
/** the length that this share of them stays below */
function within(boxes, share) {
  const all = boxes.reduce((a, b) => a + b, 0);
  let i = 0;
  for (let n = boxes[0]; n < all * share && i < BOXES - 1; n += boxes[++i]);
  return i;
}
/**
 * How the last match ran on this machine, for the bug report: how long pictures stayed, and how much of that the processor worked on them.
 * If that is little and the pictures come slowly all the same, it is the graphics card.
 */
export class Tally {
  constructor() {
    this.stay = new Uint32Array(BOXES);
    this.work = new Uint32Array(BOXES);
    this.clear();
  }
  clear() {
    this.stay.fill(0);
    this.work.fill(0);
    this.time = this.hitches = this.longest = 0;
  }
  /** milliseconds since the picture before, and spent on this one */
  add(stay, work) {
    this.stay[Math.min(BOXES - 1, Math.round(stay))]++;
    this.work[Math.min(BOXES - 1, Math.round(work))]++;
    this.time += stay;
    this.longest = Math.max(this.longest, stay);
    if (stay > 100) this.hitches++;
  }
  /** in words, or nothing if there is too little to tell */
  get text() {
    if (this.time < 5000) return '';
    const { stay, work } = this,
      of = b => `${within(b, 0.5)} ms, 1 in 20 over ${within(b, 0.95)}, 1 in 100 over ${within(b, 0.99)}`,
      n = stay.reduce((a, b) => a + b, 0);
    return `${Math.round((n * 1000) / this.time)} FPS for ${Math.round(this.time / 1000)} s. A picture stays ${of(stay)}. Processor ${of(work)}. ${this.hitches} over 100 ms, the longest ${Math.round(this.longest)}`;
  }
}
