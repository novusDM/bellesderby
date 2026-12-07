// Texas Belles Home Run Derby - sound. Everything is synthesised with WebAudio; the PA voice uses the browser's speech.
(function () {
  'use strict';
  const BD = window.BD;
  let ctx = null, master = null, nbuf = null, crowdGain = null, dest = null, musicGain = null;   // dest: where tone()/noise() go when not straight to master (the music bus)
  const A = BD.Audio = {
    muted: !!(BD.Store.data.opts && BD.Store.data.opts.muted),
    ensure: function () {
      if (!ctx) {
        try {
          const C = window.AudioContext || window.webkitAudioContext;
          if (!C) return false;
          ctx = new C();
          master = ctx.createGain(); master.gain.value = A.muted ? 0 : 0.6; master.connect(ctx.destination);
          nbuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
          const d = nbuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          // constant crowd murmur
          const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
          s.buffer = nbuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5;
          crowdGain = ctx.createGain(); crowdGain.gain.value = 0.035;
          s.connect(f); f.connect(crowdGain); crowdGain.connect(master); s.start();
        } catch (e) { ctx = null; return false; }
      }
      if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(function () { }); }
      return ctx.state === 'running';
    },
    setMuted: function (m) {
      A.muted = m; BD.Store.data.opts.muted = m; BD.Store.save();
      if (master) master.gain.value = m ? 0 : 0.6;
      if (m && window.speechSynthesis) window.speechSynthesis.cancel();
    },
    tone: function (f, dur, type, vol, f2, delay) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
    },
    noise: function (dur, vol, type, f1, f2, delay, attack) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = nbuf; s.loop = true; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f1, t);
      if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      s.connect(fl); fl.connect(g); g.connect(dest || master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    },
    crack: function (q, big) { // bat on ball; q 0..1 = how well it was hit; big = the thunder-bat version (25+ homers)
      A.noise(0.07, 0.5 + q * 0.5, 'highpass', 1800, 900);
      A.tone(900 + q * 500, 0.06, 'square', 0.25 + q * 0.2, 300);
      A.tone(190, 0.12, 'triangle', 0.4 + q * 0.4, 70);
      if (!big) return;
      A.duck(0.5);                                                       // pull the music back for a beat so the hit owns the moment
      A.noise(0.12, 1.2, 'highpass', 2400, 700);                         // a sharper, longer crack
      A.tone(1500 + q * 600, 0.09, 'square', 0.5, 260);
      A.tone(120, 0.45, 'sine', 1.3, 38);                                // the thump you feel
      A.noise(0.7, 0.5, 'lowpass', 900, 90, 0.02);                       // rumble tail
      [0.13, 0.27, 0.42].forEach(function (d, i) { A.noise(0.06, 0.34 / (i + 1), 'highpass', 2000, 900, d); A.tone(170, 0.1, 'triangle', 0.3 / (i + 1), 70, d); });   // echo off the stands
    },
    thunder: function () { A.noise(1.6, 0.3, 'lowpass', 260, 50, 0, 0.08); A.noise(0.25, 0.22, 'highpass', 2600, 800); },
    ding: function () { [1318, 1760, 2637].forEach(function (f, i) { A.tone(f, 0.5, 'sine', 0.3, null, i * 0.07); A.tone(f * 2, 0.25, 'triangle', 0.1, null, i * 0.07); }); },
    whoosh: function () { A.noise(0.9, 0.7, 'bandpass', 300, 4200, 0, 0.12); A.tone(110, 0.8, 'sawtooth', 0.3, 520); },
    boing: function () { A.tone(210, 0.32, 'sine', 0.8, 520); A.tone(105, 0.3, 'triangle', 0.5, 260); A.noise(0.05, 0.3, 'lowpass', 700); },
    whiff: function () { A.noise(0.22, 0.3, 'bandpass', 500, 2400, 0, 0.05); },
    pop: function () { A.tone(150, 0.1, 'triangle', 0.5, 60); A.noise(0.05, 0.3, 'lowpass', 900); },
    click: function () { A.tone(660, 0.05, 'square', 0.12); },
    select: function () { A.tone(520, 0.07, 'triangle', 0.25); A.tone(780, 0.1, 'triangle', 0.25, null, 0.06); },
    cheer: function (big) {
      A.noise(big ? 3.4 : 1.6, big ? 0.55 : 0.28, 'bandpass', 600, 1500, 0, 0.5);
      A.noise(big ? 3 : 1.4, big ? 0.3 : 0.15, 'highpass', 2500, 3500, 0.1, 0.6);
      if (crowdGain) { const t = ctx.currentTime; crowdGain.gain.cancelScheduledValues(t); crowdGain.gain.setValueAtTime(0.09, t); crowdGain.gain.linearRampToValueAtTime(0.035, t + 4); }
    },
    groan: function () { A.noise(1.1, 0.16, 'bandpass', 420, 260, 0, 0.25); },
    boom: function (delay) { A.noise(0.5, 0.35, 'lowpass', 500, 80, delay); A.noise(0.9, 0.12, 'highpass', 3000, 6000, (delay || 0) + 0.05, 0.02); },
    charge: function () { // "da da da DA da DAAA" on a stadium organ
      const n = [392, 523, 659, 784, 659, 784], d = [0.13, 0.13, 0.13, 0.26, 0.13, 0.5];
      let t = 0;
      n.forEach(function (f, i) { A.tone(f, d[i] * 1.1, 'square', 0.1, null, t); A.tone(f * 2, d[i] * 1.1, 'triangle', 0.08, null, t); t += d[i] + 0.02; });
    },
    // Original boom-bap loop (4 bars, about 10 seconds): kick, snare, swung hats, bass line, horn stabs, scratches.
    beatUntil: 0,
    boomBap: function () {
      if (!ctx || ctx.state !== 'running') { if (!A.beatOn()) A.beatEnd = performance.now() + 10400; return; }
      if (A.beatUntil > ctx.currentTime) return;
      if (A.musicLevel > 0) { A.beatEnd = performance.now() + 10400; A.noise(0.12, 0.3, 'bandpass', 900, 3400, 0, 0.03); A.noise(0.12, 0.3, 'bandpass', 3400, 800, 0.16, 0.03); return; } // the derby music is already playing: just scratch in
      const s = 60 / 92 / 4, bars = 4;
      A.beatUntil = ctx.currentTime + bars * 16 * s; A.beatEnd = performance.now() + bars * 16 * s * 1000;
      const kick = [0, 3, 6, 10], snare = [4, 12], bass = [[0, 55], [3, 55], [6, 65.41], [8, 49], [11, 49], [14, 61.74]];
      for (let b = 0; b < bars; b++) {
        const t0 = b * 16 * s;
        kick.forEach(function (k) { A.tone(135, 0.3, 'sine', 0.9, 40, t0 + k * s); A.noise(0.03, 0.25, 'lowpass', 900, null, t0 + k * s); });
        snare.forEach(function (k) { A.noise(0.17, 0.5, 'bandpass', 1900, 1300, t0 + k * s); A.tone(190, 0.09, 'triangle', 0.3, 140, t0 + k * s); });
        for (let h = 0; h < 16; h += 2) A.noise(0.045, h % 4 === 2 ? 0.17 : 0.1, 'highpass', 7500, null, t0 + (h + (h % 4 === 2 ? 0.35 : 0)) * s);
        bass.forEach(function (n) { A.tone(n[1], s * 2.3, 'triangle', 0.55, null, t0 + n[0] * s); A.tone(n[1] * 2, s * 1.6, 'sawtooth', 0.07, null, t0 + n[0] * s); });
        if (b % 2 === 0) [7, 15].forEach(function (k) { [220, 261.63, 329.63].forEach(function (f) { A.tone(f, 0.13, 'square', 0.06, null, t0 + k * s); }); });
        else { A.noise(0.12, 0.3, 'bandpass', 900, 3400, t0 + 13 * s, 0.03); A.noise(0.12, 0.3, 'bandpass', 3400, 800, t0 + 14.2 * s, 0.03); A.noise(0.1, 0.25, 'bandpass', 1000, 3000, t0 + 15.2 * s, 0.03); }
      }
    },
    // ----- derby music: three original tracks that take over as the homers pile up (10, 20 and 40) -----
    // Each is built a bar at a time, just ahead of the clock, so it can stop or change at any bar line.
    musicLevel: 0, musicNext: 0, musicBar: 0,
    music: function (level) {
      if (level === A.musicLevel) return;
      A.musicLevel = level; A.musicBar = 0;
      if (musicGain) { const old = musicGain, t = ctx.currentTime; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, 0.12); setTimeout(function () { try { old.disconnect(); } catch (e) { } }, 1500); musicGain = null; }
      if (level > 0 && ctx && ctx.state === 'running') { musicGain = ctx.createGain(); musicGain.gain.value = [0, 0.5, 0.55, 0.6][level]; musicGain.connect(master); A.musicNext = ctx.currentTime + 0.12; }
    },
    duck: function (sec) { if (!musicGain) return; const t = ctx.currentTime, v = [0, 0.5, 0.55, 0.6][A.musicLevel]; musicGain.gain.cancelScheduledValues(t); musicGain.gain.setValueAtTime(v * 0.25, t); musicGain.gain.linearRampToValueAtTime(v, t + sec); },
    musicTick: function () { // call often while the game runs; when the game pauses, the music stops at the end of the bar
      if (!A.musicLevel || !ctx || ctx.state !== 'running') return;
      if (!musicGain) { const l = A.musicLevel; A.musicLevel = 0; A.music(l); if (!musicGain) return; }
      if (A.musicNext < ctx.currentTime) A.musicNext = ctx.currentTime + 0.05;
      while (A.musicNext < ctx.currentTime + 0.35) {
        dest = musicGain;
        const t0 = A.musicNext - ctx.currentTime;
        A.musicNext += A.bar(A.musicLevel, A.musicBar++, t0);
        dest = null;
      }
    },
    bar: function (lv, n, t0) { // schedules one bar starting t0 seconds from now; returns its length
      const b = n % 4, T = A.tone, N = A.noise;
      const kick = function (k, s, v) { T(140, 0.28, 'sine', v || 0.9, 42, t0 + k * s); N(0.025, 0.22, 'lowpass', 1000, null, t0 + k * s); };
      const snare = function (k, s, v) { N(0.16, v || 0.5, 'bandpass', 2000, 1300, t0 + k * s); T(200, 0.08, 'triangle', 0.28, 140, t0 + k * s); };
      const hat = function (k, s, v, open) { N(open ? 0.16 : 0.04, v, 'highpass', 7800, null, t0 + k * s); };
      if (lv === 1) { // ballpark funk, 104 bpm
        const s = 60 / 104 / 4, chords = [[220, 261.63, 329.63], [220, 261.63, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63]][b];
        [0, 6, 8, 11].forEach(function (k) { kick(k, s); }); [4, 12].forEach(function (k) { snare(k, s); });
        for (let h = 0; h < 16; h += 2) hat(h + (h % 4 === 2 ? 0.3 : 0), s, h % 4 === 2 ? 0.16 : 0.09, h === 14);
        (b % 2 ? [[0, 55], [3, 55], [6, 73.42], [8, 82.41], [11, 65.41], [14, 49]] : [[0, 55], [3, 55], [6, 65.41], [8, 73.42], [10, 82.41], [14, 49]]).forEach(function (q) { T(q[1] * 2, s * 2.2, 'triangle', 0.5, null, t0 + q[0] * s); T(q[1] * 4, s * 1.4, 'sawtooth', 0.05, null, t0 + q[0] * s); });
        [2, 10].forEach(function (k) { chords.forEach(function (f) { T(f, 0.16, 'square', 0.05, null, t0 + k * s); T(f * 2, 0.16, 'triangle', 0.04, null, t0 + k * s); }); });
        if (b >= 2) [[0, 659.25], [2, 783.99], [4, 880], [6, 783.99], [8, 659.25], [10, 587.33], [12, 659.25]].forEach(function (q) { T(q[1], s * 1.7, 'triangle', 0.13, null, t0 + q[0] * s); });
        return 16 * s;
      }
      if (lv === 2) { // stadium trance, 128 bpm: four on the floor, off-beat bass, running arpeggio
        const s = 60 / 128 / 4, root = [110, 87.31, 130.81, 98][b], ch = [[440, 523.25, 659.25, 880], [349.23, 440, 523.25, 698.46], [523.25, 659.25, 783.99, 1046.5], [392, 493.88, 587.33, 783.99]][b];
        [0, 4, 8, 12].forEach(function (k) { kick(k, s, 1); }); [4, 12].forEach(function (k) { snare(k, s, 0.4); });
        for (let h = 0; h < 16; h++) hat(h, s, h % 4 === 2 ? 0.2 : 0.06, h % 4 === 2);
        [2, 6, 10, 14].forEach(function (k) { T(root, s * 1.8, 'sawtooth', 0.16, null, t0 + k * s); T(root, s * 1.8, 'triangle', 0.45, null, t0 + k * s); });
        [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 1, 3].forEach(function (i, k) { T(ch[i], s * 0.9, 'square', 0.055, null, t0 + k * s); });
        ch.slice(0, 3).forEach(function (f) { T(f / 2, 16 * s, 'triangle', 0.07, null, t0); });
        if (b === 3) { for (let k = 12; k < 16; k += 0.5) snare(k, s, 0.12 + (k - 12) * 0.08); N(16 * s, 0.14, 'bandpass', 500, 6000, t0, 14 * s); }
        if (b === 0) N(1.2, 0.2, 'highpass', 5000, 9000, t0, 0.01);
        return 16 * s;
      }
      // overdrive, 164 bpm: two-step drums, growling bass, screaming lead, sirens
      const s = 60 / 164 / 4, root = [55, 55, 43.65, 49][b], scale = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      [0, 10].concat(b % 2 ? [3, 13] : [7]).forEach(function (k) { kick(k, s, 1.1); }); [4, 12].forEach(function (k) { snare(k, s, 0.65); });
      for (let h = 0; h < 16; h++) hat(h, s, h % 2 ? 0.07 : 0.14, h === 6 || h === 14);
      [[0, 6], [6, 4], [10, 6]].forEach(function (q) { [1, 1.012, 2].forEach(function (d, i) { T(root * 2 * d, q[1] * s, 'sawtooth', i === 2 ? 0.08 : 0.26, null, t0 + q[0] * s); }); T(root * 2, q[1] * s, 'triangle', 0.5, null, t0 + q[0] * s); });
      const riff = [[0, 5, 4, 5, 7, 5, 4, 2, 0, 5, 4, 5, 7, 5, 4, 7], [0, 2, 4, 2, 0, 2, 4, 5, 7, 5, 4, 5, 7, 6, 5, 4], [5, 5, 3, 5, 5, 3, 5, 6, 5, 5, 3, 5, 5, 3, 1, 0], [4, 4, 6, 4, 4, 6, 7, 6, 4, 4, 6, 4, 7, 6, 5, 7]][b];
      riff.forEach(function (i, k) { T(scale[i], s * 0.85, 'square', 0.07, null, t0 + k * s); T(scale[i] * 1.005, s * 0.85, 'sawtooth', 0.04, null, t0 + k * s); });
      if (b === 0) N(1.4, 0.3, 'highpass', 4500, 9000, t0, 0.01);
      if (b === 3) { T(440, 16 * s, 'sawtooth', 0.12, 1760, t0); for (let k = 8; k < 16; k += 0.5) snare(k, s, 0.1 + (k - 8) * 0.06); }
      return 16 * s;
    },
    beatEnd: 0,
    beatOn: function () { return performance.now() < A.beatEnd; },
    zap: function () { A.noise(0.3, 0.7, 'highpass', 3200, 700); A.tone(1900, 0.22, 'sawtooth', 0.22, 180); A.noise(0.9, 0.5, 'lowpass', 300, 60, 0.12); },
    power: function () { [392, 523, 659, 784, 1046].forEach(function (f, i) { A.tone(f, 0.14, 'square', 0.12, null, i * 0.06); }); },
    doom: function () { A.tone(82, 0.9, 'sawtooth', 0.3, 60); A.tone(65, 1.1, 'sawtooth', 0.3, 49, 0.45); A.noise(1.4, 0.2, 'lowpass', 200, 60); },
    fanfare: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { A.tone(f, 0.5, 'triangle', 0.22, null, i * 0.11); }); },
    say: function (text) {
      if (A.muted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.95; u.pitch = 0.85; u.volume = 1;
        window.speechSynthesis.speak(u);
      } catch (e) { }
    }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { addEventListener(ev, function () { A.ensure(); }, { passive: true, capture: true }); });
})();
