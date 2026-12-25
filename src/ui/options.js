// The settings. The page for the keys lives in controls.js.
import { $ } from './dom.js';

const pct = v => Math.round(v * 100) + ' %',
  two = v => (+v).toFixed(2),
  plain = String;
// what is on the page: headings, sliders [key, label, min, max, step, format], switches [key, label] and the two lists.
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
    ['qual', 'Graphics', '<option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>'],
    ['pace', 'Frame rate', ''],
    ['full', 'Full screen'],
    ['radar', 'Minimap size', 0.8, 1.8, 0.1, pct],
    ['showFps', 'Show FPS'],
    ['shake', 'Camera shake', 0, 1, 0.1, pct],
    ['killcam', 'Killcam']
  ]
];
const SLIDERS = GROUPS.flat().filter(q => q.length === 6),
  PAD = ['padSens', 'rumble'];

export function buildSettings(menu) {
  const { set: S, save, sound, R, pace } = menu;
  const minimap = () => document.documentElement.style.setProperty('--radar', S.radar); // what stands beside it makes room
  minimap();
  const fill = e => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min));
  const field = ([k, n, a, b, step, f]) =>
    f
      ? `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${step}" value="${S[k]}"><output>${f(S[k])}</output>`
      : a === undefined
        ? `<input type="checkbox" data-c="${k}" ${S[k] ? 'checked' : ''}>`
        : `<select id="${k}">${a}</select>`;
  $('setl').innerHTML = GROUPS.map(
    ([name, ...rows]) =>
      `<div><h2>${name}</h2>${rows.map(r => `<label${PAD.includes(r[0]) ? ' data-pad' : ''}><span>${r[1]}</span>${field(r)}</label>`).join('')}</div>`
  ).join('');
  for (const e of $('setl').querySelectorAll('[data-k]')) {
    const [k, , , , , f] = SLIDERS.find(q => q[0] === e.dataset.k);
    fill(e);
    e.oninput = () => {
      S[k] = +e.value;
      e.nextElementSibling.textContent = f(S[k]);
      fill(e);
      if (k === 'fov') {
        R.hfov = S.fov;
        R.setFov(R.zoom); // a paused match does not do it by itself
      }
      if (k === 'radar') minimap();
      if (k === 'vol') sound.setVol(S.vol);
      if (k === 'music') sound.setMusic(S.music);
      save();
    };
  }
  for (const e of $('setl').querySelectorAll('[data-c]'))
    e.onchange = () => {
      S[e.dataset.c] = e.checked;
      save();
      if (e.dataset.c !== 'full') return;
      if (S.full) menu.capture.enter();
      else menu.capture.leave();
    };
  $('qual').value = S.quality;
  $('qual').onchange = e => {
    S.quality = e.target.value;
    R.scale = 1;
    R.setQuality(S.quality);
    save();
  };
  $('pace').onchange = e => {
    S.pace = +e.target.value;
    save();
  };
  drawPace({ pace });
}

/** runs whenever the settings open, too */
export function padRows() {
  const pad = [...(navigator.getGamepads?.() || [])].some(Boolean);
  for (const e of document.querySelectorAll('#setl [data-pad]')) e.hidden = !pad;
}

/** the numbers behind the choices are only known once the monitor has been measured, so this runs whenever the settings open */
export function drawPace({ pace }) {
  $('pace').innerHTML = pace
    .choices()
    .map(([n, text]) => `<option value="${n}">${text}</option>`)
    .join('');
  $('pace').value = pace.every;
}
