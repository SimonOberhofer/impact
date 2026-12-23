import * as THREE from 'three';
import { Renderer } from './render.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { ViewModel } from './viewmodel.js';
import { Input } from './input.js';
import { Net, cleanCode } from './net.js';
import { Game, MODES, COLORS, TEAMCOL, TEAMNAME } from './game.js';
import { Local } from './local.js';
import { Hud } from './hud.js';
import { MODELS } from './models.js';
import { WEAPONS, PRIMARY, SPECIAL } from './weapons.js';
import { MAPS } from './maps/index.js';
import { V, esc, clamp, lerp, damp, pick, smooth } from './util.js';

const $ = id => document.getElementById(id),
  B = document.body;
const DEF = {
  name: '',
  color: COLORS[0],
  pri: 'sonntag',
  spe: 'tuer',
  sens: 1,
  adsSens: 1,
  padSens: 5,
  fov: 100,
  vol: 0.7,
  music: 0.5,
  quality: 'high',
  adsToggle: false,
  autoSprint: false,
  invert: false,
  rumble: true,
  shake: 1,
  full: true,
  mode: 'ffa',
  bots: 5,
  roomBots: 0,
  skill: 1,
  map: ''
};
const S = { ...DEF };
try {
  Object.assign(S, JSON.parse(localStorage.getItem('nachglut') || '{}'));
} catch {}
const save = () => {
  try {
    localStorage.setItem('nachglut', JSON.stringify(S));
  } catch {}
};
if (!WEAPONS[S.pri] || WEAPONS[S.pri].slot !== 0) S.pri = 'sonntag';
if (!WEAPONS[S.spe] || WEAPONS[S.spe].slot !== 1) S.spe = 'tuer';
S.mode = 'ffa';
if (!MAPS.some(m => m.id === S.map)) S.map = '';
if (!S.name) S.name = pick(['Glühwurm', 'Funkenflug', 'Aschenbrödel', 'Zündkerze', 'Streichholz']);

if (!DEV) console.debug = () => {};
async function boot() {
  await Promise.race([
    document.fonts.ready.then(() =>
      Promise.all(['500 20px', '600 20px', '700 20px', 'italic 800 20px'].map(f => document.fonts.load(f + ' "Barlow Condensed"')))
    ),
    new Promise(r => setTimeout(r, 1500))
  ]);
  await new Promise(r => setTimeout(r, 30));
  const canvas = $('gl');
  let R;
  try {
    R = new Renderer(canvas);
  } catch {
    $('loadS').innerHTML =
      '<b>NACHGLUT</b><span>Dein Browser zeigt kein WebGL. Schalte die Hardwarebeschleunigung ein oder nimm einen aktuellen Chrome, Edge oder Firefox.</span>';
    return;
  }
  R.hfov = S.fov;
  if (S.quality !== 'high') R.setQuality(S.quality);
  const sound = new Sound();
  sound.vol = S.vol;
  sound.music = S.music;
  const world = new World(R.gl, R.scene),
    fx = new FX(R.scene, world),
    vm = new ViewModel(R, sound),
    net = new Net(),
    input = new Input(canvas, S);
  const cam = R.camera;
  const ctx = { R, world, fx, sound, vm, net, input, cam, set: S };
  const ui = {};
  const game = new Game({ ...ctx, ui });
  const local = new Local({ ...ctx, game, hud: null });
  const hud = new Hud({ ...ctx, game, local });
  local.hud = hud;
  game.local = local;
  // ---------- weapon silhouettes for menus and HUD
  {
    const sc = new THREE.Scene(),
      W = 384,
      H = 144,
      rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }),
      oc = new THREE.OrthographicCamera(-0.5, 0.5, 0.1875, -0.1875, 0.1, 5),
      mt = new THREE.MeshBasicMaterial({ color: 0xffffff });
    sc.overrideMaterial = mt;
    oc.position.set(-2, 0, 0);
    oc.lookAt(0, 0, 0);
    for (const id in MODELS) {
      const m = MODELS[id](),
        g = m.group;
      g.traverse(o => {
        if (o.userData.label) o.visible = false;
      });
      for (const n of ['loader', 'shell']) if (m.parts[n]) m.parts[n].visible = false;
      sc.add(g);
      const b = new THREE.Box3().setFromObject(g),
        c = b.getCenter(V()),
        s = b.getSize(V());
      g.position.sub(c);
      const k = Math.max(s.z, (s.y * W) / H) * 0.52;
      oc.left = -k;
      oc.right = k;
      oc.top = (k * H) / W;
      oc.bottom = (-k * H) / W;
      oc.updateProjectionMatrix();
      R.gl.setRenderTarget(rt);
      R.gl.setClearColor(0, 0);
      R.gl.clear();
      R.gl.render(sc, oc);
      const px = new Uint8Array(W * H * 4);
      R.gl.readRenderTargetPixels(rt, 0, 0, W, H, px);
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const im = cv.getContext('2d').createImageData(W, H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const a = (y * W + x) * 4,
            d = ((H - 1 - y) * W + (W - 1 - x)) * 4;
          im.data[d] = im.data[d + 1] = im.data[d + 2] = 255;
          im.data[d + 3] = px[a + 3];
        }
      cv.getContext('2d').putImageData(im, 0, 0);
      hud.icons[id] = cv.toDataURL();
      sc.remove(g);
    }
    R.gl.setRenderTarget(null);
    R.gl.setClearColor(0, 1);
    rt.dispose();
  }
  // ---------- screens
  let screen = 'home',
    back = 'home',
    lastErr = 0;
  const secs = ['home', 'lobby', 'pause', 'sett', 'help'];
  const show = s => {
    screen = s;
    for (const q of secs) $(q).hidden = q !== s;
    B.classList.toggle('m', !!s);
    B.classList.toggle('w', !!s);
    document.exitFullscreen && 0;
    input.unlockable = !s;
  };
  const inMatch = () => game.phase === 'play' || game.phase === 'end';
  const stat = (t, err) => {
    $('stat').textContent = t || '';
    $('stat').classList.toggle('err', !!err);
  };
  const resume = () => {
    sound.init();
    show(null);
    $('click').hidden = true;
    wantLock = true;
    if (S.full && !document.fullscreenElement)
      document.documentElement
        .requestFullscreen?.({ navigationUI: 'hide' })
        .then(() =>
          navigator.keyboard?.lock?.([
            'KeyW',
            'KeyA',
            'KeyS',
            'KeyD',
            'KeyQ',
            'KeyE',
            'KeyR',
            'KeyF',
            'Tab',
            'ControlLeft',
            'Space',
            'Digit1',
            'Digit2',
            'Digit3'
          ])
        )
        .catch(() => {});
    input.lock().then(ok => {
      if (!ok && !input.locked && !screen && !input.usingPad) $('click').hidden = false;
    });
  };
  let wantLock = false;
  input.onLock = on => {
    if (on) {
      $('click').hidden = true;
      return;
    }
    if (screen === null && inMatch() && !input.usingPad) {
      if (chatOpen) return;
      openPause();
    }
  };
  const openPause = () => {
    $('pcode').textContent = net.role ? `Raumcode: ${net.code}` : '';
    $('bToLobby').hidden = !game.isHost;
    show('pause');
    loadout('load2');
    showGun(S.pri);
  };
  input.onPadStart = () => {
    if (screen === 'pause') resume();
    else if (screen === null) {
      input.unlock();
      openPause();
    }
  };
  $('click').onclick = resume;
  addEventListener('beforeunload', e => {
    if (inMatch() && net.role) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  addEventListener('pagehide', () => net.close());
  // ---------- loadout and showcase
  let showId = S.pri,
    showG = null,
    showT = 0;
  const stage = new THREE.Group();
  R.vmScene.add(stage);
  const showGun = id => {
    if (showG && showId === id) return;
    showId = id;
    if (showG) stage.remove(showG);
    const m = MODELS[id]();
    for (const n of ['loader', 'shell']) if (m.parts[n]) m.parts[n].visible = false;
    showG = new THREE.Group();
    const c = new THREE.Box3().setFromObject(m.group).getCenter(V());
    m.group.position.sub(c);
    showG.add(m.group);
    stage.add(showG);
    showG.userData.len = m.len;
    showT = 0;
    const w = WEAPONS[id];
    $('shT').textContent = w.type;
    $('shN').textContent = w.name;
    $('shD').textContent = w.desc;
    const bar = (n, v) => `<span>${n}</span><i style="--v:${clamp(v, 0.04, 1) * 100}%"></i>`;
    $('shB').innerHTML =
      bar('Schaden', { sonntag: 0.62, dauer: 0.22, amts: 0.36, tuer: 0.95, gluh: 0.85, fern: 1, polter: 1 }[id]) +
      bar('Reichweite', w.r1 / 90) +
      bar('Tempo', w.mode === 'burst' ? 0.62 : w.rpm / 640) +
      bar('Magazin', w.mag / 34);
  };
  const loadout = el => {
    const row = (L, k) =>
      `<div class="lg">${L.map(id => `<button data-w="${id}" data-k="${k}" class="${S[k] === id ? 'on' : ''}" title="${esc(WEAPONS[id].desc)}"><img src="${hud.icons[id]}" alt="">${WEAPONS[id].name}</button>`).join('')}</div>`;
    $(el).innerHTML = row(PRIMARY, 'pri') + row(SPECIAL, 'spe');
    $(el)
      .querySelectorAll('button')
      .forEach(b => {
        b.onclick = () => {
          S[b.dataset.k] = b.dataset.w;
          save();
          sound.init();
          sound.play('uiok');
          showGun(b.dataset.w);
          loadout(el);
          if (game.phase !== 'menu') game.req({ k: 'load', pri: S.pri, spe: S.spe });
        };
        b.onmouseenter = () => {
          sound.play('ui');
          showGun(b.dataset.w);
        };
      });
  };
  const me = () => ({ name: S.name.trim().slice(0, 16) || 'Gast', color: S.color, pri: S.pri, spe: S.spe });
  // ---------- home
  $('name').value = S.name;
  $('name').oninput = e => {
    S.name = e.target.value;
    save();
  };
  const cols = () => {
    $('cols').innerHTML = COLORS.slice(0, 9)
      .map(c => `<button style="background:${c}" class="${c === S.color ? 'on' : ''}" data-c="${c}" aria-label="Farbe ${c}"></button>`)
      .join('');
    $('cols')
      .querySelectorAll('button')
      .forEach(
        b =>
          (b.onclick = () => {
            S.color = b.dataset.c;
            save();
            cols();
          })
      );
  };
  cols();
  loadout('load');
  const cfg = () => ({ mode: S.mode, bots: S.bots, skill: S.skill, map: S.map || MAPS[0].id, rot: S.map ? 0 : 1 });
  let joining = false;
  $('bSolo').onclick = () => {
    if (joining) return;
    sound.init();
    net.close();
    game.cfg = { ...cfg(), bots: S.bots || 5 };
    game.openLobby(me());
    resume();
    game.start();
  };
  $('bHost').onclick = async () => {
    if (joining) return;
    sound.init();
    game.cfg = { ...cfg(), bots: S.roomBots };
    game.openLobby(me());
    show('lobby');
    ui.lobby();
    $('lstat').textContent = 'Raum wird angemeldet …';
    const c = await net.host();
    ui.lobby();
    setTimeout(() => {
      if (net.code === c && !net.sig?.up)
        $('lstat').textContent = 'Keine Verbindung zum Vermittlungsdienst. Prüfe dein Internet oder einen Werbe- und Skriptblocker.';
    }, 9000);
  };
  $('fJoin').onsubmit = async e => {
    e.preventDefault();
    const c = cleanCode($('code').value);
    if (joining) {
      net.close();
      return;
    }
    if (c.length !== 6) return stat('Der Raumcode hat sechs Zeichen.', 1);
    sound.init();
    joining = true;
    $('fJoin').lastElementChild.textContent = 'Abbrechen';
    $('bSolo').disabled = $('bHost').disabled = true;
    net.onStatus = t => stat(t);
    let to;
    try {
      game.joinAs(-1);
      await net.join(c);
      stat('Verbunden, warte auf den Host …');
      net.send(0, { k: 'hello', ...me() });
      to = setTimeout(() => {
        if (game.myId === -1) {
          net.close();
          game.phase = 'menu';
          stat('Der Host antwortet nicht. Versuch es noch einmal.', 1);
        }
      }, 8000);
    } catch (x) {
      net.close();
      game.phase = 'menu';
      stat(
        {
          abort: '',
          notfound: 'Kein Raum mit diesem Code. Ist das Spiel beim Host noch offen?',
          full: 'Der Raum ist voll.',
          version: 'Ihr habt verschiedene Versionen. Öffnet beide dieselbe Datei.',
          offline: 'Keine Verbindung zum Vermittlungsdienst. Prüfe dein Internet.',
          nat: 'Raum gefunden, aber die Router lassen keine direkte Verbindung zu. Hilft oft: ein Handy-Hotspot auf einer Seite, VPN ausschalten oder jemand anderes erstellt den Raum.'
        }[x.message] ?? 'Das hat nicht geklappt. Versuch es noch einmal.',
        1
      );
      if (DEV) console.log('join failed', x.message);
    }
    joining = false;
    $('fJoin').lastElementChild.textContent = 'Beitreten';
    $('bSolo').disabled = $('bHost').disabled = false;
  };
  $('code').oninput = e => {
    e.target.value = cleanCode(e.target.value);
  };
  document.querySelectorAll('[data-go]').forEach(
    b =>
      (b.onclick = () => {
        back = screen;
        show(b.dataset.go);
      })
  );
  document.querySelectorAll('[data-back]').forEach(b => (b.onclick = () => show(back)));
  B.addEventListener('click', e => {
    if (e.target.closest('button')) {
      sound.init();
      sound.play('uiok', { vol: 0.6 });
    }
  });
  // ---------- lobby
  const online = () => !!net.role;
  ui.lobby = () => {
    if (game.phase !== 'lobby') return;
    const team = game.mode.team,
      L = [...game.players.values()],
      it = p =>
        `<div><i style="background:${game.colorOf(p)}"></i>${esc(p.name)} <small>${p.id === game.myId ? 'Du' : p.id === 0 ? 'Host' : p.bot ? 'Bot' : ''}</small></div>`;
    $('codeB').textContent = net.code || '······';
    $('codeL').textContent = 'Raumcode, klicken zum Kopieren';
    if (team) {
      const a = L.filter(p => p.team === 0),
        b = L.filter(p => p.team === 1);
      let h = `<h4 style="color:${TEAMCOL[0]}">Team ${TEAMNAME[0]}</h4><h4 style="color:#63c4dc">Team ${TEAMNAME[1]}</h4>`;
      for (let i = 0; i < Math.max(a.length, b.length); i++) h += (a[i] ? it(a[i]) : '<div></div>') + (b[i] ? it(b[i]) : '<div></div>');
      $('roster').innerHTML = h;
    } else $('roster').innerHTML = L.map(it).join('');
    const H = game.isHost,
      C = game.cfg,
      seg = (n, k, o) =>
        `<div class="seg"><span>${n}</span>${o.map(([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(k === 'msel' ? (C.rot ? '' : C.map) : C[k]) === String(v) ? 'on' : ''}" ${H ? '' : 'disabled'}>${t}</button>`).join('')}</div>`;
    $('cfg').innerHTML =
      (MAPS.length > 1 ? seg('Map', 'msel', [['', 'Wechselnd'], ...MAPS.map(m => [m.id, m.name])]) : '') +
      seg(
        'Bots',
        'bots',
        [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n, n])
      ) +
      seg('Können', 'skill', [
        [0, 'Entspannt'],
        [1, 'Solide'],
        [2, 'Fies']
      ]) +
      `<p class="lab">${L.length < 2 ? 'Zu zweit wird es ein Duell, ab drei Leuten kämpft jeder gegen jeden.' : `${game.mode.name}. ${game.mode.desc}`}</p>`;
    $('cfg')
      .querySelectorAll('button')
      .forEach(
        b =>
          (b.onclick = () => {
            const k = b.dataset.k;
            if (k === 'msel') {
              const v = b.dataset.v;
              S.map = v;
              save();
              game.cfg = { ...game.cfg, rot: v ? 0 : 1, map: v || game.cfg.map };
              return game.emit({ k: 'cfg', cfg: game.cfg });
            }
            game.cfg = { ...game.cfg, [k]: k === 'mode' ? b.dataset.v : +b.dataset.v };
            S[k === 'bots' ? 'roomBots' : k] = game.cfg[k];
            save();
            game.emit({ k: 'cfg', cfg: game.cfg });
            game.fillBots();
          })
      );
    $('bStart').hidden = !H;
    $('bStart').disabled = L.length < 2;
    $('bStart').textContent = L.length < 2 ? 'Warte auf Mitspieler' : 'Los geht’s';
    $('bTeam').hidden = !team;
    $('lstat').textContent = H
      ? online() && net.sig?.up
        ? 'Raum ist offen. Dein Freund gibt den Code im Hauptmenü ein.'
        : online()
          ? 'Raum wird angemeldet …'
          : ''
      : 'Der Host startet das Spiel.';
  };
  net.onSignal = () => ui.lobby();
  $('codeB').onclick = async () => {
    const link = /^https?:/.test(location.protocol) ? location.href.split('#')[0] + '#' + net.code : null;
    try {
      await navigator.clipboard.writeText(link || net.code);
      $('copyS').textContent = link ? 'Einladungslink kopiert' : 'Code kopiert';
    } catch {
      $('copyS').textContent = link || 'Bitte von Hand abtippen';
    }
    setTimeout(() => ($('copyS').textContent = ''), 2600);
  };
  $('bStart').onclick = () => {
    resume();
    game.start();
  };
  $('bTeam').onclick = () => game.req({ k: 'team', t: 1 - game.me.team });
  const leave = msg => {
    net.close();
    game.clear();
    game.phase = 'menu';
    game.isHost = true;
    game.myId = 0;
    input.unlock();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    hideMatch();
    show('home');
    loadout('load');
    stat(msg || '', !!msg);
  };
  $('bLeave').onclick = () => leave();
  $('bQuit').onclick = () => leave();
  $('bRes').onclick = resume;
  $('bToLobby').onclick = () => {
    game.emit({ k: 'lobby' });
  };
  const hideMatch = () => {
    $('top').hidden = true;
    $('board').hidden = true;
    $('dead').hidden = true;
    $('click').hidden = true;
    $('hud').classList.add('off');
    hud.last['hud.off'] = true;
    $('feed').innerHTML = $('ptl').innerHTML = '';
    $('points').className = '';
    hud.skulls = [];
    hud.x.clearRect(0, 0, 1e5, 1e5);
  };
  ui.toLobby = () => {
    input.unlock();
    hideMatch();
    show('lobby');
    ui.lobby();
  };
  ui.onInit = () => {
    stat('');
    if (inMatch()) {
      $('top').hidden = false;
      local.reset();
      show(null);
      $('click').hidden = false;
    } else {
      show('lobby');
      ui.lobby();
    }
  };
  const big = (t, s) => {
    $('big').innerHTML = `${esc(t)}<small>${esc(s || '')}</small>`;
    $('big').className = '';
    void $('big').offsetWidth;
    $('big').className = 'on';
  };
  ui.onStart = () => {
    local.reset();
    hud.shots = hud.hits = mp = 0;
    $('board').hidden = true;
    $('top').hidden = false;
    $('feed').innerHTML = '';
    ended = false;
    if (screen && screen !== null && !input.locked) {
      show(null);
      if (!wantLock || !input.locked)
        input.lock().then(ok => {
          if (!ok) $('click').hidden = false;
        });
    }
    sound.play('start', { vol: 0.8 });
    big(game.world.def.name, `${game.mode.name}. ${game.mode.desc}`);
  };
  let ended = false;
  ui.onEnd = w => {
    const m = game.me;
    ended = true;
    let t, won;
    if (game.mode.team) {
      won = w === m?.team;
      t = w < 0 ? 'Unentschieden' : won ? 'Gewonnen' : 'Verloren';
    } else {
      won = w === game.myId;
      t = won ? 'Gewonnen' : `${game.players.get(w)?.name || ''} gewinnt`;
    }
    sound.play(won ? 'win' : 'lose', { vol: 0.9 });
    ended = t;
    $('dead').hidden = true;
  };
  let mp = 0;
  ui.score = () => {
    if (game.mode.team || game.phase !== 'play') return;
    const t = [...game.players.values()].sort((a, b) => b.score - a.score)[0];
    if (t && t.score === game.mode.limit - 1 && mp !== 1) {
      mp = 1;
      hud.toast('Matchball', t.id === game.myId ? 'Einer noch!' : `${t.name} braucht nur noch einen.`);
      sound.play('heavy', { vol: 0.5 });
    }
  };
  ui.note = t => {
    const d = document.createElement('div');
    d.textContent = t;
    $('notes').append(d);
    setTimeout(() => d.remove(), 4500);
  };
  ui.feed = (e, v, b) => hud.feed(e, v, b);
  ui.points = (a, b) => {
    hud.points(a, b);
    local.sup = Math.min(1, local.sup + 0.03);
  };
  ui.chat = (p, t) => {
    const d = document.createElement('div');
    d.innerHTML = `<b style="color:${game.colorOf(p)}">${esc(p.name)}:</b> ${esc(t)}`;
    $('chl').append(d);
    while ($('chl').children.length > 6) $('chl').firstChild.remove();
    setTimeout(() => d.remove(), 9000);
  };
  let chatOpen = false;
  input.onKey = e => {
    if (e.code === 'Escape' && screen === 'pause' && performance.now() - lastErr > 300) return resume();
    if ((e.code === 'Enter' || e.code === 'KeyT') && inMatch() && !screen && online()) {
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
    if (e.key === 'Enter' || e.key === 'Escape') {
      const t = $('chi').value.trim();
      if (e.key === 'Enter' && t) game.req({ k: 'chat', t });
      $('chi').hidden = true;
      $('chi').blur();
      chatOpen = input.typing = false;
    }
  };
  $('chi').onblur = () => {
    $('chi').hidden = true;
    chatOpen = input.typing = false;
    if (!input.locked && inMatch() && !screen) $('click').hidden = false;
  };
  const board = () => {
    const L = [...game.players.values()].sort((a, b) => (game.mode.team ? a.team - b.team : 0) || b.score - a.score || b.k - a.k || a.d - b.d),
      row = p =>
        `<tr class="${p.id === game.myId ? 'me' : ''}"><td><i style="background:${game.colorOf(p)}"></i>${esc(p.name)}</td><td>${p.score}</td><td>${p.k}</td><td>${p.d}</td><td>${p.a}</td><td>${p.w}</td></tr>`;
    let h = `<h2>${esc(ended || game.mode.name)}<small>${ended ? 'Nächste Runde startet gleich' : online() ? `Raum ${net.code}${game.isHost ? '' : ', Ping ' + net.rtt() + ' ms'}` : ''}</small></h2><table><tr><th>Spieler</th><th>Punkte</th><th>Abschüsse</th><th>Tode</th><th>Vorarbeit</th><th>Siege</th></tr>`;
    if (game.mode.team)
      for (const t of [0, 1])
        h +=
          `<tr class="dv"><td style="color:${t ? '#63c4dc' : TEAMCOL[0]}">Team ${TEAMNAME[t]}</td><td>${game.teamScore[t]}</td><td></td><td></td><td></td><td></td></tr>` +
          L.filter(p => p.team === t)
            .map(row)
            .join('');
    else h += L.map(row).join('');
    h += '</table>';
    if (ended && hud.shots)
      h += `<p class="lab" style="margin-top:12px">Deine Trefferquote: ${Math.min(100, Math.round((hud.hits / hud.shots) * 100))} %</p>`;
    hud.txt('board', h, true);
  };
  // ---------- settings and help
  const setl = [
      ['sens', 'Mausempfindlichkeit', 0.1, 4, 0.05],
      ['adsSens', 'Beim Zielen', 0.3, 2, 0.05],
      ['padSens', 'Controller', 1, 10, 0.5],
      ['fov', 'Sichtfeld', 80, 120, 1],
      ['vol', 'Lautstärke', 0, 1, 0.05],
      ['music', 'Menümusik', 0, 1, 0.05],
      ['shake', 'Kamerawackeln', 0, 1, 0.1],
      ['bots', 'Bots im Solospiel', 1, 7, 1]
    ],
    chk = [
      ['adsToggle', 'Zielen umschalten statt halten'],
      ['autoSprint', 'Immer sprinten'],
      ['full', 'Vollbild beim Spielen'],
      ['invert', 'Y-Achse umkehren'],
      ['rumble', 'Controller-Vibration']
    ];
  const fmt = (k, v) =>
    k === 'fov' || k === 'padSens' || k === 'bots'
      ? String(v).replace('.', ',')
      : k === 'vol' || k === 'music' || k === 'shake'
        ? Math.round(v * 100) + ' %'
        : (+v).toFixed(2).replace('.', ',');
  $('setl').innerHTML =
    setl
      .map(
        ([k, n, a, b, s]) =>
          `<label><span>${n}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${S[k]}"><output>${fmt(k, S[k])}</output></label>`
      )
      .join('') +
    `<label><span>Grafik</span><select id="qual"><option value="high">Hoch</option><option value="medium">Mittel</option><option value="low">Niedrig</option></select><output></output></label>` +
    chk.map(([k, n]) => `<label><span>${n}</span><input type="checkbox" data-c="${k}" ${S[k] ? 'checked' : ''}><output></output></label>`).join('');
  $('setl')
    .querySelectorAll('[data-k]')
    .forEach(
      e =>
        (e.oninput = () => {
          const k = e.dataset.k;
          S[k] = +e.value;
          e.nextElementSibling.textContent = fmt(k, S[k]);
          if (k === 'fov') R.hfov = S.fov;
          if (k === 'vol') sound.setVol(S.vol);
          if (k === 'music') sound.setMusic(S.music);
          save();
        })
    );
  $('setl')
    .querySelectorAll('[data-c]')
    .forEach(
      e =>
        (e.onchange = () => {
          S[e.dataset.c] = e.checked;
          save();
        })
    );
  $('qual').value = S.quality;
  $('qual').onchange = e => {
    S.quality = e.target.value;
    R.scale = 1;
    R.setQuality(S.quality);
    save();
  };
  $('keys').innerHTML = [
    ['<span class="h">Tastatur</span>', '', '<span class="h">Controller</span>'],
    ['<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>', 'Laufen', 'Linker Stick'],
    ['<kbd>Shift</kbd>', 'Sprinten', 'Stick drücken'],
    ['<kbd>Leertaste</kbd>', 'Springen, in der Luft noch einmal', 'A'],
    ['<kbd>C</kbd> oder <kbd>Strg</kbd>', 'Ducken, im Sprint rutschen', 'B'],
    ['Maus links', 'Schießen', 'RT'],
    ['Maus rechts', 'Zielen', 'LT'],
    ['<kbd>R</kbd>', 'Nachladen', 'X'],
    ['<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Mausrad', 'Waffe wechseln', 'Y'],
    ['<kbd>Q</kbd>', 'Glutball werfen', 'LB'],
    ['<kbd>E</kbd> oder <kbd>V</kbd>', 'Backpfeife, zieht dich ran', 'RB'],
    ['<kbd>F</kbd>', 'Feierabend, wenn geladen', 'LB und RB'],
    ['<kbd>X</kbd>', 'Waffe bestaunen', 'Steuerkreuz hoch'],
    ['<kbd>Tab</kbd>', 'Punktestand', 'Ansicht'],
    ['<kbd>T</kbd>', 'Chat', '']
  ]
    .flat()
    .map(t => `<span>${t}</span>`)
    .join('');
  // ---------- network glue
  net.onPeer = () => {};
  net.onMsg = (id, m) => {
    try {
      if (game.isHost) game.handle(id, m);
      else if (m && m.k) game.on(m);
    } catch (e) {
      console.error(e);
    }
  };
  net.onState = (id, b) => {
    try {
      game.gotState(id, b);
    } catch (e) {
      console.error(e);
    }
  };
  net.onLeave = id => {
    if (game.isHost) {
      game.drop(id);
      game.fillBots();
    } else if (id === 0 && !joining) leave('Der Host hat den Raum geschlossen oder die Verbindung ist weg.');
  };
  // ---------- loop
  addEventListener('resize', () => {
    R.resize();
    hud.resize();
  });
  let last = performance.now(),
    slow = 0,
    frames = 0,
    tAcc = 0,
    menuT = 0,
    simLast = last;
  const step = (dt, vis) => {
    const I = input.poll(dt);
    if (screen !== null || chatOpen || !$('click').hidden)
      for (const k of [
        'fire',
        'fireEdge',
        'ads',
        'adsEdge',
        'jump',
        'sprint',
        'crouch',
        'crouchEdge',
        'melee',
        'grenade',
        'super',
        'reload',
        'inspect'
      ])
        ((I[k] = false), (I.x = I.z = I.px = I.py = I.lx = I.ly = I.swap = 0), (I.slot = -1));
    game.update(dt, vis);
    if (inMatch()) local.update(dt, I);
    return I;
  };
  const frame = now => {
    requestAnimationFrame(frame);
    let dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (dt <= 0) return;
    simLast = performance.now();
    world.update(dt);
    const I = step(dt, true),
      play = inMatch(),
      menuGun = screen !== null;
    stage.visible = menuGun;
    if (menuGun) {
      R.vmVisible = true;
      vm.root.visible = false;
    }
    if (!play) {
      menuT += dt;
      const a = menuT * 0.035 + 2.2;
      const mb = world.map.bounds;
      cam.position.set(Math.sin(a) * Math.min(19, mb.x * 0.8), 6.4 + Math.sin(menuT * 0.1) * 1.2, Math.cos(a) * Math.min(15, mb.z * 0.75));
      cam.lookAt(Math.sin(a + 2.1) * 12, 5.2, Math.cos(a + 2.1) * 9);
      cam.updateMatrixWorld();
      R.setFov(1.05);
      R.final.u.hurt.value = R.final.u.low.value = R.final.u.flash.value = R.final.u.scope.value = R.final.u.kill.value = 0;
      sound.setLow(0);
      sound.listener(cam.position, V(0, 0, -1).applyQuaternion(cam.quaternion));
      vm.sun.position.copy(world.sun);
      vm.sun.intensity = 6;
    }
    if (menuGun && showG) {
      showT += dt;
      R.vmCamera.quaternion.copy(cam.quaternion);
      if (R.vmCamera.fov !== 40) {
        R.vmCamera.fov = 40;
        R.vmCamera.updateProjectionMatrix();
      }
      stage.quaternion.copy(cam.quaternion);
      const wd = innerWidth / innerHeight,
        x = innerWidth > 900 ? 0.3 * wd * 0.72 : 9;
      const k = smooth(showT / 0.35);
      showG.position.set(x, 0.07 - (1 - k) * 0.06, -1.25 - (1 - k) * 0.1);
      showG.scale.setScalar(Math.min(1, 0.62 / showG.userData.len) * (showG.userData.len < 0.5 ? 1.15 : 1));
      showG.rotation.set(0.12 + Math.sin(showT * 0.6) * 0.05, 1.25 + (1 - k) * -0.9 + Math.sin(showT * 0.35) * 0.42, 0);
      if (play) vm.sun.position.copy(world.sun);
    } else if (R.vmVisible && !play) R.vmVisible = false;
    if (play && !menuGun) R.vmVisible = !!game.me?.alive;
    fx.update(dt);
    hud.draw(dt);
    const b = play && (I.score || ended || (input.pad && input.padPrev[8]));
    if (b) {
      board();
    }
    $('board').hidden = !b || screen !== null;
    sound.setPad(!play);
    R.render(dt);
    tAcc += dt;
    frames++;
    if (tAcc > 3) {
      const f = frames / tAcc;
      tAcc = frames = 0;
      if (play && document.hasFocus() && f < 48) {
        if (++slow >= 2) {
          slow = 0;
          if (R.scale > 0.7) {
            R.scale = Math.max(0.65, R.scale - 0.15);
            R.resize();
          } else if (R.quality !== 'low') {
            R.scale = 1;
            R.setQuality(R.quality === 'high' ? 'medium' : 'low');
            ui.note('Grafik angepasst, damit es flüssig läuft');
          }
        }
      } else slow = 0;
    }
  };
  // keeps the match alive for everyone else when this tab is in the background
  try {
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' })));
    w.onmessage = () => {
      const n = performance.now();
      if (n - simLast < 90) return;
      let dt = Math.min((n - simLast) / 1000, 0.5);
      simLast = n;
      last = n;
      while (dt > 0) {
        const h = Math.min(dt, 0.05);
        if (inMatch() || game.phase === 'lobby') step(h, false);
        dt -= h;
      }
    };
  } catch {}
  const hash = cleanCode(location.hash.slice(1));
  if (hash.length === 6) {
    $('code').value = hash;
    stat('Einladung erkannt. Name prüfen und auf Beitreten klicken.');
  }
  show('home');
  showGun(S.pri);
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
      step,
      resume,
      show,
      sound,
      frame: dt => {
        world.update(dt);
        step(dt, true);
        fx.update(dt);
        hud.draw(dt);
        R.vmVisible = !!game.me?.alive;
        R.render(dt);
      }
    };
  // compile every shader up front so the first fight does not hitch
  {
    const a = game.avatar({ id: 1, color: '#fff', team: 0, s: {} });
    a.g.position.set(0, -50, 0);
    for (const id in WEAPONS) vm.model(id).group.visible = true;
    const s = [...game.picks];
    cam.position.set(20, 5, 10);
    cam.lookAt(0, 3, 0);
    fx.sparks(V(0, 4, 0), V(0, 1, 0), 3, [1, 1, 1]);
    fx.ball(V(0, 4, 0), 1, [1, 1, 1], 0.05);
    R.vmVisible = true;
    fx.update(0.001);
    R.render(0.001);
    for (const id in WEAPONS) vm.model(id).group.visible = id === vm.id;
    a.dispose();
  }
  requestAnimationFrame(t => {
    last = t;
    requestAnimationFrame(frame);
    $('loadS').classList.add('off');
    setTimeout(() => $('loadS').remove(), 700);
    if (DEV) window.READY = 1;
  });
}
boot().catch(e => {
  console.error(e);
  const l = $('loadS');
  if (l) l.innerHTML = '<b>NACHGLUT</b><span>Beim Start ist etwas schiefgelaufen. Lade die Seite neu.</span>';
});
