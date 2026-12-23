// Settings and the table of controls.
import { $ } from './dom.js';

const pct = v => Math.round(v * 100) + ' %',
  two = v => (+v).toFixed(2),
  plain = String;
// key, label, min, max, step, format
const SLIDERS = [
  ['sens', 'Mouse sensitivity', 0.1, 4, 0.05, two],
  ['adsSens', 'Sensitivity while aiming', 0.3, 2, 0.05, two],
  ['padSens', 'Controller sensitivity', 1, 10, 0.5, plain],
  ['fov', 'Field of view', 80, 120, 1, plain],
  ['vol', 'Volume', 0, 1, 0.05, pct],
  ['music', 'Menu music', 0, 1, 0.05, pct],
  ['shake', 'Camera shake', 0, 1, 0.1, pct]
];
const SWITCHES = [
  ['adsToggle', 'Toggle aim'],
  ['autoSprint', 'Always sprint'],
  ['showFps', 'Show FPS'],
  ['killcam', 'Killcam'],
  ['full', 'Full screen while playing'],
  ['invert', 'Invert Y axis'],
  ['rumble', 'Controller vibration']
];

export function buildSettings({ set: S, save, sound, R, pace }) {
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
      if (k === 'fov') R.hfov = S.fov;
      if (k === 'vol') sound.setVol(S.vol);
      if (k === 'music') sound.setMusic(S.music);
      save();
    };
  }
  for (const e of $('setl').querySelectorAll('[data-c]'))
    e.onchange = () => {
      S[e.dataset.c] = e.checked;
      save();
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

const k = (...L) => L.map(n => `<kbd>${n}</kbd>`).join(' ');
const CONTROLS = [
  ['Move', k('W', 'A', 'S', 'D'), 'Left stick'],
  ['Sprint', k('Shift'), 'Press left stick'],
  ['Jump, again in the air', k('Space'), k('A')],
  ['Crouch, slide while sprinting', k('C', 'Ctrl'), k('B')],
  ['Shoot', 'Left mouse', k('RT')],
  ['Aim', 'Right mouse', k('LT')],
  ['Reload', k('R'), k('X')],
  ['Switch weapon', k('1', '2', '3') + ' or wheel', k('Y')],
  ['Frag grenade', k('Q'), k('LB')],
  ['Melee, pulls you in', k('E', 'V'), k('RB')],
  ['Ultimate when charged', k('F'), k('LB') + ' + ' + k('RB')],
  ['Inspect weapon', k('X'), 'D-pad up'],
  ['Scoreboard', k('Tab'), 'View'],
  ['Skip a replay', k('Space') + ' or left mouse', k('A')],
  ['Chat', k('T'), '']
];
export function buildControls() {
  $('keys').innerHTML = [['', '<em>Keyboard</em>', '<em>Controller</em>'], ...CONTROLS]
    .flat()
    .map(t => `<span>${t}</span>`)
    .join('');
}
