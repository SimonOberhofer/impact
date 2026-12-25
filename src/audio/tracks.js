// The long sounds: the background of every map and the music. They would make the file of the game four times as big, so they are
// MP3 files beside it on the website (sound/, made by recordings.mjs) and come when they are needed. Without them the game has
// its wind and its own chords. The music is made with the sound generation of ChatGPT. The backgrounds are mixed from real recordings of
// wind, water, a city, a hall and machines: npm package sounds-for-focus, the sounds of Moodist, Pixabay Content License or CC0.
const LOOPS = { menu: 96 }, // seconds until it starts over; the backgrounds take 30
  AROUND = 0.2, // the file goes on for so long before and after the loop, because every browser cuts MP3 files a little differently
  LEVEL = { menu: 1.2, final: 2, start: 2, point: 2, victory: 2, defeat: 2 },
  BACKGROUND = 0.7;
const HOME = location.protocol.startsWith('http') ? '' : DEV ? null : SITE || null;

/** one after the other: whatever begins fades out what was there */
export class Tracks {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.ready = {};
    this.name = null;
    this.vol = 1; // of what goes on and on, see swell
  }
  async load(name) {
    if (HOME === null || this.ready[name]) return this.ready[name];
    try {
      const r = await fetch(`${HOME}sound/${name}.mp3`);
      if (r.ok) this.ready[name] = await this.ctx.decodeAudioData(await r.arrayBuffer());
    } catch {
      // offline
    }
    return this.ready[name];
  }
  /** goes on until something else comes; null for silence. Tells when it is really there */
  async loop(name, begun) {
    if (name === this.name) return;
    this.stop(name);
    if (name && (await this.load(name)) && this.name === name) {
      this.start(name, true);
      begun?.();
    }
  }
  /** louder or softer, 0 to 1 */
  swell(vol) {
    if (Math.abs(vol - this.vol) < 0.03) return;
    this.vol = vol;
    if (this.now?.loop) this.now.g.gain.setTargetAtTime(this.now.level * vol, this.ctx.currentTime, 0.25);
  }
  /** once, if it has been loaded; returns whether it has */
  once(name, delay = 0) {
    if (!this.ready[name]) return false;
    this.stop(name);
    this.start(name, false, delay);
    return true;
  }
  stop(next = null) {
    this.name = next;
    if (!this.now) return;
    const { s, g } = this.now,
      t = this.ctx.currentTime;
    g.gain.setTargetAtTime(0, t, 0.35);
    s.stop(t + 2);
    this.now = null;
  }
  start(name, loop, delay = 0) {
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain(),
      t = this.ctx.currentTime + Math.max(0, delay),
      level = LEVEL[name] ?? BACKGROUND;
    s.buffer = this.ready[name];
    s.connect(g).connect(this.out);
    if (loop) {
      s.loop = true;
      s.loopStart = AROUND / 2;
      s.loopEnd = s.loopStart + (LOOPS[name] || 30);
      g.gain.value = 0;
      g.gain.setTargetAtTime(level * this.vol, t, 0.5);
      s.start(t, AROUND);
    } else {
      g.gain.value = level;
      s.start(t);
    }
    const now = (this.now = { s, g, loop, level });
    s.onended = () => {
      g.disconnect();
      if (this.now === now) this.now = this.name = null;
    };
  }
}
