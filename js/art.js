// Pictures for the menus, drawn with letters. One letter is one coloured pixel.
(function (root) {
  const PAL = { v: '#2fa84a', V: '#176130', w: '#ffffff', l: '#b4bdf0', u: '#3568ea', U: '#1c3c9e', r: '#e63b2e', R: '#a81f22', y: '#ffd23f', o: '#ff8a1f', n: '#a8693c', N: '#5b3524', g: '#c3cce2', G: '#7b88a8', i: '#c9eefb', I: '#6cc4e4', s: '#f6c9a4', x: '#1d1b3a', d: '#41406b', D: '#34335a' };
  const CARDS = {
    cookie: ['...nnnnnn...', '..nnnnnnnn..', '.nnNNnnnnnn.', 'nnnNNnnnNNnn', 'nnnnnnnnNNnn', 'nnnnnnnnnnnn', 'nNNnnnNNnnnn', 'nNNnnnNNnnn.', '.nnnnnnnnr.r', '..nnnnNNrrrr', '...nnnnn.rr.'],
    coat: ['....yyyy....', '..uuyyyyuu..', '.uuuuyyuuuu.', 'uuuuuUUuuuuu', 'uuUUUUUUUUuu', 'uu.uuUUuu.uu', 'uu.UUUUUU.uu', 'ss.uuUUuu.ss', '...UUUUUU...', '...uuUUuu...'],
    magnet: ['...rryss....', '..rrryssr...', '.RRRRyssrr..', '........ww..', '.ww....wwww.', 'wwww...wwwl.', 'wwwl....ll..', '.ll.........', 'llllllllllll', '.wwwwwwwwww.'],
    diveBomb: ['.ww.........', '.wl..ww.....', '.....wl.....', 'ww..........', 'wl..rryss...', '...rrryssrr.', '..RRRRyssrr.', '............', 'llllllllllll', '.wwwwwwwwww.'],
    hard: ['.iiiI..iiiI.', '.iwiI..iiiI.', '.iiiI.y.iiI.', '.III.yyy.II.', '....yywwy...', '...yywwwwy..', '....ywwwl...', '.iiI.wwl.II.', '.iwiI.y.iiI.', '.iiiI..iiiI.', '.IIII..IIII.'],
    early: ['.......nnn..', '........n...', '........n...', '...ww...n...', '..wwww..n...', '.wwwwwwggg..', '.wwwwwwgGG..', 'wwwwwwwgGG..', 'wwwwwwwwGwww', 'llllllllllll'],
    homing: ['...rrrr.....', '..r....r....', '.r..ww..r...', '.r.wwww.r...', '.r.wwwl.r...', '.r..ll..r...', '..r....r..o.', '...rrrr..oo.', '........oo..', '......ooo...'],
    power: ['.....yy.....', '....yyy.....', '...yyy.wwww.', '..yyyywwwwww', '.yyyyywwwwww', '...yyywwwwwl', '..yyy.wwwwll', '..yy...llll.', '.yy.........', '.y..........'],
    bomb: ['ww...o....ww', 'wl..nn....wl', '....n.......', '...xxxx.....', '..xwwxxx....', '..xwxxxx..ww', '..xxxxxx..wl', '...xxxx.....', '............', 'ww....ww....', 'wl....wl....'],
    bubble: ['...iiiiii...', '..i......i..', '.i.rrrr...i.', 'i..yyyy.w..i', 'i.ssssss.w.i', 'i.sxssxs...i', 'i..rrrr....i', 'i.rrrrrr...i', '.i.xxxx...i.', '..i......i..', '...iiiiii...'],
    buddy: ['..rrr..vvv..', '.rrrrrvvvvv.', '.yyyyyVVVVV.', '.ssssssssss.', '.sxsxssxsxs.', '..sss..sss..', '.rrrrrvvvvv.', 'rrrrrrvvvvvv', '.RR.RRVV.VV.'],
    dashCd: ['.....rrrr...', '.....rrrr...', 'ww...wwww...', '.....rrrr...', '.www.rrrR...', '.....rrrrr..', 'ww...rrrrrr.', '.....rrrrrrr', '.....NNNNNNN'],
    dashLen: ['....rrrynnyrr.', 'w..xrrryssyrrw', '.w.xrrrysxyrrw', 'w..xRRRyssyrr.', '.......rrrrxx.', '..............', 'llwwwwwwwwwwll', '.llwwwwwwwwll.'],
    scoop: ['....wwww....', '...wwwwww...', '...wwwwwl...', '....wwll....', '.rr......rr.', '.rrr....rrr.', '.rrrrrrrrrr.', '.rRrrrrrrRr.', '..rrrrrrrr..', '...yyyyyy...', '...yyyyyy...'],
    pocket: ['..ww...ww...', '.wwwwwwwww..', '.wwwlwwwwl..', 'uuuuuuuuuuu.', 'yyyyyyyyyyy.', 'uuuuuuuuuuu.', 'uUuuuuuuuUu.', 'uUuuuuuuuUu.', '.uUUUUUUUu..', '..uuuuuuu...'],
    arm: ['oo...oooo...', '...ooywwww..', 'oooyywwwwww.', '..oyywwwwwl.', 'oooyywwwwwl.', '...ooywwwll.', 'oo...oolll..'],
    charge: ['....rrrr....', '.....rr.....', '...gggggg...', '..gwwwwwwg..', '.gwwwwrwwwg.', '.gwwwwrwwwg.', '.gwwwwrrrwG.', '.gwwwwwwwwG.', '..gwwwwwwG..', '...GGGGGG...'],
    size: ['.....wwwww..', '....wwwwwww.', '...wwwwwwwwl', '...wwwwwwwwl', '...wwwwwwwwl', '...wwwwwwwll', '....wwwwwll.', 'ww...lllll..', 'wl..........'],
    speed: ['.nnnn.......', '.nnnn.nnnn..', '.wwww.nnnn..', '.nnnn.wwww..', '.nnnn.nnnn..', '.nnnn.nnnn..', '.nnnnnnnnnnn', '.NNNNNnnnnnn', '......NNNNNN'],
    heart: ['...l..l.....', '....l..l....', '...l..l.....', '............', '.NNwwNNwN...', '.rrrrrrrrrr.', '.rrwwwrrr.r.', '.rrwwwrrr.r.', '.rrrwrrrRrr.', '.rrrrrrRR...', '..rrrRRR....'],
    regen: ['.yyyyyyyyyy.', 'yyoyyoyyoyyy', 'yyoyyoyyoyyy', '.yyyyyyyyyy.', '......yyoyy.', '......yyoyy.', '......yyoyy.', '......yyoyy.', '......yyoyy.', '......y.y.y.'],
    split: ['........ww..', '.......wwww.', '....l..wwwl.', '..l.....ll..', '........ww..', 'l..l...wwww.', '.......wwwl.', '..l.....ll..', '....l...ww..', '.......wwww.', '.......wwwl.', '........ll..'],
    giant: ['...wwwwww...', '..wwwwwwww..', '.wwwwwwwwwl.', 'wwxxwwwwxxwl', 'wwwxxwwxxwwl', 'wwwwwwwwwwwl', 'wwwwxxxxwwll', '.wwxwwwwxwl.', '..wwwwwwll..', '...llllll...'],
    wall: ['iiiiiIiiiiii', 'iwwiiIiwwiii', 'iiiiiIiiiiii', 'IIIIIIIIIIII', 'iiIiiiiiiIii', 'iiIiwwiiiIwi', 'iiIiiiiiiIii', 'IIIIIIIIIIII', 'iiiiiIiiiiii', 'iwwiiIiwwiii', 'iiiiiIiiiiii'],
    dig: ['....nnnn....', '....n..n....', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '...ggggGG...', '...gwggGG...', '...gwggGG...', '...ggggGG...', '....ggGG....', '.....gG.....'],
    // super cards
    superthrow: ['.r..........', 'rr.oo..www..', '..oyyywwwww.', 'rroyywwwwwww', '.oyyywwwwwww', 'rroyywwwwwwl', '..oyyywwwwl.', 'rr.oo..lll..', '.r..........'],
    avalanche: ['.........www', '...ww...wwww', '..wwww.wwwwl', '..wwwl.wwwll', 'www.l.wwwll.', 'wwwwwwwwwwww', 'wlwwwlwwwwlw', 'IiiwwwwiiwwI', '.IIiiiIIiiI.', '...II...II..'],
    storm: ['.w...w...w..', 'www.www.www.', '.l...l...l..', '...w...w...w', '..www.www.ww', '...l...l...l', '.w...w...w..', 'www.www.www.', '.l...l...l..', 'nn.N...nn.Nn', 'NN...n...NN.'],
    bolt: ['.....yyyy...', '....yyyy....', '...yyyy.....', '..yyyyyyy...', '.....yyyo...', '....yyyo....', '...yyyo.....', '..yyyo......', '..yyo.......', '..yo........', '..o.........'],
    meteor: ['oo..........', '.ooo........', '..yooo......', '...yyoorr...', '....yyrrryss', '.....RRRRyss', 'w.........w.', '.w..w..w.w..', '..w.ww.ww..w', 'llllllllllll'],
    machine: ['..w..w..w...', '.w..w..w....', '..rrrrrrr...', '..rwwwwwr...', '..rwwwwwr.gg', '..rrrrrrrrgG', '..ryyrrrr...', '..rRRRRRr...', '.xx.....xx..', '.xx.....xx..'],
    fortress: ['ii.ii..ii.ii', 'ii.ii..ii.ii', 'iiiii..iiiii', 'IiiiIiiIiiiI', 'iiwiiiiiwiii', 'IIIIIIIIIIII', 'iwiiIiiIiiwi', 'iiiixxxxiiii', 'IIIIxxxxIIII', 'iiiixxxxiiii'],
    snowmagnet: ['.rrr....rrr.', '.rrr....rrr.', '.rrr....rrr.', '.rrR....rrR.', '.rrrr..rrrR.', '..rrrrrrrR..', '...rrrrRR...', '............', '.ww..ww..ww.', '.wl..wl..wl.'],
    fireheart: ['.....o......', '..o.oo..o...', '..oooyoooo..', '.rryyrryyrr.', 'rrwwrrrrrrrr', 'rrwrrrrrrrrr', '.rrrrrrrrrR.', '..rrrrrrrR..', '...rrrrrR...', '....rrRR....', '.....RR.....'],
    armor: ['....nnnn....', '...nxnnxn...', '...nnrrnn...', '....nnnn....', 'gGnnnnnnnngG', 'gG.nwyywn.gG', 'gg.nnnnnn.gg', '...nwyywn...', '...nnnnnn...', '..nnn..nnn..', '..NNN..NNN..'],
    fireworks: ['.....y......', '.r...y...u..', '..r..y..u...', '...r.y.u....', '.....w......', 'ooooww.wwvvv', '.....w......', '...u.y.r....', '..u..y..r...', '.u...y...r..'],
    knight: ['.....rr.....', '....rr......', '...gggggg...', '..gwggggGG..', '..ggggggGG..', '..xxxxxxxx..', '..gggxggGG..', '..ggxgxgGG..', '...gggggG...', '.iiiIiiIiii.', '..iiiiiiii..'],
  };
  // The other super cards look like the card they come from, in new colours and with a star.
  const SHINE = { rapid: ['charge', { w: 'y', g: 'o', G: 'n' }], mega: ['size', { w: 'i', l: 'I' }], drill: ['hard', { w: 'y', l: 'o', y: 'r' }], ninja: ['dashCd', { r: 'd', R: 'x', N: 'r', w: 'g' }], rocket: ['dashLen', { r: 'o', R: 'r', x: 'u' }], backpack: ['pocket', { u: 'v', U: 'V' }], plow: ['dig', { g: 'y', G: 'o', n: 'r' }],
    mine: ['early', { w: 'i', l: 'I', n: 'N' }], soup: ['regen', { y: 'r', o: 'y' }], yeticoat: ['coat', { u: 'w', U: 'l', y: 'I' }], eagle: ['homing', { r: 'u', o: 'r' }], hammer: ['power', { w: 'i', l: 'I', y: 'u' }], squad: ['buddy', { r: 'u', R: 'U', y: 'w' }] };
  const STAR = ['..y..', 'yywyy', '.yyy.', '.y.y.'];
  for (const [id, [from, swap]] of Object.entries(SHINE)) {
    const rows = CARDS[from].map(row => [...row].map(ch => swap[ch] || ch)), wide = rows[0].length;
    const all = [Array(wide + 2).fill('.'), ...rows.map(row => [...row, '.', '.'])];
    STAR.forEach((line, y) => [...line].forEach((ch, x) => { if (ch !== '.') all[y][wide + 2 - STAR[0].length + x] = ch; }));
    CARDS[id] = all.map(row => row.join(''));
  }
  const HEART = ['.rr...rr.', 'rwwr.rrrr', 'rwrrrrrrr', 'rrrrrrrrR', '.rrrrrrR.', '..rrrrR..', '...rrR...', '....R....'];
  const EMPTY = HEART.map(row => row.replace(/[rw]/g, 'd').replace(/R/g, 'D'));
  const SOUND = ['...ww..w..', '..www...w.', 'wwwww.w..w', 'wwwww..w.w', 'wwwww..w.w', 'wwwww.w..w', '..www...w.', '...ww..w..'];
  const MUTE = ['...ww.....', '..www.....', 'wwwww.r..r', 'wwwww..rr.', 'wwwww..rr.', 'wwwww.r..r', '..www.....', '...ww.....'];
  const draw = rows => root.View.art(rows, PAL);
  const cache = {}, once = (key, rows) => (cache[key] ||= draw(rows));
  root.Art = {
    card: id => once('c-' + id, CARDS[id]),
    heart: full => once(full ? 'full' : 'empty', full ? HEART : EMPTY),
    sound: on => once(on ? 'on' : 'off', on ? SOUND : MUTE),
    pause: () => once('pause', ['www..www', 'www..www', 'www..www', 'www..www', 'www..www', 'www..www', 'www..www', 'www..www']),
    ball: () => once('ball', ['.www.', 'wwwww', 'wwwwl', 'wwwll', '.lll.']),
  };
})(window);
