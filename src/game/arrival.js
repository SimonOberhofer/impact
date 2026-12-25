// The way into a match. Everybody gets the map, the people and the first pictures ready behind a cover (src/ui/veil.js) and says so, and only then
// the host starts: nobody stands on the map while somebody else still builds it. What the host tells meanwhile waits in line.
import { dirFrom } from '../util.js';

/** milliseconds until the cover is closed, how long the host waits for somebody slow, and the most the first pictures get to settle */
const CLOSE = 220,
  PATIENCE = 25000,
  SETTLE = 1500,
  /** the picture counts as calm after so many in a row that took no longer than this (ms) */
  CALM = 4,
  QUICK = 40,
  /** share of the bar for the map; the people and the first pictures get the rest */
  MAP = 0.8;

export const Arrival = {
  /** host: on to the next match. Without patience, as in tests that hold the clock, all of it happens at once */
  goOn() {
    if (this.loading) return;
    if (!this.patient) return this.start();
    this.decide();
    this.awaited = new Set(this.roster.filter(p => !p.bot).map(p => p.id));
    this.emit({ k: 'load', cfg: this.cfg });
  },
  /** while people look at the result, the map after it is worked out already */
  ahead(map) {
    if (this.phase === 'end' && this.patient && map) this.setMap(map, true, true);
  },
  /** begins to get ready for a match with these rules */
  expect(cfg) {
    const now = performance.now(),
      l = (this.loading = { map: cfg.map, mode: cfg.mode, at: 0, since: now, till: now + PATIENCE, done: false });
    l.job = this.readying(l);
    this.ui.onLoad(l);
  },
  /** the cover may go */
  arrived() {
    if (!this.loading) return;
    this.loading = null;
    this.decided = false;
    this.ui.onLoad(null);
  },
  /** a bit of it in every step */
  stepLoad() {
    const l = this.loading;
    try {
      if (!l.done) l.job.next();
    } catch (e) {
      console.error(e);
      this.late = null;
      return this.ui.onStuck();
    }
    if (!l.done) return;
    if (this.late) this.catchUp();
    else if (!l.said) {
      l.said = true;
      this.req({ k: 'ready' });
    }
    if (this.loading === l && this.isHost && (!this.awaited.size || performance.now() > l.till)) this.start();
  },
  *readying(l) {
    while (performance.now() < l.since + CLOSE) yield;
    this.replay.reset(); // nobody sees the end of the match before any more
    this.winners.clear();
    do {
      this.setMap(l.map, true); // again and again: the lobby may have asked for another one meanwhile
      l.at = MAP * (this.coming?.at ?? 1);
      if (this.coming) yield;
    } while (this.coming);
    for (const p of this.roster) {
      if (p.id === this.myId) this.vm.model(p.pri);
      else {
        const av = this.avatar(p);
        av.setGun(p.pri);
        av.g.visible = false;
      }
      yield;
    }
    l.at = 0.88;
    yield* this.local.hud.plans();
    l.at = 0.94;
    if (!document.hidden) yield* this.firstPictures();
    l.at = 1;
    l.done = true;
  },
  /** draws all of the map once, and then from a place where somebody starts until it goes smoothly */
  *firstPictures() {
    const { R, world, nav } = this,
      cam = R.camera,
      s = world.map.spawns[0],
      all = [];
    R.vmVisible = false;
    cam.position.copy(s.p);
    cam.position.y += 1.64;
    cam.lookAt(dirFrom(nav.outlook(s), 0).add(cam.position));
    cam.updateMatrixWorld();
    world.group.traverse(o => o.frustumCulled && all.push(o));
    for (const o of all) o.frustumCulled = false;
    R.render(0.001);
    for (const o of all) o.frustumCulled = true;
    const end = performance.now() + SETTLE;
    for (let calm = 0, last = performance.now(); calm < CALM && last < end && !document.hidden;) {
      yield;
      R.render(0.001);
      const now = performance.now();
      calm = now - last < QUICK ? calm + 1 : 0;
      last = now;
    }
  },
  /**
   * Guests: an event that needs a map which is not there yet. It and everything after it waits. The whole state of the room (`init`) makes
   * whatever was in line before it pointless. Returns whether the event has been taken care of.
   */
  queue(e) {
    if (this.isHost || !this.patient) return false;
    if (e.k === 'keep') return false; // for whoever has to take over, see handover.js
    const away = (e.k === 'start' || (e.k === 'init' && e.ph !== 'lobby')) && e.cfg.map !== this.world.id;
    if (this.late && e.k !== 'init') return !!this.late.push(e);
    this.late = away ? [e] : null;
    if (away && this.loading?.map !== e.cfg.map) this.expect(e.cfg);
    return away;
  },
  catchUp() {
    const L = this.late;
    this.late = null;
    while (L.length && !this.late) this.on(L.shift());
    this.late?.push(...L);
  },
  /** this machine has to go on by itself: no time to get ready */
  hurry() {
    if (this.late && this.loading) {
      this.setMap(this.loading.map);
      this.catchUp();
    }
    this.late = null;
    this.awaited.clear();
    this.arrived();
  }
};
