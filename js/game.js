// Texas Belles Home Run Derby - game rules for every mode:
//   derby / h2h : you hit, a teammate pitches, 10 (or fewer) outs
//   boss        : you hit against Coach Josh, then Teagan Kavan; each has hit points, you get 10 outs per boss
//   pitch       : you pitch (type, location, release timing) and the computer hits
// Also power-ups, signature moves, ball flight, scoring and cameras.
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE, V3 = THREE.Vector3, S = BD.Stadium;
  const ZC = -0.6;                                   // z of the contact plane (just in front of the plate)
  const ZONE = { x: 0.85, y0: 1.55, y1: 3.55 };       // strike zone, feet
  const AIMBOX = { x: 1.8, y0: 0.9, y1: 4.3 };
  const GRAV = 32.17, DRAG = 0.0012, LAG = BD.SWING_CONTACT, WIND = 0.9, REL = WIND - 0.12;
  const rnd = function (a, b) { return a + Math.random() * (b - a); };
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const PARTY = 10.5;   // seconds the fans spend on the field
  const smooth = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // What the player can throw in Pitch Mode. T = seconds to the plate, bx/by = late break in feet.
  const PT = BD.PITCH_TYPES = {
    FAST: { name: 'FASTBALL', T: 0.62, bx: 0, by: 0, arc: 0.3 },
    CHANGE: { name: 'CHANGEUP', T: 0.92, bx: 0, by: 0, arc: 1.3 },
    CURVE: { name: 'CURVE', T: 0.72, bx: 1.2, by: -0.3, arc: 0.6 },
    DROP: { name: 'DROP BALL', T: 0.68, bx: 0, by: -1.25, arc: 0.9 },
    // Coach Josh only
    NASTY: { name: 'NASTY CURVE', T: 1.55, bx: 0.7, by: 0, arc: 11.5 },          // the sky-high rainbow
    ZIGZAG: { name: 'ZIG ZAG', T: 0.82, bx: 0, by: 0, arc: 0.5, zig: 1.7 },       // swerves side to side all the way in
    SLOWMO: { name: 'SLO-MO CHANGEUP', T: 1.65, bx: 0, by: 0, arc: 2.6 }          // floats in forever
  };
  // Power-ups: earned every 3 homers, used when the player chooses. n = how many pitches they last.
  const PU = BD.POWERUPS = {
    mega: { name: 'MEGA BAT', icon: '💪', n: 3 },            // bigger bat, bigger sweet spot, harder contact
    rocket: { name: 'ROCKET BALL', icon: '🚀', n: 3 },       // flies 25% farther, 75% farther on a perfect swing
    magnet: { name: 'MAGNET', icon: '🧲', n: 3 },            // the bat finds the ball: just time it
    beach: { name: 'BEACH BALL', icon: '🏖️', n: 3 }         // a huge slow-looking ball: early or late still gets good wood on it
  };
  // Heat: what happens as the homers pile up in one round.
  const HEAT = [
    { hr: 10, text: '🎵 10 HOMERS! TURN IT UP!' },
    { hr: 20, text: '⚡ 20! THE SKY IS ON FIRE!' },
    { hr: 25, text: '💥 25! THUNDER BAT!' },
    { hr: 40, text: '🔥 40!! THE FIELD IS ON FIRE!' }
  ];

  let scene, camera, ball, ballShadow, halo, zoneFrame, ring, reticle, fireAura, ballMat, beachMat;
  const tmp = new V3(), tmp2 = new V3(), look = new V3(0, 3.5, -30), camPos = new V3(0, 5.3, 12.5);
  const G = BD.Game = {
    state: 'idle', mode: 'derby', t: 0, timeScale: 1, slowT: 0, aspect: 1.78, baseFov: 40, camCut: false,
    player: null, diff: null, batter: null, pitcherAv: null, side: -1, maxOuts: 10, rand: Math.random,
    outs: 0, hr: 0, score: 0, streak: 0, bestStreak: 0, long: 0, total: 0, pitches: 0, perfects: 0, last: 0,
    aim: new V3(0, 2.6, ZC), pitch: null, swung: false, swingT: -1, contactAt: 0, resolved: false, res: null, hitT: 0, auto: false,
    pu: { meter: 0, held: null, active: null, left: 0, last: null }, moveUses: 0,
    boss: null, bossIdx: -1, bossHp: 0, bossBeaten: false, won: false,
    ks: 0, balls: 0, strikes: 0, hitsA: 0, walks: 0, hrA: 0, perfectRel: 0, pSel: 0, pTarget: new V3(0, 2.55, ZC), relTap: null, plan: null, nextUp: false, lineup: [], batIdx: 0, prev: null,

    init: function (sc, cam) {
      scene = sc; camera = cam;
      const bc = document.createElement('canvas'); bc.width = 256; bc.height = 128; // optic-yellow softball with red stitching
      const bg = bc.getContext('2d'); bg.fillStyle = '#e6ff3a'; bg.fillRect(0, 0, 256, 128);
      bg.strokeStyle = '#d5252b'; bg.lineWidth = 5; bg.setLineDash([3, 5]);
      [0, 1].forEach(function (j) { bg.beginPath(); for (let x = 0; x <= 256; x += 4) { const y = 64 + (j ? -1 : 1) * (26 + 22 * Math.cos(x / 256 * Math.PI * 4)); if (x) bg.lineTo(x, y); else bg.moveTo(x, y); } bg.stroke(); });
      ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshPhongMaterial({ map: new THREE.CanvasTexture(bc), emissive: 0x4c560b, shininess: 22, specular: 0x333333 }));
      ball.castShadow = true; ballMat = ball.material;
      const ec = document.createElement('canvas'); ec.width = 256; ec.height = 128; // beach ball: six bright panels and white caps
      const eg = ec.getContext('2d');
      ['#ff3b3b', '#ffffff', '#ffd23f', '#2f8fff', '#ffffff', '#35d07f'].forEach(function (c, i) { eg.fillStyle = c; eg.fillRect(i * 256 / 6, 0, 256 / 6 + 1, 128); });
      eg.fillStyle = '#ffffff'; eg.fillRect(0, 0, 256, 13); eg.fillRect(0, 115, 256, 13);
      beachMat = new THREE.MeshPhongMaterial({ map: new THREE.CanvasTexture(ec), emissive: 0x333333, shininess: 60, specular: 0x777777 });
      ball.visible = false; scene.add(ball);
      ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
      ballShadow.rotation.x = -Math.PI / 2; ballShadow.visible = false; ballShadow.renderOrder = 2; scene.add(ballShadow);
      // a small glow that stays the same size on screen, so the ball never gets lost against the sky
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: BD.glowTexture('rgba(255,255,220,1)', 'rgba(230,255,58,0.45)'), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, sizeAttenuation: false, transparent: true, fog: false }));
      halo.visible = false; scene.add(halo);
      const zp = [-ZONE.x, ZONE.y0, ZC, ZONE.x, ZONE.y0, ZC, ZONE.x, ZONE.y1, ZC, -ZONE.x, ZONE.y1, ZC];
      const zg = new THREE.BufferGeometry(); zg.setAttribute('position', new THREE.Float32BufferAttribute(zp, 3));
      zoneFrame = new THREE.LineLoop(zg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthTest: false }));
      zoneFrame.renderOrder = 5; zoneFrame.visible = false; scene.add(zoneFrame);
      ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0x44eebb, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide }));
      ring.renderOrder = 6; ring.visible = false; scene.add(ring);
      reticle = new THREE.Group();
      const rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide });
      const r1 = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), rm), r2 = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), rm);
      r1.renderOrder = r2.renderOrder = 7; reticle.add(r1); reticle.add(r2); reticle.userData.ring = r1;
      reticle.visible = false; scene.add(reticle);
      fireAura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: BD.swirlTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      fireAura.scale.setScalar(11); scene.add(fireAura);
    },
    resize: function (aspect) {
      G.aspect = aspect; G.portrait = aspect < 1;
      G.baseFov = G.portrait ? 58 : aspect < 1.4 ? 46 : 40;
    },
    batCam: function (out) { return out.set(G.side * (G.portrait ? 0.9 : 0.3), 5.9, G.portrait ? 16.5 : 13.6); },
    pitchCam: function (out) { return out.set((G.pitcherAv && G.pitcherAv.left ? -1 : 1) * 2.6, 6.8, -58); },
    fireAt: function () { return G.player && G.player.move && G.player.move.id === 'berk' ? 2 : 3; },
    onFire: function () { return G.mode !== 'pitch' && G.streak >= G.fireAt(); },

    makeBatter: function (p, uniform) {
      if (G.batter) G.batter.dispose();
      G.batter = new BD.Avatar(p, { role: 'batter', uniform: uniform });
      G.side = G.batter.left ? 1 : -1;
      G.placeBatter(); scene.add(G.batter.root);
    },
    placeBatter: function () { G.batter.root.position.set(G.side * 2.55 * G.batter.H, 0, 0.9 * G.batter.H); }, // short hitters crowd the plate, tall ones back off
    makePitcher: function (p) {
      if (G.pitcherAv) G.pitcherAv.dispose();
      G.pitcher = p; G.pitcherAv = new BD.Avatar(p, { role: 'pitcher' });
      G.pitcherAv.root.position.set(0, 0, -43); scene.add(G.pitcherAv.root);
    },

    // cfg: { mode, player, diff, uniform, outs, seed }
    start: function (cfg) {
      G.cfg = cfg; G.mode = cfg.mode || 'derby'; G.diff = BD.DIFFS[cfg.diff] || BD.DIFFS.rookie;
      G.player = cfg.player; G.uniform = cfg.uniform;
      const pm = G.mode === 'pitch';
      G.maxOuts = cfg.outs || (pm ? 9 : BD.OUTS);
      G.rand = cfg.seed ? mulberry(cfg.seed) : Math.random;   // head-to-head gives every player the same pitches
      G.outs = G.hr = G.score = G.streak = G.bestStreak = G.long = G.total = G.pitches = G.perfects = G.last = 0;
      G.ks = G.balls = G.strikes = G.hitsA = G.walks = G.hrA = G.perfectRel = G.moveUses = 0;
      G.pu = { meter: 0, held: null, active: null, left: 0, last: null };
      G.boss = null; G.bossIdx = -1; G.bossHp = 0; G.bossBeaten = false; G.won = false; G.nextUp = false; G.prev = null; G.partyDue = false; S.rushOff();
      G.targets = 0; G.setHeat(0);
      G.aim.set(0, 2.6, ZC); G.pitch = null; G.swingT = -1; G.swung = false; G.res = null; G.timeScale = 1;
      if (pm) {
        G.makePitcher(G.player);
        G.lineup = BD.ROSTER.filter(function (q) { return q.id !== G.player.id; }).sort(function () { return Math.random() - 0.5; });
        G.batIdx = -1; G.nextBatterUp();
        G.pSel = 0; G.pTarget.set(0, 2.55, ZC);
      } else {
        G.makeBatter(G.player, cfg.uniform);
        if (G.mode === 'boss') G.setBoss(0);
        else { const arms = BD.ROSTER.filter(function (p) { return p.pitcher && p.id !== G.player.id; }); G.makePitcher(arms[(Math.random() * arms.length) | 0]); }
      }
      G.state = 'intro'; G.t = 0; G.camCut = false;
      ball.visible = false; ballShadow.visible = false;
      G.board();
      BD.UI.hud(G); BD.UI.pop('', ''); BD.UI.pitchInfo(''); BD.UI.hint('');
      BD.Audio.charge();
      const who = BD.playerName(G.player).replace('.', '');
      setTimeout(function () {
        if (G.state !== 'intro') return;
        BD.Audio.say(pm ? 'Now pitching. Number ' + G.player.num + '. ' + who + '!' : G.mode === 'boss' ? G.boss.say : 'Now batting. Number ' + G.player.num + '. ' + who + '!');
      }, 900);
    },
    stop: function () {
      G.state = 'idle'; S.rainOff(); S.rushOff(); G.setHeat(0); halo.visible = false; ball.visible = ballShadow.visible = ring.visible = reticle.visible = zoneFrame.visible = false; fireAura.material.opacity = 0;
      if (G.batter) { G.batter.dispose(); G.batter = null; }
      if (G.pitcherAv) { G.pitcherAv.dispose(); G.pitcherAv = null; }
    },
    setBoss: function (i) {
      G.bossIdx = i; G.boss = BD.BOSSES[i]; G.bossHp = G.boss.hp; G.bossBeaten = false; G.outs = 0;
      G.makePitcher(G.boss);
      BD.Audio.doom();
    },
    nextBatterUp: function () {
      G.batIdx++; G.balls = G.strikes = 0;
      G.cpuBatter = G.lineup[G.batIdx % G.lineup.length];
      G.makeBatter(G.cpuBatter, G.cpuBatter.uniform);
    },
    board: function (flash, flash2) {
      const p = G.player, nm = '#' + p.num + ' ' + BD.playerName(p).toUpperCase();
      if (G.mode === 'pitch') S.setBoard({ top: 'NOW PITCHING', name: nm, sub: 'AT BAT: ' + BD.playerName(G.cpuBatter).toUpperCase(), hr: G.ks, last: 0, long: 0, flash: flash, flash2: flash2, hrLabel: 'STRIKEOUTS' });
      else S.setBoard({ top: G.boss ? 'BOSS: ' + BD.playerName(G.boss).toUpperCase() : 'NOW BATTING', name: nm, sub: p.pos + '   •   ' + G.diff.label, hr: G.hr, last: G.last, long: G.long, flash: flash, flash2: flash2 });
    },

    // ----- input -----
    setAim: function (x, y) { G.aim.x = clamp(x, -AIMBOX.x, AIMBOX.x); G.aim.y = clamp(y, AIMBOX.y0, AIMBOX.y1); },
    aimFromScreen: function (nx, ny) { // normalised device coords -> point on the contact plane
      if (G.mode === 'pitch') return;
      tmp.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
      if (Math.abs(tmp.z) < 1e-4) return;
      const k = (ZC - camera.position.z) / tmp.z;
      if (k > 0) G.setAim(camera.position.x + tmp.x * k, camera.position.y + tmp.y * k);
    },
    action: function () { // the one "do it" input
      if (G.state === 'party') { if (G.t > 1.5 && G.t < PARTY - 2.6) { G.t = PARTY - 2.6; S.rushLeave(); } return; } // skip the celebration
      if (G.state === 'hit' && G.hitT > 0.7) { G.hitT = Math.max(G.hitT, G.res.endT + 5); return; } // skip the replay
      if (G.mode === 'pitch') { if (G.state === 'pselect') G.pThrow(); else if (G.state === 'wind') G.pRelease(); return; }
      G.swing();
    },
    swing: function () {
      if (G.state !== 'flight' || G.swung || G.mode === 'pitch') return;
      G.swung = true; G.swingT = 0; G.contactAt = G.pitch.t + LAG; G.resolved = false;
      BD.UI.hint('');
      G.aimAtSwing = G.diff.aim === 'auto' || G.auto || G.pu.active === 'magnet' ? G.pitch.tgt.clone() : G.aim.clone();
    },
    usePower: function () {
      const u = G.pu;
      if (!u.held || u.active || G.mode === 'pitch' || G.state === 'idle' || G.state === 'over') return;
      u.active = u.held; u.left = PU[u.held].n; u.held = null;
      BD.Audio.power(); BD.UI.toast(PU[u.active].icon + ' ' + PU[u.active].name + '!'); BD.UI.hud(G);
    },

    // ----- the computer's pitches (derby, head-to-head, bosses) -----
    pitchList: function () {
      const d = G.diff;
      if (!G.boss) return d.pitches;
      const af = (d.pitches[0].t0 + d.pitches[0].t1) / 2;   // the girls' average fastball at this level
      if (G.boss.id === 'josh') return [
        { name: 'COACH HEATER', t0: af / 1.5 * 0.97, t1: af / 1.5 * 1.03, bx: 0, by: 0, arc: 0.25, w: 5.5 },
        { name: 'RAINBOW CURVE', t0: 1.5, t1: 1.7, bx: 0.5, by: 0, arc: 10.5, arc2: 12.5, w: 4.5, mph: 33 }];
      const tt = d.key === 'rookie' ? 0.47 : d.key === 'allstar' ? 0.42 : 0.38;
      return [{ name: 'FLAMETHROWER', t0: tt, t1: tt, bx: 0, by: 0, arc: 0.12, w: 1, mph: 80, fire: true }];
    },
    choosePitch: function () {
      const d = G.diff, list = G.pitchList(), R = G.rand, rr = function (a, b) { return a + R() * (b - a); };
      let tot = 0; list.forEach(function (p) { tot += p.w; });
      let r = R() * tot, def = list[0];
      for (let i = 0; i < list.length; i++) { r -= list[i].w; if (r <= 0) { def = list[i]; break; } }
      const T = rr(def.t0, def.t1), hand = G.pitcherAv.left ? -1 : 1, spread = G.boss ? 0.6 : d.spread;
      let x = rr(-1, 1) * ZONE.x * 0.85 * spread, y = 2.55 + rr(-1, 1) * 0.85 * spread;
      if (!G.boss && R() < d.wild) { if (R() < 0.5) x = (R() < 0.5 ? -1 : 1) * rr(1.15, 1.5); else y = R() < 0.5 ? rr(0.95, 1.3) : rr(3.8, 4.15); }
      G.pitch = {
        name: def.name, T: T, t: 0, arc: def.arc2 ? rr(def.arc, def.arc2) : def.arc, bx: def.bx * hand, by: def.by, tgt: new V3(x, y, ZC), rel: new V3(), fire: !!def.fire, wMul: def.fire ? 0.85 : 1,
        inZone: Math.abs(x) <= ZONE.x + 0.1 && y >= ZONE.y0 - 0.1 && y <= ZONE.y1 + 0.1, mph: def.mph || Math.round(36 / T * 0.6818 * 1.45)
      };
      G.swung = false; G.swingT = -1; G.resolved = false; G.res = null;
    },
    pitchPos: function (t, out) {
      const p = G.pitch, s = t / p.T, R = p.rel, T = p.tgt, ax = T.x - p.bx, ay = T.y - p.by;
      if (s <= 1) {
        const b = Math.pow(s, 2.3);
        const zz = p.zig ? p.zig * Math.asin(Math.sin(s * Math.PI * 5)) * (2 / Math.PI) * Math.min(1, (1 - s) * 5) : 0;   // triangle wave that settles onto the target
        return out.set(R.x + (ax - R.x) * s + p.bx * b + zz, R.y + (ay - R.y) * s + p.by * b + p.arc * 4 * s * (1 - s), R.z + (ZC - R.z) * s);
      }
      const e = s - 1;
      return out.set(T.x + ((ax - R.x) + 2.3 * p.bx) * e, T.y + ((ay - R.y) + 2.3 * p.by - 4 * p.arc) * e, ZC + (ZC - R.z) * e);
    },

    // ----- Pitch Mode: the player throws -----
    pReady: function () {
      G.state = 'pselect'; G.t = 0; G.relTap = null; G.swung = false; G.swingT = -1; G.resolved = false; G.res = null; G.camCut = true;
      BD.UI.pitchUI(G, 'select'); BD.UI.hud(G);
    },
    pSetTarget: function (x, y) { if (G.state === 'pselect') { G.pTarget.x = clamp(x, -1.5, 1.5); G.pTarget.y = clamp(y, 0.9, 4.2); BD.UI.pitchUI(G, 'select'); } },
    pType: function (i) { const n = G.player.arsenal.length; if (G.state === 'pselect') { G.pSel = ((i % n) + n) % n; BD.UI.pitchUI(G, 'select'); } },
    pThrow: function () {
      if (G.state !== 'pselect') return;
      G.state = 'wind'; G.t = 0; G.relTap = null; BD.UI.hint('');
      BD.UI.pitchUI(G, 'wind');
    },
    pRelease: function () { if (G.state === 'wind' && G.relTap === null) { G.relTap = G.t; BD.UI.pitchUI(G, 'released'); } },
    buildPlayerPitch: function () {
      const def = PT[G.player.arsenal[G.pSel]], hand = G.pitcherAv.left ? -1 : 1;
      const q = G.relQ = G.relTap === null ? 0.08 : clamp(1 - Math.abs(G.relTap - REL) / 0.2, 0, 1);
      if (q > 0.85) G.perfectRel++;
      const er = ((1 - q) * 0.95 + 0.04) * Math.sqrt(Math.random()), ea = Math.random() * 6.283;
      const x = G.pTarget.x + Math.cos(ea) * er, y = G.pTarget.y + Math.sin(ea) * er, T = def.T * (1.07 - 0.1 * q);
      G.pitch = {
        name: def.name, key: G.player.arsenal[G.pSel], T: T, t: 0, arc: def.arc, bx: def.bx * hand, by: def.by, zig: def.zig || 0, tgt: new V3(x, y, ZC), rel: new V3(), wMul: 1,
        inZone: Math.abs(x) <= ZONE.x + 0.1 && y >= ZONE.y0 - 0.1 && y <= ZONE.y1 + 0.1, mph: Math.round(36 / T * 0.6818 * 1.45)
      };
      G.plan = G.cpuPlan();
      G.prev = { key: G.pitch.key, T: T, x: x, y: y };
      BD.UI.feedback(null, q > 0.85 ? 'PERFECT RELEASE' : q > 0.5 ? 'GOOD RELEASE' : q > 0.2 ? 'A LITTLE WILD' : 'WILD ONE!', G.pitch.name + '  •  ' + G.pitch.mph + ' MPH');
      BD.UI.pitchUI(G, 'thrown');
    },
    // The computer hitter decides before the pitch arrives: swing or take, and how well she'll time and square it.
    cpuPlan: function () {
      const p = G.pitch, pv = G.prev, d = G.diff;
      const skill = (d.key === 'rookie' ? 0.25 : d.key === 'allstar' ? 0.45 : 0.62) + Math.min(0.12, G.batIdx * 0.015);
      const cx = p.tgt.x / ZONE.x, cy = (p.tgt.y - 2.55) / 1.0, edge = Math.max(Math.abs(cx), Math.abs(cy)), outside = Math.max(0, edge - 1);
      let fooled = 0.22 * G.relQ;
      if (p.bx || p.by || p.zig) fooled += p.zig ? 0.25 : 0.15;           // breaking stuff
      if (pv) { if (Math.abs(pv.T - p.T) > 0.14) fooled += 0.25; else if (pv.key === p.key && Math.hypot(pv.x - p.tgt.x, pv.y - p.tgt.y) < 0.6) fooled -= 0.2; } // changing speeds works, repeating doesn't
      const hard = clamp(0.12 + 0.42 * Math.min(1, edge) + fooled, 0, 0.95);
      let swingP = p.inZone ? 0.7 + 0.12 * skill - (edge > 0.85 ? 0.22 : 0) : clamp(0.5 - 0.9 * outside + 0.3 * fooled - 0.35 * skill, 0.03, 0.6);
      if (G.strikes === 2) swingP += 0.15;
      if (Math.random() > swingP) return { swing: false };
      const whiffP = clamp(hard - 0.38 * skill + (p.inZone ? 0 : 0.35), 0.05, 0.92);
      if (Math.random() < whiffP) return { swing: true, tn: (p.T > 0.8 ? -1 : 1) * 1.35, ex: 0, ey: 0 };
      // even a good swing is rarely perfect: only mistakes over the middle get crushed
      const sq = 0.5 - 0.3 * skill, tn = clamp(sq + hard * rnd(0.3, 1.0), 0, 0.97) * (Math.random() < 0.5 ? -1 : 1), dist = clamp(sq * 0.8 + hard * rnd(0.3, 1.2), 0, 1.25), a = Math.random() * 6.283;
      return { swing: true, tn: tn, ex: Math.cos(a) * dist * d.R, ey: Math.sin(a) * dist * d.R };
    },
    pStrike: function (how) {
      G.strikes++;
      if (G.strikes >= 3) {
        G.ks++; G.outs++; G.score += 300; G.nextUp = true;
        BD.UI.pop('STRIKEOUT!', how + '   +300', 'hr'); BD.Audio.cheer(false); S.cheer(2.5); G.board('STRIKEOUT!', G.ks + ' K');
      } else BD.UI.pop('STRIKE ' + G.strikes, how, 'ok');
      BD.UI.hud(G);
    },
    pBall: function () {
      G.balls++;
      if (G.balls >= 4) { G.walks++; G.score -= 100; G.nextUp = true; BD.UI.pop('WALK', 'BALL FOUR   -100', 'bad'); }
      else BD.UI.pop('BALL ' + G.balls, '', 'ok');
      BD.UI.hud(G);
    },
    pFoul: function () { if (G.strikes < 2) G.strikes++; BD.UI.pop('FOUL BALL', '', 'ok'); BD.UI.hud(G); },
    pHomer: function () {
      G.hrA++; G.score -= 400; G.nextUp = true;
      BD.UI.pop('GONE...', G.cpuBatter.first.toUpperCase() + ' TOOK YOU DEEP   -400', 'bad'); BD.Audio.groan(); S.fireworks(2, ball.position.x); BD.UI.hud(G);
    },
    pInPlay: function (r) {
      if (r.foul) { G.pFoul(); return; }
      const deg = r.la * 180 / Math.PI;
      G.nextUp = true;
      if (Math.random() < clamp(r.q * 1.15 - 0.3 + (r.wall ? 0.2 : 0), 0.04, 0.85)) { G.hitsA++; G.score -= 150; BD.UI.pop('BASE HIT', '-150', 'bad'); BD.Audio.groan(); }
      else { G.outs++; G.score += 100; BD.UI.pop(deg < 9 ? 'GROUND OUT' : deg > 46 ? 'POP OUT' : 'FLY OUT', '+100', 'ok'); BD.Audio.pop(); }
      BD.UI.hud(G);
    },

    // ----- contact -----
    resolve: function () {
      const p = G.pitch, d = G.diff, pm = G.mode === 'pitch', pu = pm ? null : G.pu.active;
      const W = d.W * (p.wMul || 1) * (pu === 'mega' ? 1.3 : pu === 'magnet' ? 1.5 : pu === 'beach' ? 1.9 : 1), R = d.R * (pu === 'mega' ? 1.8 : pu === 'beach' ? 1.5 : 1), tau = G.contactAt - p.T;
      G.resolved = true;
      let ax = G.aimAtSwing.x, ay = G.aimAtSwing.y;
      if (!pm) {
        if (d.aim === 'auto' || G.auto || pu === 'magnet') { const k = pu === 'magnet' ? 0.1 : 0.22; ax = p.tgt.x + rnd(-k, k) * R; ay = p.tgt.y + rnd(-k, k) * R; }
        else if (d.aim === 'assist') { ax += (p.tgt.x - ax) * 0.3; ay += (p.tgt.y - ay) * 0.3; }
      }
      const dx = ax - p.tgt.x, dy = ay - p.tgt.y, dist = Math.hypot(dx, dy) / R, tn = tau / W;
      G.pitches++;
      if (Math.abs(tn) > 1 || dist > 1.3) {
        BD.Audio.whiff();
        if (pm) { G.pStrike('SWINGING'); return; }
        BD.UI.feedback(clamp(tn, -1.4, 1.4), tn < -1 ? 'TOO EARLY' : tn > 1 ? 'TOO LATE' : dy < 0 ? 'SWUNG UNDER IT' : 'SWUNG OVER IT', '');
        G.out('SWING AND A MISS');
        return;
      }
      if (dist > 1) {
        BD.Audio.crack(0.1); p.t = 99; ball.visible = false;
        if (pm) G.pFoul(); else { BD.UI.feedback(tn, 'JUST A PIECE', ''); G.out('FOUL TIP'); }
        return;
      }
      const q = (1 - 0.8 * Math.pow(Math.abs(tn), 1.4)) * (1 - 0.6 * Math.pow(dist, 1.5));
      const perfect = Math.abs(tn) < 0.25 && dist < 0.4, mv = !pm && G.player.move ? G.player.move.id : '';
      let ev = 62 + 62 * q + (perfect ? 4 : 0) + (pu === 'mega' ? 10 : 0), drag = DRAG, special = '';
      let la = clamp(27 - (dy / R) * 24 + rnd(-3, 3), -8, 68) * Math.PI / 180;
      let ph = (-G.side * tn * 52 + rnd(-4, 4)) * Math.PI / 180;
      // Trinity: pull one with good contact and sometimes it just keeps going. 850 feet.
      if (mv === 'pickle' && tn < -0.1 && tn > -0.85 && dist < 0.75 && Math.random() < (G.picklePct === undefined ? 0.4 : G.picklePct)) { ev = 172; la = 34 * Math.PI / 180; ph = G.side * rnd(20, 33) * Math.PI / 180; drag = 0; special = 'pickle'; }
      // Ava: low liners get smashed like a serve.
      else if (mv === 'ace' && la < 0.35 && la > 0.07 && q > 0.5) { ev += 24; special = 'ace'; }
      else if (mv === 'dad') ev += 7;   // Coach Josh: dad strength
      else if (mv === 'muscle' && G.hr >= 3) ev += 12;   // Kai: mega muscles
      G.pitchPos(G.contactAt, tmp);
      const vel = function () { return new V3(Math.sin(ph) * Math.cos(la) * ev, Math.sin(la) * ev, -Math.cos(ph) * Math.cos(la) * ev); };
      let v0 = vel();
      if (pu === 'rocket' && special !== 'pickle') { // rocket ball: find the launch speed that carries it 25% (perfect: 75%) farther
        const want = carry(tmp, v0, drag) * (perfect ? 1.75 : 1.25), ev0 = ev;
        let lo = 1, hi = 3.2;
        for (let n = 0; n < 14; n++) { const m = (lo + hi) / 2; ev = ev0 * m; if (carry(tmp, vel(), drag) < want) lo = m; else hi = m; }
        ev = ev0 * hi; v0 = vel();
      }
      let res = simulate(tmp, v0, drag);
      // Lainey: twice a round a dust devil carries a deep fly over the fence.
      if (mv === 'dirt' && !res.hr && !res.foul && res.landR > 150 && G.moveUses < 2) { G.moveUses++; ev += 20; la = Math.max(la, 0.44); v0 = vel(); res = simulate(tmp, v0, drag); if (res.hr) special = 'dirt'; }
      if (special === 'ace' && !res.hr) special = '';
      G.res = res;
      res.q = q; res.perfect = perfect; res.ev = ev; res.la = la; res.tn = tn; res.done = {}; res.special = special;
      res.carry = special === 'pickle' ? 850 : res.hr ? carry(tmp, v0, drag) : Math.round(res.landR);
      res.kind = pu;
      if (res.hr && !pm) { const h = S.targetAt(res.pts, res.dt, res.fenceT); if (h) { res.target = h; res.endT = h.t; } } // it is going to hit something out there
      if (!pm && G.player.batType === 'racket') BD.Audio.tone(320, 0.14, 'triangle', 0.5, 160);
      if (special === 'dirt') S.dustDevil(tmp.x, 0.5, tmp.z);
      G.state = 'hit'; G.hitT = 0; if (pm) G.camCut = true;
      const thunder = !pm && G.heat >= 3;
      BD.Audio.crack(pu === 'beach' ? q * 0.4 : q, thunder);
      if (pu === 'beach') BD.Audio.boing();
      if (pu === 'rocket') BD.Audio.whoosh();
      if (thunder) for (let i = 0; i < 40; i++) S.emit(tmp.x, tmp.y, tmp.z, rnd(-16, 16), rnd(-6, 20), rnd(-16, 16), 1, 0.95, 0.5, rnd(0.3, 0.7), 20);
      if (perfect && !pm) { G.perfects++; G.timeScale = 0.22; G.slowT = 0.3; BD.shake = 0.5; }
      else BD.shake = 0.15 + q * 0.2;
      if (thunder) BD.shake = Math.max(BD.shake, 0.6);
      for (let i = 0; i < 14 + q * 20; i++) S.emit(tmp.x, tmp.y, tmp.z, rnd(-9, 9), rnd(-4, 12), rnd(-9, 9), 1, 1, 0.8, rnd(0.2, 0.5), 20);
      if (!pm) BD.UI.feedback(tn, perfect ? 'PERFECT!' : Math.abs(tn) < 0.3 ? 'GREAT TIMING' : tn < 0 ? 'A LITTLE EARLY' : 'A LITTLE LATE', Math.round(ev * 0.6818) + ' MPH  •  ' + Math.round(la * 180 / Math.PI) + '°');
    },
    out: function (label) {
      G.outs++; G.streak = 0;
      BD.UI.pop(label, 'OUT ' + G.outs + ' OF ' + G.maxOuts, 'bad');
      BD.UI.hud(G);
    },
    // heat level from homers this round: 1 music, 2 sky fire + lightning, 3 thunder bat, 4 field on fire
    setHeat: function (lv) {
      G.heat = lv; S.setHeat(lv);
      BD.Audio.music(lv >= 4 ? 3 : lv >= 2 ? 2 : lv >= 1 ? 1 : 0);
    },
    targetHit: function (h) {
      const d = S.targets[h.i], pts = Math.round(d.pts * G.diff.mult);
      G.score += pts; G.targets++;
      S.hitTarget(h.i); BD.Audio.ding(); BD.Audio.cheer(true); S.cheer(4); BD.shake = Math.max(BD.shake, 0.35);
      BD.UI.toast('🎯 ' + d.label + '  +' + pts.toLocaleString()); BD.UI.hud(G);
    },
    party: function () {
      G.partyDue = false; G.partyQuiet = false; G.state = 'party'; G.t = 0; ball.visible = false;
      const b = G.batter.root.position;
      S.rush(b.x, b.z, PARTY); S.cheer(PARTY); S.fireworks(8); BD.Audio.cheer(true); BD.Audio.fanfare();
      BD.UI.pop('THEY LOVE HIM!', 'THE FANS STORM THE FIELD', 'hr');
      BD.Audio.say('The fans are storming the field for ' + G.player.first + '!');
    },
    homer: function () {
      const r = G.res, dist = r.carry, mv = G.player.move ? G.player.move.id : '', fa = G.fireAt(), who = G.player.first.toUpperCase();
      G.hr++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
      const mult = G.streak >= fa * 2 ? 3 : G.streak >= fa ? 2 : 1;
      let bonus = 1;
      const later = function (text) { setTimeout(function () { BD.UI.toast(text); }, 700); };
      if (mv === 'lightning' && r.perfect) { bonus = 2; S.lightning(ball.position.x, ball.position.z); BD.Audio.zap(); BD.shake = 0.7; later('⚡ SOUTHPAW LIGHTNING! DOUBLE'); }
      if (mv === 'beat' && BD.Audio.beatOn()) { bonus = 2; later('🎵 ON THE BEAT! DOUBLE'); }
      const pts = Math.round((dist + (r.perfect ? 50 : 0)) * mult * bonus * G.diff.mult);
      G.score += pts; G.last = dist; G.total += dist;
      if (dist > G.long) G.long = dist;
      const calls = ['HOME RUN!', 'SEE YA!', 'BELLES BOMB!', 'GONE!', 'OUTTA HERE!', 'TEXAS-SIZED!'];
      const title = r.special === 'pickle' ? 'PICKLE BOMB!' : r.special === 'ace' ? 'ACE!' : r.special === 'dirt' ? 'DIRT DEVIL!' : dist >= 300 ? 'MOONSHOT!' : calls[(Math.random() * calls.length) | 0];
      BD.UI.pop(title, dist + ' FT   +' + pts + (mult > 1 ? '   x' + mult + ' FIRE' : ''), 'hr');
      G.board('HOME RUN!', dist + ' FEET');
      BD.Audio.cheer(true); BD.Audio.fanfare(); S.cheer(4.5); S.fireworks(dist >= 260 ? 7 : 4, ball.position.x);
      if (r.special === 'pickle') { S.rain('pickle', true); later('🥒 IT\'S RAINING PICKLES!'); }
      if (mv === 'chomp' && G.hr % 3 === 0) { S.rain('chomp', true); later('🟡 POWER PELLET! CHOMP CHOMP'); }
      if (mv === 'beat' && G.hr % 3 === 0) { BD.Audio.boomBap(); later('🎧 ' + who + ' DROPS THE BEAT!'); }
      if (mv === 'grow' && G.batter.H < 1.3) { G.batter.setHeight(Math.min(1.3, G.batter.H + 0.07)); G.placeBatter(); if (G.hr % 2 === 1) later('📏 GROWTH SPURT!'); }
      HEAT.forEach(function (h, i) { if (G.hr === h.hr && G.heat < i + 1) { G.setHeat(i + 1); BD.Audio.power(); S.fireworks(8); setTimeout(function () { BD.UI.toast(h.text); }, 1200); } });
      if (mv === 'muscle') {
        if (G.hr === 3) { G.batter.setMuscle(1); BD.Audio.power(); BD.shake = 0.5; later('\uD83D\uDCAA MEGA MUSCLES!'); }
        if (G.hr === 5) G.partyDue = true;   // the crowd comes for him once the ball has landed
      }
      if (G.streak === fa) setTimeout(function () { BD.UI.toast(mv === 'berk' ? '🔥 BE LIKE BERK! DOUBLE POINTS' : '🔥 BELLES ARE ON FIRE! DOUBLE POINTS'); }, 900);
      if (G.streak === fa * 2) setTimeout(function () { BD.UI.toast('🔥🔥 UNSTOPPABLE! TRIPLE POINTS'); }, 900);
      // power-up meter: every third homer hands one over
      const u = G.pu;
      if (!u.held) {
        u.meter++;
        if (u.meter >= 3) { const keys = Object.keys(PU).filter(function (k) { return k !== u.last; }); u.held = u.last = keys[(Math.random() * keys.length) | 0]; u.meter = 0; BD.Audio.power(); setTimeout(function () { BD.UI.toast(PU[u.held || u.active].icon + ' POWER-UP READY: ' + PU[u.held || u.active].name); }, 1500); }
      }
      if (G.boss) { G.bossHp = Math.max(0, G.bossHp - (r.special === 'pickle' ? 2 : 1)); if (G.bossHp === 0) G.bossBeaten = true; }
      BD.UI.hud(G);
    },
    bossDown: function () {
      const b = G.boss;
      G.state = 'bossdown'; G.t = 0; G.bossBeaten = false;
      const first = !BD.Store.flag(b.id);
      BD.Store.flag(b.id, true);
      BD.UI.pop(b.first.toUpperCase() + ' IS BEATEN!', G.bossIdx + 1 < BD.BOSSES.length ? 'ONE MORE BOSS...' : 'YOU BEAT THEM ALL', 'hr');
      S.setBoard({ flash: 'BOSS DOWN!', flash2: b.first.toUpperCase() });
      BD.Audio.cheer(true); BD.Audio.fanfare(); S.cheer(5); S.fireworks(9);
      if (first) setTimeout(function () { BD.UI.toast('🔓 LOCKER ROOM: NEW GEAR UNLOCKED'); }, 1200);
    },

    // ----- frame update -----
    update: function (rdt) {
      if (G.state === 'idle') return;
      if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.timeScale = 1; }
      const pm = G.mode === 'pitch', kind = pm ? null : G.pu.active;
      BD.Audio.musicTick();
      const dt = rdt * G.timeScale, d = G.diff, bat = G.batter, pit = G.pitcherAv;
      G.t += dt;
      let load = 0, lookAt = null, pPhase = 'set', pU = 0;

      if (G.state === 'intro') {
        if (G.t > 3.3) {
          if (pm) { G.pReady(); BD.UI.hint('Pick a pitch, tap a spot in the box, then tap again as the ring closes'); }
          else { G.state = 'set'; G.t = -0.5; BD.UI.hint(G.boss ? G.boss.blurb : d.aim === 'auto' ? 'TAP when the ring closes on the ball' : 'Move to AIM the circle, TAP to swing'); }
        }
      } else if (G.state === 'pselect') {
        if (G.auto && G.t > 0.4) { G.pType((Math.random() * G.player.arsenal.length) | 0); G.pSetTarget(rnd(-0.8, 0.8), rnd(1.7, 3.4)); G.pThrow(); }
      } else if (G.state === 'set') {
        if (G.auto && G.t > 0.2 || G.t > 0.85) { G.choosePitch(); G.state = 'wind'; G.t = 0; S.rainOff(); }
      } else if (G.state === 'wind') {
        pPhase = 'wind'; pU = Math.min(1, G.t / WIND);
        load = smooth(0.6, 1, pU) * 0.4;
        if (pm && G.auto && G.relTap === null && G.t >= REL + (G.autoErr || 0)) G.pRelease();
        if (pU >= 1) {
          pit.updatePitcher(0, 'wind', 1);
          if (pm) G.buildPlayerPitch();
          pit.handWorld(0, G.pitch.rel); G.pitch.rel.y = Math.max(1.6, G.pitch.rel.y);
          G.state = 'flight'; G.pitch.t = 0;
          BD.UI.pitchInfo(pm ? 'AT BAT: ' + G.cpuBatter.first.toUpperCase() : d.aim === 'manual' && !G.boss ? '' : G.pitch.name + '  •  ' + G.pitch.mph + ' MPH');
        }
      } else if (G.state === 'party') { // the fans are on the field: he bounces with them, then everyone clears off
        bat.root.position.y = G.t < PARTY - 2.6 ? Math.abs(Math.sin(G.t * 7)) * 0.9 : 0;
        if (G.t > 3 && !G.partyQuiet) { G.partyQuiet = true; BD.UI.pop('', ''); }
        if (G.t > PARTY) { bat.root.position.y = 0; BD.UI.pop('', ''); G.state = 'after'; G.t = 0; }
      } else if (G.state === 'bossdown') {
        if (G.t > 3.4) {
          BD.UI.pop('', '');
          if (G.bossIdx + 1 < BD.BOSSES.length) { G.setBoss(G.bossIdx + 1); G.board(); BD.UI.hud(G); G.state = 'intro'; G.t = 1.2; BD.Audio.say(G.boss.say); BD.UI.toast('👑 FINAL BOSS: ' + G.boss.first.toUpperCase()); }
          else { G.won = true; G.finish(); }
        }
      }
      if (G.state === 'flight') {
        const p = G.pitch;
        p.t += dt;
        pPhase = p.t < 0.4 ? 'follow' : 'set'; pU = Math.min(1, p.t / 0.4);
        load = 0.4 + 0.6 * smooth(0.15, 0.7, p.t / p.T);
        if (pm) {
          const pl = G.plan;
          if (pl.swing && !G.swung && p.t >= p.T - LAG + pl.tn * d.W) { G.swung = true; G.swingT = 0; G.contactAt = p.t + LAG; G.resolved = false; G.aimAtSwing = new V3(p.tgt.x + pl.ex, p.tgt.y + pl.ey, ZC); }
        } else if (G.auto && !G.swung && p.t >= p.T - LAG + (G.autoErr || 0)) { G.setAim(p.tgt.x, p.tgt.y - 0.02); G.swing(); }
        if (G.swung && !G.resolved && p.t >= G.contactAt) G.resolve();
        if (G.state === 'flight' && p.t > p.T + 0.3) {
          ball.visible = false;
          if (!G.swung) {
            G.pitches++; BD.Audio.pop();
            if (pm) { if (p.inZone) G.pStrike('LOOKING'); else G.pBall(); }
            else if (p.inZone) { BD.UI.feedback(null, 'THAT WAS A STRIKE', ''); G.out('STRIKE!'); }
            else BD.UI.pop('BALL', 'GOOD EYE', 'ok');
          }
          G.state = 'after'; G.t = 0;
        }
      }
      if (G.state === 'wind' || G.state === 'flight' && G.pitch.t <= G.pitch.T + 0.3) {
        if (G.state === 'wind') pit.handWorld(0, tmp); else G.pitchPos(G.pitch.t, tmp);
        ball.visible = true; ball.position.copy(tmp); ball.rotation.x -= dt * (kind === 'beach' ? 6 : 30);
        lookAt = ball.position;
        if (G.state === 'flight') {
          if (G.pitch.fire) for (let n = 0; n < 4; n++) S.emit(tmp.x + rnd(-0.3, 0.3), tmp.y + rnd(-0.3, 0.3), tmp.z - rnd(0, 1.5), rnd(-2, 2), rnd(0, 5), -rnd(4, 12), 1, rnd(0.35, 0.8), 0.1, rnd(0.18, 0.4), -6);
          else S.emit(tmp.x, tmp.y, tmp.z, 0, 0, 0, 0.55, 0.6, 0.2, 0.12, 0);
        }
      }
      if (G.state === 'hit') {
        const r = G.res;
        G.hitT += dt;
        const f = Math.min(G.hitT, r.endT) / r.dt, i = Math.min(Math.floor(f), r.pts.length / 3 - 2), k = clamp(f - i, 0, 1), P = r.pts;
        ball.position.set(P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * k, P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * k, P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * k);
        ball.visible = G.hitT < r.endT + (r.target ? 0 : 0.4); ball.rotation.x += dt * (r.kind === 'beach' ? 9 : 40);
        if (G.hitT < r.endT && (r.kind === 'rocket' || (!pm && G.heat >= 4))) { // rocket exhaust / a ball of flame
          for (let n = 0; n < 6; n++) S.emit(ball.position.x + rnd(-0.5, 0.5), ball.position.y + rnd(-0.5, 0.5), ball.position.z + rnd(-0.5, 0.5), rnd(-3, 3), rnd(-2, 5), rnd(-3, 3), 1, rnd(0.4, 0.85), 0.1, rnd(0.35, 0.8), -5);
          for (let n = 0; n < 3; n++) S.emitBig(ball.position.x + rnd(-0.8, 0.8), ball.position.y + rnd(-0.8, 0.8), ball.position.z + rnd(-0.8, 0.8), rnd(-2, 2), rnd(-1, 4), rnd(-2, 2), 1, rnd(0.45, 0.8), 0.08, rnd(0.3, 0.6), -4);
          if (r.kind === 'rocket') S.emit(ball.position.x, ball.position.y, ball.position.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.7, 0.7, 0.75, 1.1, -2);
        }
        if (r.target && G.hitT >= r.target.t && !r.done.target && r.done.hr) { r.done.target = true; G.targetHit(r.target); }
        lookAt = ball.position;
        const fire = G.onFire() || (r.perfect && !pm);
        if (G.hitT < r.endT) for (let n = 0; n < (fire ? 3 : 1); n++) S.emit(ball.position.x + rnd(-0.3, 0.3), ball.position.y + rnd(-0.3, 0.3), ball.position.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), fire ? 0.27 : 0.8, fire ? 0.93 : 0.85, fire ? 0.73 : 0.45, fire ? 0.7 : 0.4, 0);
        if (r.hr && G.hitT >= r.fenceT && !r.done.hr) { r.done.hr = true; if (pm) G.pHomer(); else G.homer(); }
        if (!r.hr && G.hitT >= r.landT && !r.done.land) {
          r.done.land = true;
          for (let n = 0; n < 12; n++) S.emit(ball.position.x, 0.3, ball.position.z, rnd(-5, 5), rnd(2, 9), rnd(-5, 5), 0.6, 0.45, 0.3, 0.6, 14);
          if (pm) G.pInPlay(r);
          else {
            const deg = r.la * 180 / Math.PI;
            const label = r.foul ? 'FOUL BALL' : r.wall ? 'OFF THE WALL!' : deg < 9 ? 'GROUND BALL' : r.landR > 172 ? 'WARNING TRACK...' : deg > 46 ? 'POP UP' : 'FLY OUT';
            G.last = Math.round(r.landR); if (!r.foul) { BD.Audio.groan(); G.board(); }
            G.out(label);
          }
        }
        if (G.hitT > r.endT + (r.hr ? 2.3 : 1.0)) { if (r.hr && !G.bossBeaten) G.board(); if (G.partyDue) G.party(); else { G.state = 'after'; G.t = 0; } }
      } else if (G.state === 'after') {
        if (G.t > (G.auto ? 0.3 : 1.0)) {
          BD.UI.pop('', '');
          const u = G.pu;
          if (u.active && G.pitch) { u.left--; if (u.left <= 0) u.active = null; BD.UI.hud(G); }
          if (G.bossBeaten) G.bossDown();
          else if (G.outs >= G.maxOuts) G.finish();
          else if (pm) { if (G.nextUp) { G.nextUp = false; G.nextBatterUp(); G.board(); } G.pReady(); }
          else { G.state = 'set'; G.t = 0; G.swingT = -1; G.swung = false; BD.UI.hint(''); }
        }
      }
      if (G.swingT >= 0) G.swingT += dt;
      const bk = G.state === 'hit' && G.res ? G.res.kind : kind, beach = bk === 'beach';   // the beach ball stays a beach ball all the way out
      ball.material = beach ? beachMat : ballMat; ball.scale.setScalar(beach ? 3.4 : 1); ballShadow.scale.setScalar(beach ? 3.4 : 1);
      halo.visible = ball.visible && (G.state === 'hit' || G.state === 'flight');
      if (halo.visible) {
        const blaze = G.state === 'hit' && G.res && (G.res.kind === 'rocket' || (!pm && G.heat >= 4));
        halo.material.color.setHex(blaze ? 0xff8a2a : 0xffffff);
        halo.position.copy(ball.position); halo.scale.setScalar(blaze ? 0.085 : G.state === 'hit' ? 0.045 : G.pitch.fire ? 0.05 : 0.022);
        halo.material.color.setHex(G.state === 'flight' && G.pitch.fire ? 0xff7a1a : G.state === 'hit' && (G.onFire() || G.res.perfect) ? 0x66ffd0 : 0xffffff);
      }
      ballShadow.visible = ball.visible && !(BD.FX.quality >= 1 && Math.abs(ball.position.x) < 34 && ball.position.z > -62 && ball.position.z < 20); if (ball.visible) { const br = Math.hypot(ball.position.x, ball.position.z); ballShadow.position.set(ball.position.x, br > 208 ? -5 : 0.04, ball.position.z); }

      // players
      if (bat) {
        bat.updateBatter(dt, { swingT: G.swingT, load: load, aimX: G.swung ? G.aimAtSwing.x / bat.H : 0, aimY: G.swung ? G.aimAtSwing.y / bat.H : 2.56, look: lookAt });
        if (bat.bat) bat.bat.scale.setScalar(!pm && G.pu.active === 'mega' ? 1.75 : 1);
      }
      if (pit) pit.updatePitcher(dt, pPhase, pU);

      // helpers: zone, timing ring, aim circle, fire aura
      const playing = G.state === 'set' || G.state === 'wind' || G.state === 'flight' || G.state === 'pselect';
      zoneFrame.visible = playing;
      if (pm) {
        reticle.visible = G.state === 'pselect' || G.state === 'wind';
        if (reticle.visible) { reticle.position.copy(G.pTarget); reticle.userData.ring.scale.setScalar(0.3); }
        ring.visible = false;
      } else {
        const mag = G.pu.active === 'magnet';
        reticle.visible = (d.aim !== 'auto' && !mag) && playing && !G.swung;
        if (reticle.visible) { reticle.position.copy(G.aim); reticle.userData.ring.scale.setScalar(d.R * 0.55 * (G.pu.active === 'mega' ? 1.8 : 1)); }
        ring.visible = (d.ring || mag) && G.state === 'flight' && !G.swung && G.pitch.t < G.pitch.T;
        if (ring.visible) {
          const left = Math.max(0, G.pitch.T - LAG - G.pitch.t) / (G.pitch.T - LAG);
          ring.position.copy(G.pitch.tgt); ring.scale.setScalar(0.3 + left * 2.6);
          ring.material.color.setHex(left < 0.06 ? 0xffffff : mag ? 0xff5fb0 : 0x44eebb);
        }
      }
      const fa = G.onFire() ? 0.75 : 0;
      fireAura.material.opacity += (fa - fireAura.material.opacity) * Math.min(1, rdt * 3);
      if (bat) { fireAura.position.set(bat.root.position.x, 3.2, bat.root.position.z - 1.5); fireAura.rotation.z += rdt * 1.4; fireAura.visible = fireAura.material.opacity > 0.02; }

      G.updateCamera(rdt);
    },

    updateCamera: function (dt) {
      const pm = G.mode === 'pitch';
      let fov = G.baseFov, kPos = 5, kLook = 8;
      if (pm) { G.pitchCam(tmp); tmp2.set(0, 2.9, 0); fov = G.portrait ? 40 : 25; } else { G.batCam(tmp); tmp2.set(G.portrait ? G.side * 0.3 : 0, 3.2, -30); }
      if (G.state === 'intro') {
        const e = smooth(0, 1, G.t / 3.2), sx = 0, sy = 70, sz = pm ? 60 : -120, lx = 0, ly = 34, lz = pm ? -43 : -236;
        camPos.set(sx + (tmp.x - sx) * e, sy + (tmp.y - sy) * e, sz + (tmp.z - sz) * e);
        look.set(lx + (tmp2.x - lx) * e, ly + (tmp2.y - ly) * e, lz + (tmp2.z - lz) * e);
        camera.position.copy(camPos); camera.lookAt(look);
        camera.fov = fov + (1 - e) * 12; camera.updateProjectionMatrix();
        return;
      }
      if (G.state === 'hit' && G.res && !G.res.foul && G.hitT > 0.12) { // broadcast camera: stay home, track and zoom
        const b = ball.position, dist = Math.hypot(b.x, b.z);
        G.batCam(tmp); fov = G.baseFov;
        tmp.y = 8 + Math.min(12, dist * 0.04); tmp.z += 3; tmp.x += b.x * 0.04;
        tmp2.copy(b); if (G.res.done.hr) tmp2.y += 22;
        fov = G.baseFov * clamp(105 / (dist + 105) * 1.2, G.res.done.hr ? 0.85 : G.portrait ? 0.5 : 0.36, 1);
        kPos = 2.5; kLook = 9;
      } else if (G.state === 'over') {
        const a = G.t * 0.12;
        tmp.set(Math.sin(a) * 20, 13, 22 + Math.cos(a) * 5); tmp2.set(0, 22, -236); kPos = 1.2; kLook = 2; fov = G.baseFov;
      } else if (G.state === 'party') { // high behind home: watch them come in, then settle on the mob
        const b = G.batter.root.position, e = smooth(1.2, 4, G.t);
        tmp.set(b.x + Math.sin(G.t * 0.35) * 6, 15 - 3 * e, b.z + 21); tmp2.set(b.x, 2.5, b.z - 4 - 70 * (1 - e)); kPos = 2.2; kLook = 3.5; fov = G.portrait ? 62 : 46;
      } else if (G.state === 'bossdown') {
        const a = G.t * 0.5;
        tmp.set(Math.sin(a) * 9, 5, -43 + 13 + Math.cos(a) * 3); tmp2.set(0, 3.4, -43); kPos = 3; kLook = 5; fov = 34;
      }
      if (G.camCut) { G.camCut = false; camPos.copy(tmp); look.copy(tmp2); camera.fov = fov; } // hard cut between the pitcher's view and the broadcast view
      camPos.lerp(tmp, 1 - Math.exp(-dt * kPos)); look.lerp(tmp2, 1 - Math.exp(-dt * kLook));
      camera.position.copy(camPos);
      if (BD.shake > 0) { camera.position.x += rnd(-1, 1) * BD.shake * 0.5; camera.position.y += rnd(-1, 1) * BD.shake * 0.5; BD.shake = Math.max(0, BD.shake - dt * 1.6); }
      camera.lookAt(look);
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix();
      // background blur: pitching and boss close-ups get a soft crowd; while the ball is in the air everything stays sharp
      const f = BD.FX.dof, st = G.state;
      let am = 0, fo = 60, ra = 60;
      if (st === 'bossdown') { am = 0.9; fo = 22; ra = 40; }
      else if (st === 'hit' || st === 'after' || st === 'over' || st === 'intro') am = 0;
      else if (pm) { am = 0.7; fo = 66; ra = 34; }
      f.amount += (am - f.amount) * Math.min(1, dt * 4); f.focus = fo; f.range = ra;
    },

    finish: function () {
      G.state = 'over'; G.t = 0; BD.Audio.music(0);
      const p = G.player, pm = G.mode === 'pitch';
      const r = { mode: G.mode, score: Math.max(0, G.score), hr: G.hr, long: G.long, avg: G.hr ? Math.round(G.total / G.hr) : 0, streak: G.bestStreak, perfects: G.perfects, pitches: G.pitches,
        ks: G.ks, hitsA: G.hitsA, walks: G.walks, hrA: G.hrA, perfectRel: G.perfectRel, won: G.won, bossIdx: G.bossIdx, targets: G.targets };
      if (pm) {
        r.grade = G.ks >= 7 ? 'STRIKEOUT QUEEN' : G.ks >= 4 ? 'ACE' : G.ks >= 2 ? 'SOLID OUTING' : 'ROUGH NIGHT';
        BD.Store.addCareer(p.id, { ks: G.ks });
        r.isBest = BD.Store.record(p.id, 'pitch', { score: r.score, hr: G.ks, long: 0 }) && r.score > 0;
        S.setBoard({ top: 'FINAL', name: G.ks + ' STRIKEOUT' + (G.ks === 1 ? '' : 'S'), sub: '#' + p.num + ' ' + BD.playerName(p).toUpperCase(), hr: G.ks, hrLabel: 'STRIKEOUTS' });
        if (G.ks >= 4) { S.fireworks(6); S.cheer(5); BD.Audio.cheer(true); }
      } else {
        BD.Store.addCareer(p.id, { hr: G.hr, perfects: G.perfects, long: G.long });
        if (G.mode === 'boss') {
          r.grade = G.won ? 'BOSS SLAYER!' : G.bossIdx >= 1 ? 'COACH BEATEN. TEAGAN WINS' : 'COACH JOSH WINS';
          r.isBest = BD.Store.record(p.id, 'boss', r) && r.score > 0;
        } else {
          r.grade = G.hr >= 15 ? 'BELLES BOMBER!' : G.hr >= 10 ? 'DERBY CHAMP' : G.hr >= 6 ? 'POWER HITTER' : G.hr >= 3 ? 'SLUGGER' : 'WARMING UP';
          r.isBest = G.mode === 'derby' && BD.Store.record(p.id, G.diff.key, r) && r.score > 0;
        }
        S.setBoard({ top: 'FINAL', name: G.hr + ' HOME RUN' + (G.hr === 1 ? '' : 'S'), sub: '#' + p.num + ' ' + BD.playerName(p).toUpperCase(), hr: G.hr, last: G.last, long: G.long });
        if (G.hr >= 3 || G.won) { S.fireworks(6); S.cheer(5); BD.Audio.cheer(true); }
      }
      ball.visible = false;
      BD.onGameOver(r);
    }
  };

  // Batted-ball flight: gravity + air drag, fence, bleachers and bounces.
  function simulate(p0, v0, drag) {
    const K = drag === undefined ? DRAG : drag;
    const dt = 1 / 120, pts = [], R = { pts: pts, dt: dt, hr: false, foul: false, wall: false, fenceT: -1, landT: -1, landR: 0, endT: 0 };
    let x = p0.x, y = p0.y, z = p0.z, vx = v0.x, vy = v0.y, vz = v0.z, t = 0, cleared = false, landed = false, rolling = false, pr = Math.hypot(x, z);
    pts.push(x, y, z);
    for (let i = 0; i < 120 * 11; i++) {
      const v = Math.hypot(vx, vy, vz);
      vx -= K * v * vx * dt; vy -= (GRAV + K * v * vy) * dt; vz -= K * v * vz * dt;
      if (rolling) { vy = 0; const f = Math.exp(-dt * 1.7); vx *= f; vz *= f; }
      let nx = x + vx * dt, ny = y + vy * dt, nz = z + vz * dt;
      t += dt;
      const r = Math.hypot(nx, nz), fair = Math.abs(Math.atan2(nx, -nz)) <= Math.PI / 4 + 0.004;
      if (!cleared && pr < S.FENCE_R && r >= S.FENCE_R && fair) {
        if (ny > S.FENCE_H + 0.3 && !landed) { cleared = true; R.hr = true; R.fenceT = t; }
        else {
          const ux = nx / r, uz = nz / r, vr = vx * ux + vz * uz;
          vx = (vx - 1.5 * vr * ux) * 0.5; vz = (vz - 1.5 * vr * uz) * 0.5; vy *= 0.6;
          nx = ux * (S.FENCE_R - 0.5); nz = uz * (S.FENCE_R - 0.5);
          if (!landed) R.wall = true;
        }
      }
      const gy = cleared && r > 208 && r < 247 ? S.FENCE_H + (r - 208) * 0.5 : 0;
      if (ny <= gy + 0.2) {
        if (!landed) { landed = true; R.landT = t; R.landR = r; R.foul = !fair && !cleared; }
        if (cleared) { pts.push(nx, gy + 0.2, nz); R.endT = t; break; }
        ny = 0.2;
        if (vy < -6) { vy = -vy * 0.42; vx *= 0.72; vz *= 0.72; } else { vy = 0; rolling = true; }
      }
      x = nx; y = ny; z = nz; pr = Math.hypot(x, z);
      pts.push(x, y, z);
      if ((rolling && Math.hypot(vx, vz) < 2.5) || (landed && t > R.landT + 2.4)) { R.endT = t; break; }
    }
    if (!R.endT) R.endT = t;
    if (R.landT < 0) R.landT = R.endT;
    return R;
  }
  function carry(p0, v0, drag) { // how far the ball would have flown with nothing in the way
    const K = drag === undefined ? DRAG : drag, dt = 1 / 120;
    let x = p0.x, y = p0.y, z = p0.z, vx = v0.x, vy = v0.y, vz = v0.z;
    for (let i = 0; i < 120 * 12 && y > 0; i++) {
      const v = Math.hypot(vx, vy, vz);
      vx -= K * v * vx * dt; vy -= (GRAV + K * v * vy) * dt; vz -= K * v * vz * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
    }
    return Math.round(Math.hypot(x, z));
  }
  G.simulate = simulate;
})();
