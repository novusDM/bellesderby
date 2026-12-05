// Texas Belles Home Run Derby - game rules: pitching, swing timing + aim, ball flight, scoring, cameras.
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE, V3 = THREE.Vector3, S = BD.Stadium;
  const ZC = -0.6;                                   // z of the contact plane (just in front of the plate)
  const ZONE = { x: 0.85, y0: 1.55, y1: 3.55 };       // strike zone, feet
  const AIMBOX = { x: 1.8, y0: 0.9, y1: 4.3 };
  const GRAV = 32.17, DRAG = 0.0012, LAG = BD.SWING_CONTACT, WIND = 0.9;
  const rnd = function (a, b) { return a + Math.random() * (b - a); };
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const smooth = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  let scene, camera, ball, ballShadow, halo, zoneFrame, ring, reticle, fireAura;
  const tmp = new V3(), tmp2 = new V3(), look = new V3(0, 3.5, -30), camPos = new V3(0, 5.3, 12.5);
  const G = BD.Game = {
    state: 'idle', t: 0, timeScale: 1, slowT: 0, aspect: 1.78, baseFov: 40,
    player: null, diff: null, batter: null, pitcherAv: null, side: -1,
    outs: 0, hr: 0, score: 0, streak: 0, bestStreak: 0, long: 0, total: 0, pitches: 0, bells: 0, perfects: 0, last: 0,
    aim: new V3(0, 2.6, ZC), pitch: null, swung: false, swingT: -1, contactAt: 0, resolved: false, res: null, hitT: 0, auto: false,

    init: function (sc, cam) {
      scene = sc; camera = cam;
      ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshLambertMaterial({ color: 0xe6ff3a, emissive: 0x6f7d10 }));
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

    start: function (player, diffKey, uniform) {
      if (G.batter) G.batter.dispose();
      if (G.pitcherAv) G.pitcherAv.dispose();
      G.player = player; G.diff = BD.DIFFS[diffKey] || BD.DIFFS.rookie;
      G.batter = new BD.Avatar(player, { role: 'batter', uniform: uniform });
      G.side = G.batter.left ? 1 : -1;
      G.batter.root.position.set(G.side * 2.55 * G.batter.H, 0, 0.9 * G.batter.H); scene.add(G.batter.root); // short hitters crowd the plate, tall ones back off
      const arms = BD.ROSTER.filter(function (p) { return p.pitcher && p.id !== player.id; });
      G.pitcher = arms[(Math.random() * arms.length) | 0];
      G.pitcherAv = new BD.Avatar(G.pitcher, { role: 'pitcher' });
      G.pitcherAv.root.position.set(0, 0, -43); scene.add(G.pitcherAv.root);
      G.outs = G.hr = G.score = G.streak = G.bestStreak = G.long = G.total = G.pitches = G.bells = G.perfects = G.last = 0;
      G.aim.set(0, 2.6, ZC); G.pitch = null; G.swingT = -1; G.swung = false; G.res = null; G.timeScale = 1;
      G.state = 'intro'; G.t = 0;
      ball.visible = false; ballShadow.visible = false;
      G.board();
      BD.UI.hud(G); BD.UI.pop('', ''); BD.UI.pitchInfo('');
      BD.Audio.charge();
      setTimeout(function () { if (G.state === 'intro') BD.Audio.say('Now batting. Number ' + player.num + '. ' + BD.playerName(player).replace('.', '') + '!'); }, 900);
    },
    stop: function () {
      G.state = 'idle'; S.rainOff(); halo.visible = false; ball.visible = ballShadow.visible = ring.visible = reticle.visible = zoneFrame.visible = false; fireAura.material.opacity = 0;
      if (G.batter) { G.batter.dispose(); G.batter = null; }
      if (G.pitcherAv) { G.pitcherAv.dispose(); G.pitcherAv = null; }
    },
    board: function (flash, flash2) {
      const p = G.player;
      S.setBoard({ top: 'NOW BATTING', name: '#' + p.num + ' ' + BD.playerName(p).toUpperCase(), sub: p.pos + '   •   ' + G.diff.label, hr: G.hr, last: G.last, long: G.long, flash: flash, flash2: flash2 });
    },

    // ----- input -----
    setAim: function (x, y) { G.aim.x = clamp(x, -AIMBOX.x, AIMBOX.x); G.aim.y = clamp(y, AIMBOX.y0, AIMBOX.y1); },
    aimFromScreen: function (nx, ny) { // normalised device coords -> point on the contact plane
      tmp.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
      if (Math.abs(tmp.z) < 1e-4) return;
      const k = (ZC - camera.position.z) / tmp.z;
      if (k > 0) G.setAim(camera.position.x + tmp.x * k, camera.position.y + tmp.y * k);
    },
    swing: function () {
      if (G.state === 'hit' && G.hitT > 0.7) { G.hitT = Math.max(G.hitT, G.res.endT + 5); return; } // tap to skip the replay
      if (G.state !== 'flight' || G.swung) return;
      G.swung = true; G.swingT = 0; G.contactAt = G.pitch.t + LAG; G.resolved = false;
      BD.UI.hint('');
      G.aimAtSwing = G.diff.aim === 'auto' || G.auto ? G.pitch.tgt.clone() : G.aim.clone();
    },

    // ----- pitching -----
    choosePitch: function () {
      const d = G.diff, list = d.pitches;
      let tot = 0; list.forEach(function (p) { tot += p.w; });
      let r = Math.random() * tot, def = list[0];
      for (let i = 0; i < list.length; i++) { r -= list[i].w; if (r <= 0) { def = list[i]; break; } }
      const T = rnd(def.t0, def.t1), hand = G.pitcherAv.left ? -1 : 1;
      let x = rnd(-1, 1) * ZONE.x * 0.85 * d.spread, y = 2.55 + rnd(-1, 1) * 0.85 * d.spread;
      if (Math.random() < d.wild) { if (Math.random() < 0.5) x = (Math.random() < 0.5 ? -1 : 1) * rnd(1.15, 1.5); else y = Math.random() < 0.5 ? rnd(0.95, 1.3) : rnd(3.8, 4.15); }
      G.pitch = {
        name: def.name, T: T, t: 0, arc: def.arc, bx: def.bx * hand, by: def.by, tgt: new V3(x, y, ZC), rel: new V3(),
        inZone: Math.abs(x) <= ZONE.x + 0.1 && y >= ZONE.y0 - 0.1 && y <= ZONE.y1 + 0.1, mph: Math.round(36 / T * 0.6818 * 1.45)
      };
      G.swung = false; G.swingT = -1; G.resolved = false; G.res = null;
    },
    pitchPos: function (t, out) {
      const p = G.pitch, s = t / p.T, R = p.rel, T = p.tgt, ax = T.x - p.bx, ay = T.y - p.by;
      if (s <= 1) {
        const b = Math.pow(s, 2.3);
        return out.set(R.x + (ax - R.x) * s + p.bx * b, R.y + (ay - R.y) * s + p.by * b + p.arc * 4 * s * (1 - s), R.z + (ZC - R.z) * s);
      }
      const e = s - 1;
      return out.set(T.x + ((ax - R.x) + 2.3 * p.bx) * e, T.y + ((ay - R.y) + 2.3 * p.by - 4 * p.arc) * e, ZC + (ZC - R.z) * e);
    },

    // ----- contact -----
    resolve: function () {
      const p = G.pitch, d = G.diff, tau = G.contactAt - p.T, W = d.W, R = d.R;
      G.resolved = true;
      let ax = G.aimAtSwing.x, ay = G.aimAtSwing.y;
      if (d.aim === 'auto' || G.auto) { ax = p.tgt.x + rnd(-0.22, 0.22) * R; ay = p.tgt.y + rnd(-0.22, 0.22) * R; }
      else if (d.aim === 'assist') { ax += (p.tgt.x - ax) * 0.3; ay += (p.tgt.y - ay) * 0.3; }
      const dx = ax - p.tgt.x, dy = ay - p.tgt.y, dist = Math.hypot(dx, dy) / R, tn = tau / W;
      G.pitches++;
      if (Math.abs(tn) > 1 || dist > 1.3) {
        const why = tn < -1 ? 'TOO EARLY' : tn > 1 ? 'TOO LATE' : dy < 0 ? 'SWUNG UNDER IT' : 'SWUNG OVER IT';
        BD.Audio.whiff(); BD.UI.feedback(clamp(tn, -1.4, 1.4), why, '');
        G.out('SWING AND A MISS');
        return;
      }
      if (dist > 1) { BD.Audio.crack(0.1); BD.UI.feedback(tn, 'JUST A PIECE', ''); G.pitch.t = 99; ball.visible = false; G.out('FOUL TIP'); return; }
      const q = (1 - 0.8 * Math.pow(Math.abs(tn), 1.4)) * (1 - 0.6 * Math.pow(dist, 1.5));
      const perfect = Math.abs(tn) < 0.25 && dist < 0.4;
      let ev = 62 + 62 * q + (perfect ? 4 : 0), drag = DRAG;
      let la = clamp(27 - (dy / R) * 24 + rnd(-3, 3), -8, 68) * Math.PI / 180;
      let ph = (-G.side * tn * 52 + rnd(-4, 4)) * Math.PI / 180;
      // Trinity's pickle power: pull one with good contact and sometimes it just keeps going. 850 feet.
      const pickle = G.player.pickle850 && tn < -0.1 && tn > -0.85 && dist < 0.75 && Math.random() < (G.picklePct === undefined ? 0.4 : G.picklePct);
      if (pickle) { ev = 172; la = 34 * Math.PI / 180; ph = G.side * rnd(20, 33) * Math.PI / 180; drag = 0; }
      G.pitchPos(G.contactAt, tmp);
      const v0 = new V3(Math.sin(ph) * Math.cos(la) * ev, Math.sin(la) * ev, -Math.cos(ph) * Math.cos(la) * ev);
      const res = G.res = simulate(tmp, v0, drag);
      res.q = q; res.perfect = perfect; res.ev = ev; res.la = la; res.tn = tn; res.done = {}; res.pickle = pickle;
      res.carry = pickle ? 850 : res.hr ? carry(tmp, v0) : Math.round(res.landR);
      if (G.player.batType === 'racket') BD.Audio.tone(320, 0.14, 'triangle', 0.5, 160);
      G.state = 'hit'; G.hitT = 0;
      BD.Audio.crack(q);
      if (perfect) { G.perfects++; G.timeScale = 0.22; G.slowT = 0.3; BD.shake = 0.5; }
      else BD.shake = 0.15 + q * 0.2;
      for (let i = 0; i < 14 + q * 20; i++) S.emit(tmp.x, tmp.y, tmp.z, rnd(-9, 9), rnd(-4, 12), rnd(-9, 9), 1, 1, 0.8, rnd(0.2, 0.5), 20);
      BD.UI.feedback(tn, perfect ? 'PERFECT!' : Math.abs(tn) < 0.3 ? 'GREAT TIMING' : tn < 0 ? 'A LITTLE EARLY' : 'A LITTLE LATE', Math.round(ev * 0.6818) + ' MPH  •  ' + Math.round(la * 180 / Math.PI) + '°');
    },
    out: function (label) {
      G.outs++; G.streak = 0;
      BD.UI.pop(label, 'OUT ' + G.outs + ' OF ' + BD.OUTS, 'bad');
      BD.UI.hud(G);
    },
    homer: function () {
      const r = G.res, dist = r.carry;
      G.hr++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
      const mult = G.streak >= 6 ? 3 : G.streak >= 3 ? 2 : 1;
      const pts = Math.round((dist + (r.perfect ? 50 : 0)) * mult * G.diff.mult);
      G.score += pts; G.last = dist; G.total += dist;
      const record = dist > G.long; if (record) G.long = dist;
      const calls = ['HOME RUN!', 'SEE YA!', 'BELLES BOMB!', 'GONE!', 'OUTTA HERE!', 'TEXAS-SIZED!'];
      BD.UI.pop(r.pickle ? 'PICKLE BOMB!' : dist >= 300 ? 'MOONSHOT!' : calls[(Math.random() * calls.length) | 0], dist + ' FT   +' + pts + (mult > 1 ? '   x' + mult + ' FIRE' : ''), 'hr');
      BD.UI.hud(G); G.board('HOME RUN!', dist + ' FEET');
      BD.Audio.cheer(true); BD.Audio.fanfare(); S.cheer(4.5); S.fireworks(dist >= 260 ? 7 : 4, ball.position.x);
      if (r.pickle) { S.rain('pickle', true); setTimeout(function () { BD.UI.toast('\uD83E\uDD52 IT\'S RAINING PICKLES!'); }, 700); }
      if (G.hr % 3 === 0 && G.player.every3 === 'chomp') { S.rain('chomp', true); setTimeout(function () { BD.UI.toast('\uD83D\uDFE1 CHOMP CHOMP CHOMP!'); }, 700); }
      if (G.hr % 3 === 0 && G.player.every3 === 'beat') { BD.Audio.boomBap(); setTimeout(function () { BD.UI.toast('\uD83C\uDFA7 ' + G.player.first.toUpperCase() + ' DROPS THE BEAT!'); }, 700); }
      if (G.streak === 3) setTimeout(function () { BD.UI.toast('🔥 BELLES ARE ON FIRE! DOUBLE POINTS'); }, 900);
      if (G.streak === 6) setTimeout(function () { BD.UI.toast('🔥🔥 UNSTOPPABLE! TRIPLE POINTS'); }, 900);
    },

    // ----- frame update -----
    update: function (rdt) {
      if (G.state === 'idle') return;
      if (G.slowT > 0) { G.slowT -= rdt; if (G.slowT <= 0) G.timeScale = 1; }
      const dt = rdt * G.timeScale, d = G.diff, bat = G.batter, pit = G.pitcherAv;
      G.t += dt;
      let load = 0, lookAt = null, pPhase = 'set', pU = 0;
      const showAim = d.aim !== 'auto' && (G.state === 'set' || G.state === 'wind' || G.state === 'flight');

      if (G.state === 'intro') {
        if (G.t > 3.3) { G.state = 'set'; G.t = -0.5; BD.UI.hint(d.aim === 'auto' ? 'TAP when the ring closes on the ball' : 'Move to AIM the circle, TAP to swing'); }
      } else if (G.state === 'set') {
        if (G.auto && G.t > 0.2 || G.t > 0.85) { G.choosePitch(); G.state = 'wind'; G.t = 0; S.rainOff(); }
      } else if (G.state === 'wind') {
        pPhase = 'wind'; pU = Math.min(1, G.t / WIND);
        load = smooth(0.6, 1, pU) * 0.4;
        if (pU >= 1) {
          pit.updatePitcher(0, 'wind', 1);
          pit.handWorld(0, G.pitch.rel); G.pitch.rel.y = Math.max(1.6, G.pitch.rel.y);
          G.state = 'flight'; G.pitch.t = 0;
          BD.UI.pitchInfo(d.aim === 'manual' ? '' : G.pitch.name + '  •  ' + G.pitch.mph + ' MPH');
        }
      }
      if (G.state === 'flight') {
        const p = G.pitch;
        p.t += dt;
        pPhase = p.t < 0.4 ? 'follow' : 'set'; pU = Math.min(1, p.t / 0.4);
        load = 0.4 + 0.6 * smooth(0.15, 0.7, p.t / p.T);
        if (G.auto && !G.swung && p.t >= p.T - LAG + (G.autoErr || 0)) { G.setAim(p.tgt.x, p.tgt.y - 0.02); G.swing(); }
        if (G.swung && !G.resolved && p.t >= G.contactAt) G.resolve();
        if (G.state === 'flight' && p.t > p.T + 0.3) {
          ball.visible = false;
          if (!G.swung) {
            G.pitches++; BD.Audio.pop();
            if (p.inZone) { BD.UI.feedback(null, 'THAT WAS A STRIKE', ''); G.out('STRIKE!'); }
            else BD.UI.pop('BALL', 'GOOD EYE', 'ok');
          }
          G.state = 'after'; G.t = 0;
        }
      }
      if (G.state === 'wind' || G.state === 'flight' && G.pitch.t <= G.pitch.T + 0.3) {
        if (G.state === 'wind') pit.handWorld(0, tmp); else G.pitchPos(G.pitch.t, tmp);
        ball.visible = true; ball.position.copy(tmp); ball.rotation.x -= dt * 30;
        lookAt = ball.position;
        if (G.state === 'flight') S.emit(tmp.x, tmp.y, tmp.z, 0, 0, 0, 0.55, 0.6, 0.2, 0.12, 0);
      }
      if (G.state === 'hit') {
        const r = G.res;
        G.hitT += dt;
        const f = Math.min(G.hitT, r.endT) / r.dt, i = Math.min(Math.floor(f), r.pts.length / 3 - 2), k = clamp(f - i, 0, 1), P = r.pts;
        ball.position.set(P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * k, P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * k, P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * k);
        ball.visible = G.hitT < r.endT + 0.4; ball.rotation.x += dt * 40;
        lookAt = ball.position;
        const fire = G.streak >= 3 || r.perfect;
        if (G.hitT < r.endT) for (let n = 0; n < (fire ? 3 : 1); n++) S.emit(ball.position.x + rnd(-0.3, 0.3), ball.position.y + rnd(-0.3, 0.3), ball.position.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), fire ? 0.27 : 0.8, fire ? 0.93 : 0.85, fire ? 0.73 : 0.45, fire ? 0.7 : 0.4, 0);
        if (r.bellT >= 0 && G.hitT >= r.bellT && !r.done.bell) {
          r.done.bell = true; G.bells++; const b = Math.round(500 * G.diff.mult); G.score += b;
          S.ringBell(); BD.Audio.bell(); S.burst(S.BELL.x, S.BELL.y, S.BELL.z, 160, 60, [1, 0.85, 0.3]); BD.UI.toast('🔔 RING THE BELL!  +' + b); BD.UI.hud(G);
        }
        if (r.hr && G.hitT >= r.fenceT && !r.done.hr) { r.done.hr = true; G.homer(); }
        if (!r.hr && G.hitT >= r.landT && !r.done.land) {
          r.done.land = true;
          const deg = r.la * 180 / Math.PI;
          const label = r.foul ? 'FOUL BALL' : r.wall ? 'OFF THE WALL!' : deg < 9 ? 'GROUND BALL' : r.landR > 172 ? 'WARNING TRACK...' : deg > 46 ? 'POP UP' : 'FLY OUT';
          G.last = Math.round(r.landR); if (!r.foul) { BD.Audio.groan(); G.board(); }
          for (let n = 0; n < 12; n++) S.emit(ball.position.x, 0.3, ball.position.z, rnd(-5, 5), rnd(2, 9), rnd(-5, 5), 0.6, 0.45, 0.3, 0.6, 14);
          G.out(label);
        }
        if (G.hitT > r.endT + (r.hr ? 2.3 : 1.0)) { G.state = 'after'; G.t = 0; if (r.hr) G.board(); }
      } else if (G.state === 'after') {
        if (G.t > (G.auto ? 0.3 : 1.0)) {
          BD.UI.pop('', '');
          if (G.outs >= BD.OUTS) { G.finish(); }
          else { G.state = 'set'; G.t = 0; G.swingT = -1; G.swung = false; BD.UI.hint(''); }
        }
      }
      if (G.swingT >= 0) G.swingT += dt;
      halo.visible = ball.visible && (G.state === 'hit' || G.state === 'flight');
      if (halo.visible) { halo.position.copy(ball.position); halo.scale.setScalar(G.state === 'hit' ? 0.045 : 0.022); halo.material.color.setHex(G.state === 'hit' && (G.streak >= 3 || G.res.perfect) ? 0x66ffd0 : 0xffffff); }
      ballShadow.visible = ball.visible; if (ball.visible) { const br = Math.hypot(ball.position.x, ball.position.z); ballShadow.position.set(ball.position.x, br > 208 ? -5 : 0.04, ball.position.z); }

      // players
      if (bat) bat.updateBatter(dt, { swingT: G.swingT, load: load, aimX: G.swung ? G.aimAtSwing.x / bat.H : 0, aimY: G.swung ? G.aimAtSwing.y / bat.H : 2.56, look: lookAt });
      if (pit && !(G.state === 'flight' && G.pitch.t === 0)) pit.updatePitcher(dt, pPhase, pU);

      // helpers: zone, timing ring, aim circle, fire aura
      const playing = G.state === 'set' || G.state === 'wind' || G.state === 'flight';
      zoneFrame.visible = playing;
      reticle.visible = showAim && !G.swung;
      if (reticle.visible) { reticle.position.copy(G.aim); reticle.userData.ring.scale.setScalar(d.R * 0.55); }
      ring.visible = d.ring && G.state === 'flight' && !G.swung && G.pitch.t < G.pitch.T;
      if (ring.visible) {
        const left = Math.max(0, G.pitch.T - LAG - G.pitch.t) / (G.pitch.T - LAG);
        ring.position.copy(G.pitch.tgt); ring.scale.setScalar(0.3 + left * 2.6);
        ring.material.color.setHex(left < 0.06 ? 0xffffff : 0x44eebb);
      }
      const fa = G.streak >= 3 ? 0.75 : 0;
      fireAura.material.opacity += (fa - fireAura.material.opacity) * Math.min(1, rdt * 3);
      if (bat) { fireAura.position.set(bat.root.position.x, 3.2, bat.root.position.z - 1.5); fireAura.rotation.z += rdt * 1.4; fireAura.visible = fireAura.material.opacity > 0.02; }

      G.updateCamera(rdt);
    },

    updateCamera: function (dt) {
      let fov = G.baseFov, kPos = 5, kLook = 8;
      G.batCam(tmp); tmp2.set(G.portrait ? G.side * 0.3 : 0, 3.2, -30);
      if (G.state === 'intro') {
        const e = smooth(0, 1, G.t / 3.2);
        camPos.set(tmp.x * e, 70 + (tmp.y - 70) * e, -120 + (tmp.z + 120) * e);
        look.set(tmp2.x * e, 34 + (tmp2.y - 34) * e, -236 + (tmp2.z + 236) * e);
        camera.position.copy(camPos); camera.lookAt(look);
        camera.fov = fov + (1 - e) * 12; camera.updateProjectionMatrix();
        return;
      }
      if (G.state === 'hit' && G.res && !G.res.foul && G.hitT > 0.12) { // broadcast camera: stay home, track and zoom
        const b = ball.position, dist = Math.hypot(b.x, b.z);
        tmp.y = 8 + Math.min(12, dist * 0.04); tmp.z += 3; tmp.x += b.x * 0.04;
        tmp2.copy(b); if (G.res.done.hr) tmp2.y += 22;
        fov = G.baseFov * clamp(105 / (dist + 105) * 1.2, G.res.done.hr ? 0.85 : G.portrait ? 0.5 : 0.36, 1);
        kPos = 2.5; kLook = 9;
      } else if (G.state === 'over') {
        const a = G.t * 0.12;
        tmp.set(Math.sin(a) * 26, 14, 30 + Math.cos(a) * 6); tmp2.set(0, 22, -236); kPos = 1.2; kLook = 2;
      }
      camPos.lerp(tmp, 1 - Math.exp(-dt * kPos)); look.lerp(tmp2, 1 - Math.exp(-dt * kLook));
      camera.position.copy(camPos);
      if (BD.shake > 0) { camera.position.x += rnd(-1, 1) * BD.shake * 0.5; camera.position.y += rnd(-1, 1) * BD.shake * 0.5; BD.shake = Math.max(0, BD.shake - dt * 1.6); }
      camera.lookAt(look);
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix();
    },

    finish: function () {
      G.state = 'over'; G.t = 0;
      const r = { score: G.score, hr: G.hr, long: G.long, avg: G.hr ? Math.round(G.total / G.hr) : 0, streak: G.bestStreak, bells: G.bells, perfects: G.perfects, pitches: G.pitches };
      r.isBest = BD.Store.record(G.player.id, G.diff.key, r) && G.score > 0;
      r.grade = G.hr >= 15 ? 'BELLES BOMBER!' : G.hr >= 10 ? 'DERBY CHAMP' : G.hr >= 6 ? 'POWER HITTER' : G.hr >= 3 ? 'SLUGGER' : 'WARMING UP';
      S.setBoard({ top: 'FINAL', name: G.hr + ' HOME RUN' + (G.hr === 1 ? '' : 'S'), sub: '#' + G.player.num + ' ' + BD.playerName(G.player).toUpperCase(), hr: G.hr, last: G.last, long: G.long });
      if (G.hr >= 3) { S.fireworks(6); S.cheer(5); BD.Audio.cheer(true); }
      ball.visible = false;
      BD.onGameOver(r);
    }
  };

  // Batted-ball flight: gravity + air drag, fence, bleachers, bounces, and the bell.
  function simulate(p0, v0, drag) {
    const K = drag === undefined ? DRAG : drag;
    const dt = 1 / 120, pts = [], R = { pts: pts, dt: dt, hr: false, foul: false, wall: false, bellT: -1, fenceT: -1, landT: -1, landR: 0, endT: 0 };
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
      if (R.bellT < 0) {
        const bx = nx - S.BELL.x, by = ny - S.BELL.y, bz = nz - S.BELL.z, bd = Math.hypot(bx, by, bz);
        if (bd < S.BELL_R) { R.bellT = t; const vn = (vx * bx + vy * by + vz * bz) / bd; vx = (vx - 1.6 * vn * bx / bd) * 0.5; vy = (vy - 1.6 * vn * by / bd) * 0.5; vz = (vz - 1.6 * vn * bz / bd) * 0.5; }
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
  function carry(p0, v0) { // how far the ball would have flown with nothing in the way
    const dt = 1 / 120;
    let x = p0.x, y = p0.y, z = p0.z, vx = v0.x, vy = v0.y, vz = v0.z;
    for (let i = 0; i < 120 * 12 && y > 0; i++) {
      const v = Math.hypot(vx, vy, vz);
      vx -= DRAG * v * vx * dt; vy -= (GRAV + DRAG * v * vy) * dt; vz -= DRAG * v * vz * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
    }
    return Math.round(Math.hypot(x, z));
  }
  G.simulate = simulate;
})();
