// Start-up, the glue between menu, network and match, and the frame loop.
import { Renderer } from './render.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { ViewModel } from './weapons/viewmodel.js';
import { WEAPONS } from './weapons/data.js';
import { Input } from './input.js';
import { Net, cleanCode } from './net.js';
import { Game } from './game.js';
import { Local } from './local.js';
import { MAPS } from './maps/index.js';
import { LETTERS } from './game/zones.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Lobby } from './ui/lobby.js';
import { Stage } from './ui/stage.js';
import { boardHtml } from './ui/board.js';
import { silhouettes } from './ui/silhouettes.js';
import { $, FONT, replay } from './ui/dom.js';
import { loadSettings, saveSettings } from './settings.js';
import { V, esc, pick } from './util.js';

if (!DEV) console.debug = () => {};
const JOIN_ERRORS = {
  abort: '',
  notfound: 'No room with this code. Is the game still open on the other side?',
  full: 'The room is full.',
  version: 'You have different versions. Both sides need the same file.',
  offline: 'No connection to the matchmaking service. Check your internet.',
  nat: 'Room found, but your routers refuse a direct connection. Often helps: a phone hotspot on one side, no VPN, or someone else opens the room.'
};

async function boot() {
  await Promise.race([
    Promise.all(['500 20px', '700 20px', '900 20px'].map(f => document.fonts.load(`${f} ${FONT}`))),
    new Promise(r => setTimeout(r, 1500))
  ]);
  await new Promise(r => setTimeout(r, 30));
  const S = loadSettings(),
    save = () => saveSettings(S),
    canvas = $('gl');
  let R;
  try {
    R = new Renderer(canvas);
  } catch {
    $('loadS').lastElementChild.textContent = 'Your browser offers no WebGL. Turn on hardware acceleration or use a current Chrome, Edge or Firefox.';
    return;
  }
  R.hfov = S.fov;
  if (S.quality !== 'high') R.setQuality(S.quality);
  const sound = new Sound();
  sound.vol = S.vol;
  sound.music = S.music;
  const world = new World(R.gl, R.scene, pick(MAPS).id), // a different view behind the menu every time
    fx = new FX(R.scene, world, R.camera),
    vm = new ViewModel(R, sound),
    net = new Net(),
    input = new Input(canvas, S),
    cam = R.camera,
    ctx = { R, world, fx, sound, vm, net, input, cam, set: S, save },
    ui = {},
    game = new Game({ ...ctx, ui }),
    local = new Local({ ...ctx, game, hud: null }),
    hud = new Hud({ ...ctx, game, local });
  local.hud = hud;
  game.local = local;
  Object.assign(hud.icons, silhouettes(R.gl));
  const stage = new Stage({ ...ctx, game }),
    menu = new Menu({ ...ctx, game, hud, stage }),
    lobby = new Lobby({ ...ctx, game });

  const inMatch = () => game.phase === 'play' || game.phase === 'end',
    me = () => ({ name: S.name.trim().slice(0, 16) || 'Player', color: S.color, pri: S.pri, spe: S.spe, ult: S.ult });
  let chatOpen = false,
    joining = false,
    result = null,
    matchPoint = false;

  // ---------- mouse capture and pause
  const resume = () => {
    sound.init();
    menu.show(null);
    $('click').hidden = true;
    if (S.full && !document.fullscreenElement)
      document.documentElement
        .requestFullscreen?.({ navigationUI: 'hide' })
        .then(() =>
          navigator.keyboard?.lock?.(
            ['W', 'A', 'S', 'D', 'Q', 'E', 'R', 'F'].map(k => 'Key' + k).concat('Tab', 'ControlLeft', 'Space', 'Digit1', 'Digit2', 'Digit3')
          )
        )
        .catch(() => {});
    capture();
  };
  const capture = () =>
    input.lock().then(ok => {
      if (!ok && !input.locked && !menu.screen && !input.usingPad) $('click').hidden = false;
    });
  const pause = () => {
    $('pcode').textContent = net.role ? `Room ${net.code}` : '';
    $('bToLobby').hidden = !game.isHost;
    menu.show('pause');
  };
  input.onLock = on => {
    if (on) $('click').hidden = true;
    else if (menu.screen === null && inMatch() && !input.usingPad && !chatOpen) pause();
  };
  input.onPadStart = () => {
    if (menu.screen === 'pause') resume();
    else if (menu.screen === null) {
      input.unlock();
      pause();
    }
  };
  $('click').onclick = $('bRes').onclick = resume;
  addEventListener('beforeunload', e => {
    // leaving would hurt others, and Ctrl+W is one slip away while sliding forward
    if (inMatch() && (net.role || input.k.has('ControlLeft'))) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  addEventListener('pagehide', () => net.close());

  // ---------- starting, hosting, joining, leaving
  const config = bots => ({ mode: S.mode, bots, skill: S.skill, map: S.map || pick(MAPS).id, rot: S.map ? 0 : 1 });
  const begin = () => {
    stage.clear();
    resume();
    game.start();
  };
  $('bSolo').onclick = () => {
    if (joining) return;
    net.close();
    game.cfg = config(S.bots);
    game.openLobby(me());
    begin();
  };
  $('bStart').onclick = begin;
  $('bHost').onclick = async () => {
    if (joining) return;
    game.cfg = config(S.roomBots);
    game.openLobby(me());
    menu.show('lobby');
    lobby.offline = false;
    const code = net.host();
    lobby.draw();
    const c = await code;
    lobby.draw();
    setTimeout(() => {
      if (net.code !== c || net.sig?.up) return;
      lobby.offline = true;
      lobby.status();
    }, 9000);
  };
  $('code').oninput = e => (e.target.value = cleanCode(e.target.value));
  $('fJoin').onsubmit = async e => {
    e.preventDefault();
    const c = cleanCode($('code').value),
      busy = on => {
        joining = on;
        $('fJoin').lastElementChild.textContent = on ? 'Cancel' : 'Join';
        $('bSolo').disabled = $('bHost').disabled = on;
      };
    if (joining) return net.close();
    if (c.length !== 6) return menu.stat('A room code has six characters.', 1);
    busy(true);
    net.onStatus = t => menu.stat(t);
    try {
      game.joinAs(-1);
      await net.join(c);
      menu.stat('Connected, waiting for the host');
      net.send(0, { k: 'hello', ...me() });
      setTimeout(() => {
        if (game.myId !== -1 || joining) return;
        net.close();
        game.phase = 'menu';
        menu.stat('The host does not answer. Please try again.', 1);
      }, 8000);
    } catch (x) {
      net.close();
      game.phase = 'menu';
      menu.stat(JOIN_ERRORS[x.message] ?? 'That did not work. Please try again.', 1);
      if (DEV) console.log('join failed', x.message);
    }
    busy(false);
  };
  const leaveMatch = () => {
    for (const id of ['top', 'board', 'dead', 'cam', 'click']) $(id).hidden = true;
    result = null;
    menu.announce(null);
    hud.clear();
  };
  const leave = msg => {
    net.close();
    game.clear();
    game.phase = 'menu';
    game.isHost = true;
    game.myId = 0;
    input.unlock();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    leaveMatch();
    menu.show('home');
    menu.stat(msg || '', !!msg);
  };
  $('bLeave').onclick = $('bQuit').onclick = () => leave();
  $('bToLobby').onclick = () => game.emit({ k: 'lobby' });

  // ---------- what the match tells the interface
  const big = (t, s) => {
    $('big').innerHTML = `${esc(t)}<small>${esc(s || '')}</small>`;
    replay($('big'));
  };
  Object.assign(ui, {
    lobby: () => lobby.draw(),
    toLobby() {
      input.unlock();
      leaveMatch();
      menu.show('lobby');
      lobby.draw();
    },
    onInit() {
      menu.stat('');
      if (inMatch()) {
        $('top').hidden = false;
        stage.clear();
        local.reset();
        menu.show(null);
        $('click').hidden = false;
      } else {
        menu.show('lobby');
        lobby.draw();
      }
    },
    onStart() {
      stage.clear();
      local.reset();
      hud.shots = hud.hits = 0;
      result = null;
      matchPoint = false;
      menu.announce(null);
      $('board').hidden = true;
      $('top').hidden = false;
      $('feed').innerHTML = '';
      if (menu.screen && !input.locked) {
        menu.show(null);
        capture();
      }
      big(world.def.name, `${game.mode.name}. ${game.mode.desc}`);
    },
    onEnd(w) {
      const m = game.me,
        team = game.mode.team,
        won = team ? w === m?.team : w === game.myId;
      const winner = team ? '' : game.players.get(w)?.name || '';
      result =
        team && w < 0
          ? { text: 'DRAW', sub: 'Nobody wins' }
          : won
            ? { text: 'VICTORY', sub: 'You win' }
            : { text: 'DEFEAT', sub: team ? 'Your team loses' : `${winner} wins` };
      sound.play(won ? 'win' : 'lose', { vol: 0.9 });
      $('dead').hidden = true;
      hud.hush();
      menu.announce(result.text);
    },
    score() {
      if (game.mode.team || game.phase !== 'play' || matchPoint) return;
      const t = game.roster.sort((a, b) => b.score - a.score)[0];
      if (t?.score !== game.mode.limit - 1) return;
      matchPoint = true;
      hud.toast('Match point', t.id === game.myId ? 'One more!' : `${t.name} needs one more`);
      sound.play('heavy', { vol: 0.5 });
    },
    note(t) {
      const d = document.createElement('div');
      d.textContent = t;
      $('notes').append(d);
      setTimeout(() => d.remove(), 4500);
    },
    captured({ z, t, by }) {
      const ours = t === game.me?.team;
      if (by.includes(game.myId)) {
        hud.award('Captured', `Zone ${LETTERS[z]}`, 100);
        local.sup = Math.min(1, local.sup + 0.06);
      } else hud.toast(`${ours ? 'We have' : 'They have'} ${LETTERS[z]}`, '');
      sound.play(ours ? 'medal' : 'heavy', { vol: 0.45, wet: 0.2, vary: 0 });
    },
    feed: (e, v, b) => hud.feed(e, v, b),
    /** a replay begins (see Hud.replay) or ends (null) */
    replay(r) {
      hud.replay(r);
      if (result) menu.announce(r ? null : result.text);
    },
    points(a, b) {
      hud.points(a, b);
      local.sup = Math.min(1, local.sup + 0.03);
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
  input.onKey = e => {
    if (e.code === 'Escape' && menu.screen === 'pause') return resume();
    if ((e.code === 'Enter' || e.code === 'KeyT') && inMatch() && !menu.screen && net.role) {
      e.preventDefault();
      chatOpen = input.typing = true;
      input.k.clear();
      $('chi').hidden = false;
      $('chi').value = '';
      $('chi').focus();
    }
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
      if (game.isHost) game.handle(id, m);
      else if (m && m.k) game.on(m);
    });
  net.onState = (id, b) => safely(() => game.gotState(id, b));
  net.onLeave = id => {
    if (game.isHost) {
      game.drop(id);
      game.fillBots();
    } else if (id === 0 && !joining) leave('The host has closed the room or the connection is gone.');
  };

  // ---------- frame loop
  addEventListener('resize', () => {
    R.resize();
    hud.resize();
    menu.title.resize();
  });
  let last = performance.now(),
    simLast = last;
  const step = (dt, vis) => {
    let I = input.poll();
    if (menu.screen !== null || chatOpen || !$('click').hidden) I = input.idle(I);
    game.update(dt, vis);
    if (inMatch()) local.update(dt, I);
    return I;
  };
  const menuView = dt => {
    R.final.u.hurt.value = R.final.u.low.value = R.final.u.flash.value = R.final.u.scope.value = R.final.u.kill.value = 0;
    sound.setLow(0);
    stage.scene(
      dt,
      menu.screen === 'home' || menu.screen === 'lobby' ? menu.screen : menu.screen === 'loadout' ? 'loadout' : stage.last || 'home',
      hud.overlay
    );
    if (menu.screen === 'home' || menu.screen === 'lobby') stage.last = menu.screen;
    sound.listener(cam.position, V(0, 0, -1).applyQuaternion(cam.quaternion));
  };
  const frame = now => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (dt <= 0) return;
    simLast = performance.now();
    world.update(dt);
    const I = step(dt, true),
      play = inMatch();
    R.vmVisible = play && (!!game.replay.clip || !!game.me?.alive);
    hud.draw(dt);
    if (!play) menuView(dt);
    stage.rackUp(dt, menu.screen === 'loadout');
    fx.update(dt);
    const board = play && menu.screen === null && (I.score || (result && !game.replay.busy));
    $('board').classList.toggle('res', !!result);
    if (board) hud.txt('board', boardHtml(game, net, hud, result), true);
    $('board').hidden = !board;
    menu.frame(dt);
    sound.setPad(!play);
    R.render(dt);
    watch(dt, play);
  };
  // lowers resolution, then quality, when the machine cannot keep up
  let slow = 0,
    frames = 0,
    span = 0;
  const watch = (dt, play) => {
    span += dt;
    frames++;
    if (span <= 3) return;
    const fps = frames / span;
    span = frames = 0;
    if (!play || !document.hasFocus() || fps >= 48) slow = 0;
    else if (++slow >= 2) {
      slow = 0;
      if (R.scale > 0.7) {
        R.scale = Math.max(0.65, R.scale - 0.15);
        R.resize();
      } else if (R.quality !== 'low') {
        R.scale = 1;
        R.setQuality(R.quality === 'high' ? 'medium' : 'low');
        ui.note('Graphics lowered to keep it smooth');
      }
    }
  };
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

  menu.show('home');
  const invite = cleanCode(location.hash.slice(1));
  if (invite.length === 6) {
    $('code').value = invite;
    menu.stat('You are invited. Check your name and press Join.');
  }
  if (DEV)
    window.NG = {
      game,
      local,
      net,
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
      step,
      resume,
      show: s => menu.show(s),
      sound,
      frame: dt => {
        world.update(dt);
        step(dt, true);
        fx.update(dt);
        hud.draw(dt);
        R.vmVisible = !!game.replay.clip || !!game.me?.alive;
        R.render(dt);
      }
    };
  warmUp({ R, vm, fx, cam, game });
  requestAnimationFrame(t => {
    last = t;
    requestAnimationFrame(frame);
    $('loadS').classList.add('off');
    setTimeout(() => $('loadS').remove(), 700);
    if (DEV) window.READY = 1;
  });
}

/** compiles every shader up front so that the first fight does not hitch */
function warmUp({ R, vm, fx, cam, game }) {
  const a = game.avatar({ id: 1, color: '#fff', team: 0, s: {} });
  a.g.position.set(0, -50, 0);
  const guns = Object.keys(WEAPONS).map(id => [id, vm.model(id).group]);
  for (const [, g] of guns) g.visible = true;
  cam.position.set(20, 5, 10);
  cam.lookAt(0, 3, 0);
  fx.sparks(V(0, 4, 0), V(0, 1, 0), 3, [1, 1, 1]);
  fx.ball(V(0, 4, 0), 1, [1, 1, 1], 0.05);
  R.vmVisible = true;
  fx.update(0.001);
  R.render(0.001);
  for (const [id, g] of guns) g.visible = id === vm.id;
  a.dispose();
}

boot().catch(e => {
  console.error(e);
  const l = $('loadS');
  if (l) l.lastElementChild.textContent = 'Something went wrong while starting. Please reload the page.';
});
