// The settings. The page for the keys lives in controls.js.
import { $ } from './dom.js';

const pct = v => Math.round(v * 100) + ' %',
  two = v => (+v).toFixed(2),
  plain = String;
// key, label, min, max, step, format
const SLIDERS = [
  ['sens', 'Mouse sensitivity', 0.1, 4, 0.05, two],
  ['adsSens', 'Aiming sensitivity', 0.1, 3, 0.05, two],
  ['scopeSens', 'Scope sensitivity', 0.1, 3, 0.05, two],
  ['padSens', 'Controller sensitivity', 1, 10, 0.5, plain],
  ['fov', 'Field of view', 80, 120, 1, plain],
  ['vol', 'Volume', 0, 1, 0.05, pct],
  ['music', 'Music', 0, 1, 0.05, pct],
  ['shake', 'Camera shake', 0, 1, 0.1, pct]
];
const SWITCHES = [
  ['adsToggle', 'Toggle aim'],
  ['crouchToggle', 'Toggle crouch'],
  ['autoSprint', 'Always sprint'],
  ['showFps', 'Show FPS'],
  ['killcam', 'Killcam'],
  ['full', 'Full screen'],
  ['invert', 'Invert Y axis'],
  ['rumble', 'Controller vibration']
];

export function buildSettings(menu) {
  const { set: S, save, sound, R, pace } = menu;
  const fill = e => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min));
  $('setl').innerHTML =
    SLIDERS.map(
      ([k, n, a, b, s, f]) =>
        `<label><span>${n}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${S[k]}"><output>${f(S[k])}</output></label>`
    ).join('') +
    `<label><span>Graphics</span><select id="qual"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>` +
    `<label><span>Frame rate</span><select id="pace"></select></label>` +
    SWITCHES.map(([k, n]) => `<label><span>${n}</span><input type="checkbox" data-c="${k}" ${S[k] ? 'checked' : ''}></label>`).join('');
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

/** the numbers behind the choices are only known once the monitor has been measured, so this runs whenever the settings open */
export function drawPace({ pace }) {
  $('pace').innerHTML = pace
    .choices()
    .map(([n, text]) => `<option value="${n}">${text}</option>`)
    .join('');
  $('pace').value = pace.every;
}
