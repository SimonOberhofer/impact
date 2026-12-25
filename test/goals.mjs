// node test/goals.mjs [tags|hot|bomb|infection|juggernaut]   the rules of these modes, stepped by hand; without a name all of them, two at a time
import { spawn } from 'child_process';
import { ok, open, solo } from './_page.mjs';
const ALL = ['tags', 'hot', 'bomb', 'infection', 'juggernaut'],
  mode = process.argv[2];
if (!mode) {
  const left = [...ALL],
    next = async () => {
      for (let m; (m = left.shift());)
        await new Promise(done => {
          const c = spawn(process.execPath, [import.meta.filename, m]);
          let out = '';
          c.stdout.on('data', d => (out += d));
          c.stderr.on('data', d => (out += d));
          c.on('close', code => {
            console.log(`== ${m}\n${out.trim()}`);
            if (code) process.exitCode = 1;
            done();
          });
        });
    };
  await Promise.all([next(), next()]);
  process.exit();
}
const { b, p } = await open({ w: 640, h: 360, settings: { mode, bots: 5, map: 'depot' } });
await solo(p);
await p.evaluate(() => {
  const G = NG.game,
    L = NG.local;
  window.res = [];
  window.check = (c, t) => res.push([!!c, t]);
  window.run = (s, js) => {
    for (let i = 0; i < Math.round(s * 60); i++) {
      js?.(i);
      NG.world.update(1 / 60);
      NG.step(1 / 60, true);
      NG.fx.update(1 / 60);
      NG.hud.draw(1 / 60);
    }
  };
  window.V = (x, y, z) => new L.mv.pos.constructor(x, y, z);
  // the bots do nothing, they only stand where they are put
  window.still = () => {
    for (const q of G.players.values())
      if (q.bot && !q.still) {
        q.still = true;
        q.brain.update = function () {
          this.mv.vel.set(0, 0, 0);
          this.mv.show(q.s);
          q.s.grounded = true;
        };
      }
  };
  window.put = (q, at) => {
    if (q.bot) q.brain.mv.pos.copy(at);
    else L.mv.reset(at.clone(), 0);
    q.s.p.copy(at);
  };
  /** presses a key of the player for so many seconds */
  window.hold = (what, s) => {
    const poll = NG.input.poll.bind(NG.input);
    NG.input.poll = () => ({ ...poll(), [what]: true });
    run(s);
    NG.input.poll = poll;
  };
  /** how often a sound was played since the last time somebody asked */
  const played = [],
    play = G.sound.play.bind(G.sound);
  G.sound.play = (n, o) => (played.push(n), play(n, o));
  window.heard = () => {
    const n = {};
    for (const x of played.splice(0)) n[x] = (n[x] || 0) + 1;
    return n;
  };
  still();
  run(0.6);
  still();
});
const TESTS = {
  tags: () => {
    const { game: G } = NG,
      me = G.me,
      foe = G.roster.find(q => q.team !== me.team),
      mate = G.roster.find(q => q.bot && q.team === me.team),
      tags = () => [...G.picks.values()].filter(k => k.y === 'tag');
    G.kill(foe, me, 'm4', false);
    check(tags().length === 1 && G.teamScore.join() === '0,0', 'a kill drops a tag and is no point yet');
    put(me, tags()[0].p);
    run(0.4);
    check(!tags().length && G.teamScore[me.team] === 1 && me.score >= 1, 'the tag of an enemy is a point');
    check(heard().tags === 1, 'and it jingles');
    G.kill(
      mate,
      G.roster.find(q => q.team !== me.team && q.alive),
      'm4',
      false
    );
    put(me, tags()[0].p);
    run(0.4);
    check(!tags().length && G.teamScore.join() === (me.team ? '0,1' : '1,0'), 'that of a teammate is only saved');
    G.teamScore[me.team] = G.mode.limit - 1;
    if (!foe.alive) G.spawn(foe);
    G.kill(foe, me, 'm4', false);
    G.take(me, tags()[0].i);
    put(me, tags()[0]?.p || me.s.p);
    run(0.4);
    check(G.phase === 'end', 'and the last one ends the match');
  },
  hot: () => {
    const { game: G } = NG,
      me = G.me,
      foe = G.roster.find(q => q.team !== me.team),
      far = V(0, 40, 0);
    for (const q of G.roster) if (q !== me) put(q, far);
    check(G.zones.length === 1, 'one zone');
    put(me, G.zones[0].p);
    run(3.2, () => put(me, G.zones[0].p));
    const n = G.teamScore[me.team];
    check(n >= 2 && n <= 4 && me.score === n, `a point a second for whoever has it alone (${n})`);
    put(foe, G.zones[0].p);
    run(2, () => put(me, G.zones[0].p));
    check(G.teamScore[me.team] - n <= 1 && G.zones[0].x === 1, 'none while it is contested');
    const was = G.ms.i,
      next = G.ms.n,
      at = G.zones[0].p.clone();
    G.ms.t = 0.5;
    run(1);
    check(G.ms.i === next && next !== was && G.zones[0].p.distanceTo(at) > 3 && G.ms.t > 40, 'it moves to where it said it would');
  },
  bomb: () => {
    const { game: G, local: L } = NG,
      me = G.me,
      team = t => G.roster.filter(q => q.team === t),
      live = t => team(t).filter(q => q.alive).length,
      next = () => {
        run(5);
        G.wait = 0;
        run(0.3);
        still();
      };
    const side = () => [document.getElementById('big').textContent, G.ask('under').text],
      told = title => side().every(t => t.startsWith(title));
    check(told(G.ms.atk === me.team ? 'Attack' : 'Defend'), `the first round says which side one is on: ${side().join(' | ')}`);
    check(G.zones.length === 2 && G.ms.ph === 'go' && live(0) === 3 && live(1) === 3, 'two places, both teams complete');
    const gap = Math.min(...team(0).flatMap(a => team(1).map(q => a.s.p.distanceTo(q.s.p)))),
      near = Math.max(...[0, 1].flatMap(t => team(t).flatMap(a => team(t).map(q => a.s.p.distanceTo(q.s.p)))));
    check(gap > 12 && near < gap, `each team starts together (${near.toFixed(0)} m) and far from the other one (${gap.toFixed(0)} m)`);
    // whoever attacks: this round has to be ours for the test
    if (G.ms.atk !== me.team) {
      for (const q of team(G.ms.atk)) G.kill(q, me, 'm4', false);
      run(2);
      check(G.ms.ph === 'over' && G.teamScore[me.team] === 1, 'with all attackers down the defenders have the round');
      next();
    }
    check(G.ms.atk === me.team && me.alive && live(0) === 3 && live(1) === 3, 'now we attack, and everybody is back');
    const mate = team(me.team).find(q => q !== me),
      n = G.ms.n;
    G.kill(mate, team(1 - me.team)[0], 'm4', false);
    run(5);
    check(!mate.alive, 'nobody comes back within a round');
    put(me, G.zones[0].p);
    run(0.3);
    heard();
    hold('use', 2);
    check(G.ms.ph === 'go' && G.ms.who === me.id && L.mv.crouch > 0.5, 'planting takes its time, on one knee');
    run(0.3);
    check(G.ms.who === -1, 'and starts over when the key is let go');
    check(!heard().armed, 'it does not sound finished then');
    hold('use', 3.8);
    check(G.ms.ph === 'set' && G.bomb && G.left > 33, 'the bomb is planted and ticks');
    const h = heard();
    check(h['all.caseopen'] === 1 && h.key === 4 && h.armed === 1 && h.tick >= 1, 'all of it can be heard once: ' + JSON.stringify(h));
    const foe = team(1 - me.team)[0];
    put(foe, V(...G.ms.at));
    run(2.5);
    check(G.ms.who === foe.id, 'a defender beside it begins to defuse');
    check(heard().screw === 3, 'and can be heard');
    put(foe, V(0, 30, 0));
    run(0.3);
    G.left = 0.2;
    put(me, V(0, 30, 0));
    run(0.5);
    check(G.ms.ph === 'over' && G.ms.won.join() === `${me.team},bomb` && !G.bomb, 'it goes off, and the round is ours');
    next();
    check(G.ms.n === n + 1 && G.ms.atk !== me.team && !G.projs.length, 'the next round is the other way round');
    check(told('Defend') && side()[1] === `Defend, round ${n + 2}`, `and says so: ${side().join(' | ')}`);
    check(G.heavyAt > G.matchT, 'it brings its own heavy weapon');
    const big = document.getElementById('big');
    big.textContent = '';
    G.setRuleState(G.ms, true);
    check(!big.textContent === G.left < G.mode.time - 1, 'a headline only at the start of a round');
    G.left = G.mode.time - 20;
    big.textContent = '';
    G.setRuleState(G.ms, true);
    check(!big.textContent, 'whoever comes in the middle of it gets a line');
    run(1);
    check(L.vm.root.visible && L.vm.m.group.visible && L.vm.m.group.parent === L.vm.gun, 'whoever lived to see it still has the weapon in hand');
    G.left = 0.1;
    run(0.4);
    check(G.ms.won?.join() === `${me.team},time`, 'without a bomb the time is on the side of the defenders');
    next();
    G.teamScore[me.team] = 3;
    for (const q of team(1 - me.team)) G.kill(q, me, 'm4', false);
    run(2);
    check(G.phase === 'end' && G.teamScore[me.team] === 4, 'the fourth round ends the match');
  },
  infection: () => {
    const { game: G, local: L } = NG,
      me = G.me,
      bots = G.roster.filter(q => q.bot),
      bad = () => G.roster.filter(q => q.team === 1);
    check(!bad().length && !G.enemy(me, bots[0]), 'at first nobody is against anybody');
    run(6.3);
    check(bad().length === 1, 'after a few seconds somebody turns');
    check(heard().turned === 1, 'with a sound');
    const [x] = bad();
    check(
      x.role === 'infected' &&
        x.sh === 0 &&
        x.kit.pri === 'knife' &&
        x.kit.t1 === 'dagger' &&
        G.enemy(
          x,
          G.roster.find(q => q !== x)
        ),
      'with a knife, without a shield and against all the others'
    );
    const v = x === me ? bots[0] : me;
    G.kill(v, x, 'knife', false);
    v.respawnAt = G.time;
    run(0.3);
    still();
    check(
      v.team === 1 && v.alive && v.role === 'infected' && G.teamScore.join() === '4,2',
      'whoever goes down comes back as one of them: ' + G.teamScore
    );
    if (v === me) check(L.id === 'knife' && L.kit.t1 === 'dagger' && L.slots.filter(Boolean).length === 1, 'also the player at this machine');
    const hp = x.hp;
    G.damage(
      x,
      G.roster.find(q => !q.team),
      50,
      false,
      'm4',
      [0, 0, 0]
    );
    check(x.hp < hp - 40, 'and is easy to hurt: ' + (hp - x.hp));
    for (const q of G.roster.filter(q => !q.team)) G.kill(q, x, 'knife', false);
    check(G.phase === 'end' && G.teamScore[0] === 0, 'nobody left: the infected have won');
  },
  juggernaut: () => {
    const { game: G, local: L } = NG,
      me = G.me,
      big = () => G.roster.filter(q => q.role === 'juggernaut');
    run(0.2);
    check(big().length === 1, 'there is one');
    if (big()[0] === me) {
      const by = G.roster.find(q => q.bot);
      G.kill(me, by, 'm4', false);
      check(big().length === 1 && big()[0] === by && by.score === 3, 'whoever brings it down is the next one, for three points');
      me.respawnAt = G.time;
      run(0.3);
    }
    const [x] = big(),
      [y] = G.roster.filter(q => q.bot && q !== x);
    check(x.team === 1 && G.enemy(me, x) && !G.enemy(me, y) && x.s.big > 1.2 && x.av.g.scale.x > 1.2, 'huge, and against all the others');
    x.safe = 0;
    G.damage(x, me, 200, false, 'm4', [0, 0, 0]);
    check(x.alive && x.hp + x.sh > 140, `much harder to bring down (${(200 - x.hp - x.sh).toFixed(0)} of 200)`);
    x.lastHit = -99;
    const had = x.hp + x.sh;
    run(1);
    check(x.hp + x.sh === had, 'and it does not heal by itself');
    G.kill(x, me, 'm4', false);
    x.role = 'juggernaut'; // as the others still see it, until its next life
    check(G.ask('marks').length === 0 && G.ask('line').includes('after you'), 'only the living one is marked');
    x.role = '';
    run(0.3);
    const lies = x.av.b.pelvis.getWorldPosition(V(0, 0, 0)).distanceTo(x.s.p);
    check(lies < 3 && x.av.g.scale.x > 1.2, `its pieces fall where it stood (${lies.toFixed(1)} m), as large as it was`);
    check(me.role === 'juggernaut' && me.team === 1 && L.id === 'm249' && me.score === 3, 'now it is us, with the big gun');
    run(3);
    check(!x.role && x.team === 0, 'the old one is one of the others again');
    G.kill(y, me, 'm249', false);
    check(me.score === 4, 'its kills are a point each');
    me.score = 14;
    if (!x.alive) G.spawn(x);
    G.kill(x, me, 'm249', false);
    check(G.phase === 'end', 'fifteen points end the match');
  }
};
await p.evaluate(TESTS[mode]);
for (const [c, t] of await p.evaluate('res')) ok(c, t);
ok(!p.errors.length, 'no errors');
await b.close();
