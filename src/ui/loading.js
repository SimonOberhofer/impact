// The loading screen while the game starts. It shows the headline exactly where the menu has it, so nothing jumps when the menu
// takes over, and it only moves things the browser can animate by itself: the start-up may block this thread, the picture keeps moving.
import { $ } from './dom.js';

/** the bar glides towards this share of the way. The release fills the first half while it downloads (see build.mjs) */
export const progress = v => ($('loadB').style.transform = `scaleX(${v})`);
/** What boot() does, in order: the share of the way at which it begins, and what the screen says. Only what really takes place then;
 *  something further that has to load is a line here and a step() in front of it. The download has its line in index.html and build.mjs */
const STEPS = {
  map: [0.55, 'Building the map'],
  models: [0.65, 'Building soldiers and weapons'],
  sounds: [0.8, 'Loading sounds'],
  graphics: [0.9, 'Preparing graphics']
};
/** seen once the browser has drawn a frame, so a breath() has to follow before the work */
export function step(name) {
  const [v, text] = STEPS[name];
  progress(v);
  $('loadT').textContent = text;
}
/** lets the browser draw a frame. A hidden tab draws none and slows its timers down, so nothing waits there */
export const breath = () =>
  new Promise(done => {
    const { port1, port2 } = new MessageChannel(),
      go = () => port2.postMessage(0);
    port1.onmessage = () => {
      port1.close();
      done();
    };
    if (document.hidden) return go();
    requestAnimationFrame(go);
    setTimeout(go, 100); // the tab may go into the background just now
  });
export const failed = text => {
  if ($('loadS')) $('loadS').className = 'err';
  if ($('loadT')) $('loadT').textContent = text;
};
/** fades out over the finished menu */
export function loaded() {
  progress(1);
  $('loadS').classList.add('off');
  setTimeout(() => $('loadS').remove(), 700);
}
