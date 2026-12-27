// Draws a world as pixel art: everything goes on a tiny 320x180 picture that is then blown up.
// Never changes the rules.
(function (root) {
  const S = root.Sim, { W, H, MID } = S;
  const PX = 4, LW = W / PX, LH = H / PX; // one art pixel = 4 game units
  const INK = '#1d1b3a', SHADE = '#b4bdf0', SOFT = '#dde3fb';
  const TEAM = [
    { c: '#e63b2e', d: '#a81f22', s: '#ffd23f' },
    { c: '#3568ea', d: '#1c3c9e', s: '#ff9ec4' },
    { c: '#2fa84a', d: '#176130', s: '#d8f26b' }, // your bot buddy: same side as you, but green
    { c: '#ffd92e', d: '#d97a00', s: '#e63b2e' }, // red with a flag
    { c: '#b45cf0', d: '#7a2bc4', s: '#6fa0ff' }, // blue with a flag
  ];
  let carriers = new Set();
  const team = p => (carriers.has(p.id) ? 3 + p.side : p.name === 'Buddy' ? 2 : p.side);
  const THEMES = {
    camp: { ground: '#f7f9ff', soft: '#dde3fb', shade: '#b4bdf0', hill: '#ffffff' },
    lake: { ground: '#eaf6ff', soft: '#cbe6f7', shade: '#9cc4e6', hill: '#f8fdff' },
    village: { ground: '#f3e6f6', soft: '#dfcbec', shade: '#b79fd6', hill: '#fdf4fb' }, // sunset
    river: { ground: '#eef9fb', soft: '#cfe8ee', shade: '#a3cbd8', hill: '#fbffff' },
    castle: { ground: '#aab6ee', soft: '#97a4e2', shade: '#7480c6', hill: '#b9c4f6' }, // night
    corners: { ground: '#fff3e2', soft: '#f5dfc6', shade: '#d9b9a0', hill: '#fffaf0' }, // early morning
    cave: { ground: '#c4e6e2', soft: '#a9d5d2', shade: '#76adb2', hill: '#d6f1ed' },
    farm: { ground: '#fbf2da', soft: '#f0e0b9', shade: '#d3ba8a', hill: '#fffaec' },
    peak: { ground: '#dde8ff', soft: '#c0d1fa', shade: '#8ea5e0', hill: '#f6f9ff' },
    fair: { ground: '#d8bce8', soft: '#c6a5da', shade: '#9876b6', hill: '#e5cef1' }, // evening
    maze: { ground: '#e6f4ea', soft: '#cbe5d5', shade: '#9cc6b2', hill: '#f5fcf6' },
  };
  const STUFF = { // top light, top dark, front, damaged
    snow: ['#ffffff', '#e2e8ff', '#8f9ee0', '#c3cdf5'], ice: ['#d3f3fd', '#a5e3f4', '#4fa9cf', '#7cc8e4'], wood: ['#b87a48', '#96602f', '#5b3524', '#7a4a2a'],
  };
  const COMMON = { w: '#ffffff', f: '#f6c9a4', b: '#f08f86', e: INK, h: '#6b3f2a', k: '#3a2a35', m: '#3a2a35', g: '#aab6d3', G: '#68738f', n: '#8a5a34' };
  const calm = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const r0 = Math.round;

  // ---------- characters ----------
  // Letters are colours: c coat, d dark coat, s scarf, f skin, b blush, e eyes, h hair, k boots, m mittens, g/G metal, n wood, w white
  const HAT = ['....wwww....', '...dddddd...', '..dddddddd..', '.dddddddddd.', '.ssssssssss.'];
  const BUCKET = ['............', '..gggggggG..', '..gggggggG..', '.ggggggggGG.', '.GGGGGGGGGG.'];
  const BODY = {
    down: ['.ffffffffff.', '.ffeffffeff.', '.ffeffffeff.', '.bbffffffbb.', '..ssssssss..', '.ccccccsscc.', 'cccccccssccc', 'cdccccccccdc', 'mdccccccccdm', '..dddddddd..'],
    up: ['.hhhhhhhhhh.', '.hhhhhhhhhh.', '.hhhhhhhhhh.', '..hhhhhhhh..', '..ssssssss..', '.ccccnncccc.', 'cccccnnccccc', 'cdccggggccdc', 'mdccgGGgccdm', '..ddggggdd..'],
    right: ['.hhhffffff..', '.hhffffeff..', '.hhffffefff.', '..hffffbbf..', 'sssssssss...', 'ss.cccccc...', 's.gccddccc..', '..gccddccc..', '..Gccmmccc..', '...dddddd...'],
  };
  const LEGS = {
    front: [['..ddd..ddd..', '..kkk..kkk..'], ['..kkk..ddd..', '.......kkk..'], ['..ddd..kkk..', '..kkk.......']],
    side: [['...ddddd....', '...kkkkkk...'], ['..dd...dd...', '.kkk...kkk..'], ['....ddd.....', '....kkkk....']],
  };
  const SW = 14, SH = 19, sprites = new Map();
  function sprite(side, dir, frame, bucket, angry) {
    const key = [side, dir, frame, bucket, angry].join();
    if (sprites.has(key)) return sprites.get(key);
    const body = BODY[dir].slice();
    if (angry && dir === 'down') body[0] = '.feffffffef.';
    const rows = [...(bucket ? BUCKET : HAT), ...body, ...LEGS[dir === 'right' ? 'side' : 'front'][frame]];
    const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
    const c = cv.getContext('2d'), pal = { ...COMMON, ...TEAM[side] };
    const each = fn => rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && fn(x + 1, y + 1, pal[ch])));
    c.fillStyle = INK; each((x, y) => { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }); // outline
    each((x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); });
    sprites.set(key, cv);
    return cv;
  }

  // ---------- pixel drawing helpers (all in art pixels) ----------
  let cv, out, low, g, bg, marks, mg, bits = [], floats = [], texts = [], shake = 0, snow = [], anim = new Map(), t = 0;
  const layer = () => { const c = document.createElement('canvas'); c.width = LW; c.height = LH; return c; };
  const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(r0(x), r0(y), r0(w), r0(h)); };
  function blob(c, x, y, rx, ry, col) { // hard-edged ellipse
    x = r0(x); y = r0(y); c.fillStyle = col;
    const n = Math.max(0, r0(ry));
    for (let j = -n; j <= n; j++) {
      const w = r0(rx * Math.sqrt(Math.max(0, 1 - (j / (n + 0.5)) ** 2)));
      c.fillRect(x - w, y + j, w * 2 + 1, 1);
    }
  }
  function ball(x, y, r) {
    blob(g, x, y, r + 1, r + 1, '#5663b0'); blob(g, x, y, r, r, '#c3cbf5');
    if (r < 2) return rect(g, x - r, y - r, r + 1, r + 1, '#fff');
    blob(g, x - r * 0.2, y - r * 0.2, r * 0.75, r * 0.75, '#fff');
  }
  const label = (x, y, text, size, col) => texts.push({ x, y, text, size, col }); // game units

  function pine(c, x, y, tall) {
    x = r0(x); y = r0(y);
    blob(c, x + 2, y, tall * 0.45, 2, SHADE);
    rect(c, x - 1, y - 3, 3, 4, '#5b3524');
    const tier = Math.floor(tall / 3);
    for (let i = 0; i < 3; i++) {
      const base = y - 3 - i * (tier - 2), wide = tier + 1 - i * 2;
      for (let j = 0; j < tier; j++) {
        const w = Math.max(0, r0(wide * (1 - j / tier)));
        rect(c, x - w, base - j, w * 2 + 1, 1, '#1b6b55'); rect(c, x + 1, base - j, w, 1, '#0f4a3c');
        if (j > tier * 0.45) rect(c, x - w, base - j, w + (j % 2), 1, '#fff');
      }
      rect(c, x - wide, base, 2, 1, '#fff'); rect(c, x + wide - 1, base, 2, 1, SOFT);
    }
  }

  // Scenery along the top edge. It is only decoration.
  function tent(c, x, y) {
    blob(c, x, y, 15, 2, SHADE);
    for (let j = 0; j < 15; j++) { const q = r0((15 - j) * 0.85); rect(c, x - q - 1, y - j, q * 2 + 3, 1, INK); rect(c, x - q, y - j, q, 1, '#ff8a1f'); rect(c, x, y - j, q + 1, 1, '#c95f10'); if (j < 9) rect(c, x - r0((9 - j) / 2.5), y - j, r0((9 - j) / 1.3) + 1, 1, INK); }
    rect(c, x - 5, y - 14, 10, 1, '#fff'); rect(c, x - 3, y - 15, 6, 1, '#fff');
  }
  function fire(c, x, y) {
    blob(c, x, y, 6, 1, '#ffe2b0'); rect(c, x - 4, y - 1, 9, 2, '#5b3524');
    rect(c, x - 2, y - 5, 5, 4, '#ff8a1f'); rect(c, x - 1, y - 7, 2, 3, '#ff8a1f'); rect(c, x - 1, y - 4, 3, 3, '#ffd23f');
  }
  function igloo(c, x, y) {
    blob(c, x + 2, y, 17, 2, SHADE);
    for (let j = 0; j < 13; j++) { const q = r0(15 * Math.sqrt(1 - (j / 13) ** 2)); rect(c, x - q - 1, y - j, q * 2 + 3, 1, INK); rect(c, x - q, y - j, q * 2 + 1, 1, j % 4 === 3 ? '#a9c4ec' : '#fff'); if (j % 4 !== 3) for (let k = -14 + (Math.floor(j / 4) % 2) * 4; k < q; k += 8) if (k > -q) rect(c, x + k, y - j, 1, 1, '#a9c4ec'); }
    rect(c, x - 5, y - 7, 11, 8, INK); rect(c, x - 4, y - 8, 9, 1, INK); rect(c, x - 3, y - 5, 7, 6, '#2f4d8a'); rect(c, x - 2, y - 14, 5, 1, INK);
  }
  function cabin(c, x, y, wall) {
    blob(c, x + 2, y, 20, 2, SHADE);
    rect(c, x + 7, y - 25, 6, 8, INK); rect(c, x + 8, y - 24, 4, 7, '#8a4a3a'); rect(c, x + 7, y - 26, 6, 2, '#fff');
    rect(c, x - 16, y - 12, 33, 13, INK);
    for (let j = 0; j < 11; j++) rect(c, x - 15, y - 11 + j, 31, 1, j % 3 === 2 ? '#5b3524' : wall);
    for (let j = 0; j < 9; j++) rect(c, x - 19 + j, y - 13 - j, 39 - j * 2, 2, INK);
    for (let j = 0; j < 9; j++) { rect(c, x - 18 + j, y - 13 - j, 37 - j * 2, 1, j < 2 ? '#dfcbec' : '#fff'); }
    for (const k of [-11, 7]) { rect(c, x + k - 1, y - 9, 7, 6, INK); rect(c, x + k, y - 8, 5, 4, '#ffd23f'); rect(c, x + k + 2, y - 8, 1, 4, '#b06a10'); }
    rect(c, x - 3, y - 9, 7, 10, INK); rect(c, x - 2, y - 8, 5, 9, '#a81f22'); rect(c, x + 1, y - 4, 1, 1, '#ffd23f');
  }

  function tower(c, x, y) {
    blob(c, x + 2, y, 13, 2, SHADE);
    rect(c, x - 9, y - 18, 19, 19, INK); rect(c, x - 11, y - 22, 23, 7, INK);
    rect(c, x - 8, y - 17, 17, 17, '#7a84b8'); rect(c, x + 3, y - 17, 6, 17, '#59639a'); rect(c, x - 10, y - 21, 21, 5, '#8f99cc');
    for (let k = -10; k < 11; k += 8) { rect(c, x + k - 1, y - 25, 6, 4, INK); rect(c, x + k, y - 24, 4, 4, '#8f99cc'); rect(c, x + k, y - 24, 4, 1, '#fff'); }
    rect(c, x - 2, y - 13, 5, 6, INK); rect(c, x - 1, y - 12, 3, 4, '#ffd23f');
  }

  function crystal(c, x, y, h, col, dark) {
    blob(c, x + 2, y, 8, 2, SHADE);
    for (const [dx, k] of [[-5, 0.6], [5, 0.75], [0, 1]]) for (let j = 0, n = r0(h * k); j < n; j++) { const q = Math.min(3, Math.floor((n - j) / 2)); rect(c, x + dx - q - 1, y - j, q * 2 + 3, 1, INK); rect(c, x + dx - q, y - j, q * 2 + 1, 1, col); rect(c, x + dx + 1, y - j, q, 1, dark); if (q) rect(c, x + dx - q, y - j, 1, 1, '#fff'); }
  }
  function mountain(c, x, y, h) {
    for (let j = 0; j < h; j++) { const q = h - j; rect(c, x - q - 1, y - j, q * 2 + 3, 1, INK); rect(c, x - q, y - j, q * 2 + 1, 1, j > h * 0.55 + ((j * 7) % 3) ? '#fff' : '#7f8fca'); rect(c, x + 1, y - j, q, 1, j > h * 0.6 ? '#cbd6fa' : '#5f6eae'); }
  }
  function hay(c, x, y) { blob(c, x + 1, y, 9, 2, SHADE); for (let j = 0; j < 9; j++) { const q = r0(8 * Math.sqrt(1 - (j / 9) ** 2)); rect(c, x - q - 1, y - j, q * 2 + 3, 1, INK); rect(c, x - q, y - j, q * 2 + 1, 1, j > 5 ? '#fff' : j % 2 ? '#f0c04a' : '#d79a2c'); } }
  function stall(c, x, y, col) {
    blob(c, x + 2, y, 16, 2, SHADE); rect(c, x - 13, y - 17, 27, 18, INK); rect(c, x - 12, y - 12, 25, 6, '#ffd98a'); rect(c, x - 12, y - 6, 25, 6, '#8f5a2c');
    for (let k = 0; k < 9; k++) rect(c, x - 13 + k * 3, y - 18, 3, 6, k % 2 ? '#fff' : col); rect(c, x - 14, y - 20, 29, 2, INK); rect(c, x - 13, y - 21, 27, 2, '#fff');
  }
  function lights(c) { const cols = ['#ff5a4a', '#ffd23f', '#5ad67d', '#7ea2ff']; for (let x = 0; x < LW; x++) { const y = 5 + r0(Math.sin((x % 40) / 40 * Math.PI) * 5); rect(c, x, y, 1, 1, INK); if (x % 8 === 4) { rect(c, x - 1, y + 1, 3, 3, INK); rect(c, x, y + 1, 2, 2, cols[(x >> 3) % 4]); } } }

  function paintField(w, map) {
    const T = THEMES[map?.id] || THEMES.camp, SOFT = T.soft, SHADE = T.shade;
    bg = layer(); marks = layer(); mg = marks.getContext('2d');
    const c = bg.getContext('2d'), rnd = S.makeRng(map ? map.name.length * 77 : 5);
    rect(c, 0, 0, LW, LH, T.ground);
    for (let y = 20; y < 62; y++) for (let x = 0; x < LW; x++) if ((x * 7 + y * 13) % 11 < (62 - y) / 6 && (x + y) % 2) rect(c, x, y, 1, 1, SOFT); // dithered shade by the trees
    for (let i = 0; i < 24; i++) {
      const x = rnd() * LW, y = 32 + rnd() * 144, r = 8 + rnd() * 16;
      blob(c, x, y + 1, r, 2, SOFT); blob(c, x, y, r, 2, T.hill);
    }
    for (let i = 0; i < 130; i++) rect(c, rnd() * LW, 32 + rnd() * 148, 1 + (rnd() < 0.3), 1, rnd() < 0.5 ? SHADE : SOFT);
    const ponds = w.ice.map(i => [i.x / PX, i.y / PX, i.rx / PX, i.ry / PX]); // layer by layer, so touching ponds melt together
    for (const [x, y, rx, ry] of ponds) blob(c, x, y + 1, rx + 1, ry + 1, SHADE);
    for (const [x, y, rx, ry] of ponds) blob(c, x, y, rx, ry, '#6cc4e4');
    for (const [x, y, rx, ry] of ponds) blob(c, x - 1, y - 1, rx - 2, ry - 2, '#a5e3f4');
    for (const [x, y, rx, ry] of ponds) {
      for (const [a, b, n] of [[-0.45, 0.1, 6], [-0.3, 0.3, 4], [0.2, 0.25, 6]]) for (let k = 0; k < n; k++) rect(c, x + a * rx + k, y + b * ry - k, 2, 1, '#fff');
    }
    const m = MID / PX;
    rect(c, m - 3, 22, 7, LH, SOFT); rect(c, m - 3, 22, 2, LH, SHADE);
    for (let y = 24; y < LH; y++) rect(c, m + r0(Math.sin(((y - 24) % 26) / 26 * Math.PI) * 2), y, 1, 1, '#7a4a2f'); // rope
    for (let y = 24; y < LH + 6; y += 26) {
      rect(c, m + 2, y + 4, 6, 2, SHADE); rect(c, m - 3, y - 6, 6, 12, INK); rect(c, m - 2, y - 5, 4, 10, '#fff');
      for (let j = 0; j < 10; j++) for (let k = 0; k < 4; k++) if ((j + k) % 5 < 2) rect(c, m - 2 + k, y - 5 + j, 1, 1, '#e63b2e');
      rect(c, m - 3, y - 7, 6, 2, '#fff');
    }
    rect(c, 0, 0, LW, 9, '#0f3d37');
    for (let x = -2; x < LW + 8; x += 11) pine(c, x + rnd() * 4, 14 + rnd() * 2, 18 + rnd() * 3);
    for (let x = 3; x < LW + 8; x += 21) pine(c, x + rnd() * 7, 20 + rnd() * 1.5, 22 + rnd() * 4);
    if (map?.id === 'camp') { tent(c, 62, 22); fire(c, 88, 23); tent(c, 250, 22); }
    if (map?.id === 'lake') { igloo(c, 70, 22); igloo(c, 236, 22); igloo(c, 274, 21); }
    if (map?.id === 'river') { tent(c, 40, 22); fire(c, 66, 23); igloo(c, 270, 22); }
    if (map?.id === 'castle') { tower(c, 24, 23); tower(c, 60, 23); tower(c, 260, 23); tower(c, 296, 23); }
    if (map?.id === 'corners') { cabin(c, 90, 22, '#a8693c'); cabin(c, 230, 22, '#8f5a2c'); }
    if (map?.id === 'maze') { igloo(c, 60, 22); fire(c, 88, 23); fire(c, 232, 23); igloo(c, 260, 22); }
    if (map?.id === 'cave') for (const [x, h, i] of [[36, 20, 0], [62, 15, 1], [112, 18, 0], [210, 18, 1], [256, 22, 0], [286, 15, 1]]) crystal(c, x, 23, h, i ? '#b79bff' : '#7fe0f0', i ? '#8a68e0' : '#3fa9cc');
    if (map?.id === 'farm') { cabin(c, 60, 22, '#c0392b'); hay(c, 94, 23); hay(c, 112, 23); cabin(c, 252, 22, '#c0392b'); hay(c, 216, 23); }
    if (map?.id === 'peak') { mountain(c, 58, 24, 21); mountain(c, 88, 24, 15); mountain(c, 226, 24, 16); mountain(c, 262, 24, 22); }
    if (map?.id === 'fair') { stall(c, 48, 23, '#e63b2e'); stall(c, 86, 23, '#12805f'); fire(c, 114, 23); fire(c, 206, 23); stall(c, 234, 23, '#12805f'); stall(c, 272, 23, '#e63b2e'); lights(c); }
    if (map?.id === 'village') { cabin(c, 46, 22, '#a8693c'); cabin(c, 104, 21, '#8f5a2c'); cabin(c, 212, 21, '#8f5a2c'); cabin(c, 272, 22, '#a8693c'); }
  }

  function init(canvas) {
    cv = canvas; out = cv.getContext('2d'); low = layer(); g = low.getContext('2d');
    for (let i = 0; i < 110; i++) snow.push({ x: Math.random() * LW, y: Math.random() * LH, s: Math.random() < 0.25 ? 2 : 1, v: 6 + Math.random() * 12 });
  }
  function reset(w, map) { bits = []; floats = []; shake = 0; anim = new Map(); paintField(w, map); }
  // Little picture of a map for the menu.
  function preview(map, rule = 'duel') {
    const w = S.createWorld({ rule, chaos: false, map, players: [] }), keep = [bg, marks, mg, g], c = layer();
    paintField(w, map); g = c.getContext('2d'); g.drawImage(bg, 0, 0);
    w.flags.forEach(f => baseAt(w, f.side));
    [...w.flags.map(f => [f.y, () => flagAt(w, f)]), ...w.walls.flatMap(wallRows)].sort((a, b) => a[0] - b[0]).forEach(o => o[1]());
    [bg, marks, mg, g] = keep;
    return c.toDataURL();
  }

  function puff(x, y, n, pow, col = '#fff') {
    for (let i = 0; i < n && bits.length < 500; i++) {
      const a = Math.random() * 7, v = pow * (0.3 + Math.random());
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - pow * 0.4, r: Math.random() < 0.4 ? 2 : 1, life: 0.35 + Math.random() * 0.4, t: 0, col: i % 3 ? col : '#fff' });
    }
  }
  function mark(x, y, r) {
    for (let i = 0; i < 9; i++) { const a = Math.random() * 7, d = r * Math.random() * 1.6; rect(mg, (x + Math.cos(a) * d) / PX, (y + Math.sin(a) * d * 0.6) / PX, r > 20 ? 3 : 2, 1, i % 2 ? SHADE : SOFT); }
  }
  const say = (x, y, text, col = '#1c3c9e', wait = 0) => floats.push({ x: Math.max(120, Math.min(W - 120, x)), y: Math.max(56, y), text, col, t: -wait });
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function event(e) {
    switch (e.type) {
      case 'splat': puff(e.x, e.y, e.giant ? 34 : 9, e.giant ? 240 : 110, SHADE); mark(e.x, e.y, e.giant ? 32 : 11); if (e.giant) shake = Math.max(shake, 9); break;
      case 'shield': puff(e.x, e.y, 22, 170, '#6cc4e4'); say(e.x, e.y - 72, 'Blocked!'); break;
      case 'roar':
        if (e.boss === 'yeti') { [-105, 0, 105].forEach((dx, i) => say(e.x + dx, e.y - (i % 2 ? 175 : 145), 'HUSS!', '#a81f22', i * 0.27)); break; }
        say(e.x, e.y - 150, pick(['GRRR!', 'RAAH!', 'BRRR!']), '#a81f22'); break;
      case 'slam': puff(e.x, e.y + 30, 24, 200, SHADE); shake = Math.max(shake, 10); break;
      case 'hit': puff(e.x, e.y, 20, 190, SHADE); shake = Math.max(shake, 9); say(e.x, e.y - 72, pick(['Oof!', 'Ow!', 'Brrr!']), '#a81f22'); break;
      case 'knock': puff(e.x, e.y, 38, 260, SHADE); mark(e.x, e.y + 10, 26); shake = Math.max(shake, 15); say(e.x, e.y - 72, pick(['BONK!', 'SPLAT!', 'POW!', 'FWUMP!']), '#a81f22'); break;
      case 'wall': puff(e.x, e.y + 26, 12, 90, SHADE); break;
      case 'crack': puff(e.x, e.y, 12, 130, STUFF[e.mat][2]); break;
      case 'break': puff(e.x, e.y, 28, 190, STUFF[e.mat][2]); shake = Math.max(shake, 6); break;
      case 'dig': puff(e.x, e.y, 5, 80, SHADE); break;
      case 'dash': puff(e.x, e.y + 14, 10, 90, SHADE); break;
      case 'jump': say(e.x, e.y - 96, 'Jumped!', '#176130'); break;
      case 'flop': puff(e.x, e.y + 14, 16, 130, SHADE); mark(e.x, e.y + 16, 24); break;
      case 'point': puff(e.x, e.y, e.giant ? 26 : 14, 180, e.giant ? '#ffd23f' : TEAM[e.side ? 1 : 0].c); say(e.x, e.y - 50, e.giant ? '+3' : '+1', TEAM[e.side ? 1 : 0].d); break;
      case 'newmap': for (let i = 0; i < 9; i++) puff(80 + i * 140, 160 + (i * 197) % 480, 26, 220); shake = Math.max(shake, 7); break;
      case 'grab': puff(e.x, e.y, 14, 150, TEAM[e.side ? 1 : 0].c); say(e.x, e.y - 100, 'Got the flag!', TEAM[e.side ? 1 : 0].d); break;
      case 'drop': puff(e.x, e.y, 10, 120, TEAM[e.side ? 1 : 0].c); say(e.x, e.y - 110, 'Dropped!', TEAM[e.side ? 1 : 0].d); break;
      case 'flagback': puff(e.x, e.y, 22, 170, TEAM[e.side ? 1 : 0].c); say(e.x, e.y - 100, 'Flag is back!', TEAM[e.side ? 1 : 0].d); break;
      case 'needflag': say(e.x, e.y - 100, 'Get your flag first!', TEAM[e.side ? 1 : 0].d); break;
      case 'capture': puff(e.x, e.y, 50, 260, '#ffd23f'); shake = Math.max(shake, 8); say(e.x, e.y - 100, '+1', TEAM[e.side ? 1 : 0].d); break;
      case 'dent': puff(e.x, e.y - 20, 16, 150, '#fff'); puff(e.x, e.y - 20, 8, 120, SHADE); break;
      case 'crumble': puff(e.x, e.y - 20, 60, 260, SHADE); shake = Math.max(shake, 15); say(e.x, e.y - 100, 'CRASH!', '#a81f22'); break;
      case 'empty': say(e.x, e.y - 72, 'No snow!'); break;
      case 'heal': say(e.x, e.y - 72, '+1 heart', '#a81f22'); break;
      case 'revive': puff(e.x, e.y, 14, 120, '#ffc21a'); say(e.x, e.y - 72, 'Back up!'); break;
      case 'giant': say(e.x, e.y - 84, 'GIANT!'); break;
    }
  }

  function star(x, y) { rect(g, x - 1, y, 3, 1, '#ffc21a'); rect(g, x, y - 1, 1, 3, '#ffc21a'); rect(g, x, y, 1, 1, '#fff'); }

  // Which way to look: the way you move. Standing still keeps the last direction.
  function lookFor(a, p) {
    const ax = Math.abs(p.vx), ay = Math.abs(p.vy);
    if (Math.max(ax, ay) < 25) return;
    const across = a.look === 'left' || a.look === 'right';
    if (across ? ay > ax * 1.2 : ay >= ax * 0.83) a.look = p.vy < 0 ? 'up' : 'down'; // the slack stops flickering on diagonals
    else a.look = p.vx < 0 ? 'left' : 'right';
  }

  // Head first, stomach down: flying, then flat on the snow.
  function dive(p, a, x, y) {
    a.look = Math.abs(p.dx) >= Math.abs(p.dy) ? (p.dx < 0 ? 'left' : 'right') : p.dy < 0 ? 'up' : 'down';
    const side = a.look === 'left' || a.look === 'right', helmet = p.helmet && p.hearts > 1;
    const lift = p.dashT > 0 ? r0(Math.sin((1 - p.dashT / p.stats.dashTime) * Math.PI) * 13) : 0;
    g.globalAlpha = p.inv > 0 && Math.sin(t * 38) > 0.2 ? 0.35 : 1;
    g.save(); g.translate(x, y - 6 - lift);
    if (a.look === 'left') g.scale(-1, 1);
    if (side) g.rotate(Math.PI / 2); else if (a.look === 'down') g.rotate(Math.PI);
    // now "up" is the way the head points
    const tip = side ? -14 : -11; // fingertips
    for (const hx of side ? [2] : [-6, 3]) { rect(g, hx - 1, tip, 5, 9, INK); rect(g, hx, tip + 3, 3, 6, TEAM[team(p)].d); rect(g, hx, tip + 1, 3, 2, COMMON.m); }
    g.drawImage(sprite(team(p), side ? 'right' : 'up', p.dashT > 0 ? 1 : 0, helmet, false), -SW / 2, -9);
    g.restore(); g.globalAlpha = 1;
    if (!p.dashT && Math.hypot(p.vx, p.vy) > 60) puff(p.x, p.y + 16, 1, 60, SHADE);
    if (p.name && !carriers.has(p.id)) label(p.x, p.y - (side ? 54 : 70) - lift * PX, p.name, 20, TEAM[team(p)].d);
  }

  function person(p, dt) {
    if (p.boss) return boss(p, dt);
    let a = anim.get(p.id); if (!a) anim.set(p.id, a = { step: 0, look: p.side ? 'left' : 'right' });
    const flat = p.down || p.out, moving = !flat && Math.hypot(p.vx, p.vy) > 25;
    if (!flat) lookFor(a, p);
    a.step = moving ? a.step + dt * (p.action ? 5 : 9) : 0;
    const beat = Math.floor(a.step) % 4, frame = [0, 1, 0, 2][beat], bob = moving && beat % 2 ? 1 : 0;
    const x = r0(p.x / PX), y = r0((p.y + 20) / PX); // x centre, y at the boots
    const side = a.look === 'left' || a.look === 'right', flip = a.look === 'left', dir = side ? 'right' : a.look;
    const pic = sprite(team(p), dir, frame, p.helmet && p.hearts > 1, p.kind === 'bot' && p.side === 1);
    const lying = !flat && (p.dashT > 0 || p.proneT > p.stats.getUp * 0.3), rising = !flat && !lying && p.proneT > 0;
    blob(g, x + 1, y, flat || lying ? 10 : 7, 2, SHADE);
    if (lying) return dive(p, a, x, y);

    if (flat) {
      if (p.gone > 1.2 && Math.floor(p.gone * 14) % 2) return; // blink away
      g.save(); g.translate(x, y - 5); g.rotate(p.side ? Math.PI / 2 : -Math.PI / 2); g.drawImage(sprite(team(p), 'down', 0, false, false), -SW / 2, -SH / 2 | 0); g.restore();
      if (!p.gone) for (let i = 0; i < 3; i++) { const q = t * 4 + i * 2.1; star(r0(x + (p.side ? 7 : -7) + Math.cos(q) * 5), r0(y - 14 + Math.sin(q) * 2)); }
      if (p.down) { rect(g, x - 8, y - 20, 16, 4, INK); rect(g, x - 7, y - 19, 14, 2, '#fff'); rect(g, x - 7, y - 19, 14 * p.reviveT / S.REVIVE_TIME, 2, '#ffb000'); }
      if (p.name && !carriers.has(p.id)) label(p.x, p.y - 66, p.name, 20, TEAM[team(p)].d);
      return;
    }

    if (rising) { // on hands and knees: the legs are still tucked under
      g.globalAlpha = p.inv > 0 && Math.sin(t * 38) > 0.2 ? 0.35 : 1;
      g.save(); g.translate(x, y - 14); if (flip) g.scale(-1, 1); g.drawImage(pic, 0, 0, SW, 16, -SW / 2, 0, SW, 16); g.restore(); g.globalAlpha = 1;
      if (p.name && !carriers.has(p.id)) label(p.x, p.y - 54, p.name, 20, TEAM[team(p)].d);
      return;
    }

    const stamp = (dx, dy) => { g.save(); g.translate(x + dx, y - SH + 1 + dy); if (flip) g.scale(-1, 1); g.drawImage(pic, -SW / 2, 0); g.restore(); };
    g.globalAlpha = p.inv > 0 && Math.sin(t * 38) > 0.2 ? 0.35 : 1;

    // Snowball in hand; it goes up over the shoulder while charging.
    const lead = flip ? -1 : 1, r = p.giant ? 6 : 2, hold = p.ammo > 0 && !p.action;
    const hx = p.charging ? x - lead * r0(3 + p.charge * 5) : side ? x + lead * (r + 4) : x + (a.look === 'up' ? 1 : -1) * (r + 5);
    const hy = (p.charging ? y - 15 - r0(p.charge * 3) : y - 5) - (p.giant ? 4 : 0) - bob;
    const behind = a.look === 'up' && !p.charging;
    if (hold && behind) ball(hx, hy, r);
    stamp(0, -bob);
    if (hold && !behind) ball(hx, hy, r);
    if (p.action === 'dig') { // shovel swinging in front
      const up = Math.floor(t * 9) % 2 * 3, sx = x + lead * 7;
      rect(g, sx - 1, y - 13 - up, 3, 9, INK); rect(g, sx, y - 12 - up, 1, 8, '#8a5a34'); rect(g, sx - 2, y - 5 - up, 5, 6, INK); rect(g, sx - 1, y - 4 - up, 3, 4, '#aab6d3');
    } else if (p.action === 'scoop') { const k = Math.floor(t * 8) % 2; rect(g, x + lead * 6, y - 1 - k * 2, 2, 2, '#fff'); rect(g, x + lead * 8, y - 3 + k * 2, 1, 1, SHADE); }
    g.globalAlpha = 1;

    if (p.shield > 0) { const q = Math.floor(t * 4) % 2; for (let i = 0; i < 28; i++) { const v = i / 28 * Math.PI * 2; rect(g, x + Math.cos(v) * 12, y - 8 + Math.sin(v) * 13, 1, 1, (i + q) % 4 ? '#6cc4e4' : '#fff'); } }
    if (p.kind === 'human') { // snowballs left, then dash
      const n = p.stats.pocket, left = x - r0((n * 3 - 1) / 2);
      rect(g, left - 1, y + 3, n * 3 + 1, 4, '#5663b0');
      for (let i = 0; i < n; i++) rect(g, left + i * 3, y + 4, 2, 2, i < p.ammo ? '#fff' : '#8f9ad8');
      const ready = 1 - p.dashCd / p.stats.dashCd;
      rect(g, x - 5, y + 8, 11, 1, SHADE); rect(g, x - 5, y + 8, 11 * ready, 1, ready >= 1 ? '#12805f' : '#5663b0');
    }
    if (p.charging) { rect(g, x - 7, y - 24, 14, 4, INK); rect(g, x - 6, y - 23, Math.max(1, 12 * p.charge), 2, p.charge >= 1 ? '#ff7a1a' : '#ffd23f'); }
    if (p.name && !carriers.has(p.id)) label(p.x, p.y - (p.charging ? 80 : 66), p.name, 20, TEAM[team(p)].d);
  }

  // Walls are drawn row by row, so you can stand inside a hideout. Each brick is 2x2 art pixels plus some height.
  function wallRows(o) {
    const left = r0((o.x - o.hw) / PX), top = r0((o.y - o.hh) / PX), look = STUFF[o.mat], has = (c, r) => c >= 0 && r >= 0 && c < o.cols && r < o.rows && o.bricks[r * o.cols + c] > 0;
    return Array.from({ length: o.rows }, (_, r) => [o.y - o.hh + r * S.BRICK - 14, () => {
      const y = top + r * 2 - 3;
      for (let c = 0; c < o.cols; c++) {
        if (!has(c, r)) continue;
        const x = left + c * 2, i = r * o.cols + c, open = !has(c, r + 1);
        if (open) rect(g, x + 1, y + 5, 3, 2, SHADE);
        const light = o.mat === 'wood' ? r % 2 : (Math.floor(r / 2) + Math.floor((c + (Math.floor(r / 2) % 2)) / 2)) % 2;
        rect(g, x, y, 2, 2, o.bricks[i] < o.tough ? look[3] : look[light ? 1 : 0]);
        if (open) { rect(g, x, y + 2, 2, 3, look[2]); rect(g, x, y + 5, 2, 1, INK); }
        const h = open ? 6 : 2;
        if (!has(c, r - 1)) rect(g, x, y - 1, 2, 1, INK);
        if (!has(c - 1, r)) rect(g, x - 1, y, 1, h, INK);
        if (!has(c + 1, r)) rect(g, x + 2, y, 1, h, INK);
      }
    }]);
  }

  // Bosses are painted onto their own little canvas so they can squash and flash.
  const bossPic = document.createElement('canvas'); bossPic.width = 48; bossPic.height = 48;
  const bg2 = bossPic.getContext('2d');
  function drawBoss(p, step, angry, up) {
    const c = bg2, B = (x, y, rx, ry, col) => { blob(c, x, y, rx + 1, ry + 1, INK); blob(c, x, y, rx, ry, col); }, R = (x, y, w, h, col) => rect(c, x, y, w, h, col), O = (x, y, w, h, col) => { R(x - 1, y - 1, w + 2, h + 2, INK); R(x, y, w, h, col); };
    c.clearRect(0, 0, 48, 48);
    const eye = angry ? '#ff2a1f' : INK, arm = up ? -9 : 0; // faces left
    if (p.boss === 'frosty') {
      for (const [x, d] of [[9, -1], [39, 1]]) for (let i = 0; i < 9; i++) R(x + d * i * 0.8, 28 - i * (up ? 1.6 : 0.5), 2, 2, '#5b3524');
      B(24, 37, 14, 9, '#fff'); blob(c, 28, 40, 9, 5, SOFT); B(24, 25, 10, 8, '#fff'); blob(c, 27, 27, 6, 4, SOFT);
      R(15, 19, 19, 3, '#e63b2e'); R(28, 21, 4, 8, '#a81f22');
      B(24, 13, 8, 7, '#fff'); O(17, 3, 15, 3, '#34335a'); O(19, -3, 11, 7, '#34335a'); R(19, 2, 11, 2, '#e63b2e');
      R(18, 11, 3, 3, eye); R(25, 11, 3, 3, eye); R(17, 9, 4, 1, INK); R(25, 9, 4, 1, INK);
      R(12, 14, 9, 2, '#ff8a1f'); R(18, 17, 8, 1, INK); for (const y of [25, 30, 35, 40]) R(20, y, 2, 2, INK);
    } else if (p.boss === 'yeti') {
      O(13 + step, 40, 9, 5, '#8fb4e8'); O(27 - step, 40, 9, 5, '#8fb4e8');
      B(24, 29, 15, 13, '#dbe9ff'); blob(c, 28, 32, 10, 8, '#b5cdf5'); blob(c, 22, 31, 8, 8, '#f4f9ff');
      for (const x of [6, 36]) { O(x, 24 + arm, 6, 15, '#dbe9ff'); O(x, 38 + arm, 6, 4, '#5f86c9'); }
      B(23, 14, 11, 9, '#dbe9ff'); blob(c, 21, 15, 8, 6, '#6f97dc');
      for (const x of [10, 32]) { R(x, 1, 4, 8, INK); R(x + 1, 2, 2, 7, '#ffe9b8'); }
      R(16, 12, 3, 3, '#fff'); R(24, 12, 3, 3, '#fff'); R(16, 13, 2, 2, eye); R(24, 13, 2, 2, eye); R(15, 10, 5, 1, INK); R(23, 10, 5, 1, INK);
      R(16, 18, 11, 3, INK); R(17, 18, 2, 2, '#fff'); R(24, 18, 2, 2, '#fff');
      for (const [x, y] of [[14, 33], [20, 37], [30, 35], [33, 27], [18, 27]]) R(x, y, 3, 1, '#8fb4e8');
    } else {
      for (let j = 0; j < 24; j++) { const q = 8 + r0(j * 0.36); R(24 - q - 1, 21 + j, q * 2 + 3, 1, INK); R(24 - q, 21 + j, q * 2 + 1, 1, '#4456c9'); R(26, 21 + j, q - 2, 1, '#2f3d9c'); }
      R(22, 22, 4, 22, '#c9eefb'); R(8, 43, 33, 3, '#fff'); R(8, 46, 33, 1, INK); B(24, 23, 11, 3, '#fff');
      for (const x of [8, 35]) O(x, 25 + arm, 5, 10, '#4456c9');
      O(6, 7 + arm, 2, 34, '#6cc4e4'); O(3, 2 + arm, 8, 7, '#c9eefb'); R(5, 3 + arm, 2, 3, '#fff');
      B(24, 14, 8, 7, '#a9d4f5'); for (let j = 0; j < 9; j++) R(17 + j * 0.6, 17 + j, 13 - j * 1.3, 1, '#fff');
      R(18, 13, 3, 2, eye); R(25, 13, 3, 2, eye); R(17, 11, 4, 1, '#fff'); R(25, 11, 4, 1, '#fff');
      O(16, 5, 17, 4, '#ffd23f'); for (const x of [16, 23, 30]) O(x, 1, 3, 5, '#ffd23f'); R(23, 6, 3, 2, '#e63b2e');
    }
  }
  function boss(p, dt) {
    let a = anim.get(p.id); if (!a) anim.set(p.id, a = { step: 0 });
    const moving = Math.hypot(p.vx, p.vy) > 20; a.step += moving ? dt * 5 : 0;
    const x = r0(p.x / PX), y = r0((p.y + 44) / PX), wind = p.cast ? 1 - p.castT / S.WINDUP : 0, hop = moving ? Math.floor(a.step) % 2 : 0;
    drawBoss(p, hop ? 1 : -1, p.hearts <= p.full / 2, wind > 0);
    if (p.inv > 0.12 && !p.out) { bg2.globalCompositeOperation = 'source-atop'; rect(bg2, 0, 0, 48, 48, '#ff8d80'); bg2.globalCompositeOperation = 'source-over'; }
    const melt = p.out ? Math.min(1, (p.gone || 0) / 1.3) : 0, h = r0(48 * (1 - melt * 0.9)) - (wind > 0 && wind < 0.5 ? 3 : 0), wide = 48 + r0(melt * 14);
    blob(g, x + 2, y, 16 + melt * 6, 3, SHADE);
    const wob = wind > 0.5 && !calm?.matches ? Math.floor(t * 30) % 2 : 0;
    g.save(); g.translate(x + wob, y - h + 1 - hop); if (Math.cos(p.face) > 0) g.scale(-1, 1); g.drawImage(bossPic, -wide / 2, 0, wide, h); g.restore();
    if (wind) { rect(g, x - 11, y - 54, 22, 4, INK); rect(g, x - 10, y - 53, 20 * wind, 2, '#ff4a2e'); }
  }

  function pileAt(o) {
    const x = r0(o.x / PX), y = r0(o.y / PX) + 3, h = 4 + r0(o.n * 0.6), w = 5 + r0(o.n * 0.5);
    rect(g, x - w + 2, y, w * 2 + 1, 2, SHADE);
    const half = j => r0(w * Math.sqrt(Math.max(0, 1 - (Math.max(0, j) / h) ** 2)));
    for (let j = -1; j <= h; j++) rect(g, x - half(j - 1) - 1, y - j, half(j - 1) * 2 + 3, 1, '#5663b0');
    for (let j = 0; j < h; j++) rect(g, x - half(j), y - j, half(j) * 2 + 1, 1, '#fff');
    for (let j = 0; j < h - 1; j++) rect(g, x + r0(w * 0.4), y - j, r0(w * Math.sqrt(1 - (j / h) ** 2)) - r0(w * 0.4) + 1, 1, SOFT);
    label(o.x, o.y + 14, String(o.n), 20, '#1c3c9e');
  }

  function targetAt(o) {
    if (o.hit) return;
    const x = r0(o.x / PX), y = r0(o.y / PX), pop = Math.min(1, o.t * 6), going = o.life - o.t < 1.2 && Math.floor(t * 8) % 2, q = Math.max(1, r0(o.r / PX * pop));
    blob(g, x, y + q + 5, q, 2, SHADE); rect(g, x - 1, y + q, 3, 5, INK);
    const team = TEAM[o.side], cols = o.gold ? ['#ffd23f', '#fff7cf', '#ffb01f'] : [team.c, '#fff', team.c];
    blob(g, x, y, q + 1, q + 1, INK); if (going) return blob(g, x, y, q, q, '#fff');
    blob(g, x, y, q, q, cols[0]); blob(g, x, y, r0(q * 0.68), r0(q * 0.68), cols[1]); blob(g, x, y, r0(q * 0.34), r0(q * 0.34), cols[2]);
  }
  function baseAt(w, side) {
    const o = S.baseOf(w, side), x = r0(o.x / PX), y = r0(o.y / PX) + 4, col = TEAM[side];
    blob(g, x, y, 14, 9, col.d); blob(g, x, y, 13, 8, col.c); blob(g, x, y, 11, 6, '#fff'); blob(g, x, y, 9, 5, SOFT);
  }
  function flagAt(w, f) {
    const p = w.players.find(q => q.id === f.by), col = TEAM[f.side], dir = f.side ? -1 : 1;
    const x = r0((p ? p.x : f.x) / PX) - (p ? dir * 5 : 0), y = r0((p ? p.y - 14 : f.y) / PX) + 5, lying = !p && !f.home;
    if (!p) blob(g, x + 1, y, 5, 2, SHADE);
    const h = lying ? 17 : 24;
    rect(g, x - 1, y - h - 1, 3, h + 2, INK); rect(g, x, y - h, 1, h, '#ffd23f');
    for (let i = 0; i < 13; i++) { const wave = r0(Math.sin(t * 7 - i * 0.55) * 1.3 * Math.min(1, i / 4)), cx = x + dir * (i + 2); rect(g, cx, y - h - 1 + wave, 1, 11, INK); rect(g, cx, y - h + wave, 1, 9, i > 11 ? INK : i % 6 < 3 ? col.c : col.d); }
    if (lying) { const q = 9 + r0(Math.abs(Math.sin(t * 4)) * 2); for (let i = 0; i < 16; i++) { const v = i / 16 * Math.PI * 2; if (i % 4 < 2) rect(g, x + Math.cos(v) * q, y + Math.sin(v) * q * 0.6, 1, 1, col.c); } }
  }
  function snowman(o) {
    const x = r0(o.x / PX), y = r0(o.y / PX) + 9, f = o.hp / o.full, team = TEAM[o.side], d = o.side ? -1 : 1;
    blob(g, x + 1, y + 1, 12, 3, SHADE);
    if (f <= 0) { blob(g, x, y - 2, 12, 4, INK); blob(g, x, y - 2, 11, 3, '#fff'); rect(g, x - 5, y - 7, 9, 3, team.c); return; }
    const ballAt = (yy, r) => { blob(g, x, yy, r + 1, r + 1, INK); blob(g, x, yy, r, r, '#fff'); blob(g, x - d * 2, yy + 2, Math.max(1, r - 3), Math.max(1, r - 4), SOFT); };
    const low = 8 + r0(f * 2), mid = 5 + r0(f * 2), h = r0(f * 3);
    ballAt(y - low + 1, low); ballAt(y - low - mid - 3 - h, mid);
    const hy = y - low - mid * 2 - 7 - h; ballAt(hy, 5);
    rect(g, x - 5, hy + 4, 11, 3, team.c); rect(g, x - d * 4, hy + 6, 3, 5, team.d);
    rect(g, x - 6, hy - 5, 13, 2, INK); rect(g, x - 4, hy - 11, 9, 7, INK); rect(g, x - 3, hy - 10, 7, 5, team.d); rect(g, x - 3, hy - 6, 7, 1, team.s);
    rect(g, x + d * 2, hy - 1, 1, 2, INK); rect(g, x - d, hy - 1, 1, 2, INK); for (let i = 0; i < 4; i++) rect(g, x + d * (2 + i), hy + 1, 1, i < 2 ? 2 : 1, '#ff8a1f');
    rect(g, x - 11, hy - 17, 23, 4, INK); rect(g, x - 10, hy - 16, Math.ceil(21 * f), 2, f > 0.35 ? '#5fd068' : '#ff4a2e');
  }

  function draw(w, dt, aim) {
    t += dt; texts = [];
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    shake = Math.max(0, shake - dt * 38);
    g.drawImage(bg, 0, 0); g.drawImage(marks, 0, 0);
    if (shake && dt && !calm?.matches) g.translate(r0((Math.random() - 0.5) * shake / 3), r0((Math.random() - 0.5) * shake / 3));

    for (const d of w.drops) { // where falling snow will land
      const f = 1 - Math.max(0, d.t) / d.full, x = d.x / PX, y = d.y / PX + 4, q = d.r / PX;
      for (let i = 0; i < 32; i++) { const v = i / 32 * Math.PI * 2; rect(g, x + Math.cos(v) * q, y + Math.sin(v) * q * 0.7, 1, 1, i % 4 < 2 ? '#e63b2e' : '#ff9d8f'); }
      blob(g, x, y, q * f, q * f * 0.7, '#8f9ad8');
    }
    for (const o of w.pickups) { const x = r0(o.x / PX), y = r0(o.y / PX), b = r0(Math.sin(t * 4)); blob(g, x + 1, y + 7, 7, 2, SHADE); ball(x, y + b, 6); star(x + 6, y - 6 + b); }
    carriers = new Set(w.flags.map(f => f.by).filter(id => id !== null));
    if (w.flags.length) { baseAt(w, 0); baseAt(w, 1); }
    const things = [...w.flags.map(f => [(w.players.find(q => q.id === f.by)?.y ?? f.y) - 1, () => flagAt(w, f)]), ...w.targets.map(o => [o.y, () => targetAt(o)]), ...w.snowmen.map(o => [o.y + 30, () => snowman(o)]), ...w.walls.flatMap(wallRows), ...w.piles.map(o => [o.y, () => pileAt(o)]), ...w.players.map(p => [p.down || p.out ? p.y - 20 : p.y, () => person(p, dt)])];
    things.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());

    for (const b of w.balls) {
      const f = b.t / b.life, z = Math.sin(Math.min(1, f) * Math.PI) * 20 + 10 * (1 - f), r = Math.max(b.mini ? 1 : 2, r0(b.r / PX));
      const x = b.x / PX, y = (b.y - z) / PX, v = Math.hypot(b.vx, b.vy) || 1;
      blob(g, x + 1, b.y / PX + 4, r, r > 3 ? 2 : 1, SHADE);
      for (let i = 1; i < 4; i++) rect(g, x - (b.vx / v) * i * (r + 2) - 1, y - (b.vy / v) * i * (r + 2) - 1, 4 - i, 4 - i, i > 2 ? SHADE : '#8f9ad8');
      ball(x, y, r);
    }
    for (const d of w.drops) if (d.t < 0.5) ball(d.x / PX, d.y / PX - d.t * 300, 8);
    bits = bits.filter(b => (b.t += dt) < b.life);
    for (const b of bits) { b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; rect(g, b.x / PX, b.y / PX, b.r, b.r, b.col); }

    const storm = w.windT > 0;
    if (storm) { g.fillStyle = 'rgba(205,213,250,.38)'; g.fillRect(-9, -9, LW + 18, LH + 18); }
    for (const s of snow) {
      s.y = (s.y + (s.v + (storm ? w.wind * 0.6 : 0)) * dt + LH) % LH; s.x = (s.x + (storm ? 40 : 3) * dt) % LW;
      if (storm) for (let i = 0; i < 3; i++) rect(g, s.x - i, s.y - Math.sign(w.wind) * i * 2, 1, 2, '#8f9ad8');
      else rect(g, s.x, s.y, s.s, s.s, s.y < 24 ? '#fff' : '#c3cbf5');
    }
    if (aim) {
      const x = r0(aim.x / PX), y = r0(aim.y / PX);
      for (const [dx, dy, ww, hh] of [[-6, 0, 4, 1], [3, 0, 4, 1], [0, -6, 1, 4], [0, 3, 1, 4], [0, 0, 1, 1]]) { rect(g, x + dx - 1, y + dy - 1, ww + 2, hh + 2, '#fff'); }
      for (const [dx, dy, ww, hh] of [[-6, 0, 4, 1], [3, 0, 4, 1], [0, -6, 1, 4], [0, 3, 1, 4], [0, 0, 1, 1]]) rect(g, x + dx, y + dy, ww, hh, '#c4161c');
    }

    // Blow it up with hard edges, then put readable text on top.
    out.setTransform(1, 0, 0, 1, 0, 0); out.imageSmoothingEnabled = false;
    out.drawImage(low, 0, 0, cv.width, cv.height);
    const k = cv.width / W; out.setTransform(k, 0, 0, k, 0, 0); out.textAlign = 'center'; out.lineJoin = 'miter'; out.miterLimit = 2;
    floats = floats.filter(f => (f.t += dt) < 0.9);
    for (const f of floats) if (f.t >= 0) label(f.x, f.y - Math.floor(f.t * 9) * PX, f.text, f.t < 0.06 ? 24 : 40, f.col);
    for (const o of texts) { out.font = `${Math.round(o.size * 1.3)}px "Jersey 10", monospace`; out.lineWidth = o.size / 4; out.strokeStyle = '#fff'; out.strokeText(o.text, o.x, o.y); out.fillStyle = o.col; out.fillText(o.text, o.x, o.y); }
  }

  // Pixel pictures for the menus, as SVG with an automatic dark outline.
  function art(rows, pal, cls = '') {
    const W2 = rows[0].length + 2, H2 = rows.length + 2, ink = new Set(), by = {};
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2], [1, 1]]) ink.add(`M${x + dx} ${y + dy}h1v1h-1z`);
      (by[ch] ||= []).push(`M${x + 1} ${y + 1}h1v1h-1z`);
    }));
    const paths = Object.entries(by).map(([ch, d]) => `<path fill="${pal[ch]}" d="${d.join('')}"/>`).join('');
    return `<svg class="${cls}" viewBox="0 0 ${W2} ${H2}" shape-rendering="crispEdges" aria-hidden="true"><path fill="${INK}" d="${[...ink].join('')}"/>${paths}</svg>`;
  }
  const colours = side => ({ ...COMMON, ...TEAM[side] });
  const face = (side, cls) => art([...HAT, ...BODY.down.slice(0, 4)], colours(side), cls);
  const figure = (side, cls) => art([...HAT, ...BODY.right, ...LEGS.side[0]], colours(side), cls);
  root.View = { init, reset, repaint: paintField, preview, event, draw, art, face, figure };
})(window);
