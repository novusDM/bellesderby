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

  const lam = function (c, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})); };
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

  function jerseyTexture(p, U, mirror) {
    const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
    g.fillStyle = U.jersey; g.fillRect(0, 0, W, H);
    g.fillStyle = U.pin;
    for (let x = 8; x < W; x += 16) g.fillRect(x, 0, 2, H);
    g.fillStyle = U.edge; g.fillRect(0, 0, W, 12);
    g.fillStyle = '#1d1f21'; g.fillRect(0, 12, W, 4);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const text = function (s, x, y, size, maxW, fill, stroke) {
      g.font = 'bold ' + size + 'px ' + FONT;
      const w = g.measureText(s).width, k = w > maxW ? maxW / w : 1;
      g.save(); g.translate(x, y); g.scale(k, 1);
      if (stroke) { g.lineWidth = size * 0.16; g.strokeStyle = stroke; g.strokeText(s, 0, 0); }
      g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
    };
    // front of the jersey sits on the texture seam, so draw it at both edges
    [0, W].forEach(function (x) { text('BELLES', x, 98, 52, 150, U.letters, U.edge); text(String(p.num), x + 38, 160, 40, 60, U.letters, U.edge); });
    // back: name over number
    text(BD.jerseyName(p), W / 2, 62, 34, 150, U.letters, null);
    text(String(p.num), W / 2, 158, 120, 150, U.letters, U.edge);
    return canvasTex(c);
  }
  function pinTexture(base, pin) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 8;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 64, 8); g.fillStyle = pin;
    for (let x = 4; x < 64; x += 16) g.fillRect(x, 0, 2, 8);
    const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping; return t;
  }
  function shadeTexture(kind) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 16;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 16);
    const cols = kind === 'rainbow' ? ['#ff5fa2', '#ffd24a', '#5fe08a', '#4ab3ff', '#a06bff'] : kind === 'green' ? ['#1c6e7a', '#44eebb', '#1c6e7a'] : ['#1b3fae', '#3fb6ff', '#1b3fae'];
    cols.forEach(function (col, i) { gr.addColorStop(i / (cols.length - 1), col); });
    g.fillStyle = gr; g.fillRect(0, 0, 64, 16);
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

  function Avatar(p, opts) {
    opts = opts || {};
    const s = this;
    s.p = p; s.role = opts.role || 'batter';
    s.hasHelmet = s.role === 'batter' && opts.helmet !== false;
    s.left = (s.role === 'pitcher' ? p.throws : p.bats) === 'L';
    const U = UNI[opts.uniform || p.uniform] || UNI.white;
    const root = s.root = new THREE.Group(), rig = s.rig = new THREE.Group();
    root.add(rig);
    if (s.left) rig.scale.x = -1;
    s.mats = [];
    const M = function (c, o) { const m = lam(c, o); s.mats.push(m); return m; };
    const skin = M(p.skin), hair = M(p.hair), jerseyPlain = M(U.jersey), dark = M('#1d1f22'), mint = M(BD.MINT);
    const pantsTex = pinTexture(U.pants, U.pantsPin); pantsTex.repeat.set(3, 1);
    const pants = M('#ffffff', { map: pantsTex });
    const jerseyTex = jerseyTexture(p, U, s.left);
    const jersey = M('#ffffff', { map: jerseyTex });
    s.texs = [pantsTex, jerseyTex];

    // pelvis + torso
    s.pelvis = mesh(SPH(), pants, rig, 0, 0, 0, 0.58, 0.44, 0.46);
    const tg = s.torsoG = new THREE.Group(); tg.rotation.order = 'YXZ'; rig.add(tg);
    const tm = mesh(geo('torso', function () { return new THREE.CylinderGeometry(0.57, 0.5, 1.32, 28, 1, true); }), jersey, tg, 0, 0.72, 0);
    tm.scale.z = 0.78;
    mesh(SPH(), jerseyPlain, tg, 0, 1.36, 0, 0.58, 0.25, 0.45);
    mesh(geo('belt', function () { return new THREE.CylinderGeometry(0.515, 0.515, 0.11, 24); }), dark, tg, 0, 0.1, 0).scale.z = 0.78;
    mesh(geo('neck', function () { return new THREE.CylinderGeometry(0.17, 0.19, 0.3, 12); }), skin, tg, 0, 1.6, 0);

    // head
    const hg = s.headG = new THREE.Group(); hg.rotation.order = 'YXZ'; rig.add(hg);
    mesh(SPH(), skin, hg, 0, 0, 0, 0.6, 0.63, 0.59);
    mesh(SPH(), skin, hg, -0.59, -0.03, 0, 0.09, 0.13, 0.1); mesh(SPH(), skin, hg, 0.59, -0.03, 0, 0.09, 0.13, 0.1);
    const eyeM = M('#2a1c14'), white = M('#ffffff');
    s.eyes = [];
    [-1, 1].forEach(function (k) {
      s.eyes.push(mesh(SPH(), eyeM, hg, k * 0.21, 0.02, 0.535, 0.07, 0.1, 0.045));
      s.eyes.push(mesh(SPH(), white, hg, k * 0.21 + 0.025, 0.055, 0.575, 0.022, 0.022, 0.012));
      const blush = mesh(geo('blush', function () { return new THREE.CircleGeometry(0.09, 14); }), M('#ff8f8f', { transparent: true, opacity: 0.38 }), hg, k * 0.35, -0.15, 0.48);
      blush.rotation.y = k * 0.62;
      if (p.eyeBlack) { const eb = mesh(geo('eb', function () { return new THREE.BoxGeometry(0.17, 0.05, 0.02); }), dark, hg, k * 0.25, -0.1, 0.545); eb.rotation.y = k * 0.38; }
    });
    const smile = mesh(geo('smile', function () { return new THREE.TorusGeometry(0.12, 0.022, 6, 14, Math.PI); }), M('#7a3b33'), hg, 0, -0.17, 0.555);
    smile.rotation.z = Math.PI; smile.rotation.x = -0.25;
    // hair: a cap tilted back so the hairline shows, plus the tail
    const hc = mesh(geo('haircap', function () { return new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56); }), hair, hg, 0, 0.02, -0.02, 0.635, 0.66, 0.63);
    hc.rotation.x = -0.42;
    mesh(SPH(), hair, hg, -0.545, 0.0, 0.1, 0.09, 0.36, 0.22); mesh(SPH(), hair, hg, 0.545, 0.0, 0.1, 0.09, 0.36, 0.22);
    if (p.hairStyle === 'bun') mesh(SPH(), hair, hg, 0, 0.3, -0.62, 0.27, 0.27, 0.25);
    // sunglasses (menu / pitcher look); hidden under the batting helmet cage
    if (p.shades && !s.hasHelmet) {
      const sgG = new THREE.Group(); sgG.rotation.x = -0.62; hg.add(sgG);
      const sg = mesh(geo('shade', function () { return new THREE.CapsuleGeometry(0.125, 0.5, 4, 10); }), new THREE.MeshBasicMaterial({ map: shadeTexture(p.shades) }), sgG, 0, 0.1, 0.62);
      sg.rotation.z = Math.PI / 2; sg.scale.set(1, 1, 0.4);
      const band = mesh(geo('band', function () { return new THREE.TorusGeometry(0.635, 0.028, 6, 28); }), dark, sgG, 0, 0.1, 0); band.rotation.x = Math.PI / 2;
    }
    if (s.role === 'pitcher') { // fielder's face mask
      const cage = M('#dfe6ea');
      for (let i = 0; i < 3; i++) {
        const r = 0.66 - i * 0.03;
        const bar = mesh(new THREE.TorusGeometry(r, 0.018, 5, 16, 1.9), cage, hg, 0, -0.02 - i * 0.17, 0.02);
        bar.geometry.rotateX(Math.PI / 2); bar.geometry.rotateY(-(Math.PI / 2 - 0.95));
      }
      mesh(geo('vbar', function () { return new THREE.CylinderGeometry(0.018, 0.018, 0.4, 5); }), cage, hg, 0, -0.18, 0.66);
    }
    if (s.hasHelmet) {
      const shell = M('#24262a', { emissive: '#101214' });
      mesh(geo('helmTop', function () { return new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46); }), shell, hg, 0, 0.03, -0.01, 0.71, 0.72, 0.72);
      mesh(geo('helmBack', function () { return new THREE.SphereGeometry(1, 24, 8, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0, Math.PI * 0.44, Math.PI * 0.26); }), shell, hg, 0, 0.03, -0.01, 0.71, 0.72, 0.72);
      const brim = mesh(geo('brim', function () { return new THREE.CylinderGeometry(0.52, 0.52, 0.05, 18, 1, false, -1.0, 2.0); }), shell, hg, 0, 0.2, 0.36);
      brim.rotation.x = 0.12;
      mesh(SPH(), mint, hg, 0, 0.42, 0.6, 0.09, 0.09, 0.03);
      const cage = M('#3a3d42');
      for (let i = 0; i < 3; i++) {
        const bar = mesh(new THREE.TorusGeometry(0.7 - i * 0.035, 0.02, 5, 16, 2.0), cage, hg, 0, 0.0 - i * 0.17, 0.0);
        bar.geometry.rotateX(Math.PI / 2); bar.geometry.rotateY(-(Math.PI / 2 - 1.0));
      }
      mesh(geo('vbar2', function () { return new THREE.CylinderGeometry(0.02, 0.02, 0.42, 5); }), cage, hg, 0, -0.17, 0.68);
      hc.visible = false;
    }
    // ponytail / braid: a little chain with springy physics
    s.tail = [];
    if (p.hairStyle !== 'bun') {
      const braid = p.hairStyle === 'braid', n = braid ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const r = braid ? (0.13 - i * 0.008) * (i % 2 ? 0.92 : 1.08) : 0.2 - i * 0.026;
        s.tail.push({ m: mesh(SPH(), hair, rig, 0, 0, 0, r, braid ? r * 1.15 : r * 1.25, r), pos: new V3(), prev: new V3(), r: r });
      }
      s.tailSeg = braid ? 0.2 : 0.22;
      s.tailAnchor = p.hairStyle === 'pony' && !s.hasHelmet ? new V3(0, 0.56, -0.4) : new V3(0, -0.12, -0.6);
      if (braid) mesh(SPH(), mint, s.tail[n - 1].m, 0, 0, 0, 1.25, 0.5, 1.25);
    }
    s.tailInit = false;

    // limbs: [0] = right side (x-), [1] = left side (x+)
    const armSkin = skin, fore = p.sleeve ? M(p.sleeve) : skin, handM = p.gloves && s.role === 'batter' ? M(p.gloves) : skin;
    const sock = M('#1c1d20'), shoe = M('#f1e6da');
    s.upper = []; s.lower = []; s.hands = []; s.elbows = []; s.sleeves = []; s.thigh = []; s.shin = []; s.knee = []; s.feet = [];
    for (let i = 0; i < 2; i++) {
      s.upper.push(mesh(limbGeo(0.17, 0.145), armSkin, rig));
      s.lower.push(mesh(limbGeo(0.145, 0.115), i === 1 || !p.sleeve ? (i === 1 ? fore : skin) : skin, rig));
      s.elbows.push(mesh(SPH(), armSkin, rig, 0, 0, 0, 0.15));
      s.hands.push(mesh(SPH(), handM, rig, 0, 0, 0, 0.165));
      s.sleeves.push(mesh(SPH(), jerseyPlain, rig, 0, 0, 0, 0.25, 0.25, 0.25));
      s.thigh.push(mesh(limbGeo(0.275, 0.215), pants, rig));
      s.shin.push(mesh(limbGeo(0.2, 0.15), sock, rig));
      s.knee.push(mesh(SPH(), pants, rig, 0, 0, 0, 0.225));
      const f = new THREE.Group(); rig.add(f);
      mesh(geo('shoe', function () { return new THREE.BoxGeometry(0.3, 0.2, 0.62); }), shoe, f, 0, 0.1, 0.1);
      mesh(SPH(), shoe, f, 0, 0.12, 0.38, 0.15, 0.11, 0.14);
      s.feet.push(f);
    }
    // bat
    if (s.role === 'batter') {
      const bg = s.bat = new THREE.Group(); rig.add(bg);
      const prof = function (pts) { return new THREE.LatheGeometry(pts.map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 14); };
      mesh(geo('batGrip', function () { return prof([[0, 0], [0.075, 0], [0.085, 0.03], [0.05, 0.07], [0.047, 0.85]]); }), dark, bg);
      mesh(geo('batBarrel', function () { return prof([[0.047, 0.85], [0.06, 1.3], [0.105, 1.9], [0.112, 2.5], [0.09, 2.62], [0, 2.66]]); }), M(p.bat, { emissive: p.bat, emissiveIntensity: 0.12 }), bg);
    } else {
      s.glove = mesh(SPH(), M('#b9824f'), rig, 0, 0, 0, 0.3, 0.33, 0.17);
    }
    s.shadow = mesh(geo('shadow', function () { return new THREE.CircleGeometry(1, 24); }), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), root, 0, 0.03, 0, 1.25, 1.25, 1);
    s.shadow.rotation.x = -Math.PI / 2; s.shadow.renderOrder = 2;

    s.pose = {
      hips: new V3(0, 2, 0), hipsYaw: 0, torsoYaw: 0, lean: 0, side: 0, headYaw: 0, headPitch: 0, headTilt: 0,
      hand: [new V3(-0.7, 2, 0.2), new V3(0.7, 2, 0.2)], foot: [new V3(-0.35, 0, 0), new V3(0.35, 0, 0)], footYaw: [0, 0],
      batPos: new V3(), batDir: new V3(0, 1, 0)
    };
    s.cur = null; s.t = Math.random() * 10;
    s._sh = [new V3(), new V3()]; s._j = new V3(); s._e = new V3(); s._hj = new V3(); s._pole = new V3(); s._a = new V3(); s._head = new V3();
    s.handPos = [new V3(), new V3()];
  }

  Avatar.prototype.apply = function (dt) {
    const s = this, P = s.pose;
    s.pelvis.position.copy(P.hips); s.pelvis.rotation.y = P.hipsYaw;
    s.torsoG.position.set(P.hips.x, P.hips.y + 0.05, P.hips.z);
    s.torsoG.rotation.set(P.lean, P.torsoYaw, P.side);
    s.torsoG.updateMatrix();
    s._head.set(0, 2.2, 0.03).applyMatrix4(s.torsoG.matrix);
    s.headG.position.copy(s._head);
    s.headG.rotation.set(P.headPitch, P.headYaw, P.headTilt);
    const sy = Math.sin(P.torsoYaw), cy = Math.cos(P.torsoYaw);
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1, sh = s._sh[i];
      sh.set(k * 0.66, 1.28, 0).applyMatrix4(s.torsoG.matrix);
      s._pole.set(k * 0.45 * cy - 0.45 * sy, -1, -k * 0.45 * sy - 0.45 * cy);
      ik(sh, P.hand[i], 0.8, 0.78, s._pole, s._j, s._e);
      setLimb(s.upper[i], sh, s._j); setLimb(s.lower[i], s._j, s._e);
      s.elbows[i].position.copy(s._j); s.hands[i].position.copy(s._e); s.sleeves[i].position.copy(sh).lerp(s._j, 0.12);
      s.handPos[i].copy(s._e);
    }
    const hsy = Math.sin(P.hipsYaw), hcy = Math.cos(P.hipsYaw);
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1;
      s._hj.set(P.hips.x + k * 0.3 * hcy, P.hips.y - 0.12, P.hips.z - k * 0.3 * hsy);
      const fy = P.footYaw[i];
      s._a.set(P.foot[i].x - Math.sin(fy) * 0.06, P.foot[i].y + 0.22, P.foot[i].z - Math.cos(fy) * 0.06);
      s._pole.set(hsy + Math.sin(fy), 0.15, hcy + Math.cos(fy));
      ik(s._hj, s._a, 0.98, 0.95, s._pole, s._j, s._e);
      setLimb(s.thigh[i], s._hj, s._j); setLimb(s.shin[i], s._j, s._e);
      s.knee[i].position.copy(s._j);
      s.feet[i].position.copy(P.foot[i]); s.feet[i].rotation.y = fy;
    }
    if (s.bat) { s.bat.position.copy(P.batPos); s.bat.quaternion.setFromUnitVectors(UP, P.batDir); }
    if (s.glove) { s.glove.position.copy(s.handPos[1]); s.glove.rotation.y = P.torsoYaw; }
    s.shadow.position.set((s.left ? -1 : 1) * P.hips.x, 0.03, P.hips.z);
    // hair tail
    if (s.tail.length) {
      s.headG.updateMatrix();
      const an = s._a.copy(s.tailAnchor).applyMatrix4(s.headG.matrix), n = s.tail.length, seg = s.tailSeg;
      if (!s.tailInit) { s.tailInit = true; for (let i = 0; i < n; i++) { s.tail[i].pos.set(an.x, an.y - seg * i, an.z - 0.05 * i); s.tail[i].prev.copy(s.tail[i].pos); } }
      const h = Math.min(0.033, dt || 0.016);
      for (let i = 0; i < n; i++) {
        const q = s.tail[i];
        if (i === 0) { q.pos.copy(an); continue; }
        _d.subVectors(q.pos, q.prev).multiplyScalar(0.9);
        q.prev.copy(q.pos); q.pos.add(_d); q.pos.y -= 34 * h * h;
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
        const q = s.tail[i], pr = s.tail[i - 1];
        _d.subVectors(q.pos, pr.pos); const l = _d.length() || 1e-4; q.pos.copy(pr.pos).addScaledVector(_d, seg / l);
        _d.subVectors(q.pos, s._head); const hl = _d.length(); if (hl < 0.74) q.pos.copy(s._head).addScaledVector(_d, 0.74 / (hl || 1e-4)); // stay out of the head
        _p.set(P.hips.x, q.pos.y, P.hips.z); // and out of the back
        if (q.pos.y < s._head.y - 0.5 && q.pos.y > P.hips.y) { _d.subVectors(q.pos, _p); const tl = _d.length(); if (tl < 0.6) q.pos.copy(_p).addScaledVector(_d, 0.6 / (tl || 1e-4)); }
      }
      for (let i = 0; i < n; i++) s.tail[i].m.position.copy(s.tail[i].pos);
    }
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
      cur[5] += (c.aimY - 2.6) * 0.7 * w; cur[8] += (c.aimY - 2.6) * 0.12 * w; cur[4] += c.aimX * 0.45 * w;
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
    _S.set(-0.66 * Math.cos(yaw), hy + 1.33, hz + 0.66 * Math.sin(yaw) + lean * 1.3);
    _t0.set(_S.x - 0.12, _S.y - Math.cos(alpha) * 1.52, _S.z + Math.sin(alpha) * 1.52);
    P.hand[0].copy(_t0); P.hand[1].copy(_t1); P.foot[0].copy(_f0); P.foot[1].copy(_f1);
    P.footYaw[0] = -0.5 * smooth(0.3, 0.9, u); P.footYaw[1] = 0.25;
    P.headYaw = 0; P.headPitch = 0.05;
    s.apply(dt);
  };
  Avatar.prototype.handWorld = function (i, out) { return this.rig.localToWorld(out.copy(this.handPos[i])); };
  Avatar.prototype.dispose = function () {
    if (this.root.parent) this.root.parent.remove(this.root);
    this.mats.forEach(function (m) { m.dispose(); });
    this.texs.forEach(function (t) { t.dispose(); });
  };
  BD.Avatar = Avatar;
})();
