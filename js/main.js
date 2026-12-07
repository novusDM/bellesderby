// Texas Belles Home Run Derby - boot, screens, input (touch / mouse / keyboard / controller) and the main loop.
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE, G = BD.Game, S = BD.Stadium, UI = BD.UI, A = BD.Audio;
  const $ = function (id) { return document.getElementById(id); };
  let renderer, scene, camera, canvas, mode = 'boot', last = 0, time = 0, show = null, scale = 1, fpsT = 0, fpsN = 0, slow = 0;
  let thumbR = null, thumbScene = null, thumbCam = null, match = null;
  BD.thumbs = {}; BD.shake = 0; BD.fps = 60;
  const In = { device: 'mouse', keys: {}, prev: [], navLock: false };

  function fail(msg) { const e = $('err'); e.classList.remove('hidden'); e.innerHTML = '<div><h2>Could not start</h2><p>' + msg + '</p></div>'; }
  window.addEventListener('error', function (e) { if (mode === 'boot') fail('Script error: ' + (e.message || '') + '<br><small>' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '') + '</small>'); });

  function addLights(sc, main) {
    if (!main) { // flat, even light for the little card portraits
      sc.add(new THREE.HemisphereLight(0xffffff, 0x7f918b, 2.3));
      const d = new THREE.DirectionalLight(0xffffff, 1.7); d.position.set(30, 80, 70); sc.add(d);
      const rim = new THREE.DirectionalLight(0x44eebb, 1.1); rim.position.set(-40, 30, -80); sc.add(rim);
      return;
    }
    // the stadium: one strong bank of lights that throws real shadows, soft fill from the sky, mint rim from behind
    sc.add(new THREE.HemisphereLight(0xeaf4ff, 0x66796f, 1.75));
    const sun = new THREE.DirectionalLight(0xfff6e6, 2.35); sun.position.set(34, 95, 58); sun.target.position.set(0, 0, -21); sc.add(sun); sc.add(sun.target);
    const sh = sun.shadow, c = sh.camera;
    c.left = -34; c.right = 34; c.top = 42; c.bottom = -42; c.near = 20; c.far = 220; c.updateProjectionMatrix();
    sh.mapSize.set(2048, 2048); sh.bias = -0.0005; sh.normalBias = 0.05; sh.radius = 2.5;
    sun.castShadow = BD.FX.quality >= 1; BD.FX.sun = sun;
    const rim = new THREE.DirectionalLight(0x44eebb, 1.15); rim.position.set(-40, 30, -80); sc.add(rim);
  }

  // Small portraits for cards and HUD chips, rendered from the same 3D avatars (redone when gear changes).
  BD.makeThumb = function (p) {
    if (!thumbR) {
      try { thumbR = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return; }
      thumbR.outputColorSpace = THREE.LinearSRGBColorSpace; thumbR.setPixelRatio(1); thumbR.setSize(240, 240, false);
      thumbScene = new THREE.Scene(); addLights(thumbScene);
      thumbCam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    }
    const av = new BD.Avatar(p, { helmet: false }), h = av.H * (1 - 0.045 * av.bow), k = av.left ? -1 : 1;
    const hd = BD.HEAD, zf = 0.3 + 0.7 * hd.s, cy = 2 + hd.y;                                              // frame the head whatever her height or head size
    thumbCam.position.set(0.5 * h * k * zf, (cy + 0.2 * zf) * h, 4.3 * h * zf); thumbCam.lookAt(-0.05 * h * k * zf, cy * h, 0);
    av.noBlob = true; av.shadow.visible = false; thumbScene.add(av.root);
    for (let i = 0; i < 45; i++) av.updateShowcase(1 / 60);
    thumbR.render(thumbScene, thumbCam);
    try { BD.thumbs[p.id] = thumbR.domElement.toDataURL('image/png'); } catch (e) { }
    av.dispose();
  };

  function buildShow() {
    if (show) show.dispose();
    show = new BD.Avatar(UI.sel.player, { helmet: false, uniform: UI.sel.uniform });
    scene.add(show.root);
  }
  BD.getShow = function () { return show; }; // test hook
  BD.onPickPlayer = function () { if (mode === 'select') buildShow(); };
  BD.onLogoReady = function () { BD.ROSTER.forEach(function (p) { if (p.kit === 'kid' && thumbR) { BD.makeThumb(p); UI.thumb(p); } }); }; // tees with the printed logo
  BD.onGear = function (p) { BD.makeThumb(p); UI.thumb(p); if (mode === 'select') buildShow(); };

  function setMode(m) {
    const from = mode;
    mode = BD.mode = m;
    UI.show('title', m === 'title'); UI.show('modes', m === 'modes'); UI.show('select', m === 'select'); UI.show('hud', m === 'game' || m === 'pause');
    UI.show('pause', m === 'pause'); UI.show('result', m === 'result'); UI.show('inter', m === 'inter'); UI.show('board', m === 'board');
    if (m === 'board') UI.showBoard();
    if (m === 'title' || m === 'modes' || m === 'select' || m === 'board') { G.stop(); S.setBoard({ top: 'HOME RUN DERBY', name: 'TEXAS BELLES', sub: "BOMB DROPPIN' BELLES!" }); }
    if (m === 'select') { UI.refreshSelect(); buildShow(); } else if (show) { show.dispose(); show = null; }
    if (m !== 'select') camera.clearViewOffset();
    if (m === 'game' && from !== 'pause') startGame();
    if (m === 'title') S.fireworks(3);
    Nav.focus(null);
    if (In.device === 'pad' || In.device === 'keys') Nav.home();
  }
  BD.setMode = setMode;

  function startGame() {
    if (UI.mode === 'h2h' && match) { const pl = match.players[match.idx]; G.start({ mode: 'h2h', player: pl.player, uniform: pl.uniform, diff: UI.sel.diff, outs: 3, seed: match.seed }); }
    else G.start({ mode: UI.mode === 'locker' ? 'derby' : UI.mode, player: UI.sel.player, uniform: UI.sel.uniform, diff: UI.sel.diff });
  }
  // ----- head-to-head: pass the phone -----
  const who = function (pl, i) { return '<div class="who"><img alt="" src="' + (BD.thumbs[pl.player.id] || '') + '"><span>PLAYER ' + (i + 1) + '<br>' + pl.player.first.toUpperCase() + '</span></div>'; };
  function handoff() {
    const i = match.idx, prev = match.results[i - 1];
    UI.inter(i ? 'PASS THE PHONE' : 'HEAD TO HEAD', (prev ? '<div>Player ' + i + ' hit <b style="color:#44eebb">' + prev.hr + '</b> homers for ' + prev.score.toLocaleString() + ' points</div>' : '') + who(match.players[i], i) + '<small>3 outs. Everyone sees the same pitches.</small>',
      "I'M READY", function () { setMode('game'); });
    setMode('inter');
  }
  function podium() {
    const rows = match.players.map(function (pl, i) { return { pl: pl, i: i, r: match.results[i] }; });
    rows.sort(function (a, b) { return b.r.hr - a.r.hr || b.r.score - a.r.score; });
    const tie = rows.length > 1 && rows[0].r.hr === rows[1].r.hr && rows[0].r.score === rows[1].r.score;
    UI.inter(tie ? "IT'S A TIE!" : '🏆 PLAYER ' + (rows[0].i + 1) + ' WINS!', who(rows[0].pl, rows[0].i) + rows.map(function (x, n) {
      return '<div class="brow' + (n === 0 ? ' me' : '') + '"><img alt="" src="' + (BD.thumbs[x.pl.player.id] || '') + '"><span class="bn">' + (n + 1) + '. P' + (x.i + 1) + ' ' + x.pl.player.first.toUpperCase() + '</span><span class="bs">' + x.r.hr + ' HR • ' + x.r.score.toLocaleString() + '</span></div>';
    }).join(''), 'REMATCH', function () { match.idx = 0; match.results = []; match.seed = 1 + ((Math.random() * 1e9) | 0); handoff(); }, 'MAIN MENU', function () { match = null; setMode('modes'); });
    S.fireworks(8); A.fanfare();
    setMode('inter');
  }
  BD.onGameOver = function (r) {
    setTimeout(function () {
      if (G.state !== 'over') return;
      if (UI.mode === 'h2h' && match) { match.results.push(r); match.idx++; if (match.idx < match.players.length) handoff(); else podium(); return; }
      UI.showResult(r, G); setMode('result'); if (r.isBest || r.won) A.fanfare();
    }, 1400);
  };
  function playPressed() {
    A.ensure();
    if (UI.mode === 'h2h') {
      UI.h2h.picks.push({ player: UI.sel.player, uniform: UI.sel.uniform });
      if (UI.h2h.picks.length < UI.h2h.n) { A.select(); UI.refreshSelect(); return; }
      match = { seed: 1 + ((Math.random() * 1e9) | 0), players: UI.h2h.picks.slice(), idx: 0, results: [] };
      UI.h2h.picks = [];
      handoff();
      return;
    }
    setMode('game');
  }
  function back() {
    if (mode === 'select') { UI.h2h.picks = []; setMode('modes'); }
    else if (mode === 'modes') setMode('title');
    else if (mode === 'board') setMode('modes');
  }

  // ---------- focus navigation for keyboard and controller ----------
  const Nav = {
    cur: null,
    list: function () { return Array.prototype.filter.call(document.querySelectorAll('.fx'), function (el) { return el.offsetParent !== null && !el.classList.contains('off'); }); },
    focus: function (el) { if (Nav.cur) Nav.cur.classList.remove('focus'); Nav.cur = el; if (el) { el.classList.add('focus'); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } },
    home: function () { const L = Nav.list(), pick = function (c) { return L.filter(function (e) { return e.classList.contains(c); })[0]; }; Nav.focus(pick('sel') || pick('big') || pick('mode') || pick('btn') || L[0] || null); },
    move: function (dx, dy) {
      const L = Nav.list();
      if (!L.length) return;
      if (!Nav.cur || L.indexOf(Nav.cur) < 0) { Nav.home(); return; }
      const r = Nav.cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bs = 1e9;
      L.forEach(function (el) {
        if (el === Nav.cur) return;
        const q = el.getBoundingClientRect(), ex = q.left + q.width / 2 - cx, ey = q.top + q.height / 2 - cy, along = ex * dx + ey * dy, perp = Math.abs(ex * dy) + Math.abs(ey * dx);
        if (along < 6) return;
        const sc = along + perp * 2.5;
        if (sc < bs) { bs = sc; best = el; }
      });
      if (best) { Nav.focus(best); if (best.classList.contains('card')) best.click(); else A.click(); } // moving onto a player picks her straight away
    },
    go: function () { if (Nav.cur && Nav.cur.offsetParent !== null) Nav.cur.click(); else { Nav.home(); if (mode === 'title' && Nav.cur) Nav.cur.click(); } }
  };

  function togglePause() {
    if (mode === 'game' && G.state !== 'over' && G.state !== 'intro') setMode('pause');
    else if (mode === 'pause') setMode('game');
  }
  function action() { // the one "do it" button: swing / throw in the game, press the focused button in menus
    A.ensure();
    if (mode === 'game') G.action(); else Nav.go();
  }
  function ndc(e) { return [e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)]; }

  function initInput() {
    addEventListener('pointermove', function (e) {
      if (mode !== 'game') return;
      if (e.pointerType === 'mouse' || e.buttons) { const p = ndc(e); G.aimFromScreen(p[0], p[1]); In.device = e.pointerType; }
    });
    addEventListener('pointerdown', function (e) {
      A.ensure();
      In.device = e.pointerType || 'mouse'; Nav.focus(null);
      if (mode !== 'game' || (e.target.closest && (e.target.closest('button') || e.target.closest('#kzone')))) return;
      e.preventDefault();
      if (G.mode === 'pitch' && G.state === 'pselect') return;   // throwing starts from the zone box, not from a stray tap
      const p = ndc(e); G.aimFromScreen(p[0], p[1]); G.action();
    }, { passive: false });
    // Pitch Mode: tap a spot in the zone box to throw there
    $('kzone').addEventListener('pointerdown', function (e) {
      e.preventDefault(); A.ensure();
      if (mode !== 'game' || G.mode !== 'pitch') return;
      if (G.state === 'pselect') { const r = $('kzone').getBoundingClientRect(); G.pSetTarget(1.5 - (e.clientX - r.left) / r.width * 3, 0.9 + (1 - (e.clientY - r.top) / r.height) * 3.3); G.pThrow(); }
      else G.action();
    }, { passive: false });
    addEventListener('contextmenu', function (e) { e.preventDefault(); });
    addEventListener('keydown', function (e) {
      if (e.target && e.target.tagName === 'INPUT') return;   // typing initials, not playing
      const c = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(c) >= 0) e.preventDefault();
      if (e.repeat) return;
      In.keys[c] = true; In.device = 'keys';
      if (c === 'Space' || c === 'Enter' || c === 'NumpadEnter') { e.preventDefault(); action(); }
      else if (c === 'Escape' || c === 'KeyP') { if (mode === 'select' || mode === 'modes' || mode === 'board') back(); else togglePause(); }
      else if (c === 'KeyM') { A.setMuted(!A.muted); UI.muteIcon(); }
      else if (mode === 'game') {
        if (c === 'KeyE' || c === 'KeyQ') G.usePower();
        if (G.mode === 'pitch' && /^Digit[1-3]$/.test(c)) G.pType(+c.slice(5) - 1);
      } else {
        if (c === 'ArrowLeft' || c === 'KeyA') Nav.move(-1, 0); else if (c === 'ArrowRight' || c === 'KeyD') Nav.move(1, 0);
        else if (c === 'ArrowUp' || c === 'KeyW') Nav.move(0, -1); else if (c === 'ArrowDown' || c === 'KeyS') Nav.move(0, 1);
      }
    });
    addEventListener('keyup', function (e) { In.keys[e.code] = false; });
    addEventListener('blur', function () { In.keys = {}; });
    document.addEventListener('visibilitychange', function () { if (document.hidden && mode === 'game') togglePause(); });

    $('btnStart').addEventListener('click', function () { A.ensure(); A.select(); setMode('modes'); });
    document.querySelectorAll('#modeGrid .mode').forEach(function (b) { b.addEventListener('click', function () { A.select(); if (b.dataset.m === 'board') { setMode('board'); return; } UI.mode = b.dataset.m; UI.h2h.picks = []; match = null; setMode('select'); }); });
    $('btnBack').addEventListener('click', back); $('btnModesBack').addEventListener('click', back); $('btnBoardBack').addEventListener('click', back);
    $('bPostBtn').addEventListener('click', function () { A.select(); if (UI.postScore) UI.postScore(); });
    $('lbTagBtn').addEventListener('click', function () { A.select(); const t = BD.Board.setTag($('lbTag').value); $('lbTag').value = t; $('lbNote').textContent = t.length >= 2 ? 'Saved. Your scores will post as ' + t + '.' : 'Type 2 or 3 letters.'; UI.drawBoard(); });
    ['bTag', 'lbTag'].forEach(function (id) { $(id).addEventListener('input', function () { this.value = BD.Board.clean(this.value); }); $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $(id === 'bTag' ? 'bPostBtn' : 'lbTagBtn').click(); this.blur(); } }); });
    $('btnPlay').addEventListener('click', playPressed);
    $('btnPower').addEventListener('click', function () { G.usePower(); });
    $('btnPause').addEventListener('click', togglePause);
    $('btnMute').addEventListener('click', function () { A.ensure(); A.setMuted(!A.muted); UI.muteIcon(); });
    $('btnResume').addEventListener('click', function () { setMode('game'); });
    $('btnRestart').addEventListener('click', function () { mode = 'select'; setMode('game'); });
    $('btnQuit').addEventListener('click', function () { match = null; setMode('modes'); });
    $('btnGfx').addEventListener('click', function () { BD.FX.setQuality((BD.FX.quality + 2) % 3, true); gfxLabel(); });
    $('btnAgain').addEventListener('click', function () { setMode('game'); });
    $('btnChange').addEventListener('click', function () { setMode('select'); });
    $('btnMenu').addEventListener('click', function () { setMode('modes'); });
  }

  function pollInput(dt) {
    const k = In.keys, pitching = mode === 'game' && G.mode === 'pitch';
    const kx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), ky = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0);
    if (mode === 'game' && (kx || ky)) { if (pitching) G.pSetTarget(G.pTarget.x - kx * 2.2 * dt, G.pTarget.y + ky * 2.2 * dt); else G.setAim(G.aim.x + kx * 3.4 * dt, G.aim.y + ky * 3.4 * dt); }
    // controller: any face button swings / throws, so it works whatever layout the pad reports
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (let i = 0; i < pads.length; i++) { const p = pads[i]; if (p && p.connected && p.buttons.length >= 4 && p.axes.length >= 2 && (!gp || (p.mapping === 'standard' && gp.mapping !== 'standard'))) gp = p; }
    if (!gp) return;
    const std = gp.mapping === 'standard', nB = gp.buttons.length, abc = !std && nB >= 13;
    const pauseIdx = abc ? 11 : 9, maxAct = abc ? 10 : 8, shoulder0 = abc ? 6 : 4;   // bumpers and triggers
    const down = function (i) { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
    let act = false, pause = false, nx = 0, ny = 0, alt = false;
    for (let i = 0; i < nB; i++) {
      const d = down(i), was = In.prev[i];
      if (d && !was) {
        if (i === pauseIdx) pause = true;
        else if (pitching && i >= shoulder0 && i < shoulder0 + 4) alt = true;   // Pitch Mode: bumpers / triggers change the pitch
        else if (i < maxAct) act = true;
        else if (std && i === 12) ny = -1; else if (std && i === 13) ny = 1; else if (std && i === 14) nx = -1; else if (std && i === 15) nx = 1;
      }
      In.prev[i] = d;
    }
    const dz = function (v) { v = v || 0; return Math.abs(v) < 0.22 ? 0 : v; };
    const sx = dz(gp.axes[0]), sy = dz(gp.axes[1]);
    if (sx || sy || act || pause || alt) In.device = 'pad';
    if (!std && gp.axes.length > 9 && Math.abs(gp.axes[9]) <= 1.01) { // d-pad reported as a "hat" axis
      const h = Math.round((gp.axes[9] + 1) * 3.5) % 8;
      if (!In.hatLock) { In.hatLock = true; if (h === 0) ny = -1; else if (h === 2) nx = 1; else if (h === 4) ny = 1; else if (h === 6) nx = -1; }
    } else In.hatLock = false;
    if (Math.abs(sx) < 0.4 && Math.abs(sy) < 0.4) In.navLock = false;
    else if (!In.navLock && mode !== 'game') { In.navLock = true; if (Math.abs(sx) > Math.abs(sy)) nx = Math.sign(sx); else ny = Math.sign(sy); }
    if (mode === 'game') {
      if (pitching) { if (sx || sy) G.pSetTarget(G.pTarget.x - sx * 2.4 * dt, G.pTarget.y - sy * 2.4 * dt); if (alt) G.pType(G.pSel + 1); }
      else { if (In.device === 'pad') G.setAim(sx * 1.7, 2.6 - sy * 1.6); if (nx || ny) G.usePower(); }   // d-pad fires the power-up
    } else if (nx || ny) Nav.move(nx, ny);
    if (pause) togglePause();
    if (act) action();
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    let pr = Math.min(window.devicePixelRatio || 1, 2);
    const maxPx = 2560 * 1440;
    if (w * h * pr * pr > maxPx) pr = Math.sqrt(maxPx / (w * h));
    renderer.setPixelRatio(pr * scale); renderer.setSize(w, h, false); BD.FX.resize();
    camera.aspect = w / h; camera.updateProjectionMatrix();
    G.resize(w / h);
  }

  function menuCamera(dt) {
    if (mode === 'select' && show) {
      show.root.rotation.y += dt * 0.55;
      show.updateShowcase(dt);
      const st = $('stage').getBoundingClientRect(), w = innerWidth, h = innerHeight;
      // Frame the player inside the stage box by widening the lens, not by backing the camera up
      // (far enough back and it ends up behind the backstop wall, which is what blanked portrait phones).
      const tall = Math.max(1, show.H), sh = Math.max(60, st.height), sw = Math.max(60, st.width);
      const visH = Math.max(7.4 * tall * h / sh, 4.4 * h / sw);          // feet the full screen height must cover
      const D = Math.min(30, Math.max(13, visH / (2 * Math.tan(27 * Math.PI / 180))));
      camera.fov = Math.min(80, 2 * Math.atan(visH / (2 * D)) * 180 / Math.PI); camera.position.set(0, 3.25, D); camera.lookAt(0, 2.95, 0);
      camera.setViewOffset(w, h, w / 2 - (st.left + st.width / 2), h / 2 - (st.top + st.height / 2), w, h);
      const f = BD.FX.dof; f.focus = D + 5; f.range = 45; f.amount = 0.9;                 // she is sharp, the ballpark behind her goes soft
    } else {
      const a = time * 0.07;
      camera.fov = G.portrait ? 62 : 46;
      camera.position.set(Math.sin(a) * 24, 23 + Math.sin(time * 0.2) * 3, 26 + Math.cos(a) * 8); camera.lookAt(0, 30, -236);
      camera.updateProjectionMatrix();
      if (Math.random() < dt * 0.25) S.fireworks(1);
      BD.FX.dof.amount = 0;
    }
  }

  function gfxLabel() { $('btnGfx').textContent = 'GRAPHICS: ' + BD.FX.label(); }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000 || 0.016));
    last = now; time += dt;
    pollInput(dt);
    if (G.state !== 'idle' && (mode === 'game' || mode === 'result' || mode === 'inter')) G.update(dt);
    else if (mode !== 'pause') menuCamera(dt);
    S.update(mode === 'pause' ? 0 : dt, time);
    if (BD.camOverride) { const o = BD.camOverride; camera.clearViewOffset(); camera.position.set(o.pos[0], o.pos[1], o.pos[2]); camera.lookAt(o.look[0], o.look[1], o.look[2]); camera.fov = o.fov || 30; camera.updateProjectionMatrix(); } // test hook
    BD.FX.render(scene, camera);
    fpsT += dt; fpsN++;
    if (fpsT >= 1) {
      BD.fps = fpsN / fpsT; fpsT = 0; fpsN = 0;
      slow = BD.fps < 40 && !document.hidden ? slow + 1 : 0;
      if (slow >= 3 && time > 6) {                              // too slow: first drop the fancy picture, then the resolution
        const F = BD.FX;
        if (!F.locked && F.quality > 0) { F.setQuality(F.quality - 1); gfxLabel(); slow = 0; }
        else if (scale > 0.55) { scale = Math.max(0.55, scale - 0.15); slow = 0; resize(); }
      }
    }
  }

  function boot() {
    canvas = $('gl');
    if (!window.THREE) return;
    let reason = '';
    canvas.addEventListener('webglcontextcreationerror', function (e) { reason = e.statusMessage || reason; });
    try {
      THREE.ColorManagement.enabled = false;
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    } catch (e) {
      fail('This browser could not start 3D graphics (WebGL).<br><b>' + (reason || (e && e.message) || '') + '</b><br><small>Try another browser, or turn on hardware acceleration.</small>');
      return;
    }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail('The graphics context was lost. Reload the page to keep playing.'); });
    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x08181a, 0.0011);
    camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 4000);
    BD.camera = camera;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    BD.FX.init(renderer);
    addLights(scene, true);
    BD.ROSTER.concat(BD.BOSSES).forEach(BD.makeThumb);
    S.build(scene);
    G.init(scene, camera);
    UI.init();
    initInput();
    addEventListener('resize', resize); resize(); gfxLabel();
    setMode('title');
    BD.ready = true;
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
