// Texas Belles Home Run Derby - stylised 3D players. One builder makes the batter, the pitcher and the
// menu showcase model. Limbs are placed with simple two-bone IK so hands always reach the bat.
// Units are feet. "Rig space": the player stands at the origin; yaw 0 = chest faces +z.
// A right-handed batter is posed with home plate toward +x and the pitcher toward -z; lefties are mirrored.
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE, V3 = THREE.Vector3;
  const UP = new V3(0, 1, 0), RAD = Math.PI / 180;
  const FONT = '"Impact","HelveticaNeue-CondensedBlack","AvenirNextCondensed-Heavy","Roboto Condensed","Arial Narrow",sans-serif';
  BD.FONT = FONT;

  const UNI = {
    white: { jersey: '#f6f8f7', pin: '#8fe0c8', letters: '#2c2e30', edge: '#44eebb', pants: '#f2f5f4', pantsPin: '#a5e6d2' },
    charcoal: { jersey: '#2c2e31', pin: '#3fd6aa', letters: '#ffffff', edge: '#44eebb', pants: '#2c2e31', pantsPin: '#3fd6aa' }
  };
  BD.UNI = UNI;

  const REAL = BD.STYLE !== 'toy';                       // see BD.STYLE in data.js
  const HS = REAL ? 0.76 : 1, HEADY = REAL ? 2.13 : 2.2;  // head size, and how far above the hips it sits
  const SHX = REAL ? 0.6 : 0.66, DZ = REAL ? 0.68 : 0.78; // half shoulder width, chest depth
  BD.HEAD = { s: HS, y: HEADY };
  const lam = function (c, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})); };
  const gloss = function (c, shine, o) { return new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: shine, specular: 0x666666 }, o || {})); }; // hard shiny things: helmets, bats, frames
  const GEO = {};
  const geo = function (k, f) { return GEO[k] || (GEO[k] = f()); };
  const SPH = function () { return geo('sph', function () { return new THREE.SphereGeometry(1, 20, 14); }); };
  const limbGeo = function (r0, r1) { return geo('l' + r0 + '_' + r1, function () { return new THREE.CylinderGeometry(r1, r0, 1, 12, 1); }); };
  function mesh(g, m, parent, x, y, z, sx, sy, sz) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x || 0, y || 0, z || 0);
    if (sx !== undefined) o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    if (parent) parent.add(o);
    return o;
  }
  function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }

  // The team logo as a one-colour charcoal stamp, for printed tees. It loads a moment after the page does,
  // so anything drawn before then is finished off (and its texture refreshed) once it arrives.
  let logoStamp = null;
  const logoWaiters = [];
  (function () {
    const im = new Image();
    im.onload = function () {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, 256, 256);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = BD.CHAR; g.fillRect(0, 0, 256, 256);
      logoStamp = c; logoWaiters.splice(0).forEach(function (f) { f(); });
      if (BD.onLogoReady) BD.onLogoReady();
    };
    im.src = BD.LOGO.white;
  })();
  function jerseyTexture(p, U, mirror) {
    const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    let stamp = null;
    if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
    g.fillStyle = p.kit ? p.kitColor : p.shirt ? '#f8f8f6' : U.jersey; g.fillRect(0, 0, W, H);
    if (p.kit) { /* plain */ } else if (!p.shirt) {
      g.fillStyle = U.pin;
      for (let x = 8; x < W; x += 16) g.fillRect(x, 0, 2, H);
      g.fillStyle = U.edge; g.fillRect(0, 0, W, 12);
      g.fillStyle = '#1d1f21'; g.fillRect(0, 12, W, 4);
    } else { g.fillStyle = '#e4e4e0'; g.fillRect(0, 0, W, 9); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const text = function (s, x, y, size, maxW, fill, stroke) {
      g.font = 'bold ' + size + 'px ' + FONT;
      const w = g.measureText(s).width, k = w > maxW ? maxW / w : 1;
      g.save(); g.translate(x, y); g.scale(k, 1);
      if (stroke) { g.lineWidth = size * 0.16; g.strokeStyle = stroke; g.strokeText(s, 0, 0); }
      g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
    };
    if (p.kit === 'coach') { // black sleeveless hoodie with the diamond logo
      [0, W].forEach(function (x) { g.save(); g.translate(x, 112); g.rotate(Math.PI / 4); g.strokeStyle = BD.MINT; g.lineWidth = 5; g.strokeRect(-40, -40, 80, 80); g.restore(); text('BELLES', x, 112, 26, 92, '#ffffff', null); });
      text('COACH', W / 2, 66, 30, 150, '#ffffff', null); text('JOSH', W / 2, 142, 70, 150, BD.MINT, null);
    } else if (p.kit === 'kid') { // mint tee: charcoal team logo on the chest, name and number on the back
      stamp = function () { [0, W].forEach(function (x) { g.drawImage(logoStamp, x - 70, 34, 140, 166); }); };
      text(BD.jerseyName(p), W / 2, 64, 40, 150, BD.CHAR, null); text(String(p.num), W / 2, 158, 116, 150, BD.CHAR, null);
    } else if (p.kit === 'texas') { // burnt orange, white lettering
      [0, W].forEach(function (x) { text('TEXAS', x, 96, 50, 150, '#ffffff', '#7a3600'); text(String(p.num), x, 162, 46, 70, '#ffffff', '#7a3600'); });
      text(BD.jerseyName(p), W / 2, 62, 34, 150, '#ffffff', null); text(String(p.num), W / 2, 158, 120, 150, '#ffffff', '#7a3600');
    } else if (p.shirt) { // plain tee with a slogan, front and back
      const words = p.shirt.split(' '), l1 = words.slice(0, -1).join(' '), l2 = words[words.length - 1];
      [0, W / 2, W].forEach(function (x) { text(l1, x, 82, 44, 150, BD.MINT, '#1f8f6f'); text(l2, x, 140, 62, 150, BD.MINT, '#1f8f6f'); });
      text(String(p.num), W / 2, 205, 44, 80, BD.MINT, null);
    } else {
      // front of the jersey sits on the texture seam, so draw it at both edges
      [0, W].forEach(function (x) { text('BELLES', x, 98, 52, 150, U.letters, U.edge); text(String(p.num), x + 38, 160, 40, 60, U.letters, U.edge); });
      // back: name over number
      text(BD.jerseyName(p), W / 2, 62, 34, 150, U.letters, null);
      text(String(p.num), W / 2, 158, 120, 150, U.letters, U.edge);
    }
    if (p.dirty) dirt(g, W, H, 46);
    const t = canvasTex(c);
    if (stamp) { if (logoStamp) stamp(); else logoWaiters.push(function () { stamp(); t.needsUpdate = true; }); }
    return t;
  }
  function dirt(g, W, H, n) { // brown smears from sliding
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * W, y = H * (0.25 + Math.random() * 0.75), r = W * (0.03 + Math.random() * 0.09);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(112,72,38,' + (0.45 + Math.random() * 0.4) + ')'); gr.addColorStop(1, 'rgba(112,72,38,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r, Math.random() * 3, 0, 6.3); g.fill();
    }
  }
  function pinTexture(base, pin, dirty) {
    const c = document.createElement('canvas'); c.width = 64; c.height = dirty ? 64 : 8;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 64, c.height); g.fillStyle = pin;
    for (let x = 4; x < 64; x += 16) g.fillRect(x, 0, 2, c.height);
    if (dirty) dirt(g, 64, 64, 14);
    const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping; return t;
  }
  function tattooTexture(skin) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = skin; g.fillRect(0, 0, 128, 128);
    const cols = ['#e63946', '#1d7ff2', '#2ec4b6', '#ff9f1c', '#9b5de5', '#f15bb5', '#2b2d42', '#06d6a0'];
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * 128, y = Math.random() * 128, r = 6 + Math.random() * 10, k = (Math.random() * 4) | 0;
      g.fillStyle = g.strokeStyle = cols[(Math.random() * cols.length) | 0]; g.lineWidth = 3;
      g.beginPath();
      if (k === 0) { for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5, q = j % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
      else if (k === 1) { g.arc(x - r * 0.3, y, r * 0.45, 0, 6.3); g.arc(x + r * 0.3, y, r * 0.45, 0, 6.3); g.moveTo(x - r * 0.72, y + r * 0.2); g.lineTo(x, y + r); g.lineTo(x + r * 0.72, y + r * 0.2); g.fill(); }
      else if (k === 2) { for (let j = 0; j < 20; j++) { const a = j * 0.5; g.lineTo(x + Math.cos(a) * j * r / 20, y + Math.sin(a) * j * r / 20); } g.stroke(); }
      else { g.moveTo(x - r, y); g.quadraticCurveTo(x, y - r * 1.4, x + r, y); g.quadraticCurveTo(x, y + r * 0.4, x - r, y); g.fill(); }
    }
    const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
  }
  // Bat barrel wraps: canvas x goes around the barrel, canvas top is the end of the bat.
  function batTexture(p) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = p.bat; g.fillRect(0, 0, 128, 512);
    // lettering that runs along the bat; `stretch` lengthens it toward the handle/tip
    const along = function (txt, x, y, size, col, stretch, stroke) {
      g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); g.scale(stretch || 1, 1);
      g.font = 'italic bold ' + size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (stroke) { g.lineWidth = size * 0.14; g.strokeStyle = stroke; g.strokeText(txt, 0, 0); }
      g.fillStyle = col; g.fillText(txt, 0, 0); g.restore();
    };
    if (p.batArt === 'blocks') { // colour-block fade, white toward the handle
      const pal = ['#101014', '#0b3d91', '#1e7fe0', '#39c3f2', '#ffd23f', '#ff9f1c', '#ff5a1f', '#d81f26'];
      for (let r = 0; r < 11; r++) for (let q = 0; q < 8; q++) { g.fillStyle = pal[(q + r) % 8]; g.fillRect(q * 16, 18 + r * 28, 16, 28); }
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 18);
    } else if (p.batArt === 'asura') { // white barrel, metallic blue lettering, blue shards
      const sh = ['#cfe9fb', '#9fd0f6', '#6db6ee', '#3f97dd'];
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * 128, y = 150 + Math.random() * 230, r = 3 + Math.random() * 7, a = Math.random() * 6.28;
        g.fillStyle = sh[(Math.random() * sh.length) | 0]; g.globalAlpha = 0.35 + Math.random() * 0.5;
        g.beginPath(); for (let k = 0; k < 3; k++) g.lineTo(x + Math.cos(a + k * 2.1) * r, y + Math.sin(a + k * 2.1) * r); g.fill();
      }
      g.globalAlpha = 1;
      const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#1f6fc0'); gr.addColorStop(0.25, '#4fc0f5'); gr.addColorStop(0.5, '#1f6fc0'); gr.addColorStop(0.75, '#4fc0f5'); gr.addColorStop(1, '#1f6fc0');
      [32, 96].forEach(function (x) { along('ASURA', x, 196, 56, gr, 1.9, '#0d4a8c'); });
      g.fillStyle = '#5aa9e6'; g.fillRect(0, 0, 128, 10);
    } else if (p.batArt === 'arcade') { // black barrel, pink cap and collar, yellow arcade lettering, chomper and dots
      const pink = '#f7a8c4';
      g.strokeStyle = pink; g.lineWidth = 2;
      [[8, 40, 48, 400], [72, 40, 48, 400]].forEach(function (r) { g.strokeRect(r[0], r[1], r[2], r[3]); });
      g.fillStyle = p.bat; g.fillRect(14, 60, 36, 360); g.fillRect(78, 60, 36, 360);
      [32, 96].forEach(function (x) {
        along('ASURA', x, 190, 50, '#ffd21f', 1.75, '#5b35c9');
        g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(x, 392); g.arc(x, 392, 19, -Math.PI / 2 + 0.6, Math.PI * 1.5 - 0.6); g.closePath(); g.fill();
        g.fillStyle = '#ffe9b0'; [356, 338].forEach(function (y) { g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); });
      });
      g.fillStyle = pink; g.fillRect(0, 0, 128, 26); g.fillRect(0, 468, 128, 44);
    } else if (p.batArt === 'flag') { // stars and stripes: starry blue barrel end, red and white stripes down to the handle
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#c8102e'; g.fillRect(i * 16, 0, 16, 512); }
      g.fillStyle = '#12318f'; g.fillRect(0, 0, 128, 196);
      g.fillStyle = '#ffffff'; g.fillRect(0, 196, 128, 5);
      const star = function (x, y, r) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
      for (let r = 0; r < 6; r++) for (let q = 0; q < 4; q++) star(16 + q * 32 + (r % 2 ? 16 : 0), 22 + r * 31, 10);
    } else if (p.batArt === 'wood') { // stained wood: long grain lines, a knot, a burned-in label
      for (let i = 0; i < 46; i++) {
        const x = Math.random() * 128, w = 0.6 + Math.random() * 1.6;
        g.strokeStyle = 'rgba(20,110,84,' + (0.18 + Math.random() * 0.3) + ')'; g.lineWidth = w;
        g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (Math.random() - 0.5) * 10, 170, x + (Math.random() - 0.5) * 10, 340, x + (Math.random() - 0.5) * 8, 512); g.stroke();
      }
      g.strokeStyle = 'rgba(20,110,84,0.55)'; g.lineWidth = 1.5;
      [[40, 120], [100, 300]].forEach(function (k) { for (let r = 2; r < 10; r += 2.5) { g.beginPath(); g.ellipse(k[0], k[1], r, r * 2.2, 0, 0, 6.3); g.stroke(); } });
      [32, 96].forEach(function (x) { along('COACH', x, 215, 30, '#2c2e31', 1.3, null); });
      g.fillStyle = '#2c2e31'; g.fillRect(0, 372, 128, 5); g.fillRect(0, 384, 128, 3);
    } else if (p.batArt === 'kryo') { // icy aqua-to-blue fade with marbling
      const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#9af2de'); gr.addColorStop(0.5, '#6fd3ee'); gr.addColorStop(1, '#3a9fea');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 512);
      g.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        g.strokeStyle = i % 3 ? 'rgba(255,255,255,' + (0.35 + Math.random() * 0.45) + ')' : 'rgba(40,130,220,' + (0.25 + Math.random() * 0.3) + ')'; g.lineWidth = 2 + Math.random() * 9;
        const x = Math.random() * 128, y = 20 + Math.random() * 300;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60 * (Math.random() - 0.5), y + 30, x + 70 * (Math.random() - 0.5), y + 60, x + 50 * (Math.random() - 0.5), y + 80 + Math.random() * 40); g.stroke();
      }
      [32, 96].forEach(function (x) { ['K', 'R', 'Y', 'O'].forEach(function (ch, i) { along(ch, x, 320 - i * 68, 44, '#ffffff', 1, 'rgba(30,110,200,0.7)'); }); });
      g.fillStyle = '#ffffff'; g.fillRect(0, 404, 128, 5);
    }
    return canvasTex(c);
  }
  function stringsTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
    for (let i = 4; i < 128; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
    return canvasTex(c);
  }
  // Two-bone IK: joint position for a limb from S to T with segment lengths l1, l2, bending toward `pole`.
  const _d = new V3(), _p = new V3(), _q = new THREE.Quaternion();
  function ik(S, T, l1, l2, pole, outJoint, outEnd) {
    _d.subVectors(T, S);
    let dist = _d.length();
    if (dist < 1e-4) { _d.set(0, -1, 0); dist = 1e-4; }
    _d.divideScalar(dist);
    dist = Math.min(dist, l1 + l2 - 0.002);
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
    if (_p.lengthSq() < 1e-6) _p.set(_d.y, -_d.x, 0.01);
    _p.normalize();
    outJoint.copy(S).addScaledVector(_d, a).addScaledVector(_p, h);
    outEnd.copy(S).addScaledVector(_d, dist);
  }
  function setLimb(m, a, b) {
    _d.subVectors(b, a);
    const len = _d.length() || 1e-4;
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.y = len;
    m.quaternion.setFromUnitVectors(UP, _d.divideScalar(len));
  }

  // Wrap-around sport shield: one curved lens hanging from a straight brow bar.
  const LENS = {
    shield: ['#ff2e1f', '#ff8a1f', '#ffd84d', '#ff8a1f', '#ff2e1f'], mint: ['#0f6b57', '#44eebb', '#d6fff3', '#44eebb', '#0f6b57'],
    gold: ['#8a5a00', '#ffc93c', '#fff3b0', '#ffb300', '#8a5a00'], rainbow: ['#ff5fa2', '#ffd24a', '#5fe08a', '#4ab3ff', '#a06bff'],
    glow: ['#07110e', '#143d32', '#07110e']
  };
  const FRAME = { shield: '#18191c', mint: '#44eebb', gold: '#18191c', rainbow: '#f4f4f4', glow: '#44eebb', matrix: '#0c120e', emoji: '#ffd21f' };
  function shield(s, hg, kind, M) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const g = c.getContext('2d'), cols = LENS[kind] || ['#07100b', '#07100b'], gr = g.createLinearGradient(0, 0, 128, 32);
    cols.forEach(function (col, i) { gr.addColorStop(i / (cols.length - 1), col); });
    g.fillStyle = gr; g.fillRect(0, 0, 128, 32);
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(20, 0); g.lineTo(34, 0); g.lineTo(22, 32); g.lineTo(8, 32); g.fill();
    const t = canvasTex(c); s.texs.push(t);
    const fm = kind === 'glow' ? new THREE.MeshBasicMaterial({ color: FRAME.glow }) : M(FRAME[kind] || '#18191c', 70);
    const arc = function (tube) { const tg = new THREE.TorusGeometry(0.628, tube, 6, 24, 2.3); tg.rotateX(Math.PI / 2); tg.rotateY(-(Math.PI / 2 - 1.15)); return tg; };
    mesh(arc(0.036), fm, hg, 0, 0.145, 0);
    mesh(new THREE.CylinderGeometry(0.622, 0.59, 0.26, 24, 1, true, -1.05, 2.1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }), hg, 0, 0.005, 0);
    [-1, 1].forEach(function (k) { mesh(geo('shArm', function () { return new THREE.BoxGeometry(0.03, 0.05, 0.46); }), fm, hg, k * 0.605, 0.13, 0.1); });
    mesh(SPH(), fm, hg, 0, -0.11, 0.6, 0.045, 0.05, 0.03);
    if (kind === 'glow') s.glow = mesh(arc(0.1), new THREE.MeshBasicMaterial({ color: 0x44eebb, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), hg, 0, 0.145, 0);
    if (kind === 'matrix' || kind === 'emoji') s.lensAnim = { kind: kind, g: g, tex: t, t: 0, n: 0, drops: [] };
  }

  function Avatar(p, opts) {
    opts = opts || {};
    const s = this;
    s.p = p; s.role = opts.role || 'batter';
    s.hasHelmet = s.role === 'batter' && opts.helmet !== false && !p.noHelmet;
    s.left = (s.role === 'pitcher' ? p.throws : p.bats) === 'L';
    const U = UNI[opts.uniform || p.uniform] || UNI.white;
    // locker-room choices override the player's default hair and eyewear
    const gear = opts.gear || BD.Store.gear(p.id);
    const hs = s.hairStyle = gear.hair && gear.hair !== 'classic' ? gear.hair : p.hairStyle;
    const gk = s.glassesKind = gear.glasses && gear.glasses !== 'default' ? gear.glasses : (p.glasses || 'none');
    const braids = hs === 'dutch' ? 2 : hs === 'triple' ? 3 : hs === 'four' ? 4 : 0, slick = hs === 'slick' || braids > 0;
    const braidX = function (j) { return (j - (braids - 1) / 2) * (braids === 2 ? 0.36 : braids === 3 ? 0.27 : 0.2); };
    const root = s.root = new THREE.Group(), rig = s.rig = new THREE.Group();
    root.add(rig);
    const bld = p.build || {};
    const H = s.H = bld.h || 1, Wd = s.W = bld.w || 1; s.bow = bld.bow || 0;   // height, width, bow legs
    s.headK = bld.head || 1;                                                     // little kids: a bigger head for their size
    s.SW = 0.5 + 0.5 * Wd;                                                       // shoulder / hip spacing follows width
    rig.scale.set(s.left ? -H : H, H, H);
    s.mats = [];
    const M = function (c, o) { const m = lam(c, o); s.mats.push(m); return m; };
    const MG = function (c, shine, o) { const m = gloss(c, shine, o); s.mats.push(m); return m; };
    const skin = M(p.skin), hair = M(p.hair), jerseyPlain = M(p.kit ? p.kitColor : p.shirt ? '#f8f8f6' : p.dirty ? '#5a4634' : U.jersey), dark = M('#1d1f22'), mint = M(BD.MINT);
    const pantsTex = p.pantsColor ? pinTexture(p.pantsColor, p.pantsColor) : pinTexture(U.pants, U.pantsPin, p.dirty); pantsTex.repeat.set(3, 1);
    const pants = M('#ffffff', { map: pantsTex });
    const jerseyTex = jerseyTexture(p, U, s.left);
    const jersey = M('#ffffff', { map: jerseyTex });
    s.texs = [pantsTex, jerseyTex];

    // pelvis + torso
    s.pelvis = REAL ? mesh(SPH(), pants, rig, 0, 0, 0, 0.525 * Wd, 0.42, 0.4 * Wd) : mesh(SPH(), pants, rig, 0, 0, 0, 0.58 * Wd, 0.44, 0.46 * Wd);
    const tg = s.torsoG = new THREE.Group(); tg.rotation.order = 'YXZ'; rig.add(tg);
    if (REAL) { // shaped torso: waist, ribs, chest. Rings are evenly spaced so the jersey art wraps exactly as it did on the tube
      const tm = mesh(geo('torsoR', function () {
        const prf = [[0.06, 0.485], [0.34, 0.45], [0.58, 0.455], [0.88, 0.51], [1.12, 0.55], [1.28, 0.545], [1.38, 0.5]], pts = [];
        for (let i = 0; i <= 16; i++) { const y = 0.06 + 1.32 * i / 16; let j = 0; while (j < prf.length - 2 && y > prf[j + 1][0]) j++; const k = (y - prf[j][0]) / (prf[j + 1][0] - prf[j][0]), e = k * k * (3 - 2 * k); pts.push(new THREE.Vector2(prf[j][1] + (prf[j + 1][1] - prf[j][1]) * e, y)); }
        return new THREE.LatheGeometry(pts, 28);
      }), jersey, tg);
      tm.scale.set(Wd, 1, DZ * Wd); s.torsoM = tm; s.torsoZ = DZ;
      mesh(SPH(), jerseyPlain, tg, 0, 1.36, 0, 0.505 * Wd, 0.19, 0.345 * Wd);
      mesh(geo('beltR', function () { return new THREE.CylinderGeometry(0.495, 0.495, 0.1, 24); }), dark, tg, 0, 0.1, 0).scale.set(Wd, 1, DZ * Wd);
    } else {
      const tm = mesh(geo('torso', function () { return new THREE.CylinderGeometry(0.57, 0.5, 1.32, 28, 1, true); }), jersey, tg, 0, 0.72, 0);
      tm.scale.set(Wd, 1, 0.78 * Wd); s.torsoM = tm; s.torsoZ = 0.78;
      mesh(SPH(), jerseyPlain, tg, 0, 1.36, 0, 0.58 * Wd, 0.25, 0.45 * Wd);
      mesh(geo('belt', function () { return new THREE.CylinderGeometry(0.515, 0.515, 0.11, 24); }), dark, tg, 0, 0.1, 0).scale.set(Wd, 1, 0.78 * Wd);
    }
    const gold = MG('#ffcf3a', 80, { emissive: '#7a5200', specular: 0xfff0b0 });
    if (p.guards) { if (REAL) mesh(SPH(), mint, tg, 0, 0.95, 0.33 * Wd, 0.31 * Wd, 0.34, 0.11); else mesh(SPH(), mint, tg, 0, 0.92, 0.4 * Wd, 0.34 * Wd, 0.36, 0.13); } // chest guard
    if (p.chain) { // chunky gold chain with a diamond-studded soccer ball
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, f = 0.5 + 0.5 * Math.cos(a);
        if (REAL) mesh(SPH(), gold, tg, Math.sin(a) * (0.24 + 0.2 * f), 1.54 - Math.pow(f, 1.4) * 0.6, 0.04 + Math.cos(a) * (0.22 + 0.19 * f), 0.055);
        else mesh(SPH(), gold, tg, Math.sin(a) * (0.3 + 0.2 * f), 1.56 - Math.pow(f, 1.4) * 0.62, 0.08 + Math.cos(a) * (0.26 + 0.22 * f), 0.062);
      }
      const ballG = new THREE.Group(); ballG.position.set(0, REAL ? 0.83 : 0.82, REAL ? 0.52 : 0.56); tg.add(ballG); if (REAL) ballG.scale.setScalar(0.9);
      const ico = new THREE.IcosahedronGeometry(0.19, 0);
      ballG.add(new THREE.Mesh(ico, new THREE.MeshLambertMaterial({ color: '#ffcf3a', emissive: '#7a5200', flatShading: true })));
      const gem = new THREE.MeshBasicMaterial({ color: '#eafcff' }), og = geo('gem', function () { return new THREE.OctahedronGeometry(0.045, 0); }), pa = ico.attributes.position, seen = {};
      for (let i = 0; i < pa.count; i++) { const k = pa.getX(i).toFixed(2) + pa.getY(i).toFixed(2) + pa.getZ(i).toFixed(2); if (seen[k]) continue; seen[k] = 1; mesh(og, gem, ballG, pa.getX(i) * 1.02, pa.getY(i) * 1.02, pa.getZ(i) * 1.02); }
      s.pendant = ballG;
    }
    if (REAL) mesh(geo('neckR', function () { return new THREE.CylinderGeometry(0.14, 0.165, 0.4, 12); }), skin, tg, 0, 1.6, 0.01);
    else mesh(geo('neck', function () { return new THREE.CylinderGeometry(0.17, 0.19, 0.3, 12); }), skin, tg, 0, 1.6, 0);

    // head
    const hg = s.headG = new THREE.Group(); hg.rotation.order = 'YXZ'; rig.add(hg); hg.scale.setScalar(HS * s.headK);
    mesh(SPH(), skin, hg, 0, 0, 0, 0.6, 0.63, 0.59);
    mesh(SPH(), skin, hg, -0.59, -0.03, 0, 0.09, 0.13, 0.1); mesh(SPH(), skin, hg, 0.59, -0.03, 0, 0.09, 0.13, 0.1);
    const eyeM = M('#2a1c14'), white = M('#ffffff');
    s.eyes = [];
    const irisM = REAL ? M(p.eyes || '#5b3a22') : null, browM = REAL ? M(p.beard || p.hair) : null;
    if (REAL) { // a jaw so the head is not a ball, and a small nose
      mesh(SPH(), p.beard ? M(p.beard) : skin, hg, 0, -0.37, 0.06, 0.4, 0.29, 0.42);
      mesh(SPH(), skin, hg, 0, -0.06, 0.588, 0.042, 0.046, 0.04);
    }
    [-1, 1].forEach(function (k) {
      if (REAL) { // white, iris, pupil, glint, upper lid, eyebrow
        s.eyes.push(mesh(SPH(), white, hg, k * 0.22, 0.035, 0.522, 0.112, 0.096, 0.045));
        s.eyes.push(mesh(SPH(), irisM, hg, k * 0.212, 0.03, 0.558, 0.066, 0.07, 0.02));
        s.eyes.push(mesh(SPH(), eyeM, hg, k * 0.212, 0.03, 0.574, 0.036, 0.038, 0.01));
        s.eyes.push(mesh(SPH(), white, hg, k * 0.212 + 0.026, 0.058, 0.582, 0.017, 0.017, 0.006));
        const lid = mesh(geo('lid', function () { return new THREE.TorusGeometry(0.108, 0.014, 5, 12, Math.PI * 0.8); }), eyeM, hg, k * 0.22, 0.04, 0.55); lid.rotation.z = Math.PI * 0.1; lid.scale.set(1, 0.9, 1);
        const brow = mesh(geo('brow', function () { return new THREE.BoxGeometry(0.2, 0.034, 0.035); }), browM, hg, k * 0.225, 0.235, 0.512); brow.rotation.set(-0.15, k * 0.4, k * 0.06);
      } else {
        s.eyes.push(mesh(SPH(), eyeM, hg, k * 0.21, 0.02, 0.535, 0.07, 0.1, 0.045));
        s.eyes.push(mesh(SPH(), white, hg, k * 0.21 + 0.025, 0.055, 0.575, 0.022, 0.022, 0.012));
      }
      const blush = mesh(geo('blush', function () { return new THREE.CircleGeometry(0.09, 14); }), M('#ff8f8f', { transparent: true, opacity: REAL ? 0.2 : 0.38 }), hg, k * 0.35, -0.15, 0.48);
      blush.rotation.y = k * 0.62;
      if (p.eyeBlack) { const eb = mesh(geo('eb', function () { return new THREE.BoxGeometry(0.17, 0.05, 0.02); }), dark, hg, k * 0.25, -0.1, 0.545); eb.rotation.y = k * 0.38; }
    });
    const smile = mesh(geo('smile', function () { return new THREE.TorusGeometry(0.12, 0.022, 6, 14, Math.PI); }), M('#7a3b33'), hg, 0, -0.17, 0.555);
    smile.rotation.z = Math.PI; smile.rotation.x = -0.25;
    if (REAL) { smile.position.set(0, -0.2, 0.552); smile.scale.set(1.05, 1.15, 1); smile.rotation.x = -0.12; smile.material.color.set('#8f352f'); }
    // hair: a cap tilted back so the hairline shows. Slick styles pull it tighter and lose the side locks.
    const hc = mesh(geo('haircap', function () { return new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56); }), hair, hg, 0, 0.02, -0.02, 0.635, 0.66, 0.63);
    hc.rotation.x = slick ? -0.58 : -0.42;
    const hairTop = new THREE.Group(); hg.add(hairTop); // bits that disappear under a helmet or cap
    if (!slick && hs !== 'short') { mesh(SPH(), hair, hg, -0.545, 0.0, 0.1, 0.09, 0.36, 0.22); mesh(SPH(), hair, hg, 0.545, 0.0, 0.1, 0.09, 0.36, 0.22); }
    if (hs === 'bun') mesh(SPH(), hair, hg, 0, 0.3, -0.62, 0.27, 0.27, 0.25);
    for (let j = 0; j < braids; j++) { // braids lying along the scalp, front to nape
      const x = braidX(j), k = Math.sqrt(1 - Math.pow(x / 0.66, 2));
      for (let t = 0; t <= 9; t++) { const th = 0.72 + t / 9 * 2.6; mesh(SPH(), hair, hairTop, x, Math.sin(th) * k * 0.675 + 0.02, Math.cos(th) * k * 0.655 - 0.02, 0.085, 0.062, 0.09); }
    }
    const brimGeo = function () { return geo('brim', function () { return new THREE.CylinderGeometry(0.52, 0.52, 0.05, 18, 1, false, -1.0, 2.0); }); };
    if (p.beard) {
      mesh(geo('beard', function () { return new THREE.SphereGeometry(1, 20, 10, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.56, Math.PI * 0.42); }), M(p.beard), hg, 0, 0, 0, 0.618, 0.645, 0.612);
      smile.position.set(0, -0.2, 0.615); smile.scale.setScalar(0.75);
    }
    if (p.cap) {
      mesh(geo('capCrown', function () { return new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5); }), M(p.cap.crown), hg, 0, 0.13, -0.01, 0.668, 0.6, 0.672);
      const cb = mesh(brimGeo(), M(p.cap.brim), hg, 0, 0.17, 0.38); cb.rotation.x = 0.1;
      const lc = document.createElement('canvas'); lc.width = lc.height = 32;
      const lg = lc.getContext('2d'); lg.font = 'italic bold 30px ' + FONT; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillStyle = BD.MINT; lg.fillText(p.cap.letter, 16, 17);
      const lt = canvasTex(lc); s.texs.push(lt);
      const lm = mesh(geo('capLetter', function () { return new THREE.PlaneGeometry(0.26, 0.26); }), new THREE.MeshBasicMaterial({ map: lt, transparent: true }), hg, 0, 0.42, 0.63); lm.rotation.x = -0.55;
      hairTop.visible = false;
    }
    // eyewear
    if (gk === 'specs') {
      [-1, 1].forEach(function (k) {
        mesh(geo('lensRing', function () { return new THREE.TorusGeometry(0.15, 0.022, 6, 20); }), dark, hg, k * 0.21, 0.02, 0.6);
        const arm = mesh(geo('glArm', function () { return new THREE.BoxGeometry(0.02, 0.03, 0.55); }), dark, hg, k * 0.5, 0.03, 0.32); arm.rotation.y = k * 0.42;
      });
      mesh(geo('glBridge', function () { return new THREE.BoxGeometry(0.14, 0.03, 0.02); }), dark, hg, 0, 0.04, 0.61);
    } else if (gk && gk !== 'none') shield(s, hg, gk, MG);
    if (p.headphones) { // over-ear headphones (worn right over the batting helmet too)
      const hr = s.hasHelmet ? 0.8 : 0.67, red = MG('#e02d2d', 70);
      [-1, 1].forEach(function (k) {
        const cup = mesh(geo('cup', function () { return new THREE.CylinderGeometry(0.24, 0.24, 0.14, 18); }), red, hg, k * hr, -0.05, 0); cup.rotation.z = Math.PI / 2;
        const pad = mesh(geo('cupPad', function () { return new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18); }), dark, hg, k * (hr - 0.08), -0.05, 0); pad.rotation.z = Math.PI / 2;
      });
      mesh(new THREE.TorusGeometry(hr, 0.05, 6, 22, Math.PI), red, hg, 0, -0.03, 0);
    }
    if (s.role === 'pitcher' && !p.noMask) { // fielder's face mask
      const cage = M('#dfe6ea');
      for (let i = 0; i < 3; i++) {
        const r = 0.66 - i * 0.03;
        const bar = mesh(new THREE.TorusGeometry(r, 0.018, 5, 16, 1.9), cage, hg, 0, -0.02 - i * 0.17, 0.02);
        bar.geometry.rotateX(Math.PI / 2); bar.geometry.rotateY(-(Math.PI / 2 - 0.95));
      }
      mesh(geo('vbar', function () { return new THREE.CylinderGeometry(0.018, 0.018, 0.4, 5); }), cage, hg, 0, -0.18, 0.66);
    }
    if (s.hasHelmet) {
      const shell = MG('#24262a', 140, { emissive: '#0c0d0f', specular: 0x4a4a4a });
      mesh(geo('helmTop', function () { return new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46); }), shell, hg, 0, 0.03, -0.01, 0.71, 0.72, 0.72);
      mesh(geo('helmBack', function () { return new THREE.SphereGeometry(1, 24, 8, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0, Math.PI * 0.44, Math.PI * 0.26); }), shell, hg, 0, 0.03, -0.01, 0.71, 0.72, 0.72);
      const brim = mesh(brimGeo(), shell, hg, 0, 0.2, 0.36);
      brim.rotation.x = 0.12;
      mesh(SPH(), mint, hg, 0, 0.42, 0.6, 0.09, 0.09, 0.03);
      const cage = M('#3a3d42');
      for (let i = 0; i < 3; i++) {
        const bar = mesh(new THREE.TorusGeometry(0.7 - i * 0.035, 0.02, 5, 16, 2.0), cage, hg, 0, 0.0 - i * 0.17, 0.0);
        bar.geometry.rotateX(Math.PI / 2); bar.geometry.rotateY(-(Math.PI / 2 - 1.0));
      }
      mesh(geo('vbar2', function () { return new THREE.CylinderGeometry(0.02, 0.02, 0.42, 5); }), cage, hg, 0, -0.17, 0.68);
      hc.visible = false; hairTop.visible = false;
    }
    // ponytails and braids: little chains with springy physics
    s.chains = [];
    const chain = function (n, rad, seg, anchor, braidLook, tie) {
      const nodes = [];
      seg *= HS;
      for (let i = 0; i < n; i++) { const r = rad(i) * HS; nodes.push({ m: mesh(SPH(), hair, rig, 0, 0, 0, r, r * (braidLook ? 1.15 : 1.25), r), pos: new V3(), prev: new V3() }); }
      if (tie) mesh(SPH(), mint, nodes[n - 1].m, 0, 0, 0, 1.25, 0.5, 1.25);
      s.chains.push({ nodes: nodes, seg: seg, anchor: anchor, init: false });
    };
    const braidR = function (i) { return (0.13 - i * 0.008) * (i % 2 ? 0.92 : 1.08); };
    if (braids) for (let j = 0; j < braids; j++) chain(7, function (i) { return braidR(i) * 0.8; }, 0.18, new V3(braidX(j), -0.3, -0.56), true, true);
    else if (hs === 'slick') chain(7, function (i) { return 0.125 - i * 0.011; }, 0.2, new V3(0, -0.06, -0.62), false, false);
    else if (hs === 'braid') chain(7, braidR, 0.2, new V3(0, -0.12, -0.6), true, true);
    else if (hs === 'pony' || hs === 'ponyLow') chain(5, function (i) { return 0.2 - i * 0.026; }, 0.22, hs === 'pony' && !s.hasHelmet ? new V3(0, 0.56, -0.4) : new V3(0, -0.12, -0.6), false, false);

    // limbs: [0] = right side (x-), [1] = left side (x+)
    let armSkin = skin;
    if (p.tattoos) { const tt = tattooTexture(p.skin); s.texs.push(tt); armSkin = M('#ffffff', { map: tt }); }
    const foreL = p.sleeve ? M(p.sleeve) : armSkin, foreR = p.sleeveR ? M(p.sleeveR) : armSkin, handM = p.gloves && s.role === 'batter' ? M(p.gloves) : skin;
    const sock = p.shorts ? skin : p.longPants ? pants : M('#1c1d20'), shoe = M('#f1e6da');
    s.upper = []; s.lower = []; s.hands = []; s.elbows = []; s.sleeves = []; s.thigh = []; s.shin = []; s.knee = []; s.feet = [];
    for (let i = 0; i < 2; i++) {
      const lowM = i === 1 ? foreL : foreR;
      if (REAL) { // slimmer arms and legs, a short jersey sleeve, calves that taper to the ankle
        s.upper.push(mesh(limbGeo(0.152, 0.128), armSkin, rig));
        s.lower.push(mesh(limbGeo(0.126, 0.098), lowM, rig));
        s.elbows.push(mesh(SPH(), lowM, rig, 0, 0, 0, 0.13 * Wd));
        s.hands.push(mesh(SPH(), handM, rig, 0, 0, 0, 0.138));
        s.sleeves.push(mesh(SPH(), jerseyPlain, rig, 0, 0, 0, 0.2 * Wd, 0.2, 0.2 * Wd));
        if (p.kit !== 'coach') { s.cuffs = s.cuffs || []; const cf = mesh(limbGeo(0.19, 0.176), jerseyPlain, rig); cf.scale.x = cf.scale.z = Wd; s.cuffs.push(cf); }
        s.thigh.push(mesh(limbGeo(0.25, 0.19), pants, rig));
        s.shin.push(mesh(limbGeo(0.182, 0.125), sock, rig));
        s.knee.push(mesh(SPH(), pants, rig, 0, 0, 0, 0.196 * Wd));
      } else {
        s.upper.push(mesh(limbGeo(0.17, 0.145), armSkin, rig));
        s.lower.push(mesh(limbGeo(0.145, 0.115), lowM, rig));
        s.elbows.push(mesh(SPH(), lowM === armSkin ? armSkin : lowM, rig, 0, 0, 0, 0.15 * Wd));
        s.hands.push(mesh(SPH(), handM, rig, 0, 0, 0, 0.165));
        s.sleeves.push(mesh(SPH(), jerseyPlain, rig, 0, 0, 0, 0.25 * Wd, 0.25, 0.25 * Wd));
        s.thigh.push(mesh(limbGeo(0.275, 0.215), pants, rig));
        s.shin.push(mesh(limbGeo(0.2, 0.15), sock, rig));
        s.knee.push(mesh(SPH(), pants, rig, 0, 0, 0, 0.225 * Wd));
      }
      [s.upper[i], s.lower[i], s.thigh[i], s.shin[i]].forEach(function (m) { m.scale.x = m.scale.z = Wd; });
      const f = new THREE.Group(); rig.add(f);
      if (REAL) { // cleats: upper, rounded toe, dark sole
        mesh(geo('shoeR', function () { return new THREE.BoxGeometry(0.25, 0.18, 0.5); }), shoe, f, 0, 0.13, 0.08);
        mesh(SPH(), shoe, f, 0, 0.12, 0.34, 0.127, 0.098, 0.15);
        mesh(geo('soleR', function () { return new THREE.BoxGeometry(0.265, 0.045, 0.66); }), dark, f, 0, 0.022, 0.13);
      } else {
        mesh(geo('shoe', function () { return new THREE.BoxGeometry(0.3, 0.2, 0.62); }), shoe, f, 0, 0.1, 0.1);
        mesh(SPH(), shoe, f, 0, 0.12, 0.38, 0.15, 0.11, 0.14);
      }
      s.feet.push(f);
    }
    s.biceps = [0, 1].map(function () { const b = mesh(SPH(), armSkin, rig); b.visible = false; return b; }); s.muscle = s.muscleCur = 0; // mega muscles (see setMuscle)
    if (p.guards) { // mint elbow guard, shin guard and ankle guard on the lead side
      if (REAL) { s.gArm = mesh(limbGeo(0.172, 0.145), mint, rig); s.gShin = mesh(limbGeo(0.215, 0.168), mint, rig); } else { s.gArm = mesh(limbGeo(0.2, 0.17), mint, rig); s.gShin = mesh(limbGeo(0.25, 0.2), mint, rig); }
      s.gArm.scale.x = s.gArm.scale.z = s.gShin.scale.x = s.gShin.scale.z = Wd;
      if (REAL) mesh(SPH(), mint, s.feet[1], 0, 0.25, 0.08, 0.17, 0.11, 0.22); else mesh(SPH(), mint, s.feet[1], 0, 0.26, 0.1, 0.2, 0.13, 0.26);
    }
    // bat
    if (s.role === 'batter') {
      const bg = s.bat = new THREE.Group(); rig.add(bg);
      const prof = function (pts) { return new THREE.LatheGeometry(pts.map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 14); };
      if (p.batType === 'racket') { // tennis racket: the string face ends up square to the pitcher at contact
        const frame = M('#44eebb'), wht = M('#f4f4f4');
        mesh(geo('rkGrip', function () { return new THREE.CylinderGeometry(0.065, 0.07, 0.8, 10); }), wht, bg, 0, 0.4, 0);
        [-1, 1].forEach(function (k) { const t = mesh(geo('rkThroat', function () { return new THREE.CylinderGeometry(0.03, 0.03, 0.62, 6); }), frame, bg, k * 0.13, 1.06, 0); t.rotation.z = -k * 0.42; });
        const hd = mesh(geo('rkHead', function () { return new THREE.TorusGeometry(0.5, 0.045, 8, 28); }), frame, bg, 0, 1.98, 0); hd.scale.set(1, 1.28, 1);
        const st = stringsTexture(); s.texs.push(st);
        const str = mesh(geo('rkStr', function () { return new THREE.CircleGeometry(0.49, 24); }), new THREE.MeshBasicMaterial({ map: st, transparent: true, side: THREE.DoubleSide, depthWrite: false }), bg, 0, 1.98, 0); str.scale.set(1, 1.28, 1);
      } else if (p.batType === 'pickle') { // one giant pickle
        const gr = M('#6a9a2d'), dk = M('#4d7a1c');
        mesh(geo('pickle', function () { return new THREE.CapsuleGeometry(0.3, 2.3, 6, 16); }), gr, bg, 0, 1.5, 0);
        for (let i = 0; i < 34; i++) { const a = i * 2.4, y = 0.25 + (i / 34) * 2.5; mesh(SPH(), dk, bg, Math.cos(a) * 0.29, y, Math.sin(a) * 0.29, 0.05 + (i % 3) * 0.012); }
        mesh(SPH(), dk, bg, 0, 2.97, 0, 0.07, 0.09, 0.07);
      } else {
        mesh(geo('batGrip', function () { return prof([[0, 0], [0.075, 0], [0.085, 0.03], [0.05, 0.07], [0.047, 0.85]]); }), p.batGrip ? M(p.batGrip) : dark, bg);
        const bGeo = geo('batBarrel2', function () { // evenly spaced rings so wraps and lettering are not stretched
          const prf = [[0.85, 0.047], [1.3, 0.06], [1.9, 0.105], [2.5, 0.112], [2.62, 0.09]], pts = [];
          for (let i = 0; i <= 18; i++) { const y = 0.85 + (2.62 - 0.85) * i / 18; let j = 0; while (j < prf.length - 2 && y > prf[j + 1][0]) j++; const k = (y - prf[j][0]) / (prf[j + 1][0] - prf[j][0]); pts.push([prf[j][1] + (prf[j + 1][1] - prf[j][1]) * k, y]); }
          pts.push([0, 2.66]);
          return prof(pts);
        });
        let bm;
        if (p.batArt) { const bt = batTexture(p); s.texs.push(bt); bm = MG('#ffffff', p.batArt === 'wood' ? 18 : 60, { map: bt, specular: p.batArt === 'wood' ? 0x222222 : 0x555555 }); } else bm = MG(p.bat || '#d9dde0', 60, { emissive: p.bat || '#d9dde0', emissiveIntensity: 0.12 });
        mesh(bGeo, bm, bg);
      }
    } else {
      s.glove = mesh(SPH(), M('#b9824f'), rig, 0, 0, 0, 0.3, 0.33, 0.17);
    }
    s.shadow = mesh(geo('shadow', function () { return new THREE.CircleGeometry(1, 24); }), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), root, 0, 0.03, 0, 1.25 * H, 1.25 * H, 1);
    s.shadow.rotation.x = -Math.PI / 2; s.shadow.renderOrder = 2;
    // everything solid throws a real shadow and catches one (the dark blob underneath is the fallback when shadows are off)
    root.traverse(function (o) { if (o.isMesh && o !== s.shadow && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });

    s.pose = {
      hips: new V3(0, 2, 0), hipsYaw: 0, torsoYaw: 0, lean: 0, side: 0, headYaw: 0, headPitch: 0, headTilt: 0,
      hand: [new V3(-0.7, 2, 0.2), new V3(0.7, 2, 0.2)], foot: [new V3(-0.35, 0, 0), new V3(0.35, 0, 0)], footYaw: [0, 0],
      batPos: new V3(), batDir: new V3(0, 1, 0)
    };
    s.cur = null; s.t = Math.random() * 10;
    s._sh = [new V3(), new V3()]; s._g = new V3(); s._j = new V3(); s._e = new V3(); s._hj = new V3(); s._pole = new V3(); s._a = new V3(); s._head = new V3();
    s.handPos = [new V3(), new V3()];
  }

  Avatar.prototype.apply = function (dt) {
    const s = this, P = s.pose;
    const HY = P.hips.y - 0.2 * s.bow;   // bow legs sit a little lower
    s.pelvis.position.set(P.hips.x, HY, P.hips.z); s.pelvis.rotation.y = P.hipsYaw;
    s.torsoG.position.set(P.hips.x, HY + 0.05, P.hips.z);
    s.torsoG.rotation.set(P.lean, P.torsoYaw, P.side);
    s.torsoG.updateMatrix();
    s._head.set(0, HEADY + (s.headK - 1) * 0.5, 0.03).applyMatrix4(s.torsoG.matrix);
    s.headG.position.copy(s._head);
    s.headG.rotation.set(P.headPitch, P.headYaw, P.headTilt);
    const sy = Math.sin(P.torsoYaw), cy = Math.cos(P.torsoYaw);
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1, sh = s._sh[i];
      sh.set(k * SHX * s.SW, 1.28, 0).applyMatrix4(s.torsoG.matrix);
      s._pole.set(k * 0.45 * cy - 0.45 * sy, -1, -k * 0.45 * sy - 0.45 * cy);
      ik(sh, P.hand[i], 0.8, 0.78, s._pole, s._j, s._e);
      setLimb(s.upper[i], sh, s._j); setLimb(s.lower[i], s._j, s._e);
      s.elbows[i].position.copy(s._j); s.hands[i].position.copy(s._e); s.sleeves[i].position.copy(sh).lerp(s._j, REAL ? 0.02 : 0.12);
      if (s.cuffs) { s._g.copy(sh).lerp(s._j, 0.47); setLimb(s.cuffs[i], sh, s._g); }
      if (s.muscleCur > 0.01) { const mu = s.muscleCur, b = s.biceps[i]; b.visible = true; b.position.copy(sh).lerp(s._j, 0.52); b.position.y += 0.1 * mu; b.scale.set(0.34 * mu, 0.4 * mu, 0.34 * mu); }
      s.handPos[i].copy(s._e);
      if (s.gArm && i === 1) { s._g.copy(s._j).lerp(s._e, 0.62); setLimb(s.gArm, s._j, s._g); }
    }
    if (s.muscleCur !== s.muscle) { // pump up (or deflate) smoothly
      s.muscleCur += (s.muscle - s.muscleCur) * Math.min(1, (dt || 0.016) * 3.5); if (Math.abs(s.muscle - s.muscleCur) < 0.004) s.muscleCur = s.muscle;
      const mu = s.muscleCur, W = s.W;
      for (let i = 0; i < 2; i++) {
        s.upper[i].scale.x = s.upper[i].scale.z = W * (1 + 1.15 * mu); s.lower[i].scale.x = s.lower[i].scale.z = W * (1 + 0.7 * mu);
        s.sleeves[i].scale.setScalar((BD.STYLE === 'toy' ? 0.25 : 0.2) * W * (1 + 0.55 * mu)); s.elbows[i].scale.setScalar((BD.STYLE === 'toy' ? 0.15 : 0.13) * W * (1 + 0.45 * mu));
        if (s.cuffs) s.cuffs[i].scale.x = s.cuffs[i].scale.z = W * (1 + 0.75 * mu);
        if (mu <= 0.01) s.biceps[i].visible = false;
      }
      s.torsoM.scale.set(W * (1 + 0.24 * mu), 1, s.torsoZ * W * (1 + 0.38 * mu));
    }
    const hsy = Math.sin(P.hipsYaw), hcy = Math.cos(P.hipsYaw);
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1;
      s._hj.set(P.hips.x + k * 0.3 * s.SW * hcy, HY - 0.12, P.hips.z - k * 0.3 * s.SW * hsy);
      const fy = P.footYaw[i];
      s._a.set(P.foot[i].x - Math.sin(fy) * 0.06, P.foot[i].y + 0.22, P.foot[i].z - Math.cos(fy) * 0.06);
      s._pole.set(hsy + Math.sin(fy) + k * hcy * 2.6 * s.bow, 0.15, hcy + Math.cos(fy) - k * hsy * 2.6 * s.bow);
      ik(s._hj, s._a, 0.98, 0.95, s._pole, s._j, s._e);
      setLimb(s.thigh[i], s._hj, s._j); setLimb(s.shin[i], s._j, s._e);
      if (s.gShin && i === 1) { s._g.copy(s._j).lerp(s._e, 0.12); s._pole.copy(s._j).lerp(s._e, 0.9); setLimb(s.gShin, s._g, s._pole); }
      s.knee[i].position.copy(s._j);
      s.feet[i].position.copy(P.foot[i]); s.feet[i].rotation.y = fy;
    }
    if (s.bat) { s.bat.position.copy(P.batPos); s.bat.quaternion.setFromUnitVectors(UP, P.batDir); }
    if (s.glove) { s.glove.position.copy(s.handPos[1]); s.glove.rotation.y = P.torsoYaw; }
    s.shadow.position.set((s.left ? -1 : 1) * P.hips.x * s.H, 0.03, P.hips.z * s.H);
    if (!s.noBlob) s.shadow.visible = !(BD.FX && BD.FX.quality >= 1);
    if (s.pendant) s.pendant.rotation.y += (dt || 0) * 1.5;
    // hair chains
    if (s.chains.length) {
      s.headG.updateMatrix();
      const h = Math.min(0.033, dt || 0.016);
      for (let c = 0; c < s.chains.length; c++) {
        const ch = s.chains[c], N = ch.nodes, n = N.length, seg = ch.seg, an = s._a.copy(ch.anchor).applyMatrix4(s.headG.matrix);
        if (!ch.init) { ch.init = true; for (let i = 0; i < n; i++) { N[i].pos.set(an.x, an.y - seg * i, an.z - 0.05 * i); N[i].prev.copy(N[i].pos); } }
        for (let i = 0; i < n; i++) {
          const q = N[i];
          if (i === 0) { q.pos.copy(an); continue; }
          _d.subVectors(q.pos, q.prev).multiplyScalar(0.9);
          q.prev.copy(q.pos); q.pos.add(_d); q.pos.y -= 34 * h * h;
        }
        for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
          const q = N[i], pr = N[i - 1];
          _d.subVectors(q.pos, pr.pos); const l = _d.length() || 1e-4; q.pos.copy(pr.pos).addScaledVector(_d, seg / l);
          _d.subVectors(q.pos, s._head); const hl = _d.length(); if (hl < 0.74 * HS) q.pos.copy(s._head).addScaledVector(_d, 0.74 * HS / (hl || 1e-4)); // stay out of the head
          _p.set(P.hips.x, q.pos.y, P.hips.z); // and out of the back
          if (q.pos.y < s._head.y - 0.5 * HS && q.pos.y > P.hips.y) { _d.subVectors(q.pos, _p); const tl = _d.length(), br = REAL ? 0.46 : 0.6; if (tl < br) q.pos.copy(_p).addScaledVector(_d, br / (tl || 1e-4)); }
        }
        for (let i = 0; i < n; i++) N[i].m.position.copy(N[i].pos);
      }
    }
    // animated lenses and glowing frames
    if (s.lensAnim) {
      const L = s.lensAnim, g = L.g;
      L.t += dt || 0;
      if (L.kind === 'matrix' && L.t > 0.07) {
        L.t = 0; g.fillStyle = 'rgba(2,14,7,0.3)'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#5dff8f'; g.font = 'bold 7px monospace';
        for (let i = 0; i < 21; i++) { if (L.drops[i] === undefined || L.drops[i] > 36 + Math.random() * 40) L.drops[i] = -Math.random() * 12; L.drops[i] += 4; g.fillText('0123456789ABCDEF'[(Math.random() * 16) | 0], i * 6 + 1, L.drops[i]); }
        L.tex.needsUpdate = true;
      } else if (L.kind === 'emoji' && (L.t > 1.1 || !L.n)) {
        L.t = 0; L.n++;
        const E = ['😎', '🔥', '⚡', '💣', '🥎', '👑', '💚', '😜'], e = E[L.n % E.length];
        g.fillStyle = '#16171b'; g.fillRect(0, 0, 128, 32); g.font = '22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 38, 17); g.fillText(e, 90, 17);
        L.tex.needsUpdate = true;
      }
    }
    if (s.glow) s.glow.material.opacity = 0.38 + Math.sin(s.t * 5) * 0.22;
  };

  // ---------------- batter ----------------
  // key = [hipsZ, hipsYaw, torsoYaw, lean, handleX, handleY, handleZ, dirX, dirY, dirZ, frontFootZ, backFootYaw]
  const STANCE = [0.12, 88, 80, 0.2, 0.25, 3.5, 0.82, -0.22, 0.9, 0.38, -0.85, 90];
  const SW_T = [0, 0.045, 0.085, 0.125, 0.2, 0.33];
  const SW = [
    [0.24, 86, 70, 0.2, 0.12, 3.6, 1.0, -0.35, 0.85, 0.4, -1.0, 90],
    [0.1, 120, 102, 0.22, 0.4, 3.25, 0.5, -0.5, 0.42, 0.76, -1.22, 110],
    [-0.1, 150, 150, 0.24, 0.72, 2.8, -0.6, 0.93, -0.12, -0.35, -1.25, 140],
    [-0.15, 165, 172, 0.2, 0.6, 2.95, -1.2, 0.35, 0.05, -0.94, -1.25, 155],
    [-0.15, 175, 196, 0.12, -0.1, 3.5, -0.95, -0.75, 0.45, -0.5, -1.25, 165],
    [-0.12, 178, 206, 0.06, -0.42, 3.72, -0.4, -0.6, 0.35, 0.72, -1.25, 170]
  ];
  BD.SWING_CONTACT = SW_T[2];
  function mix(a, b, k, out) { for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; }
  const _key = new Array(12), _key2 = new Array(12);

  // c: { swingT: seconds since swing started or -1, load: 0..1, aimX, aimY, look: world V3 or null }
  Avatar.prototype.updateBatter = function (dt, c) {
    const s = this, P = s.pose;
    s.t += dt;
    if (!s.cur) s.cur = STANCE.slice();
    const cur = s.cur;
    let footLift = 0;
    if (c.swingT >= 0) {
      const t = Math.min(c.swingT, SW_T[5]);
      let i = 0; while (i < 4 && t > SW_T[i + 1]) i++;
      const k = (t - SW_T[i]) / (SW_T[i + 1] - SW_T[i]);
      mix(SW[i], SW[i + 1], k < 0 ? 0 : k > 1 ? 1 : k, cur);
      const w = t < SW_T[2] ? t / SW_T[2] : Math.max(0, 1 - (t - SW_T[2]) / 0.12);
      cur[5] += (c.aimY - 2.56) * 0.9 * w; cur[8] += Math.max(-0.2, Math.min(0.2, (c.aimY - 2.56) * 0.1)) * w; cur[4] += c.aimX * 0.45 * w;
    } else {
      mix(STANCE, SW[0], c.load, _key);
      const wig = 1 - c.load;
      _key[4] += Math.sin(s.t * 5.2) * 0.05 * wig; _key[5] += Math.sin(s.t * 2.6) * 0.04; _key[7] += Math.sin(s.t * 5.2 + 1) * 0.1 * wig; _key[9] += Math.cos(s.t * 5.2) * 0.08 * wig;
      _key[0] += Math.sin(s.t * 1.3) * 0.05 * wig;
      mix(cur, _key, 1 - Math.exp(-dt * 9), cur);
      footLift = Math.sin(Math.min(1, c.load) * Math.PI) * 0.22;
    }
    P.hips.set(0, 1.93 - 0.06 * Math.min(1, Math.abs(cur[0]) * 2), cur[0]);
    P.hipsYaw = cur[1] * RAD; P.torsoYaw = cur[2] * RAD; P.lean = cur[3]; P.side = 0;
    P.batPos.set(cur[4], cur[5], cur[6]); P.batDir.set(cur[7], cur[8], cur[9]).normalize();
    P.hand[0].copy(P.batPos).addScaledVector(P.batDir, 0.46);
    P.hand[1].copy(P.batPos).addScaledVector(P.batDir, 0.16);
    P.foot[0].set(-0.02, 0, 0.85); P.footYaw[0] = cur[11] * RAD;
    P.foot[1].set(0.05, footLift, cur[10]); P.footYaw[1] = (cur[10] < -1.1 ? 118 : 95) * RAD;
    let hy = 165 * RAD, hp = 0;
    if (c.look) {
      _d.copy(c.look); s.rig.worldToLocal(_d);
      hy = Math.atan2(_d.x - s._head.x, _d.z - s._head.z);
      if (hy < 0) hy += Math.PI * 2;
      hp = -Math.max(-0.5, Math.min(0.6, Math.atan2(_d.y - s._head.y, Math.hypot(_d.x - s._head.x, _d.z - s._head.z))));
      hy = Math.max(P.torsoYaw - 1.5, Math.min(P.torsoYaw + 1.5, hy));
    }
    P.headYaw += (hy - P.headYaw) * (1 - Math.exp(-dt * 12)); P.headPitch += (hp - P.headPitch) * (1 - Math.exp(-dt * 8)); P.headTilt = 0;
    s.apply(dt);
  };

  // ---------------- menu showcase (bat on the shoulder, hand on hip) ----------------
  Avatar.prototype.updateShowcase = function (dt) {
    const s = this, P = s.pose, t = (s.t += dt);
    P.hips.set(0, 2.02 + Math.sin(t * 2) * 0.012, 0); P.hipsYaw = 0;
    P.torsoYaw = Math.sin(t * 0.9) * 0.06; P.lean = 0.02; P.side = 0.03;
    P.batPos.set(-0.5, 2.9, 0.42); P.batDir.set(-0.18 + Math.sin(t * 1.4) * 0.02, 0.78, -0.6).normalize();
    P.hand[0].copy(P.batPos).addScaledVector(P.batDir, 0.22);
    P.hand[1].set(0.62, 2.2, 0.14);
    P.foot[0].set(-0.36, 0, 0); P.footYaw[0] = -0.16; P.foot[1].set(0.36, 0, 0.06); P.footYaw[1] = 0.2;
    P.headYaw = Math.sin(t * 0.7) * 0.14; P.headPitch = 0; P.headTilt = 0.05;
    s.apply(dt);
  };

  // ---------------- pitcher (windmill) ----------------
  // phase 'set' (waiting), 'wind' (u 0..1, release at 1), 'follow' (u 0..1)
  const _S = new V3(), _t0 = new V3(), _t1 = new V3(), _f0 = new V3(), _f1 = new V3();
  const smooth = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  Avatar.prototype.updatePitcher = function (dt, phase, u) {
    const s = this, P = s.pose;
    s.t += dt;
    let hz = 0, hy = 2.0, yaw = 0, lean = 0.05, alpha = -1;
    if (phase === 'set') {
      _t0.set(-0.06, 3.0, 0.5); _t1.set(0.08, 3.02, 0.52); _f0.set(-0.3, 0, 0); _f1.set(0.3, 0, 0.12);
      hy = 2.0 + Math.sin(s.t * 2) * 0.01;
      const k = 1 - Math.exp(-dt * 7);
      P.hips.x = 0; P.hips.y += (hy - P.hips.y) * k; P.hips.z += (hz - P.hips.z) * k;
      P.torsoYaw += (0 - P.torsoYaw) * k; P.hipsYaw = P.torsoYaw * 0.5; P.lean += (lean - P.lean) * k;
      P.hand[0].lerp(_t0, k); P.hand[1].lerp(_t1, k); P.foot[0].lerp(_f0, k); P.foot[1].lerp(_f1, k);
      P.footYaw[0] = 0; P.footYaw[1] = 0; P.headYaw = 0; P.headPitch = 0;
      s.apply(dt);
      return;
    }
    if (phase === 'wind') {
      const st = smooth(0.25, 0.85, u);
      hz = 1.5 * st; hy = 2.0 - 0.25 * st; lean = 0.08 + 0.14 * st;
      yaw = -0.85 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.12) / 0.85)));
      alpha = Math.PI * 2 * Math.pow(u, 1.7);
      _f1.set(0.28, 0.5 * Math.sin(Math.PI * st), 0.12 + 2.7 * st); _f0.set(-0.3, 0.15 * smooth(0.75, 1, u), 0.9 * smooth(0.7, 1, u));
      const gl = Math.sin(Math.PI * Math.min(1, u * 1.25));
      _t1.set(0.25 + 0.2 * gl, 3.0 + 0.35 * gl, hz + 0.5 + 1.0 * gl);
    } else {
      const e = 1 - (1 - u) * (1 - u);
      hz = 1.5; hy = 1.75 + 0.2 * e; lean = 0.22 - 0.1 * e; yaw = 0.25 * e;
      alpha = Math.PI * 2 + 1.25 * e;
      _f1.set(0.28, 0, 2.82); _f0.set(-0.3, 0.15 * (1 - e), 0.9 + 0.9 * e);
      _t1.set(0.3, 2.9, hz + 0.45);
    }
    P.hips.set(0, hy, hz); P.torsoYaw = yaw; P.hipsYaw = yaw * 0.6; P.lean = lean; P.side = 0;
    // throwing shoulder (approx.) and a full arm circle around it
    _S.set(-SHX * Math.cos(yaw), hy + 1.33, hz + SHX * Math.sin(yaw) + lean * 1.3);
    _t0.set(_S.x - 0.12, _S.y - Math.cos(alpha) * 1.52, _S.z + Math.sin(alpha) * 1.52);
    P.hand[0].copy(_t0); P.hand[1].copy(_t1); P.foot[0].copy(_f0); P.foot[1].copy(_f1);
    P.footYaw[0] = -0.5 * smooth(0.3, 0.9, u); P.footYaw[1] = 0.25;
    P.headYaw = 0; P.headPitch = 0.05;
    s.apply(dt);
  };
  Avatar.prototype.setHeight = function (h) { this.H = h; this.rig.scale.set(this.left ? -h : h, h, h); this.shadow.scale.set(1.25 * h, 1.25 * h, 1); };
  Avatar.prototype.handWorld = function (i, out) { return this.rig.localToWorld(out.copy(this.handPos[i])); };
  Avatar.prototype.setMuscle = function (v) { this.muscle = v; }; // 0 = normal, 1 = mega muscles
  Avatar.prototype.dispose = function () {
    if (this.root.parent) this.root.parent.remove(this.root);
    this.mats.forEach(function (m) { m.dispose(); });
    this.texs.forEach(function (t) { t.dispose(); });
  };
  BD.Avatar = Avatar;
})();
