// The settings. The page for the keys lives in controls.js.
import { $, ON_OFF, seg } from './dom.js';

const pct = v => Math.round(v * 100) + ' %',
  two = v => (+v).toFixed(2),
  plain = String;
// what is on the page: headings, sliders [key, label, min, max, step, format], choices [key, label, list] and switches [key, label].
// Whatever starts with `pad` or `rumble` only shows while a controller is plugged in
const GROUPS = [
  [
    'Controls',
    ['sens', 'Mouse sensitivity', 0.1, 4, 0.05, two],
    ['adsSens', 'Aiming sensitivity', 0.1, 3, 0.05, two],
    ['scopeSens', 'Scope sensitivity', 0.1, 3, 0.05, two],
    ['padSens', 'Controller sensitivity', 1, 10, 0.5, plain],
    ['rumble', 'Controller vibration'],
    ['invert', 'Invert Y axis'],
    ['adsToggle', 'Toggle aim'],
    ['crouchToggle', 'Toggle crouch'],
    ['autoSprint', 'Always sprint']
  ],
  ['Sound', ['vol', 'Volume', 0, 1, 0.05, pct], ['music', 'Music', 0, 1, 0.05, pct], ['muteAway', 'Mute in the background']],
  [
    'Picture',
    ['fov', 'Field of view', 80, 120, 1, plain],
    [
      'quality',
      'Graphics',
      () => [
        ['low', 'Low'],
        ['medium', 'Medium'],
        ['high', 'High']
      ]
    ],
    ['pace', 'Frame rate', menu => menu.pace.choices()],
    ['full', 'Full screen'],
    ['radar', 'Minimap size', 0.8, 1.8, 0.1, pct],
    ['showFps', 'Show FPS'],
    ['shake', 'Camera shake', 0, 1, 0.1, pct],
    ['killcam', 'Killcam']
  ]
];
const ROWS = GROUPS.flatMap(([, ...rows]) => rows),
  PAD = ['padSens', 'rumble'];
const rowOf = k => ROWS.find(r => r[0] === k);

/** what has to hear of a new value at once; everything else looks it up when it needs it */
const TELL = {
  fov({ R, set }) {
    R.hfov = set.fov;
    R.setFov(R.zoom); // a paused match does not do it by itself
  },
  radar: ({ set }) => document.documentElement.style.setProperty('--radar', set.radar), // what stands beside it makes room
  vol: ({ sound, set }) => sound.setVol(set.vol),
  music: ({ sound, set }) => sound.setMusic(set.music),
  quality: ({ effort }) => effort.chosen(),
  full: ({ capture, set }) => (set.full ? capture.enter() : capture.leave())
};

export function buildSettings(menu) {
  const { set: S, save, sound } = menu;
  TELL.radar(menu);
  $('setl').innerHTML = GROUPS.map(
    ([name, ...rows]) =>
      `<div><h2>${name}</h2>${rows
        .map(([k, label, a, b, step, f]) => {
          const slider = `<input type="range" data-k="${k}" aria-label="${label}" min="${a}" max="${b}" step="${step}"><output></output>`;
          return `<div class="set"${PAD.includes(k) ? ' data-pad' : ''}><span>${label}</span>${f ? slider : `<div data-c="${k}" role="group" aria-label="${label}"></div>`}</div>`;
        })
        .join('')}</div>`
  ).join('');
  for (const e of $('setl').querySelectorAll('input')) {
    const { k } = e.dataset;
    e.oninput = () => {
      S[k] = +e.value;
      drawSlider(e, S);
      TELL[k]?.(menu);
      save();
    };
    e.onchange = () => sound.ui('move'); // once it is let go, that also tells how loud it is now
  }
  $('setl').onclick = e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const { k, v } = b.dataset,
      was = S[k];
    S[k] = !rowOf(k)[2] ? v === '1' : typeof was === 'number' ? +v : v;
    if (S[k] === was) return;
    save();
    drawSettings(menu);
    $('setl').querySelector(`[data-k=${k}][data-v="${v}"]`).focus({ preventScroll: true });
    TELL[k]?.(menu);
  };
  drawSettings(menu);
}
function drawSlider(e, set) {
  const { k } = e.dataset;
  e.value = set[k];
  e.nextElementSibling.textContent = rowOf(k)[5](set[k]);
  e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min));
}
/** Runs whenever the page opens: a controller may have been plugged in, and the numbers behind the frame rates are only known once the
 *  monitor has been measured */
export function drawSettings(menu) {
  const pad = [...(navigator.getGamepads?.() || [])].some(Boolean);
  for (const e of document.querySelectorAll('#setl [data-pad]')) e.hidden = !pad;
  for (const e of document.querySelectorAll('#setl input')) drawSlider(e, menu.set);
  for (const e of document.querySelectorAll('#setl [data-c]')) {
    const k = e.dataset.c,
      list = rowOf(k)[2]?.(menu),
      now = k === 'pace' ? menu.pace.every : menu.set[k];
    e.innerHTML = seg(k, list ? now : +!!now, list || ON_OFF);
  }
}
