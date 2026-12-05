// Texas Belles Home Run Derby - sound. Everything is synthesised with WebAudio; the PA voice uses the browser's speech.
(function () {
  'use strict';
  const BD = window.BD;
  let ctx = null, master = null, nbuf = null, crowdGain = null;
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
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    },
    noise: function (dur, vol, type, f1, f2, delay, attack) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = nbuf; s.loop = true; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f1, t);
      if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    },
    crack: function (q) { // bat on ball; q 0..1 = how well it was hit
      A.noise(0.07, 0.5 + q * 0.5, 'highpass', 1800, 900);
      A.tone(900 + q * 500, 0.06, 'square', 0.25 + q * 0.2, 300);
      A.tone(190, 0.12, 'triangle', 0.4 + q * 0.4, 70);
    },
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
    bell: function () {
      [523, 1046, 1569, 2217, 2793].forEach(function (f, i) { A.tone(f, 2.6 - i * 0.35, 'sine', 0.5 / (i + 1)); });
      A.tone(261, 3, 'sine', 0.35);
    },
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
