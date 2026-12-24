// Pictures for the menus, drawn with letters. One letter is one coloured pixel.
(function (root) {
  const PAL = { w: '#ffffff', l: '#b4bdf0', u: '#3568ea', U: '#1c3c9e', r: '#e63b2e', R: '#a81f22', y: '#ffd23f', o: '#ff8a1f', n: '#a8693c', N: '#5b3524', g: '#c3cce2', G: '#7b88a8', i: '#c9eefb', I: '#6cc4e4', s: '#f6c9a4', x: '#1d1b3a', d: '#41406b', D: '#34335a' };
  const CARDS = {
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
  };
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
