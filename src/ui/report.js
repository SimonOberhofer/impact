// "Report a bug": opens a new issue in the repository on GitHub with everything filled in that the game knows itself.
// Nothing is sent by that, the player reads it and presses the button there. No names, no room code, no file paths.
import { $ } from './dom.js';
import { icon } from './icons.js';
import { SKILLS } from './menu.js';

const errors = [];
addEventListener('error', e => note(e.message));
addEventListener('unhandledrejection', e => note(e.reason?.message));
function note(text) {
  const t = String(text || '').replace(/\b(file|blob|https?):\S+/g, '');
  if (t && !errors.includes(t)) errors.push(t.slice(0, 200));
  if (errors.length > 3) errors.shift();
}

/** the match that runs or ran last, in words. Kept because most people write only afterwards */
let last = null;
export function remember({ game, world, net }) {
  const { cfg, roster } = game,
    bots = roster.filter(p => p.bot).length;
  last = [
    ['Map', world.def.name],
    ['Mode', game.mode.name],
    ['Players', `${roster.length - bots}, and ${bots} bots${bots ? ` (${SKILLS[cfg.skill]})` : ''}`],
    ['Connection', net.alone ? 'Alone against bots' : game.isHost ? 'Room, as the host' : 'Room, as a guest']
  ];
}
function reportUrl({ set: S, R, tally }) {
  const gl = R.gl.getContext(),
    gpu = gl.getExtension('WEBGL_debug_renderer_info'),
    { width, height } = R.gl.domElement,
    facts = [
      ...(last || [['Map', 'None, in the menu']]),
      ['Version', `${RELEASE} (${BUILD})`],
      ['Browser', navigator.userAgent],
      [
        'Graphics',
        `${S.quality}${R.quality === S.quality ? '' : `, lowered to ${R.quality}`}, ${innerWidth} x ${innerHeight}, drawn in ${width} x ${height}, ${gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : 'unknown card'}`
      ],
      ...(tally.text ? [['Pace', tally.text]] : []),
      ...errors.map(e => ['Error', e])
    ],
    body = `**What happened?**\n\n\n**How can it be repeated?**\n\n\n---\n${facts.map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`,
    title = last ? `${last[0][1]}: ` : '';
  return `${REPO}/issues/new?${new URLSearchParams({ title, body })}`;
}
/** the small bug beside the version. A build that knows no repository has none */
export function reportButton(ctx) {
  const b = $('bBug');
  b.innerHTML = icon('bug');
  b.title = 'Report a bug';
  b.setAttribute('aria-label', b.title);
  b.hidden = !REPO;
  b.onclick = () => open(reportUrl(ctx), '_blank', 'noopener');
}
