// Texas Belles Home Run Derby - menus and HUD (plain DOM over the 3D canvas).
(function () {
  'use strict';
  const BD = window.BD, $ = function (id) { return document.getElementById(id); };
  let toastTimer = 0, fbTimer = 0, lastN = -1, toastOn = false, outsBuilt = 0, pitchFor = '';
  const toastQ = [], opts = BD.Store.data.opts;
  const TITLES = { derby: 'CHOOSE YOUR HITTER', boss: 'WHO FIGHTS THE BOSSES?', pitch: 'CHOOSE YOUR PITCHER', locker: 'LOCKER ROOM', h2h: 'CHOOSE YOUR HITTER' };

  const UI = BD.UI = {
    mode: 'derby',                       // derby | h2h | pitch | boss | locker
    lockerTab: 'hair',
    h2h: { n: 2, picks: [] },
    sel: { player: BD.ROSTER.filter(function (p) { return p.id === opts.player; })[0] || BD.ROSTER[0], diff: BD.DIFFS[opts.diff] ? opts.diff : 'rookie', uniform: null },

    init: function () {
      $('titleLogo').src = BD.LOGO.white; $('selLogo').src = BD.LOGO.white; $('modeLogo').src = BD.LOGO.white;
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
      $('segPlayers').querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () { UI.h2h.n = +b.dataset.n; BD.Audio.click(); UI.refreshSelect(); });
      });
      $('lkTabs').querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () { UI.lockerTab = b.dataset.t; BD.Audio.click(); UI.refreshSelect(); });
      });
      UI.refreshSelect(); UI.muteIcon();
    },
    muteIcon: function () { $('btnMute').textContent = BD.Audio.muted ? '🔇' : '🔊'; },
    show: function (id, on) { $(id).classList.toggle('hidden', !on); },
    thumb: function (p) { document.querySelectorAll('#roster .card').forEach(function (c) { if (c.dataset.id === p.id) c.querySelector('img').src = BD.thumbs[p.id] || ''; }); },

    refreshSelect: function () {
      const s = UI.sel, m = UI.mode, d = BD.DIFFS[s.diff];
      if ((m === 'pitch' && !s.player.arsenal) || (m === 'boss' && s.player.boss)) { s.player = BD.ROSTER.filter(function (q) { return m === 'boss' ? !q.boss : q.arsenal; })[0]; s.uniform = s.player.uniform; BD.onPickPlayer(); } // a boss can't fight himself
      const p = s.player;
      opts.player = p.id; opts.diff = s.diff; BD.Store.save();
      $('select').classList.toggle('locker', m === 'locker');
      $('selTitle').textContent = m === 'h2h' ? 'PLAYER ' + (UI.h2h.picks.length + 1) + ' OF ' + UI.h2h.n + ': PICK A HITTER' : TITLES[m];
      document.querySelectorAll('#roster .card').forEach(function (c) { c.classList.toggle('sel', c.dataset.id === p.id); const q = BD.byId(c.dataset.id); c.classList.toggle('off', (m === 'pitch' && !q.arsenal) || (m === 'boss' && !!q.boss)); });
      document.querySelectorAll('#segDiff button').forEach(function (b) { b.classList.toggle('on', b.dataset.d === s.diff); });
      document.querySelectorAll('#segUni button').forEach(function (b) { b.classList.toggle('on', b.dataset.u === s.uniform); });
      document.querySelectorAll('#segPlayers button').forEach(function (b) { b.classList.toggle('on', +b.dataset.n === UI.h2h.n); });
      $('h2hRow').style.display = m === 'h2h' && !UI.h2h.picks.length ? '' : 'none';
      $('diffRow').style.display = m === 'h2h' && UI.h2h.picks.length ? 'none' : '';
      $('dNum').textContent = '#' + p.num; $('dName').textContent = BD.playerName(p).toUpperCase();
      $('dPos').textContent = p.pos + '  •  ' + (m === 'pitch' ? 'THROWS ' + (p.throws === 'L' ? 'LEFT' : 'RIGHT') : 'BATS ' + (p.bats === 'L' ? 'LEFT' : 'RIGHT'));
      $('dBig').firstChild.textContent = p.big; $('dBig').lastChild.textContent = p.bigLabel;
      $('dMove').innerHTML = m === 'pitch' ? '<b>PITCHES:</b> ' + p.arsenal.map(function (k) { return BD.PITCH_TYPES[k].name; }).join(' • ') : '<b>★ ' + p.move.name + ':</b> ' + p.move.desc;
      $('dBlurb').textContent = m === 'pitch' ? 'Pick a pitch, tap a spot in the zone, then tap again as the ring closes. 9 outs.' :
        m === 'boss' ? 'Homers knock down each boss. You get 10 outs per boss. ' + d.label + ' controls.' :
        m === 'h2h' ? 'Everyone gets the same pitches and 3 outs. ' + d.blurb : d.blurb + (d.mult > 1 ? '  Points x' + d.mult + '.' : '');
      const b = BD.Store.best(p.id, m === 'pitch' ? 'pitch' : m === 'boss' ? 'boss' : s.diff);
      $('dBest').textContent = b && m !== 'h2h' ? '★ BEST: ' + b.score.toLocaleString() + '  •  ' + b.hr + (m === 'pitch' ? ' K' : ' HR') + (b.long ? '  •  ' + b.long + ' FT' : '') : '';
      $('btnPlay').textContent = m === 'pitch' ? 'TAKE THE CIRCLE' : m === 'boss' ? 'FIGHT THE BOSSES' : m === 'h2h' ? (UI.h2h.picks.length + 1 < UI.h2h.n ? 'LOCK IN' : 'LOCK IN AND PLAY') : 'STEP UP TO THE PLATE';
      if (m === 'locker') UI.renderLocker();
    },

    renderLocker: function () {
      const p = UI.sel.player, c = BD.Store.career(p.id), g = BD.Store.gear(p.id), kind = UI.lockerTab, list = kind === 'hair' ? BD.HAIR : BD.GLASSES;
      const cur = kind === 'hair' ? g.hair : (g.glasses === 'default' ? (p.glasses || 'none') : g.glasses);
      $('lkStats').textContent = 'CAREER: ' + c.hr + ' HOMERS  \u2022  ' + c.perfects + ' PERFECT HITS  \u2022  LONGEST ' + (c.long || 0) + ' FT';
      document.querySelectorAll('#lkTabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === kind); });
      const grid = $('lkGrid');
      grid.innerHTML = '';
      list.forEach(function (it) {
        const open = BD.Store.unlocked(p, it, kind), b = document.createElement('button');
        b.className = 'item fx' + (it.id === cur ? ' on' : '') + (open ? '' : ' lock') + (it.big ? ' big' : '');
        b.innerHTML = '<b>' + it.name + '</b><span>' + (it.id === cur ? 'WEARING IT' : open ? 'Tap to wear' : BD.reqText(it)) + '</span>';
        b.addEventListener('click', function () {
          if (!open) { BD.Audio.pop(); UI.toast('🔒 ' + BD.reqText(it)); return; }
          BD.Store.setGear(p.id, kind, it.id); BD.Audio.select(); BD.onGear(p); UI.renderLocker();
        });
        grid.appendChild(b);
      });
    },

    hud: function (G) {
      const p = G.player, pm = G.mode === 'pitch', n = pm ? G.ks : G.hr;
      $('chipImg').src = BD.thumbs[p.id] || ''; $('chipNum').textContent = '#' + p.num; $('chipName').textContent = p.first.toUpperCase();
      $('hrLabel').textContent = pm ? 'STRIKEOUTS' : 'HOME RUNS';
      const h = $('hrN');
      if (n !== lastN) { h.textContent = n; if (lastN >= 0 && n > 0) { h.classList.remove('bump'); void h.offsetWidth; h.classList.add('bump'); } lastN = n; }
      $('score').textContent = G.score.toLocaleString();
      const o = $('outs');
      if (outsBuilt !== G.maxOuts) { let s = ''; for (let i = 0; i < G.maxOuts; i++) s += '<i></i>'; o.innerHTML = s; outsBuilt = G.maxOuts; }
      for (let i = 0; i < o.children.length; i++) o.children[i].classList.toggle('used', i >= G.maxOuts - G.outs);
      const f = $('fire'), fa = G.fireAt();
      f.classList.toggle('hidden', !G.onFire());
      f.textContent = '🔥 x' + (G.streak >= fa * 2 ? 3 : 2);
      // boss health
      UI.show('bossBar', !!G.boss);
      if (G.boss) {
        $('bossImg').src = BD.thumbs[G.boss.id] || ''; $('bossName').textContent = G.boss.first.toUpperCase();
        let s = ''; for (let i = 0; i < G.boss.hp; i++) s += '<i class="' + (i < G.bossHp ? '' : 'gone') + '"></i>';
        $('bossHp').innerHTML = s;
      }
      // power-up button
      const u = G.pu, b = $('btnPower'), PU = BD.POWERUPS;
      b.className = (u.held ? 'ready' : u.active ? 'live' : '') + (pm ? ' hidden' : '');
      b.textContent = u.held ? PU[u.held].icon + ' ' + PU[u.held].name + '  •  TAP' : u.active ? PU[u.active].icon + ' ' + PU[u.active].name + '  x' + u.left : '⚡ POWER-UP ' + '●'.repeat(u.meter) + '○'.repeat(3 - u.meter);
      // pitch count
      UI.show('pcount', pm);
      if (pm) $('pcount').textContent = G.balls + ' - ' + G.strikes;
      UI.show('pitchUI', pm); $('hud').classList.toggle('pm', pm);
    },
    // phase: select (choosing), wind (ring is closing), released, thrown
    pitchUI: function (G, phase) {
      const box = $('pitchBtns'), key = G.player.id;
      if (pitchFor !== key) {
        pitchFor = key; box.innerHTML = '';
        G.player.arsenal.forEach(function (k, i) {
          const b = document.createElement('button');
          b.textContent = BD.PITCH_TYPES[k].name;
          b.addEventListener('click', function () { BD.Audio.click(); G.pType(i); });
          box.appendChild(b);
        });
      }
      for (let i = 0; i < box.children.length; i++) box.children[i].classList.toggle('on', i === G.pSel);
      const mk = $('kmark'), rg = $('kring');
      // seen from behind the pitcher, so the picture is flipped left to right
      const lx = (1.5 - G.pTarget.x) / 3 * 100 + '%', by = (G.pTarget.y - 0.9) / 3.3 * 100 + '%';
      mk.style.left = rg.style.left = lx; mk.style.bottom = rg.style.bottom = by; rg.style.top = mk.style.top = 'auto';
      mk.style.marginBottom = rg.style.marginBottom = '-2.5vmin';
      $('khelp').textContent = phase === 'select' ? 'TAP A SPOT TO THROW' : phase === 'wind' ? 'TAP WHEN THE RING CLOSES!' : '';
      if (phase === 'wind') { rg.className = ''; void rg.offsetWidth; rg.style.animationDuration = '0.78s'; rg.className = 'go'; }
      else if (phase === 'released') rg.className = 'hit';
      else if (phase === 'select') rg.className = '';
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
      $('fbBar').style.display = $('fbEnds').style.display = bar ? '' : 'none';
      if (bar) $('fbMark').style.left = (50 + Math.max(-1.4, Math.min(1.4, tn)) / 1.4 * 50) + '%';
      f.classList.add('on');
      clearTimeout(fbTimer); fbTimer = setTimeout(function () { f.classList.remove('on'); }, 2600);
    },

    // one-card screen used between head-to-head turns and for the podium
    inter: function (title, body, btn, cb, btn2, cb2) {
      $('iTitle').textContent = title; $('iBody').innerHTML = body;
      $('iBtn').textContent = btn; $('iBtn').onclick = cb;
      UI.show('iBtn2', !!btn2);
      if (btn2) { $('iBtn2').textContent = btn2; $('iBtn2').onclick = cb2; }
    },

    showResult: function (r, G) {
      const p = G.player, pm = r.mode === 'pitch', key = pm ? 'pitch' : r.mode === 'boss' ? 'boss' : G.diff.key;
      $('rGrade').textContent = r.grade;
      $('rName').textContent = '#' + p.num + ' ' + BD.playerName(p).toUpperCase() + '  •  ' + (pm ? 'PITCH MODE' : r.mode === 'boss' ? 'BOSS BATTLE' : G.diff.label);
      $('rHr').textContent = pm ? r.ks : r.hr; $('rBigLabel').textContent = pm ? 'STRIKEOUTS' : 'HOME RUNS';
      $('rBest').textContent = r.isBest ? '★ NEW PERSONAL BEST! ★' : '';
      const cells = pm ? [['SCORE', r.score.toLocaleString()], ['HITS ALLOWED', r.hitsA], ['WALKS', r.walks], ['HOMERS ALLOWED', r.hrA], ['PERFECT RELEASES', r.perfectRel], ['PITCHES', r.pitches]] :
        [['SCORE', r.score.toLocaleString()], ['LONGEST', r.long ? r.long + ' FT' : '---'], ['AVERAGE', r.avg ? r.avg + ' FT' : '---'], ['BEST STREAK', r.streak], ['PERFECT HITS', r.perfects], r.mode === 'boss' ? ['BOSSES BEATEN', r.won ? 2 : Math.max(0, r.bossIdx)] : ['TARGETS HIT', r.targets || 0]];
      $('rGrid').innerHTML = cells.map(function (c) { return '<div><b>' + c[1] + '</b><span>' + c[0] + '</span></div>'; }).join('');
      $('btnAgain').textContent = pm ? 'PITCH AGAIN' : r.mode === 'boss' ? 'FIGHT AGAIN' : 'SWING AGAIN';
      const unit = pm ? 'K' : 'HR', label = pm ? 'PITCHING' : r.mode === 'boss' ? 'BOSS BATTLE' : G.diff.label;
      // the board saved on this device (also the fallback when the online one cannot be reached)
      const local = function (note) {
        $('bTitle').textContent = 'TEAM BOARD • ' + label; $('bNote').textContent = note || 'Best scores saved on this device';
        const rows = BD.ROSTER.map(function (q) { return { q: q, b: BD.Store.best(q.id, key) }; }).filter(function (x) { return !pm || x.q.arsenal; });
        rows.sort(function (a, b) { return (b.b ? b.b.score : -1) - (a.b ? a.b.score : -1); });
        $('bList').innerHTML = rows.map(function (x, i) {
          return '<div class="brow' + (x.q.id === p.id ? ' me' : '') + (x.b ? '' : ' none') + '"><img alt="" src="' + (BD.thumbs[x.q.id] || '') + '"><span class="bn">' + (x.b ? (i + 1) + '. ' : '') + x.q.first.toUpperCase() + ' #' + x.q.num + '</span><span class="bs">' + (x.b ? x.b.score.toLocaleString() + ' • ' + x.b.hr + ' ' + unit : 'no score yet') + '</span></div>';
        }).join('');
      };
      const B = BD.Board, entry = { board: key, player: p.id, score: r.score, hr: pm ? r.ks : r.hr, long: r.long || 0 };
      UI.show('bPost', false); $('bMsg').textContent = '';
      local();
      if (!B.possible) return;
      const online = function (list) {
        $('bTitle').textContent = 'LEADERBOARD • ' + label; $('bNote').textContent = 'Top scores from everyone';
        $('bList').innerHTML = B.rows(list.slice(0, 10), { tag: B.tag(), player: p.id }, unit);
      };
      const post = function () {
        $('bMsg').textContent = 'Posting...';
        B.post(entry).then(function (d) {
          UI.show('bPost', false);
          $('bMsg').textContent = !d.rank ? 'Posted!' : d.improved ? (d.rank === 1 ? '\uD83C\uDFC6 ' : '') + B.tag() + ' IS #' + d.rank + ' ON THE BOARD!' : 'Your best is still ' + d.best.toLocaleString() + ' (#' + d.rank + ')';
          online(d.top);
        }).catch(function (e) {
          if (e.user) { $('bMsg').textContent = e.user; UI.show('bPost', true); } else { $('bMsg').textContent = ''; local('Could not reach the leaderboard. Showing this device.'); }
        });
      };
      UI.postScore = function () { // POST SCORE button: save the initials, then send
        if (B.setTag($('bTag').value).length < 2) { $('bMsg').textContent = 'Type 2 or 3 letters first.'; return; }
        post();
      };
      if (entry.score <= 0) { B.load().then(function (bs) { online(bs[key] || []); }).catch(function () { }); return; }
      if (B.tag()) post();
      else { B.load().then(function (bs) { online(bs[key] || []); $('bTag').value = ''; UI.show('bPost', true); $('bMsg').textContent = 'Add your initials to post this score'; }).catch(function () { }); }
    },

    // ----- the leaderboard screen -----
    lbBoard: 'rookie',
    showBoard: function () {
      const B = BD.Board, tabs = $('lbTabs');
      if (!tabs.children.length) Object.keys(B.NAMES).forEach(function (k) {
        const b = document.createElement('button'); b.className = 'fx'; b.dataset.b = k; b.textContent = B.NAMES[k];
        b.addEventListener('click', function () { BD.Audio.click(); UI.lbBoard = k; UI.drawBoard(); }); tabs.appendChild(b);
      });
      $('lbTag').value = B.tag(); $('lbNote').textContent = '';
      UI.drawBoard();
      if (!B.possible) { $('lbNote').textContent = 'The leaderboard only works on the website, not from a file on your computer.'; return; }
      $('lbNote').textContent = B.boards ? '' : 'Loading...';
      B.load().then(function () { $('lbNote').textContent = ''; UI.drawBoard(); }).catch(function () { $('lbNote').textContent = 'Could not reach the leaderboard. Try again in a bit.'; });
    },
    drawBoard: function () {
      const B = BD.Board, k = UI.lbBoard;
      Array.prototype.forEach.call($('lbTabs').children, function (b) { b.classList.toggle('on', b.dataset.b === k); });
      $('lbList').innerHTML = B.boards ? B.rows(B.boards[k], { tag: B.tag(), player: '' }, k === 'pitch' ? 'K' : 'HR') : '';
      // highlight every entry with this device's initials
      const tag = B.tag(); if (tag) Array.prototype.forEach.call($('lbList').querySelectorAll('.brow'), function (row) { const t = row.querySelector('.btag'); if (t && t.textContent === tag) row.classList.add('me'); });
    }
  };
})();
