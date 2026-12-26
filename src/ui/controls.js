// The tab for the keys in the settings: a table of all actions, and the wait for the next key.
import { esc } from '../util.js';
import { ACTIONS, PAD_ONLY, RESERVED } from '../keys.js';
import { $ } from './dom.js';

const HELP = 'Pick a field, then press the new key. Delete empties it, Esc cancels.';
const STICK = ['forward', 'back', 'left', 'right']; // the controller always walks with the stick
const COLUMNS = ['key', 'second key', 'controller button'];

/** waits for one key, or for one or two buttons of the controller. done(code) gets '' for Delete and null for Esc; returns a way to stop */
function listen(pad, keys, done) {
  const stop = new AbortController(),
    on = (type, f) => addEventListener(type, f, { capture: true, passive: false, signal: stop.signal }),
    eat = e => {
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    end = (code, why) => {
      stop.abort();
      done(code, why);
    },
    // what still follows the key or button must not press the field again
    swallow = (ms, ...types) => {
      const rest = new AbortController(),
        once = e => {
          rest.abort();
          eat(e);
        };
      for (const t of types) addEventListener(t, once, { capture: true, signal: rest.signal });
      setTimeout(() => rest.abort(), ms);
    };
  on('keydown', e => {
    eat(e);
    if (e.repeat || !e.code) return;
    swallow(1500, 'keyup');
    if (e.code === 'Escape') end(null);
    else if (e.code === 'Delete') end('');
    else if (pad) return;
    else if (RESERVED.test(e.code)) end(null, `${keys.name(e.code)} belongs to the browser.`);
    else {
      keys.learn(e);
      end(e.code);
    }
  });
  addEventListener('blur', () => end(null), { signal: stop.signal });
  if (!pad) {
    let button = -1;
    on('mousedown', e => {
      eat(e);
      button = e.button;
    });
    on('mouseup', e => {
      eat(e);
      if (e.button !== button || button > 4) return;
      swallow(0, 'click', 'auxclick');
      end('M' + button);
    });
    on('wheel', e => {
      eat(e);
      if (e.deltaY) end(e.deltaY > 0 ? 'WD' : 'WU');
    });
    return () => stop.abort();
  }
  on('mousedown', () => end(null));
  let ready = false;
  const got = new Set(),
    look = () => {
      if (stop.signal.aborted) return;
      requestAnimationFrame(look);
      const g = [...(navigator.getGamepads?.() || [])].find(q => q?.connected && q.mapping === 'standard'),
        now = (g?.buttons || []).map((b, i) => ((b.pressed || b.value > 0.3) && i !== 9 && i < 16 ? i : -1)).filter(i => i >= 0);
      if (ready) for (const i of now) if (got.size < 2) got.add(i);
      if (now.length) return;
      ready = true; // everything let go once, so a held button does not count
      if (got.size)
        end(
          [...got]
            .sort((a, b) => a - b)
            .map(i => 'P' + i)
            .join('+')
        );
    };
  look();
  return () => stop.abort();
}

export class Controls {
  constructor({ input, save, sound }) {
    Object.assign(this, { keys: input.keys, save, sound });
    $('keys').onclick = e => {
      const b = e.target.closest('button');
      if (b) this.pick(b.dataset.a, +b.dataset.i);
    };
    $('bKeys').onclick = () => {
      this.stop?.();
      this.keys.reset();
      save();
      this.draw('All keys are back to normal.');
    };
  }
  show(on) {
    this.stop?.();
    if (on) this.draw();
  }
  pick(action, i) {
    this.stop?.();
    const b = this.field(action, i),
      quit = listen(i === 2, this.keys, (code, why) => {
        this.stop = null;
        let text = why;
        if (code !== null) {
          const hit = this.keys.bind(action, i, code);
          this.save();
          this.sound.ui('press');
          if (hit) text = `${label(hit.action)} ${hit.code ? 'is now on ' + this.keys.name(hit.code) : `has lost its ${COLUMNS[i]}`}.`;
        }
        this.draw(text);
        this.field(action, i).focus();
      });
    this.stop = () => {
      this.stop = null;
      quit();
      this.draw();
    };
    b.classList.add('on');
    b.textContent = i === 2 ? 'Press button' : 'Press key';
    this.say(HELP);
  }
  field(action, i) {
    return $('keys').querySelector(`[data-a=${action}][data-i="${i}"]`);
  }
  say(t) {
    $('keyT').textContent = t;
  }
  draw(text = HELP) {
    const K = this.keys;
    $('keys').innerHTML =
      '<div><span></span><em>Keyboard and mouse</em><em>Controller</em></div>' +
      Object.entries(ACTIONS)
        .map(([a, [name]]) => {
          const L = K.map[a],
            pad = PAD_ONLY.includes(a),
            none = !pad && !L[0] && !L[1];
          return (
            `<div><span class="${none ? 'none' : ''}">${name}</span>` +
            L.map((c, i) => {
              if (i === 2 && STICK.includes(a)) return `<span class="stick">${a === STICK[0] ? 'Left stick' : ''}</span>`;
              if (i < 2 && pad) return '<span></span>';
              const t = K.name(c) || (none && !i ? 'None' : '');
              return `<button data-a="${a}" data-i="${i}" class="${c ? '' : 'free'}" aria-label="${label(a)}, ${COLUMNS[i]}: ${esc(t || 'empty')}">${esc(t)}</button>`;
            }).join('') +
            '</div>'
          );
        })
        .join('');
    this.say(text);
  }
}
/** the name without its explanation */
const label = a => ACTIONS[a][0].replace(/,.*| when.*/, '');
