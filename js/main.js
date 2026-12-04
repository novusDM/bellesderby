// Texas Belles Home Run Derby - boot, screens, input (touch / mouse / keyboard / controller) and the main loop.
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE, G = BD.Game, S = BD.Stadium, UI = BD.UI, A = BD.Audio;
  const $ = function (id) { return document.getElementById(id); };
  let renderer, scene, camera, canvas, mode = 'boot', last = 0, time = 0, show = null, scale = 1, basePR = 1, fpsT = 0, fpsN = 0, slow = 0;
  BD.thumbs = {}; BD.shake = 0; BD.fps = 60;
  const In = { device: 'mouse', keys: {}, prev: [], navLock: false };

  function fail(msg) { const e = $('err'); e.classList.remove('hidden'); e.innerHTML = '<div><h2>Could not start</h2><p>' + msg + '</p></div>'; }
  window.addEventListener('error', function (e) { if (mode === 'boot') fail('Script error: ' + (e.message || '') + '<br><small>' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '') + '</small>'); });

  function addLights(sc) {
    sc.add(new THREE.HemisphereLight(0xffffff, 0x7f918b, 2.3));
    const d = new THREE.DirectionalLight(0xffffff, 1.7); d.position.set(30, 80, 70); sc.add(d);
    const rim = new THREE.DirectionalLight(0x44eebb, 1.1); rim.position.set(-40, 30, -80); sc.add(rim);
  }

  // Small portraits for the roster cards, rendered once from the same 3D avatars.
  function makeThumbs() {
    let r;
    try { r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return; }
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.setSize(240, 240, false);
    const sc = new THREE.Scene(); addLights(sc);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    BD.ROSTER.forEach(function (p) {
      const av = new BD.Avatar(p, { helmet: false }), h = av.H * (1 - 0.045 * av.bow), k = av.left ? -1 : 1;
      cam.position.set(0.5 * h * k, 4.4 * h, 4.3 * h); cam.lookAt(-0.05 * h * k, 4.2 * h, 0); // frame the head whatever her height
      av.shadow.visible = false; sc.add(av.root);
      for (let i = 0; i < 45; i++) av.updateShowcase(1 / 60);
      r.render(sc, cam);
      try { BD.thumbs[p.id] = r.domElement.toDataURL('image/png'); } catch (e) { }
      av.dispose();
    });
    r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
  }

  function buildShow() {
    if (show) show.dispose();
    show = new BD.Avatar(UI.sel.player, { helmet: false, uniform: UI.sel.uniform });
    scene.add(show.root);
  }
  BD.onPickPlayer = function () { if (mode === 'select') buildShow(); };
  BD.getShow = function () { return show; }; // test hook

  function setMode(m) {
    const from = mode;
    mode = BD.mode = m;
    UI.show('title', m === 'title'); UI.show('select', m === 'select'); UI.show('hud', m === 'game' || m === 'pause'); UI.show('pause', m === 'pause'); UI.show('result', m === 'result');
    if (m === 'title' || m === 'select') { G.stop(); S.setBoard({ top: 'HOME RUN DERBY', name: 'TEXAS BELLES', sub: "BOMB DROPPIN' BELLES!" }); }
    if (m === 'select') buildShow(); else if (show) { show.dispose(); show = null; }
    if (m !== 'select') camera.clearViewOffset();
    if (m === 'game' && from !== 'pause') G.start(UI.sel.player, UI.sel.diff, UI.sel.uniform);
    if (m === 'title') S.fireworks(3);
    Nav.focus(null);
    if (In.device === 'pad' || In.device === 'keys') Nav.home();
  }
  BD.setMode = setMode;
  BD.onGameOver = function (r) {
    setTimeout(function () { if (G.state !== 'over') return; UI.showResult(r, G); setMode('result'); if (r.isBest) A.fanfare(); }, 1400);
  };

  // ---------- focus navigation for keyboard and controller ----------
  const Nav = {
    cur: null,
    list: function () { return Array.prototype.filter.call(document.querySelectorAll('.fx'), function (el) { return el.offsetParent !== null; }); },
    focus: function (el) { if (Nav.cur) Nav.cur.classList.remove('focus'); Nav.cur = el; if (el) { el.classList.add('focus'); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } },
    home: function () { const L = Nav.list(), pick = function (c) { return L.filter(function (e) { return e.classList.contains(c); })[0]; }; Nav.focus(pick('sel') || pick('big') || pick('btn') || L[0] || null); },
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
      if (best) { Nav.focus(best); if (best.classList.contains('card')) best.click(); else A.click(); } // moving onto a hitter picks her straight away
    },
    go: function () { if (Nav.cur && Nav.cur.offsetParent !== null) Nav.cur.click(); else { Nav.home(); if (mode === 'title' && Nav.cur) Nav.cur.click(); } }
  };

  function togglePause() {
    if (mode === 'game' && G.state !== 'over' && G.state !== 'intro') setMode('pause');
    else if (mode === 'pause') setMode('game');
  }
  function action() { // the one "do it" button: swing in the game, press the focused button in menus
    A.ensure();
    if (mode === 'game') G.swing(); else Nav.go();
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
      if (mode !== 'game' || (e.target.closest && e.target.closest('button'))) return;
      e.preventDefault();
      const p = ndc(e); G.aimFromScreen(p[0], p[1]); G.swing();
    }, { passive: false });
    addEventListener('contextmenu', function (e) { e.preventDefault(); });
    addEventListener('keydown', function (e) {
      const c = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(c) >= 0) e.preventDefault();
      if (e.repeat) return;
      In.keys[c] = true; In.device = 'keys';
      if (c === 'Space' || c === 'Enter' || c === 'NumpadEnter') { e.preventDefault(); action(); }
      else if (c === 'Escape' || c === 'KeyP') togglePause();
      else if (c === 'KeyM') { A.setMuted(!A.muted); UI.muteIcon(); }
      else if (mode !== 'game') {
        if (c === 'ArrowLeft' || c === 'KeyA') Nav.move(-1, 0); else if (c === 'ArrowRight' || c === 'KeyD') Nav.move(1, 0);
        else if (c === 'ArrowUp' || c === 'KeyW') Nav.move(0, -1); else if (c === 'ArrowDown' || c === 'KeyS') Nav.move(0, 1);
      }
    });
    addEventListener('keyup', function (e) { In.keys[e.code] = false; });
    addEventListener('blur', function () { In.keys = {}; });
    document.addEventListener('visibilitychange', function () { if (document.hidden && mode === 'game') togglePause(); });

    $('btnStart').addEventListener('click', function () { A.ensure(); A.select(); setMode('select'); });
    $('btnPlay').addEventListener('click', function () { A.ensure(); setMode('game'); });
    $('btnPause').addEventListener('click', togglePause);
    $('btnMute').addEventListener('click', function () { A.ensure(); A.setMuted(!A.muted); UI.muteIcon(); });
    $('btnResume').addEventListener('click', function () { setMode('game'); });
    $('btnRestart').addEventListener('click', function () { mode = 'select'; setMode('game'); });
    $('btnQuit').addEventListener('click', function () { setMode('select'); });
    $('btnAgain').addEventListener('click', function () { setMode('game'); });
    $('btnChange').addEventListener('click', function () { setMode('select'); });
  }

  function pollInput(dt) {
    const k = In.keys;
    if (mode === 'game') {
      const kx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), ky = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0);
      if (kx || ky) G.setAim(G.aim.x + kx * 3.4 * dt, G.aim.y + ky * 3.4 * dt);
    }
    // controller: any face button / bumper / trigger swings, so it works whatever layout the pad reports
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (let i = 0; i < pads.length; i++) { const p = pads[i]; if (p && p.connected && p.buttons.length >= 4 && p.axes.length >= 2 && (!gp || (p.mapping === 'standard' && gp.mapping !== 'standard'))) gp = p; }
    if (!gp) return;
    const std = gp.mapping === 'standard', nB = gp.buttons.length;
    const pauseIdx = std || nB < 13 ? 9 : 11, maxAct = std ? 8 : Math.min(nB, 10);
    const down = function (i) { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
    let act = false, pause = false, nx = 0, ny = 0;
    for (let i = 0; i < nB; i++) {
      const d = down(i), was = In.prev[i];
      if (d && !was) {
        if (i === pauseIdx) pause = true;
        else if (i < maxAct) act = true;
        else if (std && i === 12) ny = -1; else if (std && i === 13) ny = 1; else if (std && i === 14) nx = -1; else if (std && i === 15) nx = 1;
      }
      In.prev[i] = d;
    }
    const dz = function (v) { v = v || 0; return Math.abs(v) < 0.22 ? 0 : v; };
    const sx = dz(gp.axes[0]), sy = dz(gp.axes[1]);
    if (sx || sy || act || pause) In.device = 'pad';
    if (!std && gp.axes.length > 9 && Math.abs(gp.axes[9]) <= 1.01) { // d-pad reported as a "hat" axis
      const h = Math.round((gp.axes[9] + 1) * 3.5) % 8;
      if (!In.hatLock) { In.hatLock = true; if (h === 0) ny = -1; else if (h === 2) nx = 1; else if (h === 4) ny = 1; else if (h === 6) nx = -1; }
    } else In.hatLock = false;
    if (Math.abs(sx) < 0.4 && Math.abs(sy) < 0.4) In.navLock = false;
    else if (!In.navLock && mode !== 'game') { In.navLock = true; if (Math.abs(sx) > Math.abs(sy)) nx = Math.sign(sx); else ny = Math.sign(sy); }
    if (mode === 'game') { if (In.device === 'pad') G.setAim(sx * 1.7, 2.6 - sy * 1.6); }
    else if (nx || ny) Nav.move(nx, ny);
    if (pause) togglePause();
    if (act) action();
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    let pr = Math.min(window.devicePixelRatio || 1, 2);
    const maxPx = 2560 * 1440;
    if (w * h * pr * pr > maxPx) pr = Math.sqrt(maxPx / (w * h));
    basePR = pr;
    renderer.setPixelRatio(pr * scale); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    G.resize(w / h);
  }

  function menuCamera(dt) {
    if (mode === 'select' && show) {
      show.root.rotation.y += dt * 0.55;
      show.updateShowcase(dt);
      const st = $('stage').getBoundingClientRect(), w = innerWidth, h = innerHeight, fov = 30, tanH = Math.tan(fov * Math.PI / 360);
      const tall = Math.max(1, show.H);
      const D = Math.max(7.4 * tall * h / (Math.max(60, st.height) * 2 * tanH), 4.4 * h / (Math.max(60, st.width) * 2 * tanH));
      camera.fov = fov; camera.position.set(0, 3.25, D); camera.lookAt(0, 2.95, 0);
      camera.setViewOffset(w, h, w / 2 - (st.left + st.width / 2), h / 2 - (st.top + st.height / 2), w, h);
    } else {
      const a = time * 0.07;
      camera.fov = G.portrait ? 62 : 46;
      camera.position.set(Math.sin(a) * 46, 24 + Math.sin(time * 0.2) * 3, 52 + Math.cos(a) * 14); camera.lookAt(0, 30, -236);
      camera.updateProjectionMatrix();
      if (Math.random() < dt * 0.25) S.fireworks(1);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000 || 0.016));
    last = now; time += dt;
    pollInput(dt);
    if (mode === 'game' || mode === 'result') G.update(dt);
    else if (mode === 'title' || mode === 'select') menuCamera(dt);
    S.update(mode === 'pause' ? 0 : dt, time);
    if (BD.camOverride) { const o = BD.camOverride; camera.clearViewOffset(); camera.position.set(o.pos[0], o.pos[1], o.pos[2]); camera.lookAt(o.look[0], o.look[1], o.look[2]); camera.fov = o.fov || 30; camera.updateProjectionMatrix(); } // test hook
    renderer.render(scene, camera);
    fpsT += dt; fpsN++;
    if (fpsT >= 1) {
      BD.fps = fpsN / fpsT; fpsT = 0; fpsN = 0;
      slow = BD.fps < 40 && !document.hidden ? slow + 1 : 0;
      if (slow >= 3 && scale > 0.55) { scale = Math.max(0.55, scale - 0.15); slow = 0; resize(); }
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
    addLights(scene);
    makeThumbs();
    S.build(scene);
    G.init(scene, camera);
    UI.init();
    initInput();
    addEventListener('resize', resize); resize();
    setMode('title');
    BD.ready = true;
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
