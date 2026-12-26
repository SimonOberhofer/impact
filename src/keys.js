// Which key does what: the defaults, the player's own choice, and what a key is called on screen.
// Keys go by their place on the keyboard (KeyboardEvent.code). M0 to M4 are mouse buttons, WU and WD the wheel,
// P0 to P15 controller buttons, P4+P5 two of them together.
import { esc } from './util.js';
import { TIERS } from './weapons/data.js';

/** action: [name, key, second key, controller button] */
export const ACTIONS = {
  forward: ['Forward', 'KeyW', 'ArrowUp', ''],
  back: ['Back', 'KeyS', 'ArrowDown', ''],
  left: ['Left', 'KeyA', 'ArrowLeft', ''],
  right: ['Right', 'KeyD', 'ArrowRight', ''],
  sprint: ['Sprint', 'ShiftLeft', 'ShiftRight', 'P10'],
  jump: ['Jump, again in the air', 'Space', '', 'P0'],
  crouch: ['Crouch, slide while sprinting', 'KeyC', 'ControlLeft', 'P1'],
  fire: ['Shoot', 'M0', '', 'P7'],
  ads: ['Aim', 'M2', '', 'P6'],
  reload: ['Reload', 'KeyR', '', 'P2'],
  plate: ['Put in plates (hold)', 'KeyX', '', 'P12'],
  melee: ['Melee, pulls you in', 'KeyV', '', 'P5'],
  grenade: ['Lethal grenade', 'KeyE', '', 'P4'],
  tactical: ['Tactical grenade', 'KeyQ', '', ''],
  use: ['Throw back, use', 'KeyG', '', ''],
  ping: ['Ping', 'M1', 'KeyB', ''],
  primary: ['Primary weapon', 'Digit1', '', ''],
  special: ['Special weapon', 'Digit2', '', ''],
  heavy: ['Heavy weapon', 'Digit6', '', 'P15'],
  streak1: [`Streak for ${TIERS[0]} kills`, 'Digit3', '', ''],
  streak2: [`Streak for ${TIERS[1]} kills`, 'Digit4', '', ''],
  streak3: [`Streak for ${TIERS[2]} kills`, 'Digit5', '', ''],
  super: ['Use streak', '', '', 'P4+P5'],
  streak: ['Choose streak', '', '', 'P11'],
  knife: ['Knife', 'KeyF', '', 'P14'],
  next: ['Next weapon', 'WD', '', 'P3'],
  prev: ['Previous weapon', 'WU', '', ''],
  inspect: ['Inspect weapon', 'KeyZ', '', ''],
  loadout: ['Loadout', 'Digit7', '', 'P13'],
  score: ['Scoreboard', 'Tab', '', 'P8'],
  chat: ['Chat', 'KeyT', 'Enter', '']
};
/** the actions that draw a weapon, in the order of Local.slots */
export const SLOTS = ['primary', 'special', 'knife', 'heavy'];
/** one key per streak, by tier */
export const CASTS = ['streak1', 'streak2', 'streak3'];
/** 1, 2 and 3 vote for the next map */
export const VOTES = ['primary', 'special', 'streak1'];
/** a controller has too few buttons for that: one uses the streak, the other goes to the next one that is ready */
export const PAD_ONLY = ['super', 'streak'];
/** version of the defaults, and what a key was up to and including an earlier one, where it has changed since */
export const KEYSET = 7;
const BEFORE = {
  1: { primary: 'Digit1', special: 'Digit2', knife: 'Digit3', heavy: 'Digit4', inspect: 'KeyX' },
  2: { primary: 'KeyE', special: 'KeyF', knife: 'KeyZ', heavy: 'Digit4', inspect: 'KeyX', streak1: 'Digit1', streak2: 'Digit2', streak3: 'Digit3' },
  4: { grenade: 'KeyQ', tactical: 'KeyG', use: 'KeyE', knife: 'KeyF', heavy: 'Digit3', streak1: 'Digit4', streak2: 'Digit5', streak3: 'Digit6' },
  5: { use: 'KeyF', knife: 'KeyG' }
};
const before = (a, version) => {
  for (const v in BEFORE) if (v >= version && BEFORE[v][a]) return BEFORE[v][a];
  return ACTIONS[a][1];
};
/** the choice of the player comes first, a default only gets what is still free */
function layout(own) {
  const taken = new Set(),
    free = c => (!c || taken.has(c) ? '' : (taken.add(c), c)),
    map = {};
  for (const a in ACTIONS) if (Object.hasOwn(own, a)) map[a] = own[a].map(free);
  for (const a in ACTIONS) map[a] ||= ACTIONS[a].slice(1).map(free);
  return map;
}
/** keys saved with the defaults of an earlier version: whatever the player has not changed moves to where it is now */
export function moveKeys(own, version = 1) {
  if (version < 4 && own.grenade?.[1] === 'KeyG') own.grenade[1] = ''; // was its second key by default
  for (const a of PAD_ONLY) if (own[a]) own[a] = ['', '', own[a][2]];
  const empty = Object.keys(own).filter(a => !own[a][0] && !own[a][1]), // on purpose, so it stays that way
    moving = Object.keys(own).filter(a => own[a][0] && own[a][0] === before(a, version));
  for (const a of moving) own[a][0] = '';
  const chosen = new Set(Object.values(own).flat());
  for (const a of moving) if (!chosen.has(ACTIONS[a][1])) own[a][0] = ACTIONS[a][1];
  // where the player has put something else on the new key, the action keeps its old one or takes one that nobody needs
  const map = layout(own),
    taken = new Set(Object.values(map).flat()),
    spare = Object.values(ACTIONS).map(L => L[1]);
  for (const a in map) {
    if (map[a][0] || map[a][1] || !ACTIONS[a][1] || empty.includes(a)) continue;
    const code = [before(a, version), ...spare].find(c => c && !taken.has(c));
    if (!code) continue;
    taken.add(code);
    own[a] = [code, '', map[a][2]];
  }
}
/** the controller votes with the D-pad: left, up, right */
export const VOTE_PAD = ['P14', 'P12', 'P15'];
/** these belong to the browser or the system */
export const RESERVED = /^(Escape|F5|F11|F12|Meta\w*|OS\w*|ContextMenu|PrintScreen)$/;

const NAMES = {
  M0: 'Left mouse',
  M1: 'Middle mouse',
  M2: 'Right mouse',
  M3: 'Mouse 4',
  M4: 'Mouse 5',
  WU: 'Wheel up',
  WD: 'Wheel down',
  ShiftLeft: 'Shift',
  ShiftRight: 'Right Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Right Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Right Alt',
  CapsLock: 'Caps',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  PageUp: 'Page up',
  PageDown: 'Page down',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  IntlBackslash: '<',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .'
};
['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'].forEach(
  (n, i) => (NAMES['P' + i] = n)
);
/** for the small plates of the HUD */
const SHORT = {
  M0: 'LMB',
  M1: 'MMB',
  M2: 'RMB',
  M3: 'M4',
  M4: 'M5',
  WU: 'Wheel',
  WD: 'Wheel',
  ShiftRight: 'RShift',
  ControlRight: 'RCtrl',
  AltRight: 'RAlt',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Backspace: 'Bksp',
  P12: 'Pad up',
  P13: 'Pad dn',
  P14: 'Pad lt',
  P15: 'Pad rt'
};
const CHARACTER = /^(Key[A-Z]|Backquote|Minus|Equal|Bracket\w+|(Intl)?Backslash|Semicolon|Quote|Comma|Period|Slash)$/;
const DEVICE = /^(M\d|W[UD]|P\d.*)$/;

export class Keys {
  constructor(set) {
    this.set = set; // set.keys: { action: [key, second key, controller] }, only what differs from the defaults
    this.layout = null;
    this.resolve();
    // what is printed on the key, for example on a German keyboard where Y and Z trade places
    try {
      navigator.keyboard?.getLayoutMap?.().then(
        m => (this.layout = m),
        () => {}
      );
    } catch {
      // not in this browser; learn() steps in
    }
  }
  resolve() {
    this.map = layout(this.set.keys);
  }
  /** puts a key on an action. Whoever had that key gets the old one in return: { action, code }, or null */
  bind(action, i, code) {
    const L = this.map[action],
      old = L[i];
    let hit = null;
    if (code && code !== old)
      for (const a in this.map) {
        const j = this.map[a].indexOf(code);
        if (j < 0) continue;
        this.map[a][j] = old;
        if (a !== action) hit = { action: a, code: old };
      }
    L[i] = code;
    const own = {};
    for (const a in this.map) if (this.map[a].some((c, i) => c !== ACTIONS[a][i + 1])) own[a] = this.map[a];
    this.set.keys = own;
    return hit;
  }
  reset() {
    this.set.keys = {};
    this.resolve();
  }
  /** remembers what is printed on a key, for browsers that do not tell */
  learn(e) {
    if (this.layout || !CHARACTER.test(e.code) || [...e.key].length !== 1 || e.shiftKey || e.altKey || e.ctrlKey) return;
    this.set.labels = { ...this.set.labels, [e.code]: e.key };
  }
  name(code, short) {
    if (!code) return '';
    if (code.includes('+'))
      return code
        .split('+')
        .map(c => this.name(c, short))
        .join(short ? '+' : ' + ');
    if (short && SHORT[code]) return SHORT[code];
    if (CHARACTER.test(code)) {
      const c = this.layout?.get(code) || this.set.labels[code],
        up = c?.toUpperCase();
      if (c) return up.length === c.length ? up : c;
    }
    return NAMES[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  }
  /** the key to show for an action */
  of(action, pad) {
    const [a, b, c] = this.map[action];
    return (pad && c) || a || b;
  }
  kbd(code, short) {
    return code ? `<kbd>${esc(this.name(code, short))}</kbd>` : '';
  }
  /** all bound keys of the keyboard */
  codes() {
    return Object.values(this.map)
      .flat()
      .filter(c => c && !DEVICE.test(c));
  }
}
