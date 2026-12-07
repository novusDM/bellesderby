// Texas Belles Home Run Derby - the ballpark: field, fence, bleachers + crowd, scoreboard,
// light towers, flags, searchlights, night sky, things that rain down, and the particle system.
// World: home plate at the origin, pitcher toward -z, first base toward +x. Units are feet.
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE, V3 = THREE.Vector3;
  const FENCE_R = 200, FENCE_H = 6, MINT = 0x44eebb;
  const S = BD.Stadium = { FENCE_R: FENCE_R, FENCE_H: FENCE_H, cheerT: 0 };
  let scene, board, boardCtx, boardTex, crowd, crowdData = [], glows = [], aura = [], logoImg = null;
  const dummy = new THREE.Object3D(), flags = [], beams = [];
  let ribbonTex = null;

  function tex(c, repeat) { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function groundTexture() {
    const N = 2048, c = cv(N, N), g = c.getContext('2d'), k = N / 600;
    const X = function (x) { return (x + 300) * k; }, Z = function (z) { return (z + 420) * k; };
    g.fillStyle = '#1c6b36'; g.fillRect(0, 0, N, N);
    // mowing stripes fanning out from home plate
    g.save(); g.translate(X(0), Z(0));
    for (let i = 0; i < 40; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      g.beginPath(); g.arc(0, 0, (i + 1) * 14 * k, 0, Math.PI * 2); g.arc(0, 0, i * 14 * k, 0, Math.PI * 2, true); g.fill();
    }
    g.restore();
    const dirt = '#a8744a';
    // warning track
    g.strokeStyle = dirt; g.lineWidth = 13 * k; g.beginPath(); g.arc(X(0), Z(0), (FENCE_R - 6.5) * k, -Math.PI * 0.78, -Math.PI * 0.22); g.stroke();
    // skinned infield
    g.fillStyle = dirt;
    g.beginPath(); g.arc(X(0), Z(-42), 66 * k, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(X(0), Z(0), 16 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 900; i++) g.fillRect(X(-70 + Math.random() * 140), Z(-110 + Math.random() * 128), 2, 2);
    // lines
    g.strokeStyle = '#f4f4f0'; g.lineWidth = 0.55 * k; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(X(0), Z(0)); g.lineTo(X(-141.4), Z(-141.4)); g.moveTo(X(0), Z(0)); g.lineTo(X(141.4), Z(-141.4)); g.stroke();
    g.lineWidth = 0.35 * k; g.beginPath(); g.arc(X(0), Z(-43), 8 * k, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff';
    [[42.43, -42.43], [-42.43, -42.43], [0, -84.85]].forEach(function (b) { g.save(); g.translate(X(b[0]), Z(b[1])); g.rotate(Math.PI / 4); g.fillRect(-1.1 * k, -1.1 * k, 2.2 * k, 2.2 * k); g.restore(); });
    g.fillRect(X(-1), Z(-43.25), 2 * k, 0.5 * k);
    // worn patches, then the pool of light the towers throw (bright infield, darker toward the corners)
    for (let i = 0; i < 520; i++) {
      const x = Math.random() * N, y = Math.random() * N, r = (4 + Math.random() * 22) * k, a = 0.035 + Math.random() * 0.05;
      const pg = g.createRadialGradient(x, y, 0, x, y, r); pg.addColorStop(0, (i % 2 ? 'rgba(255,255,220,' : 'rgba(0,20,10,') + a + ')'); pg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = pg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'multiply';
    const lg = g.createRadialGradient(X(0), Z(-95), 40 * k, X(0), Z(-95), 330 * k);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.45, '#e9efe9'); lg.addColorStop(0.72, '#aebbb2'); lg.addColorStop(1, '#5b6a62');
    g.fillStyle = lg; g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'source-over';
    return tex(c);
  }
  function plateTexture() { // crisp close-up around home plate
    const N = 1024, c = cv(N, N), g = c.getContext('2d'), k = N / 40;
    const X = function (x) { return (x + 20) * k; }, Z = function (z) { return (z + 20) * k; };
    const gr = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N * 0.5);
    gr.addColorStop(0, 'rgba(168,116,74,1)'); gr.addColorStop(0.75, 'rgba(168,116,74,1)'); gr.addColorStop(1, 'rgba(168,116,74,0)');
    g.fillStyle = gr; g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 9000; i++) { // raked dirt: fine light and dark flecks, plus scuffed patches in the boxes
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 19.5;
      g.fillStyle = i % 3 ? 'rgba(40,20,5,' + (0.04 + Math.random() * 0.08) + ')' : 'rgba(255,225,190,' + (0.04 + Math.random() * 0.07) + ')';
      g.fillRect(X(Math.cos(a) * r), Z(Math.sin(a) * r), 1.5 + Math.random() * 3.5, 1.5 + Math.random() * 2);
    }
    for (let i = 0; i < 18; i++) {
      const x = X((i % 2 ? 1 : -1) * (1.3 + Math.random() * 2.8)), y = Z(-3.5 + Math.random() * 6.5), r = (0.5 + Math.random() * 1.1) * k;
      const pg = g.createRadialGradient(x, y, 0, x, y, r); pg.addColorStop(0, 'rgba(70,40,18,0.09)'); pg.addColorStop(1, 'rgba(70,40,18,0)');
      g.fillStyle = pg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#f6f6f2'; g.lineWidth = 0.28 * k;
    [-1, 1].forEach(function (s) { g.strokeRect(X(s > 0 ? 1.2 : -4.2), Z(-4), 3 * k, 7 * k); });
    g.beginPath(); g.moveTo(X(0.9), Z(-0.9)); g.lineTo(X(15), Z(-15)); g.moveTo(X(-0.9), Z(-0.9)); g.lineTo(X(-15), Z(-15)); g.stroke();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 0.08 * k;
    g.beginPath(); g.moveTo(X(-0.71), Z(-0.71)); g.lineTo(X(0.71), Z(-0.71)); g.lineTo(X(0.71), Z(0)); g.lineTo(X(0), Z(0.71)); g.lineTo(X(-0.71), Z(0)); g.closePath(); g.fill(); g.stroke();
    return tex(c);
  }
  function grainTexture() { // tiling speckle, multiplied over the whole field so grass and dirt are not flat up close
    const N = 256, c = cv(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
    for (let i = 0; i < N * N; i++) {
      const y = (i / N) | 0, v = 232 + (Math.random() - 0.5) * 46 + (Math.random() < 0.06 ? -34 : 0) + Math.sin(y * 0.9 + Math.random()) * 5;
      d[i * 4] = v * 0.98; d[i * 4 + 1] = v; d[i * 4 + 2] = v * 0.95; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = tex(c, true); t.repeat.set(170, 170); return t;
  }
  function bullTexture(pts) { // bullseye sign with its value in the middle
    const N = 256, c = cv(N, N), g = c.getContext('2d');
    [[126, '#101416'], [118, '#44eebb'], [92, '#f4f4f0'], [66, '#44eebb'], [40, '#101416']].forEach(function (q) { g.fillStyle = q[1]; g.beginPath(); g.arc(N / 2, N / 2, q[0], 0, 6.3); g.fill(); });
    g.fillStyle = '#ffe14d'; g.font = 'bold ' + (pts >= 1000 ? 34 : 40) + 'px ' + BD.FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(pts), N / 2, N / 2 + 2);
    return tex(c);
  }
  function flameTexture(core, mid, edge) { // a sheet of flame tongues, opaque at the bottom, gone at the top; tiles sideways
    const W = 256, H = 256, c = cv(W, H), g = c.getContext('2d');
    for (let pass = 0; pass < 3; pass++) {
      g.fillStyle = [edge, mid, core][pass];
      const n = 7, top = [0.02, 0.22, 0.5][pass];
      g.beginPath(); g.moveTo(0, H);
      for (let i = 0; i <= n; i++) {
        const x0 = (i - 0.5) / n * W, x1 = i / n * W, x2 = (i + 0.5) / n * W, tip = H * (top + ((i * 37 + pass * 11) % 10) / 10 * 0.3 + (i === 0 || i === n ? 0.12 : 0));
        g.lineTo(x0, H * (0.72 + pass * 0.08)); g.bezierCurveTo(x0 + W / n * 0.2, H * 0.5, x1 - W / n * 0.12, tip + H * 0.1, x1, tip); g.bezierCurveTo(x1 + W / n * 0.1, tip + H * 0.16, x2 - W / n * 0.2, H * 0.55, x2, H * (0.72 + pass * 0.08));
      }
      g.lineTo(W, H); g.closePath(); g.fill();
    }
    // fade the whole sheet out toward the top
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, 0, H); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.35, 'rgba(0,0,0,0.55)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fade; g.fillRect(0, 0, W, H);
    const t = tex(c, true); t.wrapT = THREE.ClampToEdgeWrapping; return t;
  }
  function fenceTexture() {
    const c = cv(1024, 64), g = c.getContext('2d');
    g.fillStyle = '#26282b'; g.fillRect(0, 0, 1024, 64);
    g.fillStyle = '#44eebb'; g.fillRect(0, 0, 1024, 6);
    g.font = 'bold 36px ' + BD.FONT; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillStyle = '#ffffff'; g.fillText('TEXAS', 150, 37); g.fillStyle = '#44eebb'; g.fillText('BELLES', 290, 37);
    g.fillStyle = '#ffe14d'; g.fillText('200', 512, 37);
    g.fillStyle = '#ffffff'; g.fillText('BOMB', 690, 37); g.fillStyle = '#44eebb'; g.fillText("DROPPIN'", 850, 37);
    g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(420, 35, 13, 0, 6.3); g.arc(604, 35, 13, 0, 6.3); g.arc(980, 35, 13, 0, 6.3); g.arc(40, 35, 13, 0, 6.3); g.fill();
    const t = tex(c, true); t.repeat.set(-5, 1); return t;
  }
  function glowTexture(inner, outer) {
    const c = cv(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, inner); gr.addColorStop(0.25, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return tex(c);
  }
  function swirlTexture() { // teal smoke swirl, like the team graphics
    const N = 512, c = cv(N, N), g = c.getContext('2d');
    g.translate(N / 2, N / 2); g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const a0 = Math.random() * 6.28, r0 = 30 + Math.random() * 150, len = 1 + Math.random() * 2.4;
      g.strokeStyle = 'rgba(68,238,187,' + (0.03 + Math.random() * 0.07) + ')'; g.lineWidth = 6 + Math.random() * 26;
      g.beginPath();
      for (let k = 0; k <= 24; k++) { const a = a0 + len * k / 24, r = r0 + k * 2.4; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    const gr = g.createRadialGradient(0, 0, N * 0.3, 0, 0, N * 0.5);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = gr; g.fillRect(-N / 2, -N / 2, N, N);
    return tex(c);
  }
  BD.swirlTexture = swirlTexture; BD.glowTexture = glowTexture;

  function drawBoard(st) {
    const g = boardCtx, W = 1024, H = 448;
    g.fillStyle = '#0b0f11'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#44eebb'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
    if (logoImg && logoImg.complete && logoImg.naturalWidth) g.drawImage(logoImg, 30, 44, 350, 350 / BD.LOGO.whiteAspect);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const fit = function (s, x, y, size, maxW, col) { g.font = 'bold ' + size + 'px ' + BD.FONT; const w = g.measureText(s).width; g.save(); g.translate(x, y); if (w > maxW) g.scale(maxW / w, 1); g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };
    if (st.flash) {
      fit(st.flash, 410, 190, 150, 580, '#44eebb');
      fit(st.flash2 || '', 410, 330, 120, 580, '#ffffff');
    } else {
      fit(st.top || 'HOME RUN DERBY', 410, 84, 52, 580, '#44eebb');
      fit(st.name || 'TEXAS BELLES', 410, 190, 112, 580, '#ffffff');
      fit(st.sub || '', 410, 250, 44, 580, '#9fb3ad');
      g.fillStyle = '#16201f'; g.fillRect(410, 280, 580, 130);
      const cell = function (label, val, x) { fit(label, x, 318, 30, 170, '#44eebb'); fit(val, x, 396, 76, 170, '#ffe14d'); };
      cell(st.hrLabel || 'HOME RUNS', String(st.hr || 0), 430); cell('LAST', st.last ? st.last + ' FT' : '---', 620); cell('LONGEST', st.long ? st.long + ' FT' : '---', 810);
    }
    boardTex.needsUpdate = true;
  }
  S.setBoard = function (st) { S.boardState = st; if (boardCtx) drawBoard(st); };

  // ---------- particles ----------
  // Two pools: small sparks (ball trail, dust) and big ones (fireworks), since one Points object has one size.
  function Pool(max, size) {
    const q = this;
    q.max = max; q.size = size; q.head = 0;
    q.pp = new Float32Array(max * 3); q.pc = new Float32Array(max * 3); q.pv = new Float32Array(max * 3); q.col = new Float32Array(max * 3);
    q.pl = new Float32Array(max); q.pm = new Float32Array(max); q.pg = new Float32Array(max);
    for (let i = 0; i < max; i++) q.pp[i * 3 + 1] = -999;
  }
  Pool.prototype.emit = function (x, y, z, vx, vy, vz, r, g, b, life, grav) {
    const q = this, i = q.head, j = i * 3; q.head = (q.head + 1) % q.max;
    q.pp[j] = x; q.pp[j + 1] = y; q.pp[j + 2] = z; q.pv[j] = vx; q.pv[j + 1] = vy; q.pv[j + 2] = vz;
    q.col[j] = r; q.col[j + 1] = g; q.col[j + 2] = b; q.pl[i] = life; q.pm[i] = life; q.pg[i] = grav === undefined ? 12 : grav;
  };
  Pool.prototype.build = function (map) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: this.size, map: map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.points.frustumCulled = false;
    return this.points;
  };
  Pool.prototype.update = function (dt) {
    const q = this, dr = Math.exp(-dt * 0.9);
    for (let i = 0; i < q.max; i++) {
      if (q.pl[i] <= 0) continue;
      q.pl[i] -= dt;
      const j = i * 3;
      if (q.pl[i] <= 0) { q.pp[j + 1] = -999; q.pc[j] = q.pc[j + 1] = q.pc[j + 2] = 0; continue; }
      q.pv[j + 1] -= q.pg[i] * dt; q.pv[j] *= dr; q.pv[j + 1] *= dr; q.pv[j + 2] *= dr;
      q.pp[j] += q.pv[j] * dt; q.pp[j + 1] += q.pv[j + 1] * dt; q.pp[j + 2] += q.pv[j + 2] * dt;
      const f = Math.min(1, q.pl[i] / q.pm[i] * 1.8);
      q.pc[j] = q.col[j] * f; q.pc[j + 1] = q.col[j + 1] * f; q.pc[j + 2] = q.col[j + 2] * f;
    }
    q.points.geometry.attributes.position.needsUpdate = true; q.points.geometry.attributes.color.needsUpdate = true;
  };
  const sparks = new Pool(1400, 2.2), big = new Pool(1600, 6.5);
  S.emit = function (x, y, z, vx, vy, vz, r, g, b, life, grav) { sparks.emit(x, y, z, vx, vy, vz, r, g, b, life, grav); };
  S.emitBig = function (x, y, z, vx, vy, vz, r, g, b, life, grav) { big.emit(x, y, z, vx, vy, vz, r, g, b, life, grav); };   // fat particles: fireballs, rocket exhaust
  const FW = [[0.27, 0.93, 0.73], [1, 1, 1], [1, 0.88, 0.3], [0.5, 1, 0.9]];
  S.burst = function (x, y, z, n, speed, col) {
    const one = col || FW[(Math.random() * FW.length) | 0];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), sp = speed * (0.75 + Math.random() * 0.25), c = Math.random() < 0.25 ? FW[1] : one;
      big.emit(x, y, z, Math.sin(e) * Math.cos(a) * sp, Math.cos(e) * sp, Math.sin(e) * Math.sin(a) * sp, c[0], c[1], c[2], 1.3 + Math.random() * 0.9, 9);
    }
  };
  let fwQueue = [];
  S.fireworks = function (count, cx) {
    const spread = cx === undefined ? 300 : 170;
    for (let i = 0; i < count; i++) fwQueue.push({ t: i * 0.28 + Math.random() * 0.15, x: (cx || 0) * 0.8 + (Math.random() - 0.5) * spread, y: 46 + Math.random() * 44, z: -245 - Math.random() * 50 });
  };

  S.build = function (sc) {
    scene = sc;
    // sky
    const skyC = cv(16, 256), sg = skyC.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#03060c'); gr.addColorStop(0.45, '#071319'); gr.addColorStop(0.5, '#0d3a36'); gr.addColorStop(0.53, '#061013'); gr.addColorStop(1, '#030607');
    sg.fillStyle = gr; sg.fillRect(0, 0, 16, 256);
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), new THREE.MeshBasicMaterial({ map: tex(skyC), side: THREE.BackSide, fog: false, depthWrite: false })));
    const sp = [];
    for (let i = 0; i < 420; i++) { const a = Math.random() * 6.283, e = 0.12 + Math.random() * 1.4; sp.push(Math.cos(a) * Math.cos(e) * 1300, Math.sin(e) * 1300, Math.sin(a) * Math.cos(e) * 1300); }
    const stg = new THREE.BufferGeometry(); stg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(stg, new THREE.PointsMaterial({ color: 0xcfeee6, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false })));
    const swT = swirlTexture();
    [[0, 95, -420, 520, 0.9], [-260, 60, -330, 300, 0.5], [270, 70, -340, 320, 0.5]].forEach(function (a, i) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: swT, transparent: true, opacity: a[4], blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.position.set(a[0], a[1], a[2]); m.scale.setScalar(a[3]); m.lookAt(0, 20, 0); scene.add(m); aura.push({ m: m, sp: (i % 2 ? -1 : 1) * (0.03 + i * 0.01) });
    });

    // field
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ map: groundTexture() }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -120); scene.add(ground);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({ color: 0x0b1f17 }));
    far.rotation.x = -Math.PI / 2; far.position.y = -0.2; scene.add(far);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ map: plateTexture(), transparent: true, depthWrite: false }));
    plate.rotation.x = -Math.PI / 2; plate.position.y = 0.02; plate.renderOrder = 1; scene.add(plate);
    const grain = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ map: grainTexture(), blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, fog: false }));
    grain.rotation.x = -Math.PI / 2; grain.position.set(0, 0.03, -120); grain.renderOrder = 1.2; scene.add(grain);
    // real shadows land on this invisible sheet around the infield (the field itself is a flat painted texture)
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(72, 88), new THREE.ShadowMaterial({ opacity: 0.5, depthWrite: false }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.set(0, 0.04, -21); catcher.renderOrder = 1.5; catcher.receiveShadow = true; scene.add(catcher);

    // outfield fence + rail + foul poles
    const arc0 = Math.PI * 0.75, arcL = Math.PI * 0.5;
    const fence = new THREE.Mesh(new THREE.CylinderGeometry(FENCE_R, FENCE_R, FENCE_H, 72, 1, true, arc0, arcL), new THREE.MeshBasicMaterial({ map: fenceTexture(), side: THREE.DoubleSide }));
    fence.position.y = FENCE_H / 2; scene.add(fence);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(FENCE_R, FENCE_R, 0.5, 72, 1, true, arc0, arcL), new THREE.MeshBasicMaterial({ color: MINT, side: THREE.DoubleSide }));
    rail.position.y = FENCE_H + 0.25; scene.add(rail);
    [-1, 1].forEach(function (k) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 34, 8), new THREE.MeshBasicMaterial({ color: 0xffe14d }));
      pole.position.set(k * 141.4, 17, -141.4); scene.add(pole);
    });

    // LED ribbon text (scrolls)
    const rc = cv(1024, 48), rg = rc.getContext('2d');
    rg.fillStyle = '#050708'; rg.fillRect(0, 0, 1024, 48);
    rg.font = 'bold 34px ' + BD.FONT; rg.textBaseline = 'middle';
    rg.fillStyle = '#44eebb'; rg.fillText("BOMB DROPPIN' BELLES!", 14, 26); rg.fillStyle = '#ffffff'; rg.fillText('\u2605  TEXAS BELLES  \u2605', 400, 26); rg.fillStyle = '#ffe14d'; rg.fillText('HOME RUN DERBY', 760, 26);
    ribbonTex = tex(rc, true); ribbonTex.repeat.set(-3, 1);
    // bleachers and crowd, either side of the scoreboard
    const standMat = new THREE.MeshLambertMaterial({ color: 0x3a3f45, side: THREE.DoubleSide });
    const cols = [0x44eebb, 0xffffff, 0x353535, 0x44eebb, 0xf2f2f2, 0xffd166, 0xff8fab, 0x7fd8ff, 0x2a2d31];
    const places = [];
    [[Math.PI - 0.76, 0.6], [Math.PI + 0.16, 0.6]].forEach(function (a) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(247, 208, 19.5, 40, 1, true, a[0], a[1]), standMat);
      st.position.y = FENCE_H + 9.75; scene.add(st);
      for (let row = 0; row < 9; row++) {
        const r = 211 + row * 4, n = Math.floor(r * a[1] / 2.5);
        for (let i = 0; i < n; i++) if (Math.random() < 0.86) { const th = a[0] + (i + 0.5 + (Math.random() - 0.5) * 0.3) / n * a[1]; places.push([Math.sin(th) * r, FENCE_H + (r - 208) * 0.5 + 1.2, Math.cos(th) * r]); }
      }
      // upper deck with an LED ribbon along its front
      const up = new THREE.Mesh(new THREE.CylinderGeometry(277, 251, 14.5, 40, 1, true, a[0], a[1]), standMat);
      up.position.y = 30 + 7.25; scene.add(up);
      for (let row = 0; row < 6; row++) {
        const r = 254 + row * 4, n = Math.floor(r * a[1] / 2.6);
        for (let i = 0; i < n; i++) if (Math.random() < 0.82) { const th = a[0] + (i + 0.5 + (Math.random() - 0.5) * 0.3) / n * a[1]; places.push([Math.sin(th) * r, 30 + (r - 251) * 0.56 + 1.2, Math.cos(th) * r]); }
      }
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(250.6, 250.6, 4.6, 40, 1, true, a[0], a[1]), new THREE.MeshBasicMaterial({ map: ribbonTex, side: THREE.DoubleSide, fog: false }));
      rib.position.y = 27.8; scene.add(rib);
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(279, 262, 1.2, 40, 1, true, a[0], a[1]), new THREE.MeshLambertMaterial({ color: 0x1d2024, side: THREE.DoubleSide }));
      roof.position.y = 56; scene.add(roof);
    });
    // behind home plate (you look this way in Pitch Mode): backstop wall, grandstand, press box.
    // Kept to an arc tight enough that its ends never poke into the menu and batting views.
    const bwT = fenceTexture(); bwT.repeat.set(-2, 1);
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 5, 40, 1, true, -1.4, 2.8), new THREE.MeshBasicMaterial({ map: bwT, side: THREE.DoubleSide }));
    bw.position.y = 9.5; scene.add(bw);
    const bw0 = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 7, 40, 1, true, -1.4, 2.8), new THREE.MeshBasicMaterial({ color: 0x1a1c1f, side: THREE.DoubleSide })); // plain dark backdrop so the ball shows up
    bw0.position.y = 3.5; scene.add(bw0);
    const hs = new THREE.Mesh(new THREE.CylinderGeometry(84, 42, 25, 44, 1, true, -1.45, 2.9), standMat);
    hs.position.y = 12 + 12.5; scene.add(hs);
    for (let row = 0; row < 10; row++) {
      const r = 45 + row * 3.9, n = Math.floor(r * 2.9 / 2.5);
      for (let i = 0; i < n; i++) if (Math.random() < 0.85) { const th = -1.45 + (i + 0.5 + (Math.random() - 0.5) * 0.3) / n * 2.9; places.push([Math.sin(th) * r, 12 + (r - 42) * 0.595 + 1.2, Math.cos(th) * r]); }
    }
    const pbx = new THREE.Mesh(new THREE.BoxGeometry(64, 11, 8), new THREE.MeshLambertMaterial({ color: 0x1b1d20 })); pbx.position.set(0, 43, 88); scene.add(pbx);
    const pc2 = cv(512, 64), pg2 = pc2.getContext('2d'); pg2.fillStyle = '#0b0f11'; pg2.fillRect(0, 0, 512, 64); pg2.font = 'bold 44px ' + BD.FONT; pg2.textAlign = 'center'; pg2.textBaseline = 'middle';
    pg2.fillStyle = '#ffffff'; pg2.fillText('TEXAS', 150, 34); pg2.fillStyle = '#44eebb'; pg2.fillText('BELLES', 340, 34);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(58, 7.2), new THREE.MeshBasicMaterial({ map: tex(pc2), fog: false })); sign.position.set(0, 43, 83.9); sign.rotation.y = Math.PI; scene.add(sign);
    crowd = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), places.length);
    const cc = new THREE.Color();
    places.forEach(function (p, i) { crowdData.push({ x: p[0], y: p[1], z: p[2], ph: Math.random() * 6.28, sp: 6 + Math.random() * 5 }); crowd.setColorAt(i, cc.setHex(cols[(Math.random() * cols.length) | 0])); });
    scene.add(crowd); S.cheerT = 0.01;

    // scoreboard
    const bc = cv(1024, 448); boardCtx = bc.getContext('2d'); boardTex = tex(bc);
    const dk = new THREE.MeshLambertMaterial({ color: 0x1b1d20 });
    board = new THREE.Mesh(new THREE.BoxGeometry(66, 29, 3), [dk, dk, dk, dk, new THREE.MeshBasicMaterial({ map: boardTex, fog: false }), dk]);
    board.position.set(0, 26, -236); scene.add(board);
    [-26, 26].forEach(function (x) { const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 14, 3), dk); leg.position.set(x, 6, -236); scene.add(leg); });

    // team logo painted on the centre-field grass
    const li = new Image();
    li.onload = function () {
      const lc = cv(512, 512), lg = lc.getContext('2d'); lg.globalAlpha = 0.5; lg.drawImage(li, 0, 0, 512, 512 / BD.LOGO.whiteAspect);
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(78, 78), new THREE.MeshBasicMaterial({ map: tex(lc), transparent: true, depthWrite: false }));
      lm.rotation.x = -Math.PI / 2; lm.position.set(0, 0.06, -146); lm.renderOrder = 1; scene.add(lm);
    };
    li.src = BD.LOGO.white;
    // flags on the scoreboard: Texas on the left, Belles on the right
    const fc1 = cv(180, 110), f1 = fc1.getContext('2d');
    f1.fillStyle = '#ffffff'; f1.fillRect(0, 0, 180, 55); f1.fillStyle = '#bf0a30'; f1.fillRect(0, 55, 180, 55); f1.fillStyle = '#002664'; f1.fillRect(0, 0, 60, 110);
    f1.fillStyle = '#ffffff'; f1.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22; f1.lineTo(30 + Math.cos(a) * r, 55 + Math.sin(a) * r); } f1.fill();
    const fc2 = cv(180, 110), f2 = fc2.getContext('2d');
    f2.fillStyle = '#44eebb'; f2.fillRect(0, 0, 180, 110); f2.fillStyle = '#2c2e31'; f2.textAlign = 'center'; f2.textBaseline = 'middle';
    f2.font = 'bold 26px ' + BD.FONT; f2.fillText('TEXAS', 90, 30); f2.font = 'bold 54px ' + BD.FONT; f2.fillText('BELLES', 90, 72);
    [[-30, fc1], [30, fc2]].forEach(function (q) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 36, 6), new THREE.MeshBasicMaterial({ color: 0xdfe6ea })); pole.position.set(q[0], 58, -237); scene.add(pole);
      const fg = new THREE.PlaneGeometry(19, 11.6, 12, 2); fg.translate(9.5, 0, 0);
      const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex(q[1]), side: THREE.DoubleSide, fog: false })); fm.position.set(q[0] + 0.3, 69.5, -237); scene.add(fm); flags.push(fm);
    });
    // Targets: bullseyes in the bleachers and on the upper deck, the scoreboard, and the two flags.
    // kind 'disc' = within R feet of the centre; kind 'box' = inside hx by hy (and 4 ft deep).
    const polar = function (a, r, y) { return [Math.sin(a) * r, y, -Math.cos(a) * r]; };
    const defs = [];
    [-0.62, -0.32, 0.32, 0.62].forEach(function (a) { defs.push({ kind: 'disc', p: polar(a, 226, 25), R: 8.5, pts: 500, label: 'BULLSEYE!' }); });
    [-0.46, 0.46].forEach(function (a) { defs.push({ kind: 'disc', p: polar(a, 251, 46), R: 9, pts: 1000, label: 'UPPER DECK BULLSEYE!' }); });
    defs.push({ kind: 'box', p: [0, 30, -236], hx: 33, hy: 10.5, pts: 750, label: 'OFF THE SCOREBOARD!' });
    [-30, 30].forEach(function (x, i) { defs.push({ kind: 'box', p: [x + 9.8, 69.5, -237], hx: 10.5, hy: 6.8, pts: 2500, label: 'FLAG SHOT!', flag: i }); });
    S.targets = defs;
    defs.forEach(function (d) {
      if (d.kind !== 'disc') return;
      const grp = new THREE.Group(); grp.position.set(d.p[0], d.p[1], d.p[2]); grp.lookAt(0, d.p[1], 0); scene.add(grp);
      const face = new THREE.Mesh(new THREE.CircleGeometry(d.R, 36), new THREE.MeshBasicMaterial({ map: bullTexture(d.pts), fog: false, side: THREE.DoubleSide })); grp.add(face);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, d.R + 4, 6), dk); post.position.set(0, -d.R - 1, -0.6); grp.add(post);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,0.9)', 'rgba(68,238,187,0.5)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.35 }));
      glow.scale.setScalar(d.R * 4.2); grp.add(glow);
      d.grp = grp; d.glow = glow; d.hitT = 0;
    });

    // big Texas moon
    const mc = cv(128, 128), mg = mc.getContext('2d'), mgr = mg.createRadialGradient(54, 50, 6, 64, 64, 62);
    mgr.addColorStop(0, '#ffffff'); mgr.addColorStop(0.8, '#e6f4ee'); mgr.addColorStop(0.97, '#cfe6dd'); mgr.addColorStop(1, 'rgba(207,230,221,0)');
    mg.fillStyle = mgr; mg.fillRect(0, 0, 128, 128); mg.fillStyle = 'rgba(150,180,170,0.35)';
    [[44, 46, 11], [78, 70, 15], [60, 92, 8], [88, 40, 7], [34, 78, 6]].forEach(function (q) { mg.beginPath(); mg.arc(q[0], q[1], q[2], 0, 6.3); mg.fill(); });
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(mc), fog: false, depthWrite: false, transparent: true })); moon.position.set(-560, 520, -1150); moon.scale.setScalar(150); scene.add(moon);
    const halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(220,255,245,0.5)', 'rgba(120,255,220,0.16)'), blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true })); halo2.position.copy(moon.position); halo2.scale.setScalar(520); scene.add(halo2);
    // sweeping searchlights behind the stands
    const bc2 = cv(8, 128), bg2 = bc2.getContext('2d'), bgr = bg2.createLinearGradient(0, 128, 0, 0);
    bgr.addColorStop(0, 'rgba(255,255,255,0.55)'); bgr.addColorStop(1, 'rgba(255,255,255,0)'); bg2.fillStyle = bgr; bg2.fillRect(0, 0, 8, 128);
    const beamTex = tex(bc2);
    [[-175, -250, 0x44eebb], [175, -250, 0x44eebb], [-70, -292, 0xffffff], [70, -292, 0xffffff]].forEach(function (q) {
      const cg = new THREE.CylinderGeometry(34, 2.5, 430, 18, 1, true); cg.translate(0, 215, 0);
      const bm = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: beamTex, color: q[2], transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      bm.position.set(q[0], 44, q[1]); scene.add(bm); beams.push(bm);
    });

    // light towers
    const gT = glowTexture('rgba(255,255,255,1)', 'rgba(190,255,235,0.55)');
    [[-112, -232], [112, -232], [-208, -118], [208, -118], [-78, 62], [78, 62]].forEach(function (p) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.6, 96, 8), dk); pole.position.set(p[0], 48, p[1]); scene.add(pole);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 2), new THREE.MeshBasicMaterial({ color: 0xf4fffb, fog: false })); rack.position.set(p[0], 98, p[1]); rack.lookAt(0, 0, -90); scene.add(rack);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: gT, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
      gl.position.set(p[0], 98, p[1]); gl.scale.setScalar(120); scene.add(gl); glows.push(gl);
    });

    // particles
    const dot = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.5)');
    scene.add(sparks.build(dot)); scene.add(big.build(dot));

    logoImg = new Image(); logoImg.onload = function () { drawBoard(S.boardState || {}); }; logoImg.src = BD.LOGO.white;
    drawBoard(S.boardState || {});
  };

  // Things that fall from the sky after special homers (pickles, chompers). They keep coming until switched off.
  const RN = 110, rains = {};
  function rainSet(kind) {
    if (rains[kind]) return rains[kind];
    let g, m;
    if (kind === 'chomp') { g = new THREE.CylinderGeometry(1.8, 1.8, 0.6, 24, 1, false, 0.55, Math.PI * 2 - 1.1); g.rotateX(Math.PI / 2); m = new THREE.MeshLambertMaterial({ color: 0xffd21f, emissive: 0x7a5c00, side: THREE.DoubleSide }); }
    else { g = new THREE.CapsuleGeometry(0.75, 2.6, 4, 10); m = new THREE.MeshLambertMaterial({ color: 0x6a9a2d, emissive: 0x24380c }); }
    const mesh = new THREE.InstancedMesh(g, m, RN), items = [];
    mesh.frustumCulled = false; scene.add(mesh);
    for (let i = 0; i < RN; i++) items.push({ x: 0, y: -50, z: 0, v: 0, a: 0, b: 0, sa: 0, sb: 0, on: false });
    return (rains[kind] = { mesh: mesh, items: items, raining: false, live: 0, flat: kind === 'chomp' });
  }
  function drop(q, first) {
    q.x = (Math.random() - 0.5) * 300; q.z = 8 - Math.random() * 250; q.y = 70 + Math.random() * (first ? 260 : 90);
    q.v = 42 + Math.random() * 40; q.a = Math.random() * 6; q.b = Math.random() * 6; q.sa = (Math.random() - 0.5) * 7; q.sb = (Math.random() - 0.5) * 7; q.on = true;
  }
  S.rain = function (kind, on) {
    if (!on && !rains[kind]) return;
    const r = rainSet(kind);
    if (on && !r.raining) for (let i = 0; i < RN; i++) drop(r.items[i], true);
    r.raining = on;
  };
  S.rainOff = function () { for (const k in rains) rains[k].raining = false; };
  // A jagged bolt from the sky (Adelina's move). Built as a ribbon so it has real width.
  let bolt = null, boltT = 0;
  S.lightning = function (x, z) {
    const N = 14;
    if (!bolt) {
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
      for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setIndex(idx);
      bolt = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd8fff2, side: THREE.DoubleSide, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      bolt.frustumCulled = false; scene.add(bolt);
    }
    const pa = bolt.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), y = 330 * (1 - t), j = i === N - 1 ? 0 : 1, ox = x + (Math.random() - 0.5) * 34 * j, oz = z + (Math.random() - 0.5) * 20 * j, w = 3.2 * (0.5 + t);
      pa.setXYZ(i * 2, ox - w, y, oz); pa.setXYZ(i * 2 + 1, ox + w, y, oz);
    }
    pa.needsUpdate = true; boltT = 0.4;
    S.burst(x, 6, z, 110, 55, [0.75, 1, 0.92]);
  };
  // A little dust tornado (Lainey's move).
  S.dustDevil = function (x, y, z) {
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * 6.283, r = 1 + Math.random() * 5, up = 8 + Math.random() * 26;
      sparks.emit(x + Math.cos(a) * r, y + Math.random() * 3, z + Math.sin(a) * r, -Math.sin(a) * 16, up, Math.cos(a) * 16, 0.62, 0.45, 0.28, 0.9 + Math.random() * 0.7, -2);
    }
  };
  S.cheer = function (sec) { S.cheerT = Math.max(S.cheerT, sec); };

  // Does a home-run flight (pts = x,y,z triples every dt seconds) run into a target? Returns { i, t } for the first one.
  S.targetAt = function (pts, dt, fromT) {
    const T = S.targets || [];
    for (let k = Math.max(0, Math.floor(fromT / dt)); k < pts.length / 3; k++) {
      const x = pts[k * 3], y = pts[k * 3 + 1], z = pts[k * 3 + 2];
      if (z > -150 && Math.abs(x) < 120) continue;                 // nowhere near the stands yet
      for (let i = 0; i < T.length; i++) {
        const d = T[i], dx = x - d.p[0], dy = y - d.p[1], dz = z - d.p[2];
        if (d.kind === 'disc' ? dx * dx + dy * dy + dz * dz < d.R * d.R : Math.abs(dx) < d.hx && Math.abs(dy) < d.hy && Math.abs(dz) < 4) return { i: i, t: k * dt };
      }
    }
    return null;
  };
  S.hitTarget = function (i) {
    const d = S.targets[i]; if (!d) return;
    S.burst(d.p[0], d.p[1], d.p[2] + 2, 90, 46, [1, 0.88, 0.3]); S.burst(d.p[0], d.p[1], d.p[2] + 2, 60, 30, [0.27, 0.93, 0.73]);
    if (d.grp) d.hitT = 1.6;
    if (d.flag !== undefined) flagT[d.flag] = 2.5;
    S.fireworks(3, d.p[0]);
  };

  // "Heat": what the ballpark does as the homers pile up.  2+ = mint fire in the sky and lightning,  4 = the outfield burns.
  const SKYF = 9, GRASSF = 120;
  let heat = 0, skyFire = null, skyTex = null, grassFire = null, grassData = [], grassGlow = null, boltIn = 2, heatK = 0, grassK = 0;
  const flagT = [0, 0];
  S.setHeat = function (lv) {
    heat = lv;
    if (lv >= 2 && !skyFire) {
      skyTex = flameTexture('#8dffdc', '#2fc79b', '#0a5a45'); skyTex.repeat.set(3, 1);
      skyFire = [];
      for (let i = 0; i < SKYF; i++) {
        const a = (i / (SKYF - 1) - 0.5) * 2.5, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: skyTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
        m.position.set(Math.sin(a) * 640, 150, -Math.cos(a) * 640); m.lookAt(0, 150, 0); m.userData = { w: 470 + (i % 3) * 60, h: 330 + (i % 2) * 90, ph: i * 1.7 }; m.renderOrder = -1;
        scene.add(m); skyFire.push(m);
      }
    }
    if (lv >= 4 && !grassFire) {
      const gT = flameTexture('#ffe27a', '#ff8a12', '#c22505'); gT.repeat.set(0.43, 1);
      const pg = new THREE.PlaneGeometry(1, 1); pg.translate(0, 0.5, 0);
      grassFire = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: gT, transparent: true, opacity: 0.78, depthWrite: false, fog: false, side: THREE.DoubleSide }), GRASSF);
      grassFire.frustumCulled = false; scene.add(grassFire);
      while (grassData.length < GRASSF) { // spread over the outfield grass only
        const a = (Math.random() - 0.5) * 1.5, r = 96 + Math.random() * 100, x = Math.sin(a) * r, z = -Math.cos(a) * r;
        if (Math.hypot(x, z + 42) < 72) continue;
        grassData.push({ x: x, z: z, w: 9 + Math.random() * 9, h: 12 + Math.random() * 16, ph: Math.random() * 6.28, sp: 7 + Math.random() * 6 });
      }
      const gc = cv(64, 64), gg = gc.getContext('2d'), rg = gg.createRadialGradient(32, 32, 4, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,150,40,1)'); rg.addColorStop(0.6, 'rgba(255,80,10,0.8)'); rg.addColorStop(1, 'rgba(160,20,0,0.3)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
      grassGlow = new THREE.Mesh(new THREE.RingGeometry(92, 199, 48, 1, Math.PI * 0.25, Math.PI * 0.5), new THREE.MeshBasicMaterial({ map: tex(gc), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      grassGlow.rotation.x = -Math.PI / 2; grassGlow.position.y = 0.08; grassGlow.renderOrder = 1.3; scene.add(grassGlow);
    }
  };
  function updateHeat(dt, time) {
    const want = heat >= 2 ? 1 : 0, wantG = heat >= 4 ? 1 : 0;
    heatK += (want - heatK) * Math.min(1, dt * 1.2); grassK += (wantG - grassK) * Math.min(1, dt * 1.2);
    if (skyFire) {
      skyTex.offset.x += dt * 0.05;
      for (let i = 0; i < skyFire.length; i++) {
        const m = skyFire[i], u = m.userData, fl = 1 + Math.sin(time * 3.1 + u.ph) * 0.1 + Math.sin(time * 7.3 + u.ph * 2) * 0.05;
        m.visible = heatK > 0.01; m.scale.set(u.w, u.h * fl * (0.4 + 0.6 * heatK), 1); m.position.y = 24 + u.h * fl * (0.4 + 0.6 * heatK) * 0.5;
        m.material.opacity = heatK * (0.34 + Math.sin(time * 5 + u.ph) * 0.08);
      }
    }
    if (heat >= 2 && dt > 0) {
      boltIn -= dt;
      if (boltIn <= 0) { boltIn = 1.3 + Math.random() * 2.6; const a = (Math.random() - 0.5) * 1.9, r = 235 + Math.random() * 190; S.lightning(Math.sin(a) * r, -Math.cos(a) * r); BD.Audio.thunder(); }
    }
    if (grassFire) {
      grassFire.visible = grassGlow.visible = grassK > 0.01;
      if (grassFire.visible) {
        const cam = BD.camera;
        for (let i = 0; i < GRASSF; i++) {
          const f = grassData[i], fl = 0.8 + Math.sin(time * f.sp + f.ph) * 0.16 + Math.sin(time * f.sp * 2.3 + f.ph) * 0.1;
          dummy.position.set(f.x, 0, f.z); dummy.rotation.set(0, Math.atan2(cam.position.x - f.x, cam.position.z - f.z), 0); dummy.scale.set(f.w, f.h * fl * grassK, 1); dummy.updateMatrix(); grassFire.setMatrixAt(i, dummy.matrix);
        }
        dummy.rotation.set(0, 0, 0);
        grassFire.instanceMatrix.needsUpdate = true;
        grassGlow.material.opacity = grassK * (0.13 + Math.sin(time * 6) * 0.03);
        if (dt > 0) for (let n = 0; n < 3; n++) { const f = grassData[(Math.random() * GRASSF) | 0]; S.emit(f.x + (Math.random() - 0.5) * 8, 4 + Math.random() * 8, f.z, (Math.random() - 0.5) * 6, 10 + Math.random() * 14, (Math.random() - 0.5) * 6, 1, 0.6, 0.15, 1.2 + Math.random(), -3); }
      }
    }
    // the swirls behind the stadium speed up and brighten with the heat
    for (let i = 0; i < aura.length; i++) aura[i].m.rotation.z += aura[i].sp * dt * heatK * 7;
    // targets: gentle pulse, a spin and flash when hit
    const T = S.targets || [];
    for (let i = 0; i < T.length; i++) {
      const d = T[i]; if (!d.grp) continue;
      if (d.hitT > 0) { d.hitT -= dt; d.grp.rotation.z += dt * 14; d.grp.scale.setScalar(1 + Math.max(0, d.hitT) * 0.5); d.glow.material.opacity = 1; if (d.hitT <= 0) { d.grp.rotation.z = 0; d.grp.scale.setScalar(1); } }
      else d.glow.material.opacity = 0.3 + Math.sin(time * 2.4 + i) * 0.12;
    }
  }

  // Fans who pour out of the bleachers, mob the hitter, jump around, then run back (Kai's 5th homer).
  const FANS = 90, LEAVE = 2.6;
  let fanBody = null, fanHead = null, fanT = -1, fanEnd = 0;
  const fanData = [];
  S.rush = function (cx, cz, sec) {
    if (!fanBody) {
      fanBody = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), FANS);
      fanHead = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), FANS);
      const cols = [0x44eebb, 0x44eebb, 0xf4f4f4, 0x353535, 0xffd24a, 0xff6f91, 0x4ab3ff, 0xe0261c], skins = [0xf3cdb0, 0xe6b48c, 0xcf9a6e, 0x9a6b45], cc = new THREE.Color();
      for (let i = 0; i < FANS; i++) { fanData.push({}); fanBody.setColorAt(i, cc.setHex(cols[(Math.random() * cols.length) | 0])); fanHead.setColorAt(i, cc.setHex(skins[(Math.random() * skins.length) | 0])); }
      fanBody.castShadow = fanHead.castShadow = true; fanBody.frustumCulled = fanHead.frustumCulled = false;
      scene.add(fanBody); scene.add(fanHead);
    }
    for (let i = 0; i < FANS; i++) {
      const f = fanData[i], a = (Math.random() - 0.5) * 1.5, b = (78 + Math.random() * 204) * Math.PI / 180, r = 4.5 + Math.sqrt(Math.random()) * 13;
      f.sx = Math.sin(a) * (FENCE_R - 4); f.sz = -Math.cos(a) * (FENCE_R - 4);          // start: hopping the outfield fence
      f.tx = cx + Math.sin(b) * r; f.tz = cz + Math.cos(b) * r;                        // end: a horseshoe around the hitter, open toward the camera
      f.t0 = Math.random() * 1.5; f.dur = 2.6 + Math.random() * 1.3; f.ph = Math.random() * 6.28; f.sp = 8 + Math.random() * 5; f.h = 0.6 + Math.random() * 0.22;
    }
    fanT = 0; fanEnd = sec; fanBody.visible = fanHead.visible = true;
  };
  S.rushLeave = function () { if (fanT >= 0) fanT = Math.max(fanT, fanEnd - LEAVE); };
  S.rushOff = function () { fanT = -1; if (fanBody) fanBody.visible = fanHead.visible = false; };
  function updateFans(dt, time) {
    fanT += dt;
    if (fanT > fanEnd) { S.rushOff(); return; }
    const out = Math.max(0, Math.min(1, (fanT - (fanEnd - LEAVE)) / LEAVE));
    for (let i = 0; i < FANS; i++) {
      const f = fanData[i];
      let k = Math.max(0, Math.min(1, (fanT - f.t0) / f.dur)); k = 1 - (1 - k) * (1 - k);
      if (out > 0) k = 1 - out * out * 0.75;
      const x = f.sx + (f.tx - f.sx) * k, z = f.sz + (f.tz - f.sz) * k, there = k >= 1 && out === 0;
      const hop = Math.abs(Math.sin(time * f.sp + f.ph)) * (there ? 2.1 : 0.7), sc = f.h * (1 - out * out);
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(x, (1.5 + hop) * sc, z); dummy.scale.set(0.8 * sc, 1.5 * sc, 0.62 * sc); dummy.updateMatrix(); fanBody.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, (3.5 + hop) * sc, z); dummy.scale.setScalar(0.58 * sc); dummy.updateMatrix(); fanHead.setMatrixAt(i, dummy.matrix);
    }
    fanBody.instanceMatrix.needsUpdate = fanHead.instanceMatrix.needsUpdate = true;
  }

  S.update = function (dt, time) {
    if (fanT >= 0 && dt > 0) updateFans(dt, time);
    updateHeat(dt, time);
    // crowd bounces while cheering
    if (S.cheerT > 0) {
      S.cheerT -= dt;
      const amp = Math.min(1, Math.max(0, S.cheerT)) * 1.6;
      for (let i = 0; i < crowdData.length; i++) {
        const c = crowdData[i];
        dummy.position.set(c.x, c.y + Math.abs(Math.sin(time * c.sp + c.ph)) * amp, c.z); dummy.scale.set(1.05, 1.5, 1.05); dummy.updateMatrix();
        crowd.setMatrixAt(i, dummy.matrix);
      }
      crowd.instanceMatrix.needsUpdate = true;
    }
    for (const k in rains) {
      const r = rains[k];
      if (!r.raining && !r.live) continue;
      r.live = 0;
      for (let i = 0; i < RN; i++) {
        const q = r.items[i];
        if (q.on) { q.y -= q.v * dt; q.a += q.sa * dt; q.b += q.sb * dt; if (q.y < -3) { if (r.raining) drop(q); else q.on = false; } }
        if (q.on) r.live++;
        dummy.position.set(q.x, q.on ? q.y : -80, q.z);
        if (r.flat) dummy.rotation.set(0, Math.sin(q.a) * 0.7, q.b); else dummy.rotation.set(q.a, 0, q.b);
        dummy.scale.setScalar(q.on ? 1 : 0.001); dummy.updateMatrix();
        r.mesh.setMatrixAt(i, dummy.matrix);
      }
      dummy.rotation.set(0, 0, 0);
      r.mesh.instanceMatrix.needsUpdate = true;
    }
    if (bolt) { boltT -= dt; bolt.visible = boltT > 0 && Math.sin(boltT * 90) > -0.4; }
    // stadium dressing: flags, searchlights, LED ribbon
    for (let i = 0; i < flags.length; i++) {
      const pa = flags[i].geometry.attributes.position;
      if (flagT[i] > 0) flagT[i] -= dt;
      const wild = flagT[i] > 0 ? 3.2 : 1;
      for (let v = 0; v < pa.count; v++) { const x = pa.getX(v); pa.setZ(v, Math.sin(x * 0.42 - time * 6 * wild + i) * x * 0.085 * wild); }
      pa.needsUpdate = true;
    }
    for (let i = 0; i < beams.length; i++) { beams[i].rotation.z = Math.sin(time * 0.45 + i * 1.7) * 0.42; beams[i].rotation.x = Math.cos(time * 0.33 + i * 2.3) * 0.22 - 0.1; }
    if (ribbonTex) ribbonTex.offset.x += dt * 0.035;
    for (let i = 0; i < aura.length; i++) aura[i].m.rotation.z += aura[i].sp * dt;
    for (let i = 0; i < glows.length; i++) glows[i].scale.setScalar(118 + Math.sin(time * 3 + i) * 4);
    for (let i = fwQueue.length - 1; i >= 0; i--) {
      const f = fwQueue[i]; f.t -= dt;
      if (f.t <= 0) { S.burst(f.x, f.y, f.z, 100, 40); BD.Audio.boom(0); fwQueue.splice(i, 1); }
    }
    sparks.update(dt); big.update(dt);
  };
})();
