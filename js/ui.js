// Texas Belles Home Run Derby - menus and HUD (plain DOM over the 3D canvas).
(function () {
  'use strict';
  const BD = window.BD, $ = function (id) { return document.getElementById(id); };
  let toastTimer = 0, fbTimer = 0, lastHr = -1, toastOn = false;
  const toastQ = [];
  const opts = BD.Store.data.opts;

  const UI = BD.UI = {
    sel: { player: BD.ROSTER.filter(function (p) { return p.id === opts.player; })[0] || BD.ROSTER[0], diff: BD.DIFFS[opts.diff] ? opts.diff : 'rookie', uniform: null },

    init: function () {
      $('titleLogo').src = BD.LOGO.white; $('selLogo').src = BD.LOGO.white;
      UI.sel.uniform = UI.sel.player.uniform;
      const ro = $('roster');
      BD.ROSTER.forEach(function (p) {
        const b = document.createElement('button');
        b.className = 'card fx'; b.dataset.id = p.id;
        b.innerHTML = '<img alt="" src="' + (BD.thumbs[p.id] || '') + '"><div class="cnum">#' + p.num + '</div><div class="cname">' + p.first.toUpperCase() + '</div>';
        b.addEventListener('click', function () { UI.sel.player = p; UI.sel.uniform = p.uniform; BD.Audio.select(); UI.refreshSelect(); BD.onPickPlayer(); });
        ro.appendChild(b);
      });
      const sd = $('segDiff');
      Object.keys(BD.DIFFS).forEach(function (k) {
        const b = document.createElement('button');
        b.className = 'fx'; b.dataset.d = k; b.textContent = BD.DIFFS[k].label;
        b.addEventListener('click', function () { UI.sel.diff = k; BD.Audio.click(); UI.refreshSelect(); });
        sd.appendChild(b);
      });
      $('segUni').querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () { UI.sel.uniform = b.dataset.u; BD.Audio.click(); UI.refreshSelect(); BD.onPickPlayer(); });
      });
      let o = '';
      for (let i = 0; i < BD.OUTS; i++) o += '<i></i>';
      $('outs').innerHTML = o;
      UI.refreshSelect(); UI.muteIcon();
    },
    muteIcon: function () { $('btnMute').textContent = BD.Audio.muted ? '🔇' : '🔊'; },
    show: function (id, on) { $(id).classList.toggle('hidden', !on); },

    refreshSelect: function () {
      const s = UI.sel, p = s.player, d = BD.DIFFS[s.diff];
      opts.player = p.id; opts.diff = s.diff; BD.Store.save();
      document.querySelectorAll('#roster .card').forEach(function (c) { c.classList.toggle('sel', c.dataset.id === p.id); });
      document.querySelectorAll('#segDiff button').forEach(function (b) { b.classList.toggle('on', b.dataset.d === s.diff); });
      document.querySelectorAll('#segUni button').forEach(function (b) { b.classList.toggle('on', b.dataset.u === s.uniform); });
      $('dNum').textContent = '#' + p.num; $('dName').textContent = BD.playerName(p).toUpperCase(); $('dPos').textContent = p.pos + '  •  BATS ' + (p.bats === 'L' ? 'LEFT' : 'RIGHT');
      $('dBig').firstChild.textContent = p.big; $('dBig').lastChild.textContent = p.bigLabel;
      $('dTag').textContent = p.tag; $('dBlurb').textContent = d.blurb + (d.mult > 1 ? '  Points x' + d.mult + '.' : '');
      const b = BD.Store.best(p.id, s.diff);
      $('dBest').textContent = b ? '★ BEST: ' + b.score.toLocaleString() + '  •  ' + b.hr + ' HR  •  ' + b.long + ' FT' : '';
    },

    hud: function (G) {
      const p = G.player;
      $('chipImg').src = BD.thumbs[p.id] || ''; $('chipNum').textContent = '#' + p.num; $('chipName').textContent = p.first.toUpperCase();
      const h = $('hrN');
      if (G.hr !== lastHr) { h.textContent = G.hr; if (lastHr >= 0 && G.hr > 0) { h.classList.remove('bump'); void h.offsetWidth; h.classList.add('bump'); } lastHr = G.hr; }
      $('score').textContent = G.score.toLocaleString();
      const dots = $('outs').children;
      for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('used', i >= BD.OUTS - G.outs);
      const f = $('fire');
      f.classList.toggle('hidden', G.streak < 3);
      f.textContent = '🔥 x' + (G.streak >= 6 ? 3 : 2);
    },
    pop: function (main, sub, cls) {
      const el = $('pop');
      $('popMain').textContent = main; $('popSub').textContent = sub || '';
      el.className = cls || ''; void el.offsetWidth; if (main) el.classList.add('go');
    },
    toast: function (text) { // toasts queue up, so two that fire together are both seen
      toastQ.push(text);
      if (!toastOn) UI.nextToast();
    },
    nextToast: function () {
      const t = $('toast');
      if (!toastQ.length) { toastOn = false; return; }
      toastOn = true; t.textContent = toastQ.shift(); t.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('on'); toastTimer = setTimeout(UI.nextToast, 350); }, 2000);
    },
    hint: function (text) { $('hint').textContent = text || ''; },
    pitchInfo: function (text) { $('pitchInfo').textContent = text || ''; },
    feedback: function (tn, label, extra) {
      const f = $('fb');
      $('fbLabel').textContent = label; $('fbExtra').textContent = extra || '';
      const bar = tn !== null && tn !== undefined;
      $('fbBar').style.visibility = $('fbEnds').style.visibility = bar ? 'visible' : 'hidden';
      if (bar) $('fbMark').style.left = (50 + Math.max(-1.4, Math.min(1.4, tn)) / 1.4 * 50) + '%';
      f.classList.add('on');
      clearTimeout(fbTimer); fbTimer = setTimeout(function () { f.classList.remove('on'); }, 2600);
    },

    showResult: function (r, G) {
      const p = G.player;
      $('rGrade').textContent = r.grade; $('rName').textContent = '#' + p.num + ' ' + BD.playerName(p).toUpperCase() + '  •  ' + G.diff.label;
      $('rHr').textContent = r.hr;
      $('rBest').textContent = r.isBest ? '★ NEW PERSONAL BEST! ★' : '';
      const cells = [['SCORE', r.score.toLocaleString()], ['LONGEST', r.long ? r.long + ' FT' : '---'], ['AVERAGE', r.avg ? r.avg + ' FT' : '---'], ['BEST STREAK', r.streak], ['PERFECT HITS', r.perfects], ['BELLS RUNG', r.bells]];
      $('rGrid').innerHTML = cells.map(function (c) { return '<div><b>' + c[1] + '</b><span>' + c[0] + '</span></div>'; }).join('');
      $('bTitle').textContent = 'TEAM BOARD • ' + G.diff.label;
      const rows = BD.ROSTER.map(function (q) { return { q: q, b: BD.Store.best(q.id, G.diff.key) }; });
      rows.sort(function (a, b) { return (b.b ? b.b.score : -1) - (a.b ? a.b.score : -1); });
      $('bList').innerHTML = rows.map(function (x, i) {
        return '<div class="brow' + (x.q.id === p.id ? ' me' : '') + (x.b ? '' : ' none') + '"><img alt="" src="' + (BD.thumbs[x.q.id] || '') + '"><span class="bn">' + (x.b ? (i + 1) + '. ' : '') + x.q.first.toUpperCase() + ' #' + x.q.num + '</span><span class="bs">' + (x.b ? x.b.score.toLocaleString() + ' • ' + x.b.hr + ' HR' : 'no score yet') + '</span></div>';
      }).join('');
    }
  };
})();
