// Texas Belles Home Run Derby - roster, difficulty settings, saved records.
// THIS IS THE FILE TO EDIT for names, numbers, looks and batting side.
(function () {
  'use strict';
  const BD = window.BD = window.BD || {};
  BD.MINT = '#44eebb';
  BD.CHAR = '#353535';

  // Looks are generic visible traits (hair colour/style, skin tone, gear) plus the team's own in-jokes.
  //   hairStyle: 'pony' | 'ponyLow' | 'braid' | 'bun'      uniform: 'white' (home) | 'charcoal' (away)
  //   bats / throws: 'R' or 'L'                              pitcher: true = can be the derby pitcher
  const SKIN = { fair: '#f3cdb0', light: '#e6b48c', tan: '#cf9a6e' };
  const HAIR = { blonde: '#dcb86a', honey: '#c99a58', brown: '#6e4a2e', dark: '#33241c' };
  // Extras: build {h: height x, w: width x, bow: bow legs}, shades + shadesOn:'face', glasses, tattoos, headphones,
  // chain, guards, shirt (text on a plain white tee), dirty, sleeve / sleeveR (left / right arm),
  // batType 'racket' | 'pickle', batArt 'blocks' | 'asura' | 'arcade' | 'kryo', pickle850 (Trinity's special),
  // every3 'chomp' | 'beat' (something extra on every 3rd homer).
  BD.ROSTER = [
    { id: 'adelina', first: 'Adelina', last: 'M.', num: 23, pos: 'LHP', bats: 'L', throws: 'L', pitcher: true,
      big: '327', bigLabel: 'CAREER STRIKEOUTS', tag: 'Left Hand. Big Impact. All Heart.',
      skin: SKIN.light, hair: HAIR.dark, hairStyle: 'pony', uniform: 'white', bat: '#e9eef2', gloves: null, shades: 'mint', shadesOn: 'face', tattoos: true },
    { id: 'ava', first: 'Ava', last: 'W.', num: 33, pos: 'RHP', bats: 'L', throws: 'R', pitcher: true,
      big: '.500', bigLabel: 'SEASON BATTING AVG', tag: 'Right Hand. Big Impact. All Heart.',
      skin: SKIN.fair, hair: HAIR.honey, hairStyle: 'pony', uniform: 'white', bat: '#f4f4f4', gloves: null, shades: 'rainbow', build: { h: 1.15, w: 0.8 }, batType: 'racket' },
    { id: 'berkley', first: 'Berkley', last: 'S.', num: 2, pos: 'LF / 2B', bats: 'R', throws: 'R',
      big: '.378', bigLabel: 'SEASON BATTING AVG', tag: 'Quick Swing. Big Impact. All Heart.',
      skin: SKIN.tan, hair: HAIR.dark, hairStyle: 'ponyLow', uniform: 'charcoal', bat: '#bfe6f5', gloves: '#3aa0e8', shirt: 'BE LIKE BERK' },
    { id: 'charlotte', first: 'Charlotte', last: 'C.', num: 3, pos: '2B / OF / P', bats: 'R', throws: 'R', pitcher: true,
      big: '.419', bigLabel: 'SEASON BATTING AVG', tag: 'Quick Hands. Big Impact. All Heart.',
      skin: SKIN.tan, hair: HAIR.dark, hairStyle: 'braid', uniform: 'charcoal', bat: '#ffffff', gloves: null, glasses: true, guards: true, build: { h: 0.75, w: 0.8 }, batArt: 'blocks', batGrip: '#f2f2f2' },
    { id: 'harper', first: 'Harper', last: 'M.', num: 17, pos: 'RHP', bats: 'R', throws: 'R', pitcher: true,
      big: '280', bigLabel: 'CAREER STRIKEOUTS', tag: 'Right Hand. Big Impact. All Heart.',
      skin: SKIN.fair, hair: HAIR.brown, hairStyle: 'pony', uniform: 'charcoal', bat: '#131316', gloves: null, shades: 'gold', shadesOn: 'face', sleeveR: '#ffffff', build: { h: 1.12 }, batArt: 'arcade', every3: 'chomp' },
    { id: 'lainey', first: 'Lainey', last: 'O.', num: 16, pos: 'CATCHER', bats: 'R', throws: 'R',
      big: '.576', bigLabel: 'SEASON BATTING AVG', tag: 'Quick Release. Big Impact. All Heart.',
      skin: SKIN.fair, hair: HAIR.blonde, hairStyle: 'bun', uniform: 'charcoal', bat: '#ffffff', batGrip: '#5aa9e6', gloves: null, eyeBlack: true, sleeve: '#ffffff', build: { h: 1.3 }, batArt: 'asura', dirty: true },
    { id: 'nina', first: 'Nina', last: 'F.', num: 11, pos: 'SHORTSTOP', bats: 'R', throws: 'R',
      big: '.488', bigLabel: 'SEASON BATTING AVG', tag: 'Big Impact. All Heart.',
      skin: SKIN.light, hair: HAIR.brown, hairStyle: 'braid', uniform: 'charcoal', bat: '#7fd8e8', batGrip: '#5fc0f5', gloves: '#e6e36a', sleeve: '#ffffff', headphones: true, chain: true, batArt: 'kryo', every3: 'beat' },
    { id: 'trinity', first: 'Trinity', last: 'P.', num: 4, pos: 'C / INF / OF', bats: 'L', throws: 'R',
      big: '.327', bigLabel: 'SEASON BATTING AVG', tag: 'Big Arm. Big Impact. All Heart.',
      skin: SKIN.tan, hair: HAIR.dark, hairStyle: 'pony', uniform: 'white', bat: '#6a9a2d', gloves: null, build: { h: 0.85 }, batType: 'pickle', pickle850: true }
  ];
  BD.playerName = function (p) { return (p.first + ' ' + (p.last || '')).trim(); };
  BD.jerseyName = function (p) { return (p.last && p.last.replace('.', '').length > 1 ? p.last : p.first).toUpperCase(); };

  // T = seconds from release to the plate. brk = late movement in feet [sideways, up]. w = how often it is thrown.
  const P = function (name, t0, t1, bx, by, arc, w) { return { name: name, t0: t0, t1: t1, bx: bx, by: by, arc: arc, w: w }; };
  BD.DIFFS = {
    rookie: { key: 'rookie', label: 'ROOKIE', blurb: 'Just time it. Tap when the ring closes.', aim: 'auto', R: 0.9, W: 0.12, ring: true, wild: 0, mult: 1, spread: 0.55,
      pitches: [P('FASTBALL', 0.92, 1.0, 0, 0, 0.5, 3), P('CHANGEUP', 1.12, 1.2, 0, 0, 1.2, 1)] },
    allstar: { key: 'allstar', label: 'ALL-STAR', blurb: 'Aim the bat AND time it.', aim: 'assist', R: 0.85, W: 0.1, ring: true, wild: 0.08, mult: 1.5, spread: 0.8,
      pitches: [P('FASTBALL', 0.74, 0.82, 0, 0, 0.4, 4), P('CHANGEUP', 0.98, 1.06, 0, 0, 1.3, 2), P('DROP BALL', 0.78, 0.84, 0, -0.8, 0.9, 1.5), P('RISE BALL', 0.76, 0.8, 0, 0.6, 0.1, 1.5), P('CURVE', 0.8, 0.86, 0.8, -0.2, 0.6, 1.5)] },
    legend: { key: 'legend', label: 'LEGEND', blurb: 'Fast, nasty, no help. Good luck.', aim: 'manual', R: 0.65, W: 0.08, ring: false, wild: 0.15, mult: 2, spread: 1,
      pitches: [P('FASTBALL', 0.58, 0.66, 0, 0, 0.3, 4), P('CHANGEUP', 0.84, 0.92, 0, 0, 1.4, 2), P('DROP BALL', 0.62, 0.68, 0, -1.2, 0.9, 2), P('RISE BALL', 0.6, 0.64, 0, 0.9, 0, 2), P('CURVE', 0.64, 0.7, 1.3, -0.3, 0.6, 2), P('SCREWBALL', 0.64, 0.7, -1.2, -0.2, 0.6, 1.5)] }
  };
  BD.OUTS = 10;

  // Best scores live in this browser only.
  const KEY = 'bellesderby.v1';
  let store = { best: {}, opts: {} };
  try { const raw = localStorage.getItem(KEY); if (raw) store = Object.assign(store, JSON.parse(raw)); } catch (e) { }
  BD.Store = {
    data: store,
    save: function () { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } },
    best: function (id, diff) { return (store.best[id] && store.best[id][diff]) || null; },
    record: function (id, diff, r) { // returns true when it is a new best score
      const b = store.best[id] = store.best[id] || {}, old = b[diff];
      const isNew = !old || r.score > old.score;
      b[diff] = { score: Math.max(r.score, old ? old.score : 0), hr: Math.max(r.hr, old ? old.hr : 0), long: Math.max(r.long, old ? old.long : 0) };
      BD.Store.save();
      return isNew;
    }
  };
})();
