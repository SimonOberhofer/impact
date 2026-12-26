// Start-up, the glue between menu, network and match, and the frame loop.
import { Renderer } from './render.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { Haze } from './haze.js';
import { Blaze } from './blaze.js';
import { Sound } from './audio.js';
import { Litter } from './litter.js';
import { ViewModel } from './weapons/viewmodel.js';
import { Input } from './input.js';
import { Capture } from './capture.js';
import { Net } from './net.js';
import { Room } from './room.js';
import { Game } from './game.js';
import { Local } from './local.js';
import { MAPS, RANGE } from './maps/index.js';
import { LETTERS } from './game/zones.js';
import * as loadouts from './game/loadout.js';
import { cleanName } from './game/player.js';
import { POINTS, ranking } from './game/points.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Lobby } from './ui/lobby.js';
import { Stage } from './ui/stage.js';
import { boardHtml } from './ui/board.js';
import { remember } from './ui/report.js';
import { Finish } from './ui/finish.js';
import { Veil } from './ui/veil.js';
import { silhouettes } from './ui/silhouettes.js';
import { $, FONT, replay } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { breath, failed, loaded, progress, step as loading } from './ui/loading.js';
import { Pace, Tally } from './pace.js';
import { Effort } from './effort.js';
import { Stock } from './stock.js';
import * as data from './weapons/data.js';
import * as perks from './game/perks.js';
import { loadSettings, saveSettings } from './settings.js';
import { V, esc, pick } from './util.js';

if (!DEV) console.debug = () => {};
async function boot() {
  await Promise.race([
    Promise.all(['500 20px', '700 20px', '900 20px'].map(f => document.fonts.load(`${f} ${FONT}`))),
    new Promise(r => setTimeout(r, 1500))
  ]);
  loading('map');
  await breath();
  const S = loadSettings(),
    save = () => saveSettings(S),
    canvas = $('gl');
  let R;
  try {
    R = new Renderer(canvas);
  } catch {
    return failed('Your browser offers no WebGL. Turn on hardware acceleration or use a current Chrome, Edge or Firefox.');
  }
  R.hfov = S.fov;
  if (S.quality !== 'high') R.setQuality(S.quality);
  const sound = new Sound();
  sound.vol = S.vol;
  sound.music = S.music;
  await breath();
  const world = new World(R.gl, R.scene, pick(MAPS).id), // a different view behind the menu every time
    fx = new FX(R.scene, world, R.camera),
    vm = new ViewModel(R, sound),
    net = new Net(),
    input = new Input(canvas, S),
    cam = R.camera,
    pace = new Pace(S),
    effort = new Effort({ R, set: S, pace, note: t => ui.note(t) }),
    tally = new Tally(),
    haze = new Haze(R.scene, cam, world),
    blaze = new Blaze(R.scene, cam),
    ctx = { R, world, fx, haze, blaze, sound, vm, net, input, cam, pace, effort, tally, set: S, save },
    ui = {},
    game = new Game({ ...ctx, ui }),
    local = new Local({ ...ctx, game, hud: null }),
    hud = new Hud({ ...ctx, game, local });
  fx.litter = new Litter(R.scene, world, sound);
  local.hud = hud;
  game.local = local;
  const icons = silhouettes(R.gl).catch(() => ({})); // the game works without the pictures
  const stage = new Stage({ ...ctx, game }),
    menu = new Menu({ ...ctx, game, local, hud, stage }),
    lobby = new Lobby({ ...ctx, game, menu }),
    finish = new Finish({ game, hud, input }),
    veil = new Veil(game);

  const inMatch = () => game.phase === 'play' || game.phase === 'end',
    me = () => ({ name: cleanName(S.name) || 'Player', color: S.color, ...loadouts.cleanLoadout(loadouts.kitOf(S)) });
  let chatOpen = false,
    result = null,
    matchPoint = false,
    lastCall = false; // both are announced once per match
  const fresh = () => {
    result = null;
    matchPoint = lastCall = false;
  };

  // ---------- in and out of the running match
  const capture = new Capture({
    input,
    set: S,
    onLost: () => {
      if (menu.screen === null && inMatch() && !input.usingPad && !chatOpen) pause();
    },
    onFail: () => {
      if (!input.locked && menu.screen === null && !input.usingPad) $('click').hidden = false;
    }
  });
  const resume = () => {
    sound.init();
    menu.show(null);
    $('click').hidden = true;
    input.edge.clear(); // the key that closed the menu does nothing in the match
    return capture.take();
  };
  const pause = () => {
    capture.release();
    $('click').hidden = true;
    lobby.cover(); // whoever pauses may be streaming
    $('bToLobby').hidden = !game.isHost || game.practice;
    menu.show('pause');
  };
  const quickLoadout = () => {
    if (game.gunGame) return hud.toast('Gun Game', 'Every kill brings the next weapon');
    capture.release();
    $('click').hidden = true;
    menu.quickLoadout();
  };
  menu.resume = resume;
  menu.from.pause = null; // the way back from there is the match
  menu.capture = capture;
  input.onPadStart = () => {
    if (menu.screen === null) {
      if (inMatch()) pause();
    } else if (inMatch()) menu.back();
  };
  $('click').onclick = $('bRes').onclick = resume;
  addEventListener('beforeunload', e => {
    // leaving would hurt others, and Ctrl+W is one slip away while sliding forward
    if (inMatch() && (!net.alone || input.k.has('ControlLeft'))) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // ---------- starting, hosting, joining, leaving
  const config = () => ({
    mode: S.mode || 'ffa',
    anyMode: !S.mode,
    bots: S.roomBots,
    skill: S.skill,
    map: S.map || pick(MAPS).id,
    rot: S.mapVote ? 2 : S.map ? 0 : 1,
    streaks: S.streaks
  });
  const begin = async () => {
    stage.clear();
    const taken = resume();
    // loading the map keeps the page busy, and the click must not grow old before it has opened full screen
    if (S.full && !capture.full) await Promise.race([taken, new Promise(r => setTimeout(r, 2500))]);
    if (game.phase === 'lobby') game.goOn();
  };
  const alone = cfg => {
    if (room.busy) return;
    net.close();
    game.cfg = { ...config(), rot: S.map ? 0 : 1, streaks: true, ...cfg };
    game.openLobby(me());
    // friends can come in at any time; the range stays private
    if (!game.practice) room.announce();
    begin();
  };
  $('bSolo').onclick = () => alone({ bots: S.bots });
  $('bRange').onclick = () => alone({ mode: 'range', anyMode: false, map: RANGE.id, rot: 0, bots: 7 });
  $('bStart').onclick = begin;
  $('bHost').onclick = () => room.busy || room.open();
  const leaveMatch = () => {
    for (const id of ['top', 'board', 'dead', 'cam', 'click', 'finish']) $(id).hidden = true;
    result = null;
    ui.onHold(null);
    menu.announce(null);
    hud.clear();
  };
  const leave = msg => {
    room.quit();
    room.away();
    game.clear();
    game.phase = 'menu';
    game.isHost = true;
    game.myId = 0;
    capture.release();
    leaveMatch();
    menu.show('home');
    menu.stat(msg || '', !!msg);
  };
  $('bLeave').onclick = $('bQuit').onclick = () => leave();
  $('bToLobby').onclick = () => game.emit({ k: 'lobby' });

  const room = new Room({ net, game, menu, lobby, ui, me, leave, set: S, config });

  // ---------- what the match tells the interface
  const big = (t, s, sign) => {
    $('big').innerHTML = `${sign ? icon(sign) : ''}${esc(t)}<small>${esc(s || '')}</small>`;
    $('toast').className = '';
    replay($('big'), sign ? 'on long' : 'on');
  };
  Object.assign(ui, {
    /** the way into a match begins (see game/arrival.js) or is over (null) */
    onLoad(l) {
      if (l)
        room.arrived?.(); // the host has answered, the rest is up to this machine
      else if (menu.screen === null && !input.locked && !input.usingPad) capture.take(); // the mouse was let go meanwhile
      veil.show(l);
    },
    /** the map could not be built. Rather out in the open than half a match */
    onStuck: () => leave('The map could not be loaded. Please reload the page.'),
    lobby() {
      lobby.draw();
      if (menu.screen === 'maps') menu.maps.draw();
    },
    toLobby() {
      capture.release();
      leaveMatch();
      lobby.draw();
      menu.show('lobby');
    },
    /** the match stands still while the room changes hands */
    onHold(title, sub) {
      $('hold').hidden = !title || !inMatch();
      $('hold').innerHTML = title ? `<b>${esc(title)}</b><p>${esc(sub)}</p>` : '';
      lobby.hold = title ? `${title}. ${sub}.` : '';
      lobby.draw();
    },
    /** back in the same match, or the match goes on */
    onResume() {
      room.arrived?.();
      if (!game.hold) ui.onHold(null);
      else ui.onHold('The room has a new host', 'Waiting for the others');
      $('bToLobby').hidden = !game.isHost;
    },
    onInit() {
      room.arrived?.();
      room.seated();
      ui.onHold(null);
      menu.stat('');
      if (inMatch()) {
        remember({ game, world, net });
        tally.clear();
        $('top').hidden = false;
        stage.clear();
        local.reset();
        fresh();
        menu.show(null);
        $('click').hidden = false;
      } else {
        lobby.draw();
        menu.show('lobby');
      }
    },
    onStart() {
      stage.clear();
      local.reset();
      fresh();
      menu.announce(null);
      $('board').hidden = true;
      $('top').hidden = false;
      $('feed').innerHTML = '';
      menu.begun();
      if (menu.screen === 'lobby' || menu.screen === 'maps') {
        menu.show(null);
        capture.take();
      }
      remember({ game, world, net });
      tally.clear();
      big(world.def.name, `${game.mode.name}. ${game.mode.desc}`);
    },
    onEnd(w) {
      const m = game.me,
        team = game.teamWin,
        won = team ? w === m?.team : w === game.myId;
      const said = game.mode.names && team ? `${game.mode.names[w]} win` : '';
      const winner = team ? '' : game.players.get(w)?.name || '';
      result =
        team && w < 0
          ? { text: 'DRAW', sub: 'Nobody wins' }
          : won
            ? { text: 'VICTORY', sub: said || 'You win' }
            : { text: 'DEFEAT', sub: said ? said : team ? 'Your team loses' : `${winner} wins` };
      if (!sound.tune(won ? 'victory' : 'defeat')) sound.play(won ? 'win' : 'lose', { vol: 0.9 });
      $('dead').hidden = true;
      hud.hush();
      $('toast').className = $('big').className = ''; // the headline takes their place
      clearTimeout(hud.later);
      menu.announce(result.text);
    },
    score() {
      const last = game.mode.limit - 1;
      if (game.phase !== 'play' || matchPoint) return;
      let who;
      if (game.teamWin) {
        const t = game.mode.point ? game.teamScore.indexOf(last) : -1;
        if (t >= 0) who = t === game.me?.team ? 'We need one more' : 'They need one more';
      } else {
        const [t] = ranking(game);
        if (t?.score === last) who = t.id === game.myId ? 'One more!' : `${t.name} needs one more`;
      }
      if (!who) return;
      matchPoint = true;
      hud.toast('Match point', who);
      if (lastCall || !sound.tune('point')) sound.play('heavy', { vol: 0.5 });
    },
    note(t) {
      const d = document.createElement('div');
      d.textContent = t;
      $('notes').append(d);
      setTimeout(() => d.remove(), 4500);
    },
    /** somebody else calls in a streak */
    called(p, what) {
      const foe = game.me && game.enemy(game.me, p);
      ui.note(`${foe ? 'Enemy' : 'Friendly'} ${what}`);
      if (foe) sound.play('beep', { vol: 0.8, rate: 0.75, wet: 0.2 });
    },
    /** something about the goal of the match, in a line and with a sound */
    news(title, sub) {
      hud.toast(title, sub);
      sound.play('captured', { vol: 0.4, wet: 0.2, vary: 0 });
    },
    /** a round begins: which side one is on this time. It stays for the whole countdown, and in the first round takes the place of
     *  the map's name */
    begins(title, sub, sign) {
      big(title, sub, sign);
      sound.play('captured', { vol: 0.4, wet: 0.2, vary: 0 });
    },
    /** a round is over; t: the team that has won it */
    round(t, how) {
      const ours = t === game.me?.team;
      big(ours ? 'Round won' : 'Round lost', how);
      sound.play(ours ? 'captured' : 'lost', { vol: 0.6, wet: 0.2, vary: 0 });
    },
    tell(what, p) {
      const me = p === game.me;
      if (what === 'infected')
        big(me ? 'You are infected' : 'Infected', me ? 'Get them all with your knife' : `${p.name} has turned. Stay away and stay together`);
      if (what === 'last') big(me ? 'You are the last one' : 'One left', me ? 'Hold out until the time is up' : `Only ${p.name} is still standing`);
      if (what === 'juggernaut') {
        if (me) big('Juggernaut', 'They are all after you. Every kill is a point');
        else hud.toast(`${p.name} is the Juggernaut`, 'Bring it down');
      }
      sound.play(what === 'last' ? 'heavy' : 'turned', { vol: 0.6 });
    },
    captured({ z, t, by }) {
      const ours = t === game.me?.team;
      if (by.includes(game.myId)) {
        hud.award('Captured', `Zone ${LETTERS[z]}`, POINTS.capture);
      } else hud.toast(`${ours ? 'We have' : 'They have'} ${LETTERS[z]}`, '');
      sound.play(ours ? 'captured' : 'lost', { vol: 0.45, wet: 0.2, vary: 0 });
    },
    feed: (e, v, b) => hud.feed(e, v, b),
    /** a replay begins (see Hud.replay) or ends (null) */
    replay(r) {
      hud.replay(r);
      if (result) menu.announce(r || game.replay.busy ? null : result.text);
    },
    points(what, whom, n) {
      hud.award(what, whom, n);
    },
    chat(p, t) {
      const d = document.createElement('div');
      d.innerHTML = `<b style="color:${game.colorOf(p)}">${esc(p.name)}</b> ${esc(t)}`;
      $('chl').append(d);
      while ($('chl').children.length > 6) $('chl').firstChild.remove();
      setTimeout(() => d.remove(), 9000);
    }
  });

  // ---------- chat
  const closeChat = () => {
    $('chi').hidden = true;
    chatOpen = input.typing = false;
  };
  // in a window the browser takes Esc for itself and only frees the mouse; in full screen it arrives here
  input.onKey = e => {
    if (e.code !== 'Escape' || game.loading || performance.now() - capture.freed < 250) return;
    if (menu.screen === null) inMatch() && pause();
    else if (menu.screen !== 'pause' && menu.from[menu.screen] === undefined) capture.leave();
    // the browser frees the mouse once more at the end of this key press, so in a window it is taken a moment later
    else setTimeout(() => menu.screen && menu.back(), capture.full ? 0 : 150);
  };
  const openChat = () => {
    chatOpen = input.typing = true;
    input.k.clear();
    $('chi').hidden = false;
    $('chi').value = '';
    $('chi').focus();
  };
  $('chi').onkeydown = e => {
    e.stopPropagation();
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    const t = $('chi').value.trim();
    if (e.key === 'Enter' && t) game.req({ k: 'chat', t });
    $('chi').blur();
  };
  $('chi').onblur = () => {
    closeChat();
    if (!input.locked && inMatch() && !menu.screen) $('click').hidden = false;
  };

  // ---------- network
  const safely = fn => {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  };
  net.onSignal = () => lobby.draw();
  net.onMsg = (id, m) =>
    safely(() => {
      if (game.isHost) {
        game.handle(id, m);
        if (m?.k === 'hello') room.seated(); // from now on a reload leads back: somebody is waiting
      } else if (m && m.k) game.on(m);
    });
  net.onState = (id, b) => safely(() => game.gotState(id, b));

  // ---------- silent while another window or tab is in front
  const listen = () => sound.setAway(S.muteAway && (document.hidden || !document.hasFocus()));
  for (const e of ['focus', 'blur']) addEventListener(e, listen);
  document.addEventListener('visibilitychange', listen);
  listen();

  // ---------- frame loop
  addEventListener('resize', () => {
    R.resize();
    hud.resize();
    menu.title.resize();
  });
  let last = performance.now(),
    simLast = last;
  /** its own key closes the loadout again; on the controller LB and RB switch, A and B close */
  const loadoutKeys = I => {
    const pad = input.padHit,
      by = pad ? pad[5] - pad[4] : 0;
    if (by) menu.loadout.step(by);
    if (!menu.loadout.quick || !(I.loadout || pad?.[0] || pad?.[1])) return;
    if (I.loadout) while (menu.loadout.up()); // the key leads back into the match from anywhere on the page
    menu.back();
  };
  /** alone against bots a menu stops the match. With others in the room it goes on, and so it does behind the loadout key */
  const paused = () => !game.loading && inMatch() && net.alone && menu.screen !== null && !(menu.screen === 'loadout' && menu.loadout.quick);
  const step = (dt, vis) => {
    // behind the cover there is time, over a menu half of what there is between two pictures, and next to nothing beside the films
    game.work(game.loading ? 45 : !vis ? 50 : inMatch() ? 2.5 : Math.max(4, 500 / (pace.rate || 60)));
    let I = input.poll();
    if (I.chat && !chatOpen && inMatch() && !menu.screen && !net.alone) openChat();
    if (I.loadout && menu.screen === null && !chatOpen && game.phase === 'play') quickLoadout();
    else if (menu.screen === 'loadout') loadoutKeys(I);
    if (menu.screen !== null || chatOpen || !$('click').hidden) I = input.idle(I);
    if (paused()) return I;
    game.update(dt, vis);
    if (I.vote >= 0 && finish.open && game.vote) game.req({ k: 'vote', i: I.vote });
    if (inMatch() && !game.hold && !game.loading) local.update(dt, I);
    if (game.phase === 'play' && game.left < 30 && !lastCall) {
      lastCall = true;
      hud.toast('30 seconds left');
      sound.tune('final');
    }
    return I;
  };
  /** the weapon in front of the picture: in the own life and through the eyes of a killer */
  const hands = () => !game.winners.on && (game.replay.clip ? !game.replay.outside : !!game.me?.alive);
  const menuView = dt => {
    R.final.u.hurt.value = R.final.u.low.value = R.final.u.flash.value = R.final.u.scope.value = R.final.u.kill.value = 0;
    sound.setLow(0);
    if (menu.screen === 'maps') stage.survey(dt);
    else
      stage.scene(
        dt,
        menu.screen === 'home' || menu.screen === 'lobby' ? menu.screen : menu.screen === 'loadout' ? 'loadout' : stage.last || 'home',
        hud.overlay
      );
    if (menu.screen === 'home' || menu.screen === 'lobby') stage.last = menu.screen;
    sound.listener(cam.position, V(0, 0, -1).applyQuaternion(cam.quaternion));
  };
  /** what lies over the whole picture: the scoreboard while its key is held, and the end of the match */
  const panels = (play, score) => {
    const board = play && menu.screen === null && score;
    $('board').classList.toggle('res', !!result);
    if (board) hud.txt('board', boardHtml(game, net, result), true);
    $('board').hidden = !board;
    finish.draw(!!result && play && menu.screen === null && !game.replay.busy, board, result);
  };
  const frame = now => {
    requestAnimationFrame(frame);
    if (!pace.tick(now)) return;
    const real = (now - last) / 1000,
      dt = Math.min(real, 0.1);
    last = now;
    if (dt <= 0) return;
    simLast = performance.now();
    const still = paused();
    if (!still) world.update(dt);
    const I = step(dt, true),
      play = inMatch();
    veil.frame(menu.screen === 'maps');
    if (game.loading) return menu.frame(dt); // it draws its own pictures
    R.vmVisible = play && hands();
    if (!still) hud.draw(dt);
    if (!play) menuView(dt);
    stage.rackUp(dt, menu.screen === 'loadout');
    if (!still) fx.update(dt);
    panels(play, I.score);
    menu.frame(dt);
    sound.setScene(play ? world.def.sounds || world.id : null);
    sound.setEnding(play ? game.winners.on || game.replay.backing : 0, !game.winners.on);
    if (!menu.covered) R.render(dt);
    hud.txt('fps', S.showFps ? `${pace.fps} FPS` : '');
    if (play && menu.screen === null && document.hasFocus()) {
      effort.tick(real);
      tally.add(real * 1000, performance.now() - simLast);
    } else effort.clear();
  };
  // the driver has thrown everything away, and what was drawn once on the card is gone for good
  R.gl.domElement.addEventListener('webglcontextlost', () => {
    capture.release();
    veil.broken();
  });
  // keeps the match alive for everyone else when this tab is in the background
  try {
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' })));
    w.onmessage = () => {
      const n = performance.now();
      if (n - simLast < 90) return;
      let dt = Math.min((n - simLast) / 1000, 0.5);
      simLast = last = n;
      for (; dt > 0; dt -= 0.05) if (inMatch() || game.phase === 'lobby') step(Math.min(dt, 0.05), false);
    };
  } catch {
    // without a worker the match simply pauses with the tab
  }

  const stock = new Stock({ R, world, fx, vm, cam, game });
  if (DEV)
    window.NG = {
      game,
      local,
      net,
      room,
      S,
      R,
      vm,
      hud,
      input,
      fx,
      world,
      ui,
      menu,
      stage,
      pace,
      stock,
      rules: { ...data, ...loadouts, ...perks },
      step,
      resume,
      capture,
      show: s => menu.show(s),
      sound,
      frame: dt => {
        world.update(dt);
        const I = step(dt, true);
        fx.update(dt);
        hud.draw(dt);
        if (inMatch()) panels(true, I.score);
        R.vmVisible = hands();
        R.render(dt);
      }
    };
  loading('models');
  await breath();
  menuView(0.001); // puts the soldier on the stage, so that he is warmed up as well
  let models = 0;
  for (const _ of stock.build()) if (!(++models % 6)) (progress(Math.min(0.75, 0.65 + models * 0.0013)), await breath());
  const ready = stock.compile();
  loading('sounds');
  await sound.load(breath); // the graphics driver compiles meanwhile
  loading('graphics');
  Object.assign(hud.icons, await icons);
  (await ready)();
  await breath();
  menuView(0.001);
  R.vmVisible = false;
  R.render(0.001);
  await breath();
  menu.show('home');
  menu.frame(0); // the headline has to be there before the loading screen lets go of it
  if (!room.invitation()) room.reloaded();
  await breath();
  requestAnimationFrame(t => {
    last = t;
    requestAnimationFrame(frame);
    loaded();
    if (DEV) window.READY = 1;
  });
}

boot().catch(e => {
  console.error(e);
  failed('Something went wrong while starting. Please reload the page.');
});
