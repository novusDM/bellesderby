// Texas Belles Home Run Derby - roster, difficulty settings, saved records.
// THIS IS THE FILE TO EDIT for names, numbers, looks and batting side.
(function () {
  'use strict';
  const BD = window.BD = window.BD || {};
  BD.MINT = '#44eebb';
  // Body style: 'real' = athletic proportions and proper faces, 'toy' = the original big-head look.
  // To go back for good, change 'real' to 'toy' on the next line. To compare quickly, add ?toy to the address.
  BD.STYLE = /[?&]toy\b/.test(location.search) ? 'toy' : 'real';
  BD.CHAR = '#353535';

  // Looks are generic visible traits (hair colour/style, skin tone, gear) plus the team's own in-jokes.
  //   hairStyle: 'pony' | 'ponyLow' | 'braid' | 'bun'      uniform: 'white' (home) | 'charcoal' (away)
  //   bats / throws: 'R' or 'L'                              pitcher: true = can be the derby pitcher
  const SKIN = { fair: '#f3cdb0', light: '#e6b48c', tan: '#cf9a6e' };
  const HAIR = { blonde: '#dcb86a', honey: '#c99a58', brown: '#6e4a2e', dark: '#33241c' };
  // Extras: build {h: height x, w: width x, bow: bow legs}, glasses (default eyewear: an id from BD.GLASSES), tattoos, headphones,
  // chain, guards, shirt (text on a plain white tee), dirty, sleeve / sleeveR (left / right arm),
  // batType 'racket' | 'pickle', batArt 'blocks' | 'asura' | 'arcade' | 'kryo' | 'wood' | 'flag'. build.head: head size x.
  BD.ROSTER = [
    { id: 'adelina', first: 'Adelina', last: 'M.', num: 23, pos: 'LHP', bats: 'R', throws: 'L', pitcher: true,
      big: '327', bigLabel: 'CAREER STRIKEOUTS', tag: 'Left Hand. Big Impact. All Heart.',
      skin: SKIN.light, hair: HAIR.dark, hairStyle: 'pony', uniform: 'white', bat: '#e9eef2', gloves: null, glasses: 'mint', tattoos: true },
    { id: 'ava', first: 'Ava', last: 'W.', num: 33, pos: 'RHP', bats: 'L', throws: 'R', pitcher: true,
      big: '.500', bigLabel: 'SEASON BATTING AVG', tag: 'Right Hand. Big Impact. All Heart.',
      skin: SKIN.fair, hair: HAIR.honey, hairStyle: 'pony', uniform: 'white', bat: '#f4f4f4', gloves: null, glasses: 'rainbow', build: { h: 1.15, w: 0.8 }, batType: 'racket' },
    { id: 'berkley', first: 'Berkley', last: 'S.', num: 2, pos: 'LF / 2B', bats: 'R', throws: 'R',
      big: '.378', bigLabel: 'SEASON BATTING AVG', tag: 'Quick Swing. Big Impact. All Heart.',
      skin: SKIN.tan, hair: HAIR.dark, hairStyle: 'ponyLow', uniform: 'charcoal', bat: '#bfe6f5', gloves: '#3aa0e8', shirt: 'BE LIKE BERK' },
    { id: 'charlotte', first: 'Charlotte', last: 'C.', num: 3, pos: '2B / OF / P', bats: 'R', throws: 'R', pitcher: true,
      big: '.419', bigLabel: 'SEASON BATTING AVG', tag: 'Quick Hands. Big Impact. All Heart.',
      skin: SKIN.tan, hair: HAIR.dark, hairStyle: 'braid', uniform: 'charcoal', bat: '#ffffff', gloves: null, glasses: 'specs', guards: true, build: { h: 0.85, w: 0.8 }, batArt: 'blocks', batGrip: '#f2f2f2' },
    { id: 'harper', first: 'Harper', last: 'M.', num: 17, pos: 'RHP', bats: 'R', throws: 'R', pitcher: true,
      big: '280', bigLabel: 'CAREER STRIKEOUTS', tag: 'Right Hand. Big Impact. All Heart.',
      skin: SKIN.fair, hair: HAIR.brown, hairStyle: 'pony', uniform: 'charcoal', bat: '#131316', gloves: null, glasses: 'gold', sleeveR: '#ffffff', build: { h: 1.12 }, batArt: 'arcade' },
    { id: 'lainey', first: 'Lainey', last: 'O.', num: 16, pos: 'CATCHER', bats: 'R', throws: 'R',
      big: '.576', bigLabel: 'SEASON BATTING AVG', tag: 'Quick Release. Big Impact. All Heart.',
      skin: SKIN.fair, hair: HAIR.blonde, hairStyle: 'bun', uniform: 'charcoal', bat: '#ffffff', batGrip: '#5aa9e6', gloves: null, eyeBlack: true, sleeve: '#ffffff', build: { h: 1.3 }, batArt: 'asura', dirty: true },
    { id: 'nina', first: 'Nina', last: 'F.', num: 11, pos: 'SHORTSTOP', bats: 'R', throws: 'R',
      big: '.488', bigLabel: 'SEASON BATTING AVG', tag: 'Big Impact. All Heart.',
      skin: SKIN.light, hair: HAIR.brown, hairStyle: 'braid', uniform: 'charcoal', bat: '#7fd8e8', batGrip: '#5fc0f5', gloves: '#e6e36a', sleeve: '#ffffff', headphones: true, chain: true, batArt: 'kryo' },
    { id: 'trinity', first: 'Trinity', last: 'P.', num: 4, pos: 'C / INF / OF', bats: 'L', throws: 'R',
      big: '.327', bigLabel: 'SEASON BATTING AVG', tag: 'Big Arm. Big Impact. All Heart.',
      skin: SKIN.tan, hair: HAIR.dark, hairStyle: 'pony', uniform: 'white', bat: '#6a9a2d', gloves: null, build: { h: 0.85 }, batType: 'pickle' }
  ];
  BD.playerName = function (p) { return (p.first + ' ' + (p.last || '')).trim(); };
  BD.jerseyName = function (p) { return (p.back || (p.last && p.last.replace('.', '').length > 1 ? p.last : p.first)).toUpperCase(); };
  BD.byId = function (id) { return BD.ROSTER.concat(BD.BOSSES).filter(function (p) { return p.id === id; })[0]; };

  // Signature moves (game.js looks at move.id) and what each pitcher throws in Pitch Mode.
  const MOVES = {
    adelina: { id: 'lightning', name: 'SOUTHPAW LIGHTNING', desc: 'Perfect contact calls down lightning. That homer counts double.' },
    ava: { id: 'ace', name: 'ACE!', desc: 'Low line drives get smashed like a serve and carry out.' },
    berkley: { id: 'berk', name: 'BE LIKE BERK', desc: 'Catches fire after 2 homers in a row instead of 3.' },
    charlotte: { id: 'grow', name: 'GROWTH SPURT', desc: 'Grows a little taller with every homer.' },
    harper: { id: 'chomp', name: 'POWER PELLET', desc: 'Every 3rd homer rains chompers from the sky.' },
    lainey: { id: 'dirt', name: 'DIRT DEVIL', desc: 'Twice a round, a dust devil carries a warning-track ball over the fence.' },
    nina: { id: 'beat', name: 'DROP THE BEAT', desc: 'Every 3rd homer starts the beat. Homers count double while it plays.' },
    trinity: { id: 'pickle', name: 'PICKLE BOMB', desc: 'Pull one just right and it might go 850 feet.' }
  };
  const ARSENAL = { adelina: ['FAST', 'CURVE', 'CHANGE'], ava: ['FAST', 'CURVE', 'CHANGE'], harper: ['FAST', 'DROP', 'CHANGE'], charlotte: ['FAST'] };
  BD.ROSTER.forEach(function (p) { p.move = MOVES[p.id]; p.arsenal = ARSENAL[p.id] || null; });

  // Boss Battle pitchers.
  BD.BOSSES = [
    { id: 'josh', boss: true, first: 'Coach Josh', last: '', back: 'JOSH', num: 1, pos: 'HEAD COACH', bats: 'R', throws: 'R', hp: 5,
      skin: SKIN.fair, hair: '#a9794a', hairStyle: 'short', uniform: 'charcoal', kit: 'coach', kitColor: '#151517', pantsColor: '#3a3d42', shorts: true,
      cap: { crown: '#f4f4f2', brim: '#5b5f66', letter: 'B' }, beard: '#b08050', glasses: 'gold', noMask: true, build: { h: 1.28, w: 1.16 },
      say: 'Boss one. Head coach, Josh!', blurb: 'Heater 50% faster than the girls, plus a sky-high rainbow curve.' },
    { id: 'teagan', boss: true, first: 'Teagan Kavan', last: '', back: 'KAVAN', num: 17, pos: 'UNIVERSITY OF TEXAS', bats: 'R', throws: 'R', hp: 3,
      skin: SKIN.fair, hair: HAIR.dark, hairStyle: 'slick', uniform: 'charcoal', kit: 'texas', kitColor: '#bf5700', pantsColor: '#bf5700', longPants: true,
      glasses: 'none', build: { h: 1.22, w: 1.02 },
      say: 'Final boss. From the University of Texas. Teagan Kavan!', blurb: '80 mph. On fire. Good luck.' }
  ];

  // Coach Josh is also a pickable hitter (the same entry as boss one). He bats in his cap with a mint wooden bat.
  Object.assign(BD.BOSSES[0], {
    big: 'HC', bigLabel: 'HEAD COACH', tag: 'Coach. Big Impact. All Heart.', bat: '#44eebb', batArt: 'wood', batGrip: '#2c9f7d', noHelmet: true, arsenal: ['NASTY', 'ZIGZAG', 'SLOWMO'],
    move: { id: 'dad', name: 'DAD STRENGTH', desc: 'Everything he squares up carries a little farther.' }
  });
  BD.ROSTER.push(BD.BOSSES[0]);

  // Kai: the littlest slugger. Mint tee with the charcoal team logo, stars-and-stripes bat, and the crowd's favourite.
  BD.ROSTER.push({ id: 'kai', first: 'Kai', last: '', back: 'KAI', num: 5, pos: 'LITTLE SLUGGER', bats: 'R', throws: 'R',
    big: '#1', bigLabel: 'FAN FAVOURITE', tag: 'Small Kid. Mega Muscles.',
    skin: SKIN.fair, hair: '#cdb07a', hairStyle: 'short', eyes: '#6d8fa6', uniform: 'white', kit: 'kid', kitColor: BD.MINT, pantsColor: '#2b2c30', shorts: true,
    bat: '#ffffff', batArt: 'flag', batGrip: '#c8102e', gloves: null, build: { h: 0.68, head: 1.16 }, arsenal: null,
    move: { id: 'muscle', name: 'MEGA MUSCLES', desc: '3 homers in a round = mega muscles. Hit a 5th and the fans storm the field!' } });

  // Locker room catalogue. An item is open when it is free, it is that player's own default look,
  // or the requirement is met (career homers / perfect hits by that player on this device, or a boss beaten).
  BD.HAIR = [
    { id: 'classic', name: 'CLASSIC', free: true }, { id: 'slick', name: 'SLICKBACK', free: true },
    { id: 'dutch', name: 'DUTCH BRAIDS', hr: 15 }, { id: 'triple', name: 'TRIPLE BRAIDS', hr: 40 },
    { id: 'four', name: 'FOUR BRAIDS', hr: 150, boss: 'teagan', big: true }
  ];
  BD.GLASSES = [
    { id: 'none', name: 'NO GLASSES', free: true }, { id: 'specs', name: 'SPECS', free: true }, { id: 'shield', name: 'SPORT SHIELD', free: true },
    { id: 'mint', name: 'MINT FRAMES', hr: 10 }, { id: 'gold', name: 'GOLD LENS', hr: 20 }, { id: 'rainbow', name: 'RAINBOW', hr: 30 },
    { id: 'glow', name: 'GLOW FRAMES', hr: 50 }, { id: 'matrix', name: 'MATRIX', perfects: 25 }, { id: 'emoji', name: 'EMOJI', boss: 'josh' }
  ];
  BD.reqText = function (it) {
    const a = [];
    if (it.hr) a.push(it.hr + ' career homers');
    if (it.perfects) a.push(it.perfects + ' career perfect hits');
    if (it.boss) a.push('beat ' + BD.byId(it.boss).first);
    return a.join(' or ');
  };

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
  let store = { best: {}, opts: {}, career: {}, gear: {}, flags: {} };
  try { const raw = localStorage.getItem(KEY); if (raw) store = Object.assign(store, JSON.parse(raw)); } catch (e) { }
  ['best', 'opts', 'career', 'gear', 'flags'].forEach(function (k) { store[k] = store[k] || {}; });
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
    },
    career: function (id) { return Object.assign({ hr: 0, perfects: 0, long: 0, ks: 0, games: 0 }, store.career[id]); },
    addCareer: function (id, r) {
      const c = store.career[id] = BD.Store.career(id);
      c.hr += r.hr || 0; c.perfects += r.perfects || 0; c.ks += r.ks || 0; c.long = Math.max(c.long, r.long || 0); c.games++;
      BD.Store.save();
    },
    flag: function (name, v) { if (v !== undefined) { store.flags[name] = v; BD.Store.save(); } return !!store.flags[name]; },
    gear: function (id) { const g = store.gear[id] || {}; return { hair: g.hair || 'classic', glasses: g.glasses || 'default' }; },
    setGear: function (id, kind, v) { (store.gear[id] = store.gear[id] || {})[kind] = v; BD.Store.save(); },
    unlocked: function (p, it, kind) {
      if (it.free) return true;
      if (kind === 'glasses' && p.glasses === it.id) return true;
      const c = BD.Store.career(p.id);
      return !!((it.hr && c.hr >= it.hr) || (it.perfects && c.perfects >= it.perfects) || (it.boss && store.flags[it.boss]));
    }
  };
})();
