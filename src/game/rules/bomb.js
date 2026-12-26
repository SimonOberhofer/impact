// Search and Destroy: rounds without coming back. One team has to blow up one of two places, the other one stops it. After every round the
// teams change sides. Everybody of the attackers can plant, everybody of the defenders can defuse.
import { V, pick } from '../../util.js';
import { BLAST } from '../../weapons/data.js';
import { prop } from '../../weapons/props.js';
import { LETTERS, within } from '../zones.js';
import { SEATS, r3 } from '../player.js';

/** seconds: to plant, to defuse, until it goes off, between two rounds; metres from the bomb in which it can be defused */
const PLANT = 3.5,
  DEFUSE = 5,
  BURNS = 35,
  BREAK = 4.5,
  REACH = 1.9;
/** what is heard while hands are at it: [when, 0 to 1, sound, volume] */
const HANDS = {
  go: [
    [0, 'all.caseopen', 0.8],
    [0.24, 'key', 0.8],
    [0.33, 'key', 0.8],
    [0.4, 'key', 0.8],
    [0.5, 'key', 0.8],
    [0.66, 'm79.cylopen', 0.8], // a catch
    [0.84, 'armed', 0.7]
  ],
  set: [
    [0, 'all.caseopen', 0.7],
    [0.14, 'screw', 0.8],
    [0.26, 'screw', 0.8],
    [0.38, 'screw', 0.8],
    [0.5, 'cloth', 0.8],
    [0.62, 'snip', 0.9],
    [0.78, 'snip', 0.9],
    [0.88, 'disarmed', 0.7]
  ]
};
/** what a round won is called for the winners, by how it was won */
const HOW = { bomb: 'The bomb went off', defused: 'Bomb defused', time: 'The time is up', out: 'Everybody is down' };

/** the two ends of the map: the marked places farthest from each other */
function ends(G) {
  if (G.world.id === ends.id) return ends.of;
  const S = G.world.map.spawns.map(s => s.p);
  let best = [S[0], S[0]],
    far = -1;
  for (const a of S)
    for (const b of S)
      if (a.distanceTo(b) > far) {
        far = a.distanceTo(b);
        best = [a, b];
      }
  ends.id = G.world.id;
  ends.posts = [];
  return (ends.of = best);
}
/** the places on end i, side by side and the best first, as { p }. They stay the same all match, and so does what is worked out about them */
function posts(G, i) {
  const home = ends(G)[i];
  if (ends.posts[i]) return ends.posts[i];
  const off = at => at.distanceTo(home) + 3 * Math.abs(at.y - home.y),
    L = [];
  for (const { p } of G.nav.good.map(n => ({ p: V(n.x, n.y + 0.05, n.z) })).sort((a, b) => off(a.p) - off(b.p))) {
    if (L.length === SEATS) break;
    if (!L.some(q => q.p.distanceTo(p) < 1.6) && !G.world.col.depth(p)) L.push({ p });
  }
  return (ends.posts[i] = L);
}
/** the attackers start at one end; the two zones farther from there are the places for the bomb */
const sites = (G, atk) => {
  const home = ends(G)[atk];
  return [...G.world.map.zones].sort((a, b) => b.distanceTo(home) - a.distanceTo(home)).slice(0, 2);
};
/** what those who attack and those who defend read, and their sign */
const TASKS = [
  ['Attack', 'Plant the bomb at A or B', 'bomb'],
  ['Defend', 'Keep them away from A and B', 'shield']
];
const alive = (G, t) => G.roster.filter(p => p.alive && p.team === t);

export const BOMB = {
  /** ms: n the round, atk the attackers, ph 'go', 'set' (it ticks) or 'over'; at: where the bomb is, i: at which place, by: whose
   *  it is; who: is busy with it, won: [team, how] */
  begin() {
    this.rule.round.call(this, 0);
  },
  round(n) {
    this.left = this.mode.time;
    this.roundT = 0;
    this.plan = pick([0, 1]); // where the bots attack this time
    this.say({ n, atk: n % 2, ph: 'go', at: null, i: -1, by: -1, who: -1, won: null });
    // sweep() has taken away what lay there
    this.ammoAt = this.world.map.ammo.map(() => 4);
    this.heavyAt = this.matchT + 30;
    // the first time one after the other: where to look from there is some work
    this.roster.forEach((p, i) => {
      p.respawnAt = n ? 0 : this.time + 0.1 + 0.05 * i;
      if (n) this.spawn(p);
    });
    this.countdown(3);
  },
  resume() {
    this.roundT = 2;
    this.plan = pick([0, 1]);
    this.nextRound = this.time + BREAK;
    this.deedT = 0;
  },
  lives() {
    return this.ms?.ph === 'go' && this.roundT < 1;
  },
  /** on the own end of the map, everybody on a place of their own */
  place(p) {
    const L = posts(this, p.team === this.ms.atk ? this.ms.atk : 1 - this.ms.atk),
      taken = this.roster.filter(q => q !== p && q.alive).map(q => q.s.p),
      s = L.find(s => !taken.some(q => q.distanceTo(s.p) < 1.6)) || L[0];
    s.look ??= this.nav.outlook(s);
    return s;
  },
  spots() {
    const atk = this.ms?.atk ?? 0;
    return sites(this, atk).map((p, i) => ({ p, l: LETTERS[i], o: 1 - atk, c: atk ? -1 : 1 }));
  },
  changed(old) {
    const { ms } = this,
      mine = this.me?.team === ms.atk;
    if (!old || old.n !== ms.n) {
      // everything of the last round is gone
      if (old) this.rule.sweep.call(this);
      this.setZones();
      const [title, sub, sign] = TASKS[+!mine];
      // whoever comes in the middle of a round, or gets a new host there, may be in a fight: only a line then
      if (this.left < this.mode.time - 1) this.ui.news(title, sub);
      else this.ui.begins(title, `${ms.n ? `Round ${ms.n + 1}` : this.mode.name}. ${sub}`, sign);
    }
    if (ms.ph === 'set' && old && old.ph !== 'set')
      this.ui.news('Bomb planted', mine ? `Guard it at ${LETTERS[ms.i]}` : `Defuse it at ${LETTERS[ms.i]}`);
    if (ms.won && old && !old.won) this.ui.round(ms.won[0], HOW[ms.won[1]]);
    if (old?.who !== ms.who) {
      this.deedAt = this.time;
      this.deedN = 0;
    }
    this.rule.model.call(this);
  },
  sweep() {
    for (const q of [...this.projs]) this.rmProj(q);
    for (const k of this.picks.values()) this.world.scene.remove(k.m);
    this.picks.clear();
    this.strikes = [];
    this.clearAreas();
    this.clearGadgets();
  },
  /** the bomb lies there as long as it ticks, or once it is defused until the round is over */
  model() {
    const { ms } = this,
      there = ms?.at && !(ms.ph === 'over' && ms.won[1] === 'bomb');
    if (this.bomb && !there) this.rule.clear.call(this);
    if (!there || this.bomb) return;
    this.bomb = prop('bomb', this.me?.team !== ms.atk);
    this.bomb.position.set(...ms.at);
    this.world.scene.add(this.bomb);
  },
  clear() {
    if (this.bomb) this.world.scene.remove(this.bomb);
    this.bomb = null;
  },
  step(dt) {
    const { ms } = this;
    this.rule.hands.call(this);
    if (ms?.ph !== 'set') return;
    // the beeps come faster and faster
    this.beepT = (this.beepT || 0) - dt;
    if (this.beepT > 0) return;
    const k = Math.min(1, this.left / BURNS);
    this.beepT = 0.12 + 0.9 * k;
    const p = V(...ms.at);
    this.sound.play('tick', { pos: p, vol: 1, vary: 0, ref: 7 });
    this.fx.ball(p.add(V(0, 0.28, 0)), 0.16, [7, 0.6, 0.4], 0.12);
  },
  /** what whoever is busy with the bomb does, to be heard by everybody around */
  hands() {
    const { ms } = this,
      p = this.players.get(ms?.who),
      next = p && HANDS[ms.ph]?.[this.deedN];
    if (!next || (this.time - this.deedAt) / (ms.ph === 'go' ? PLANT : DEFUSE) < next[0]) return;
    this.deedN++;
    this.sound.play(next[1], { pos: p.s.p, vol: next[2], quiet: 25, ref: 4, wet: 0.15 });
  },
  // ---------- the bomb
  /** what somebody could do right where they are: 'plant', 'defuse' or nothing */
  deed(p) {
    const { ms } = this;
    if (!ms || !p?.alive || !p.s.grounded || this.phase !== 'play') return '';
    if (ms.ph === 'go' && p.team === ms.atk && this.zones.some(z => within(z, p))) return 'plant';
    if (ms.ph === 'set' && p.team !== ms.atk && p.s.p.distanceTo(V(...ms.at)) < REACH) return 'defuse';
    return '';
  },
  /** host: somebody holds the key, or a bot has nobody to fight */
  work(dt) {
    const { ms } = this,
      can = p => this.rule.deed.call(this, p),
      busy = p => (p.bot ? can(p) && p.brain.toss <= 0 && (!p.brain.tgt || (can(p) === 'defuse' && this.left < 7)) : p.using && can(p));
    let who = this.players.get(ms.who);
    if (!who || !busy(who)) who = this.roster.find(busy);
    for (const p of this.roster) if (p.bot) p.brain.kneel = p === who;
    if ((who?.id ?? -1) !== ms.who) {
      this.deedT = 0;
      return this.say({ who: who?.id ?? -1 });
    }
    if (!who || (this.deedT += dt) < (ms.ph === 'go' ? PLANT : DEFUSE)) return;
    this.advance(who); // as good as a kill
    who.score++;
    this.emit({ k: 'held', id: who.id, w: ms.ph === 'go' ? 'planted' : 'defused' });
    this.helped(who);
    if (ms.ph === 'set') return this.rule.end.call(this, who.team, 'defused');
    this.left = BURNS;
    const i = this.zones.findIndex(z => within(z, who));
    this.say({ ph: 'set', at: r3(who.s.p.clone().addScaledVector(V(-Math.sin(who.s.yaw), 0, -Math.cos(who.s.yaw)), 0.45)), i, by: who.id, who: -1 });
  },
  end(t, how) {
    if (this.ms.ph === 'over') return;
    this.teamScore[t]++;
    this.nextRound = this.time + BREAK;
    this.say({ ph: 'over', who: -1, won: [t, how] });
    this.scores();
    this.checkEnd(how === 'out');
  },
  tick(dt) {
    const { ms } = this,
      end = this.rule.end;
    if (!ms) return;
    this.roundT += dt;
    if (ms.ph === 'over') {
      this.left = Math.max(1, this.left);
      if (this.time > this.nextRound) this.rule.round.call(this, ms.n + 1);
      return;
    }
    // a second or so after the start everybody is there
    if (this.roundT > 1.5) {
      const n = [0, 1].map(t => alive(this, t).length);
      if (!n[1 - ms.atk]) return end.call(this, ms.atk, 'out');
      if (!n[ms.atk] && ms.ph === 'go') return end.call(this, 1 - ms.atk, 'out');
    }
    if (this.left <= 0) {
      this.left = 0;
      if (ms.ph === 'go') return end.call(this, 1 - ms.atk, 'time');
      const by = this.players.get(ms.by) || alive(this, ms.atk)[0] || this.roster.find(p => p.team === ms.atk),
        at = V(...ms.at).add(V(0, 0.2, 0));
      if (by) {
        this.emit({ k: 'boom', id: by.id, ty: 'bomb', n: -1, p: r3(at) });
        this.area(by, at, BLAST.bomb);
      }
      return end.call(this, ms.atk, 'bomb');
    }
    this.rule.work.call(this, dt);
  },
  over() {
    const t = this.teamScore.findIndex(n => n >= this.mode.limit);
    return t < 0 ? undefined : t;
  },
  aim(p, brain) {
    const { ms } = this;
    if (ms.ph === 'over') return undefined;
    if (ms.ph === 'set') return brain.around(V(...ms.at), p.team === ms.atk ? 6 : 0.9);
    if (p.team === ms.atk) return brain.around(this.zones[this.plan].p, 1.8);
    // half of them at each place, on the lookout
    const i = alive(this, p.team).indexOf(p) % 2;
    return brain.around(this.zones[i].p, 7);
  },
  task() {
    const { ms, me } = this,
      p = this.players.get(ms?.who),
      can = this.rule.deed.call(this, me);
    if (p && p === me)
      return {
        text: ms.ph === 'go' ? 'Planting' : 'Defusing',
        k: (this.time - this.deedAt) / (ms.ph === 'go' ? PLANT : DEFUSE),
        col: this.side(me.team).color
      };
    if (can && !p) return { text: can === 'plant' ? 'to plant the bomb' : 'to defuse the bomb', key: 'use' };
    return null;
  },
  under() {
    const { ms } = this;
    if (!ms) return '';
    // the side stays there for the whole round: it changes every time, and is easily forgotten
    const mine = this.me?.team === ms.atk,
      [title, , icon] = TASKS[+!mine];
    return { icon, text: ms.ph === 'set' ? `${mine ? 'Guard' : 'Defuse'} the bomb at ${LETTERS[ms.i]}` : `${title}, round ${ms.n + 1}` };
  }
};
export const BOMB_REQUESTS = {
  /** the key is held or let go */
  use(p, m) {
    p.using = !!m.on;
  }
};
