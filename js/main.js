// Menus, keyboard and mouse, and the match flow.
(function () {
  const S = window.Sim, V = window.Waves, B = window.Bots, $ = id => document.getElementById(id);
  const STEP = 1 / 60, POINTS = 5;
  const KEYS = [ // physical key positions, so other keyboard layouts work too
    { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', throw: 'KeyF', scoop: 'KeyG', shovel: 'KeyH', dash: 'Space' },
    { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', throw: 'KeyJ', scoop: 'KeyK', shovel: 'KeyL', dash: 'KeyM' },
  ];
  const SOLO = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', scoop: 'KeyE', shovel: 'KeyQ', dash: 'Space' };
  const USED = new Set([...KEYS, SOLO].flatMap(Object.values));

  const canvas = $('field'), held = new Set(), mouse = { x: 900, y: 380, left: false, right: false };
  let game = null, world = null, phase = 'menu', timer = 0, tick = 0, paused = false, muted = false, acc = 0;
  let best = 0; try { best = +localStorage.getItem('snowball-best') || 0; } catch { /* storage can be blocked */ }

  // ---------- pixel icons ----------
  const HEART = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  const ICONS = {
    dash: ['......##...', '#######.#..', '......#..#.', '####..#...#', '......#..#.', '#######.#..', '......##...'],
    scoop: ['....###....', '...#####...', '...#####...', '....###....', '#.........#', '##.......##', '###########', '.#########.', '..#######..'],
    pocket: ['..##...##..', '.####.####.', '.####.####.', '###########', '...........', '###########', '###########', '.#########.', '..#######..'],
    throw: ['.......###.', '......#####', '..#...#####', '.#..#..###.', '#..#.......', '..#..#.....', '.#..#......', '...#.......', '..#........'],
    ball: ['...#####...', '..#######..', '.##..#####.', '.#..######.', '.#.#######.', '.#########.', '.#########.', '..#######..', '...#####...'],
    boot: ['..#####....', '..#####....', '...........', '..#####....', '..#####....', '..#######..', '..########.', '..########.', '...........', '.##########'],
    heart: HEART,
    split: ['........##.', '......#.##.', '....#......', '..#........', '##.#.#.#.##', '##.#.#.#.##', '..#........', '....#......', '......#.##.', '........##.'],
    wall: ['#####.#####', '#####.#####', '...........', '##.#####.##', '##.#####.##', '...........', '#####.#####', '#####.#####'],
    shovel: ['...#####...', '.....#.....', '.....#.....', '.....#.....', '.....#.....', '...#####...', '...#####...', '...#####...', '....###....', '.....#.....'],
  };

  // ---------- screens ----------
  function show(id) {
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    document.body.classList.toggle('playing', !id);
    document.body.classList.toggle('mouseaim', !id && !!game && game.mode === 'waves');
    $('pauseBtn').hidden = !game || phase === 'menu' || phase === 'over';
    if (id) $(id).querySelector('button')?.focus({ preventScroll: true });
  }
  function banner(text, small = '') { $('banner').hidden = !text; $('banner').classList.toggle('top', text === 'Blizzard!'); $('bannerText').textContent = text; $('bannerSmall').textContent = small; }
  function hud() {
    if (!game) return;
    if (game.mode === 'waves') {
      const p = world.players.find(q => q.side === 0), left = world.players.filter(q => q.side && S.standing(q)).length + world.reserve.length;
      const hearts = Array.from({ length: p.stats.maxHearts }, (_, i) => window.View.icon(HEART, i < p.hearts ? 'full' : '')).join('');
      const html = `<span class="hearts" role="img" aria-label="${p.hearts} of ${p.stats.maxHearts} hearts">${hearts}</span><b>Wave ${game.wave}</b><span>${left} left</span>`;
      if (html !== game.hud) $('score').innerHTML = game.hud = html;
    } else {
      const html = `<b class="red">${game.names[0]} ${game.score[0]}</b><span>first to ${POINTS}</span><b class="blue">${game.score[1]} ${game.names[1]}</b>`;
      if (html !== game.hud) $('score').innerHTML = game.hud = html;
    }
  }

  // ---------- match flow ----------
  function start(mode) {
    window.Sfx.start();
    game = { mode, score: [0, 0], wave: 1, hearts: S.BASE.maxHearts, levels: {}, names: mode === 'coop' ? ['You two', 'Bots'] : ['Red', 'Blue'] };
    newRound();
  }
  function newRound() {
    const seed = Math.floor(Math.random() * 2 ** 31), buddy = side => V.makeBot(0.45, { side, name: 'Bot' });
    const opts = { seed };
    if (game.mode === 'waves') {
      const bots = V.waveSpec(game.wave);
      Object.assign(opts, { rule: 'waves', cap: 8, reserve: bots.slice(8), players: [{ side: 0, hearts: game.hearts, stats: V.statsFor(S.BASE, game.levels) }, ...bots.slice(0, 8)] });
    } else if (game.mode === 'duel') Object.assign(opts, { rule: 'duel', players: [{ side: 0, name: 'P1' }, { side: 1, name: 'P2' }] });
    else if (game.mode === 'buddies') Object.assign(opts, { rule: 'team', players: [{ side: 0, name: 'P1' }, buddy(0), { side: 1, name: 'P2' }, buddy(1)] });
    else Object.assign(opts, { rule: 'team', players: [{ side: 0, name: 'P1' }, { side: 0, name: 'P2' }, buddy(1), buddy(1)] });
    world = S.createWorld(opts);
    window.View.reset(world);
    phase = 'ready'; timer = 2.4; tick = 0; paused = false; acc = 0; game.hud = '';
    mouse.left = mouse.right = false;
    show(null); hud(); resize();
  }
  function roundOver() {
    const won = world.winner;
    phase = 'end'; timer = 1.8;
    if (game.mode === 'waves') {
      if (won === 0) { banner(`Wave ${game.wave} cleared!`); window.Sfx.play('win'); }
      else { banner('Snowed under!'); window.Sfx.play('lose'); }
      return;
    }
    if (won < 0) return banner('Both hit!', 'Nobody gets a point');
    game.score[won]++; hud();
    const team = game.mode === 'coop' && won === 0;
    banner(`${game.names[won]} ${team ? 'win' : won && game.mode === 'coop' ? 'win' : 'wins'} the round!`);
    window.Sfx.play(game.mode === 'coop' && won ? 'lose' : 'win');
  }
  function afterRound() {
    banner('');
    if (game.mode === 'waves') {
      if (world.winner === 0) return pickCard();
      const cleared = game.wave - 1, record = cleared > best;
      if (record) { best = cleared; try { localStorage.setItem('snowball-best', best); } catch { /* fine */ } }
      return over('Snowed under!', `You cleared ${cleared} ${cleared === 1 ? 'wave' : 'waves'}. ${record ? "That's your new best!" : `Your best is ${best}.`}`);
    }
    const champ = game.score.findIndex(s => s >= POINTS);
    if (champ < 0) return newRound();
    over(`${game.names[champ]} ${game.mode === 'coop' ? 'win' : 'wins'} the match!`, `Final score ${game.score[0]} to ${game.score[1]}.`);
  }
  function over(title, text) { phase = 'over'; $('overTitle').textContent = title; $('overText').textContent = text; show('over'); }

  function pickCard() {
    const cards = V.drawCards(game.levels, Math.random, 3);
    if (!cards.length) return nextWave(null);
    phase = 'cards'; game.offer = cards;
    const n = V.waveCount(game.wave + 1);
    $('cardsText').textContent = `Next is wave ${game.wave + 1}: ${n} ${n === 1 ? 'opponent' : 'opponents'}. You also get a heart back.`;
    $('cardRow').innerHTML = cards.map((c, i) => {
      const had = game.levels[c.id] || 0;
      return `<button class="card" data-card="${i}"><i>${window.View.icon(ICONS[c.icon])}</i><b>${c.name}</b><span>${c.text}</span><small>Press ${i + 1}${had ? ` · you have ${had}` : ''}</small></button>`;
    }).join('');
    show('cards'); document.activeElement?.blur(); // so Space can't pick a card by accident
    game.offerAt = performance.now();
  }
  function choose(i) {
    const card = game.offer?.[i];
    if (phase !== 'cards' || !card || performance.now() - game.offerAt < 350) return;
    window.Sfx.play('card');
    game.levels[card.id] = (game.levels[card.id] || 0) + 1;
    nextWave(card);
  }
  function nextWave(card) {
    const p = world.players.find(q => q.side === 0), max = V.statsFor(S.BASE, game.levels).maxHearts;
    game.hearts = Math.min(max, p.hearts + 1 + (card?.hearts || 0));
    game.wave++; game.offer = null;
    newRound();
  }
  function setPaused(on) {
    if (!game || !['ready', 'play', 'end'].includes(phase) || paused === on) return;
    paused = on; held.clear(); mouse.left = mouse.right = false;
    if (!on) return show(null);
    show('paused');
  }
  function toMenu() { phase = 'menu'; game = null; paused = false; banner(''); $('score').textContent = ''; $('best').textContent = best ? `Best: ${best} ${best === 1 ? 'wave' : 'waves'} cleared` : ''; demo(); show('menu'); }

  // Two bot teams play behind the menu.
  function demo() {
    const bot = side => V.makeBot(0.5, { side });
    world = S.createWorld({ rule: 'team', seed: Math.floor(Math.random() * 1e9), players: [bot(0), bot(0), bot(1), bot(1)] });
    window.View.reset(world); timer = 1.5;
  }

  // ---------- input ----------
  const readKeys = k => ({
    mx: held.has(k.right) - held.has(k.left), my: held.has(k.down) - held.has(k.up), aim: null,
    throw: held.has(k.throw), scoop: held.has(k.scoop), shovel: held.has(k.shovel), dash: held.has(k.dash),
  });
  function inputs() {
    const out = {}; let n = 0;
    for (const p of world.players) {
      if (p.kind === 'bot') { out[p.id] = B.think(world, p, STEP); continue; }
      if (game.mode === 'waves') out[p.id] = { ...readKeys(SOLO), aim: mouse, throw: mouse.left, scoop: mouse.right || held.has(SOLO.scoop) };
      else out[p.id] = readKeys(KEYS[n++]);
    }
    return out;
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (game && !e.repeat) setPaused(!paused); return; }
    if (phase === 'cards' && /^(Digit|Numpad)[1-3]$/.test(e.code)) return choose(+e.code.slice(-1) - 1);
    if (!game || paused || !['ready', 'play', 'end'].includes(phase)) return; // let menus use the keyboard normally
    if (USED.has(e.code)) { held.add(e.code); e.preventDefault(); }
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); mouse.left = mouse.right = false; setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
  addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * S.W; mouse.y = ((e.clientY - r.top) / r.height) * S.H;
  });
  $('stage').addEventListener('mousedown', e => {
    if (e.target.closest('button') || phase !== 'play' || paused) return;
    if (e.button === 0) mouse.left = true; if (e.button === 2) mouse.right = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; });
  $('stage').addEventListener('contextmenu', e => e.preventDefault());

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) start(b.dataset.mode);
    else if (b.dataset.card) choose(+b.dataset.card);
    else if (b.dataset.do === 'resume') setPaused(false);
    else if (b.dataset.do === 'again') start(game.mode);
    else if (b.dataset.do === 'menu') toMenu();
    else if (b.id === 'pauseBtn') { setPaused(!paused); }
    else if (b.id === 'soundBtn') { muted = !muted; window.Sfx.start(); window.Sfx.setMuted(muted); b.textContent = muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', !muted); if (!paused && game) b.blur(); }
  });

  // ---------- loop ----------
  function resize() {
    const box = $('stage').getBoundingClientRect(), w = Math.max(1, Math.min(box.width, (box.height * S.W) / S.H)), dpr = Math.min(2, devicePixelRatio || 1);
    canvas.style.width = w + 'px'; canvas.style.height = (w * S.H) / S.W + 'px';
    const px = 320 * Math.max(1, Math.ceil((w * dpr) / 320)); if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * S.H) / S.W); }
  }
  new ResizeObserver(resize).observe($('stage'));

  function update(dt) {
    if (phase === 'menu') {
      const inp = {}; for (const p of world.players) inp[p.id] = B.think(world, p, dt);
      S.step(world, inp, dt);
      if (world.winner !== null && (timer -= dt) <= 0) demo();
    } else if (phase === 'ready') {
      timer -= dt;
      const n = Math.ceil(timer / 0.8);
      if (n !== tick && n > 0) { tick = n; banner(String(n), game.mode === 'waves' ? `Wave ${game.wave}` : ''); window.Sfx.play('tick'); }
      if (timer <= 0) { phase = 'play'; tick = 0; banner('Throw!'); timer = 0.6; window.Sfx.play('go'); }
    } else if (phase === 'play') {
      if (timer > 0 && (timer -= dt) <= 0) banner('');
      S.step(world, inputs(), dt); hud();
      if (world.winner !== null) roundOver();
    } else if (phase === 'end' && (timer -= dt) <= 0) afterRound();
    for (const e of world.events) {
      window.View.event(e);
      if (phase !== 'menu') window.Sfx.play(e.type);
      if (e.type === 'blizzard' && phase === 'play') { banner('Blizzard!', 'The wind is bending your throws'); timer = 1.6; }
    }
    world.events.length = 0;
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) { acc += dt; while (acc >= STEP) { acc -= STEP; update(STEP); } }
    window.View.draw(world, paused ? 0 : dt, game?.mode === 'waves' && phase === 'play' && !paused ? mouse : null);
    requestAnimationFrame(frame);
  }
  window.View.init(canvas); toMenu(); resize(); requestAnimationFrame(frame);
})();
