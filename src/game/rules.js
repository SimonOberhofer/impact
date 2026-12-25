// What makes a mode a mode, beyond its numbers in MODES: every one that needs more has a set of rules, called with the game as `this`.
//   host      begin()          after the start, killed(v, by, e), tick(dt), over() the winner once there is one (undefined: not yet),
//             lives(p)         may somebody come back now, place(p) where, side(p) the team of somebody who joins,
//             resume()         took over in the middle of a match: what only the last host knew begins anew,
//             aim(p, brain)    where a bot goes, undefined: wherever it likes, took(p, k) somebody has picked something up,
//             role(p)          who somebody is in the life that begins, see roles.js
//   everybody spots()          the zones on the ground, changed(old) the state has changed, step(dt), clear(),
//             deed(p)          may the use key do something here: whoever holds it kneels down with both hands on it,
//             marks()          [{ p, icon, col, text, up }] in the world, line() what stands below the score,
//             under() a text below the letters of the zones, or { icon, text }, task() the bar in the middle
// `this.ms` is the state of the mode: plain data that the host sends with say(), also to whoever comes late or takes over.
import { TAGS } from './rules/tags.js';
import { HOT } from './rules/hotzone.js';
import { BOMB, BOMB_REQUESTS } from './rules/bomb.js';
import { INFECTION } from './rules/infection.js';
import { JUGGERNAUT } from './rules/juggernaut.js';

const RULES = { tags: TAGS, hot: HOT, bomb: BOMB, infection: INFECTION, juggernaut: JUGGERNAUT },
  PLAIN = {};

export const Rules = {
  get rule() {
    return RULES[this.cfg.mode] || PLAIN;
  },
  /** one of the rules of this mode, if it has it */
  ask(what, ...of) {
    return this.rule[what]?.apply(this, of);
  },
  clearRules() {
    for (const r of Object.values(RULES)) r.clear?.call(this);
    this.ms = null;
  },
  /** host: tells everybody the new state of the mode */
  say(change) {
    this.emit({ k: 'ms', s: { ...this.ms, ...change }, left: this.left, ts: this.teamScore });
  },
  setRuleState(s, first) {
    const old = first ? null : this.ms;
    this.ms = s;
    this.ask('changed', old);
  }
};
export const RULE_EVENTS = {
  ms(e) {
    this.left = e.left;
    this.teamScore = e.ts;
    this.setRuleState(e.s);
  }
};
export const RULE_REQUESTS = BOMB_REQUESTS;
