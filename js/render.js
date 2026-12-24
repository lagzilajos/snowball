// Draws a world onto the canvas. Never changes the rules.
(function (root) {
  const S = root.Sim, { W, H, MID, R } = S;
  const TEAM = [{ coat: '#e63b2e', dark: '#a81f22', scarf: '#ffd23f' }, { coat: '#2456d6', dark: '#17348f', scarf: '#ff9ec4' }];
  const SHADE = '#b9c0ee', calm = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  let cv, g, bg, marks, mg, bits = [], floats = [], shake = 0, snow = [], anim = new Map(), t = 0;

  const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const ell = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, 7); c.fillStyle = fill; c.fill(); };
  const box = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };

  function pine(c, x, y, s) {
    ell(c, x + 20 * s, y + 3 * s, 48 * s, 11 * s, SHADE);
    c.fillStyle = '#5b3524'; c.fillRect(x - 6 * s, y - 16 * s, 12 * s, 18 * s);
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * s, b = y - (12 + i * 28) * s, h = 48 * s;
      const tri = (l, r, col) => { c.beginPath(); c.moveTo(x, b - h); c.quadraticCurveTo(x + l * 0.35, b - h * 0.4, x + l, b); c.quadraticCurveTo(x, b + 9 * s, x + r, b); c.quadraticCurveTo(x + r * 0.35, b - h * 0.4, x, b - h); c.fillStyle = col; c.fill(); };
      tri(-w, w, '#17604e'); tri(0, w, '#0e4438');
      c.beginPath(); c.moveTo(x, b - h); c.quadraticCurveTo(x - w * 0.3, b - h * 0.45, x - w * 0.62, b - h * 0.3); c.quadraticCurveTo(x - w * 0.2, b - h * 0.38, x + w * 0.3, b - h * 0.48); c.closePath(); c.fillStyle = '#fff'; c.fill();
    }
  }

  function paintField(w) {
    bg = layer(); marks = layer(); mg = marks.getContext('2d');
    const c = bg.getContext('2d'), rnd = S.makeRng(Math.floor(w.rng() * 1e9));
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#e6e9ff'); sky.addColorStop(0.35, '#fafbff'); sky.addColorStop(1, '#fff');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { // soft drifts
      const x = rnd() * W, y = 110 + rnd() * 590, r = 40 + rnd() * 80;
      ell(c, x, y + 7, r, r * 0.17, '#e4e8fc'); ell(c, x, y, r, r * 0.17, '#fdfdff');
    }
    for (const i of w.ice) {
      ell(c, i.x, i.y + 5, i.rx + 5, i.ry + 4, SHADE);
      const ig = c.createLinearGradient(i.x - i.rx, i.y - i.ry, i.x + i.rx, i.y + i.ry);
      ig.addColorStop(0, '#c4f1fb'); ig.addColorStop(1, '#6fc7e6'); ell(c, i.x, i.y, i.rx, i.ry, ig);
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round';
      for (const [a, b, l] of [[-0.5, -0.1, 0.35], [-0.35, 0.15, 0.2], [0.2, 0.3, 0.3]]) { c.beginPath(); c.moveTo(i.x + a * i.rx, i.y + b * i.ry); c.lineTo(i.x + (a + l) * i.rx, i.y + (b - 0.3) * i.ry); c.stroke(); }
    }
    // middle: a trodden trench with candy-cane posts and a rope
    box(c, MID - 13, 78, 26, H - 78, 0, '#dfe3fa'); box(c, MID - 13, 78, 8, H - 78, 0, '#c6cdf2');
    c.strokeStyle = '#7a4a2f'; c.lineWidth = 4; c.beginPath(); c.moveTo(MID, 92);
    for (let y = 92; y < H; y += 104) c.quadraticCurveTo(MID + 13, y + 52, MID, y + 104);
    c.stroke();
    for (let y = 92; y < H; y += 104) {
      ell(c, MID + 12, y + 19, 18, 5, SHADE);
      box(c, MID - 7, y - 20, 14, 40, 6, '#fff');
      c.save(); c.beginPath(); c.roundRect(MID - 7, y - 20, 14, 40, 6); c.clip();
      c.fillStyle = '#e63b2e'; for (let k = -30; k < 40; k += 15) { c.beginPath(); c.moveTo(MID - 8, y + k); c.lineTo(MID + 8, y + k - 9); c.lineTo(MID + 8, y + k - 2); c.lineTo(MID - 8, y + k + 7); c.fill(); }
      c.restore(); ell(c, MID, y - 20, 9, 5, '#fff');
    }
    // forest along the top
    c.fillStyle = '#0f3d37'; c.fillRect(0, 0, W, 34);
    for (let x = -10; x < W + 40; x += 46) pine(c, x + rnd() * 18, 52 + rnd() * 6, 0.62 + rnd() * 0.14);
    for (let x = 10; x < W + 40; x += 92) pine(c, x + rnd() * 30, 76 + rnd() * 4, 0.8 + rnd() * 0.15);
  }

  function init(canvas) {
    cv = canvas; g = cv.getContext('2d');
    for (let i = 0; i < 170; i++) snow.push({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 2.6, v: 25 + Math.random() * 50 });
  }
  function reset(w) { bits = []; floats = []; shake = 0; anim = new Map(); paintField(w); }

  function puff(x, y, n, pow, col = '#fff') {
    for (let i = 0; i < n && bits.length < 500; i++) {
      const a = Math.random() * 7, v = pow * (0.3 + Math.random());
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - pow * 0.4, r: 2 + Math.random() * 5, life: 0.35 + Math.random() * 0.4, t: 0, col });
    }
  }
  function mark(x, y, r) {
    for (let i = 0; i < 7; i++) { const a = Math.random() * 7, d = r * Math.random() * 1.5; ell(mg, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r * 0.4, r * 0.24, 'rgba(185,192,238,.4)'); }
  }
  const say = (x, y, text, col = '#17348f') => floats.push({ x, y, text, col, t: 0 });
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function event(e) {
    switch (e.type) {
      case 'splat': puff(e.x, e.y, e.giant ? 34 : 9, e.giant ? 240 : 110, '#cfd6f7'); mark(e.x, e.y, e.giant ? 32 : 11); if (e.giant) shake = Math.max(shake, 9); break;
      case 'hit': puff(e.x, e.y, 20, 190, '#cfd6f7'); shake = Math.max(shake, 9); say(e.x, e.y - 60, pick(['Oof!', 'Ow!', 'Brrr!']), '#a81f22'); break;
      case 'knock': puff(e.x, e.y, 38, 260, '#cfd6f7'); mark(e.x, e.y + 10, 26); shake = Math.max(shake, 15); say(e.x, e.y - 60, pick(['BONK!', 'SPLAT!', 'POW!', 'FWUMP!']), '#a81f22'); break;
      case 'wall': puff(e.x, e.y + 26, 12, 90, '#cfd6f7'); break;
      case 'crack': puff(e.x, e.y, 9, 120, '#a9dcf0'); break;
      case 'break': puff(e.x, e.y, 28, 190, '#a9dcf0'); shake = Math.max(shake, 6); break;
      case 'dig': puff(e.x, e.y, 5, 80, '#cfd6f7'); break;
      case 'dash': puff(e.x, e.y + 14, 10, 90, '#cfd6f7'); break;
      case 'empty': say(e.x, e.y - 60, 'No snow!'); break;
      case 'heal': say(e.x, e.y - 60, '+1 heart', '#a81f22'); break;
      case 'revive': puff(e.x, e.y, 14, 120, '#ffd23f'); say(e.x, e.y - 60, 'Back up!'); break;
      case 'giant': say(e.x, e.y - 74, 'GIANT!'); break;
    }
  }

  function ball(x, y, r) {
    ell(g, x, y, r, r, '#aab4ec'); ell(g, x - r * 0.1, y - r * 0.12, r * 0.86, r * 0.86, '#f3f5ff'); ell(g, x - r * 0.3, y - r * 0.35, r * 0.38, r * 0.3, '#fff');
    g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = '#6f7cc4'; g.lineWidth = 1.5; g.stroke();
  }

  function person(w, p) {
    const c = TEAM[p.side], dir = Math.cos(p.face) < 0 ? -1 : 1, moving = Math.hypot(p.vx, p.vy) > 25;
    let a = anim.get(p.id); if (!a) anim.set(p.id, a = { step: 0, fall: 0 });
    const flat = p.down || p.out;
    a.step += moving ? 0.27 : 0; a.fall += ((flat ? 1 : 0) - a.fall) * 0.25;
    const bob = moving ? Math.abs(Math.sin(a.step)) * 4 : Math.sin(t * 3 + p.id) * 1;
    ell(g, p.x + 7, p.y + 21, 25, 9, SHADE);

    if (p.dashT > 0) for (let i = 1; i < 4; i++) { g.globalAlpha = 0.28 - i * 0.07; ell(g, p.x - p.dx * i * 22, p.y - p.dy * i * 22 - 8, 18, 25, c.coat); } // blur trail
    g.globalAlpha = p.inv > 0 && !flat && Math.sin(t * 38) > 0.2 ? 0.4 : 1;
    if (p.gone > 1.4) g.globalAlpha = Math.max(0, (2 - p.gone) / 0.6);

    g.save(); g.translate(p.x, p.y + 18); g.rotate(-dir * a.fall * 1.45); g.scale(dir, 1); // always drawn facing right
    // boots
    const st = moving ? Math.sin(a.step) * 7 : 0;
    box(g, -13 + st, -9, 13, 11, 4, '#3a2a35'); box(g, 1 - st, -9, 13, 11, 4, '#3a2a35');
    g.translate(0, -bob);
    // shovel on the back, or in hand
    g.save();
    if (p.action === 'dig') { g.translate(17, -20); g.rotate(0.6 + Math.sin(t * 20) * 0.45); } else { g.translate(-14, -24); g.rotate(-0.5); }
    box(g, -2.5, -26, 5, 44, 2, '#8a5a34'); box(g, -8, 15, 16, 19, 5, '#7b88a8'); box(g, -8, 15, 6, 19, 3, '#aab6d3'); box(g, -7, -30, 14, 5, 2, '#5b3524');
    g.restore();
    // scarf tail
    g.beginPath(); g.moveTo(-8, -31); g.quadraticCurveTo(-24, -34 + Math.sin(t * 9 + p.id) * 4, -32, -25 + Math.sin(t * 9 + p.id + 1) * 6); g.strokeStyle = c.scarf; g.lineWidth = 7; g.lineCap = 'round'; g.stroke();
    // puffy coat
    box(g, -17, -35, 34, 31, 13, c.coat);
    g.save(); g.beginPath(); g.roundRect(-17, -35, 34, 31, 13); g.clip(); g.fillStyle = c.dark; g.fillRect(-17, -35, 10, 31); g.fillRect(-17, -21, 34, 2.5); g.fillRect(-17, -12, 34, 2.5); g.restore();
    box(g, -14, -36, 28, 8, 4, c.scarf);
    // head
    ell(g, 1, -45, 15, 14, '#f6c9a4'); ell(g, 9, -40, 4, 2.6, '#f08f86');
    if (flat) { g.strokeStyle = '#2a1c28'; g.lineWidth = 2; for (const x of [4, 12]) { g.beginPath(); g.moveTo(x - 2.5, -48); g.lineTo(x + 2.5, -43); g.moveTo(x + 2.5, -48); g.lineTo(x - 2.5, -43); g.stroke(); } }
    else { ell(g, 5, -46, 2, 3, '#2a1c28'); ell(g, 12, -46, 2, 3, '#2a1c28'); if (p.kind === 'bot' && p.side) { g.strokeStyle = '#2a1c28'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, -52); g.lineTo(7, -50); g.moveTo(15, -52); g.lineTo(10, -50); g.stroke(); } }
    if (p.helmet && p.hearts > 1) { // a bucket: takes one extra hit
      g.beginPath(); g.moveTo(-16, -51); g.lineTo(-11, -72); g.lineTo(13, -72); g.lineTo(18, -51); g.closePath(); g.fillStyle = '#8d99b8'; g.fill();
      g.beginPath(); g.moveTo(-16, -51); g.lineTo(-11, -72); g.lineTo(-4, -72); g.lineTo(-6, -51); g.fillStyle = '#68738f'; g.fill(); box(g, -18, -54, 38, 5, 2, '#c3cce2');
    } else {
      g.beginPath(); g.arc(1, -50, 15.5, Math.PI, 0); g.fillStyle = c.dark; g.fill(); box(g, -16, -54, 34, 8, 4, c.scarf); ell(g, 0, -67, 6.5, 6.5, '#fff'); ell(g, -2, -65, 3, 3, SHADE);
    }
    // throwing arm winds back with charge
    const back = p.charging ? p.charge : 0, hx = p.charging ? 6 - back * 24 : 15, hy = p.charging ? -30 - back * 12 : -19;
    g.beginPath(); g.moveTo(4, -26); g.lineTo(hx, hy); g.strokeStyle = c.dark; g.lineWidth = 9; g.stroke(); ell(g, hx, hy, 6, 6, '#3a2a35');
    if (p.ammo > 0 && !flat && !p.action) ball(hx + (p.charging ? -3 : 4), hy - (p.giant ? 24 : 7), p.giant ? 25 : 8);
    g.restore(); g.globalAlpha = 1;

    if (flat) {
      if (!p.gone) for (let i = 0; i < 3; i++) { const q = t * 4 + i * 2.1; star(p.x - dir * 38 + Math.cos(q) * 19, p.y - 14 + Math.sin(q) * 7, 5); }
      if (p.down) { ring(p.x, p.y - 46, 13, 1, '#d5daf5'); ring(p.x, p.y - 46, 13, p.reviveT / S.REVIVE_TIME, '#e9a400'); }
      return;
    }
    // under the feet: snowballs left, then dash
    if (p.kind === 'human') {
      const n = p.stats.pocket, gap = Math.min(11, 60 / n);
      for (let i = 0; i < n; i++) { const x = p.x + (i - (n - 1) / 2) * gap; ell(g, x, p.y + 35, 4.6, 4.6, '#6f7cc4'); ell(g, x, p.y + 35, 3.2, 3.2, i < p.ammo ? '#fff' : '#a3adea'); }
      const ready = 1 - p.dashCd / p.stats.dashCd;
      box(g, p.x - 20, p.y + 43, 40, 5, 2.5, '#c6cdf2'); if (ready > 0.08) box(g, p.x - 20, p.y + 43, 40 * ready, 5, 2.5, ready >= 1 ? '#17604e' : '#8f9ad8');
    }
    if (p.charging) { box(g, p.x - 24, p.y - 66, 48, 8, 4, '#17348f'); box(g, p.x - 22, p.y - 64, Math.max(4, 44 * p.charge), 4, 2, p.charge >= 1 ? '#ff7a1a' : '#ffd23f'); }
    if (p.name) { g.font = '700 17px Nunito, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(p.name, p.x, p.y - 74); g.fillStyle = c.dark; g.fillText(p.name, p.x, p.y - 74); }
  }
  function star(x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.628 - 1.57, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = '#ffc21a'; g.fill(); g.strokeStyle = '#8a5a00'; g.lineWidth = 1; g.stroke(); }
  function ring(x, y, r, f, col) { g.beginPath(); g.arc(x, y, r, -1.57, -1.57 + f * 6.283); g.strokeStyle = col; g.lineWidth = 6; g.lineCap = 'butt'; g.stroke(); }

  function wallAt(o) {
    ell(g, o.x + 9, o.y + o.hh - 2, 24, 9, SHADE);
    const n = 4, h = (o.hh * 2) / n, hurt = 1 - o.hp / o.max;
    for (let i = 0; i < n; i++) {
      const y = o.y - o.hh + i * h - 9;
      box(g, o.x - 14, y, 28, h + 7, 6, '#7fc4e4'); box(g, o.x - 14, y, 28, h, 6, '#d9f3fd'); box(g, o.x - 10, y + 3, 11, 5, 2.5, '#fff');
    }
    if (hurt > 0) { g.strokeStyle = '#2f7fae'; g.lineWidth = 2.5; g.lineCap = 'round'; for (let i = 0; i < Math.ceil(hurt * 5); i++) { const y = o.y - o.hh + 4 + i * 15; g.beginPath(); g.moveTo(o.x - 9 + (i % 2) * 13, y - 7); g.lineTo(o.x + (i % 2 ? -3 : 4), y); g.lineTo(o.x + (i % 2 ? 4 : -4), y + 8); g.stroke(); } }
  }
  function pileAt(o) {
    const r = 13 + o.n * 1.9; ell(g, o.x + 6, o.y + 12, r * 1.25, r * 0.5, SHADE);
    g.beginPath(); g.moveTo(o.x - r * 1.2, o.y + 12); g.quadraticCurveTo(o.x - r * 0.6, o.y - r * 1.25, o.x, o.y - r); g.quadraticCurveTo(o.x + r * 0.7, o.y - r * 1.1, o.x + r * 1.2, o.y + 12); g.quadraticCurveTo(o.x, o.y + 21, o.x - r * 1.2, o.y + 12);
    g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#8f9ad8'; g.lineWidth = 2; g.stroke();
    g.font = '700 16px Nunito, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#17348f'; g.fillText(o.n, o.x, o.y + 9);
  }

  function draw(w, dt, aim) {
    t += dt;
    const k = cv.width / W; g.setTransform(k, 0, 0, k, 0, 0);
    shake = Math.max(0, shake - dt * 38);
    if (shake && dt && !calm?.matches) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    g.drawImage(bg, 0, 0); g.drawImage(marks, 0, 0);

    for (const o of w.pickups) { const b = Math.sin(t * 4) * 4; ell(g, o.x + 5, o.y + 24, 28, 9, SHADE); ball(o.x, o.y + b, 26); star(o.x + 20, o.y - 22 + b, 9); }
    const things = [...w.walls.map(o => [o.y + 24, () => wallAt(o)]), ...w.piles.map(o => [o.y, () => pileAt(o)]), ...w.players.map(p => [p.down || p.out ? p.y - 20 : p.y, () => person(w, p)])];
    things.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());

    for (const b of w.balls) {
      const f = b.t / b.life, z = Math.sin(Math.min(1, f) * Math.PI) * 20 + 10 * (1 - f);
      ell(g, b.x + 5, b.y + 17, b.r * 1.05, b.r * 0.45, SHADE);
      const v = Math.hypot(b.vx, b.vy); g.strokeStyle = 'rgba(111,124,196,.3)'; g.lineWidth = b.r * 1.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x - (b.vx / v) * b.r * 3.5, b.y - z - (b.vy / v) * b.r * 3.5); g.lineTo(b.x, b.y - z); g.stroke();
      ball(b.x, b.y - z, b.r);
    }
    bits = bits.filter(b => (b.t += dt) < b.life);
    for (const b of bits) { b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; ell(g, b.x, b.y, b.r * (1 - b.t / b.life), b.r * (1 - b.t / b.life), b.col); }

    const storm = w.windT > 0;
    if (storm) { g.fillStyle = 'rgba(205,213,250,.38)'; g.fillRect(-20, -20, W + 40, H + 40); }
    for (const s of snow) {
      s.y += (s.v + (storm ? w.wind * 2.4 : 0)) * dt; s.x += (storm ? 160 : 12) * dt;
      s.x = (s.x + W) % W; s.y = (s.y + H) % H;
      if (storm) { g.strokeStyle = '#8f9ad8'; g.lineWidth = s.s * 0.8; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - 7, s.y - Math.sign(w.wind) * 21); g.stroke(); }
      else ell(g, s.x, s.y, s.s, s.s, 'rgba(160,170,230,.5)');
    }
    floats = floats.filter(f => (f.t += dt) < 0.9);
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const f of floats) { const z = Math.min(1, f.t * 9); g.font = `${Math.max(1, 34 * z)}px "Lilita One", Impact, sans-serif`; g.lineWidth = 8; g.strokeStyle = '#fff'; g.strokeText(f.text, f.x, f.y - f.t * 34); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y - f.t * 34); }
    if (aim) { g.strokeStyle = '#a81f22'; g.lineWidth = 3; g.beginPath(); g.arc(aim.x, aim.y, 13, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(aim.x + a * 8, aim.y + b * 8); g.lineTo(aim.x + a * 20, aim.y + b * 20); } g.stroke(); }
  }
  root.View = { init, reset, event, draw };
})(window);
