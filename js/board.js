// Texas Belles Home Run Derby - the shared (online) leaderboard.
// Scores go to /api/scores on the same site (a Netlify function). Opened straight from disk, or with no
// connection, everything here fails quietly and the game falls back to the scores saved on the device.
(function () {
  'use strict';
  const BD = window.BD, URL_ = '/api/scores';
  const opts = BD.Store.data.opts;
  const ask = function (init) {
    return fetch(URL_, Object.assign({ cache: 'no-store' }, init || {})).then(function (r) {
      return r.json().then(function (d) { if (!r.ok) { const e = new Error(d.message || d.error || 'failed'); e.user = d.error === 'initials' ? (d.message || 'Pick different initials.') : ''; throw e; } return d; });
    });
  };
  const B = BD.Board = {
    NAMES: { rookie: 'ROOKIE', allstar: 'ALL-STAR', legend: 'LEGEND', boss: 'BOSS', pitch: 'PITCHING' },
    boards: null,                                                 // last copy fetched: { rookie: [...], ... }
    possible: /^https?:$/.test(location.protocol),
    tag: function () { return opts.tag || ''; },
    clean: function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); },
    setTag: function (s) { opts.tag = B.clean(s); BD.Store.save(); return opts.tag; },
    load: function () { return ask().then(function (d) { B.boards = d.boards; return d.boards; }); },
    // entry: { board, player, score, hr, long }  ->  { rank, improved, best, top }
    post: function (entry) {
      const body = Object.assign({ tag: B.tag() }, entry);
      return ask({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (d) {
        B.boards = B.boards || {}; B.boards[entry.board] = d.top; return d;
      });
    },
    // rows of a board as HTML; `me` = { tag, player } to highlight
    rows: function (list, me, unit) {
      if (!list || !list.length) return '<div class="brow none"><span class="bn">No scores yet. Be the first!</span></div>';
      return list.map(function (e, i) {
        const q = BD.byId(e.player), mine = me && e.tag === me.tag && e.player === me.player;
        return '<div class="brow' + (mine ? ' me' : '') + '"><img alt="" src="' + ((q && BD.thumbs[q.id]) || '') + '"><span class="bn">' + (i + 1) + '. <b class="btag">' + e.tag + '</b> ' + (q ? q.first.toUpperCase() : '') + '</span><span class="bs">' + e.score.toLocaleString() + ' • ' + e.hr + ' ' + unit + '</span></div>';
      }).join('');
    }
  };
})();
