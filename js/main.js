// Menus, keyboard and mouse, and the match flow.
(function () {
  const S = window.Sim, V = window.Waves, B = window.Bots, A = window.Art, P = window.View, MAPS = window.Maps.MAPS, $ = id => document.getElementById(id);
  const STEP = 1 / 60, POINTS = 5;
  const KEYS = [ // physical key positions, so other keyboard layouts work too
    { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', throw: 'KeyF', scoop: 'KeyG', shovel: 'KeyH', dash: 'Space' },
    { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', throw: 'KeyJ', scoop: 'KeyK', shovel: 'KeyL', dash: 'KeyM' },
  ];
  const SOLO = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', scoop: 'KeyE', shovel: 'KeyQ', dash: 'Space' };
  const USED = new Set([...KEYS, SOLO].flatMap(Object.values));

  const canvas = $('field'), held = new Set(), mouse = { x: 900, y: 380, left: false, right: false };
  let game = null, world = null, phase = 'menu', timer = 0, tick = 0, paused = false, muted = false, acc = 0;
  let mapPick = 0; try { mapPick = Math.min(MAPS.length - 1, +localStorage.getItem('snowball-map') || 0); } catch { /* fine */ }
  let best = 0; try { best = +localStorage.getItem('snowball-best') || 0; } catch { /* storage can be blocked */ }

  // ---------- screens ----------
  function show(id) {
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    document.body.classList.toggle('atmenu', id === 'menu');
    document.body.classList.toggle('mouseaim', !id && !!game && game.mode === 'waves');
    $('pauseBtn').hidden = !game || phase === 'menu' || phase === 'over';
    if (id) $(id).querySelector('button')?.focus({ preventScroll: true });
  }
  function banner(text, small = '') { $('banner').hidden = !text; $('banner').classList.toggle('top', text === 'Blizzard!'); if (text !== $('bannerText').textContent) { $('bannerText').textContent = text; $('bannerText').style.animation = 'none'; void $('bannerText').offsetWidth; $('bannerText').style.animation = ''; } $('bannerSmall').textContent = small; }
  const owned = () => V.CARDS.filter(c => game?.levels[c.id]).map(c => `<span class="own k-${c.kind}" title="${c.name}">${A.card(c.id)}<b>${game.levels[c.id]}</b></span>`).join('');
  function setHud(left, mid) {
    if (game.hud === left + mid) return;
    game.hud = left + mid; $('hudLeft').innerHTML = left; $('hudMid').innerHTML = mid;
  }
  function hud() {
    if (!game) return;
    if (game.mode === 'waves') {
      const p = world.players.find(q => q.kind === 'human'), boss = world.players.find(q => q.boss), left = world.players.filter(q => q.side && !q.boss && S.standing(q)).length + world.reserve.length;
      const total = boss || game.bossGone ? left : V.waveCount(game.wave), hearts = Array.from({ length: p.stats.maxHearts }, (_, i) => A.heart(i < p.hearts)).join('');
      const foes = total > 10 ? `${P.face(1)}<b>${left} left</b>` : Array.from({ length: total }, (_, i) => P.face(1, i < left ? '' : 'gone')).join('');
      setHud(`<span class="hearts" role="img" aria-label="${p.hearts} of ${p.stats.maxHearts} hearts">${hearts}</span>`,
        `<strong class="tag">Wave ${game.wave}</strong>${boss ? `<span class="bossbar" role="img" aria-label="${boss.title}: ${Math.max(0, boss.hearts)} of ${boss.full}"><b>${boss.title}</b><i><i style="width:${Math.max(0, boss.hearts) / boss.full * 100}%"></i></i></span>` : ''}<span class="foes" role="img" aria-label="${left} opponents left">${foes}</span>`);
    } else {
      const pips = side => { const n = game.score[side], a = Array.from({ length: POINTS }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`); return (side ? a : a.reverse()).join(''); };
      const team = side => [P.face(side), `<b>${game.names[side]}</b>`, `<span class="pips" role="img" aria-label="${game.score[side]} of ${POINTS} points">${pips(side)}</span>`];
      setHud('', `<span class="team">${team(0).join('')}</span><strong class="tag">${game.score[0]} : ${game.score[1]}</strong><span class="team blue">${team(1).reverse().join('')}</span>`);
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
    // Solo moves on to the next map after every boss.
    const map = MAPS[(mapPick + (game.mode === 'waves' ? Math.floor((game.wave - 1) / 5) : 0)) % MAPS.length], opts = { seed, map };
    if (game.mode === 'waves') {
      const bots = V.waveSpec(game.wave), stats = V.statsFor(S.BASE, game.levels), pals = Array.from({ length: stats.buddies }, () => V.makeBot(0.4 + game.wave * 0.02, { side: 0, name: 'Buddy' }));
      game.boss = V.bossFor(game.wave); game.bossGone = !!game.boss;
      Object.assign(opts, { rule: 'waves', cap: 8, reserve: bots.slice(8), players: [{ side: 0, hearts: game.hearts, stats }, ...pals, ...bots.slice(0, 8)] });
    } else if (game.mode === 'duel') Object.assign(opts, { rule: 'duel', players: [{ side: 0, name: 'P1' }, { side: 1, name: 'P2' }] });
    else if (game.mode === 'buddies') Object.assign(opts, { rule: 'team', players: [{ side: 0, name: 'P1' }, buddy(0), { side: 1, name: 'P2' }, buddy(1)] });
    else Object.assign(opts, { rule: 'team', players: [{ side: 0, name: 'P1' }, { side: 0, name: 'P2' }, buddy(1), buddy(1)] });
    world = S.createWorld(opts);
    game.map = map; P.reset(world, map);
    phase = 'ready'; timer = 2.4; tick = 0; paused = false; acc = 0; game.hud = '';
    mouse.left = mouse.right = false;
    show(null); hud(); resize();
  }
  function roundOver() {
    const won = world.winner;
    phase = 'end'; timer = 1.8;
    if (game.mode === 'waves') {
      if (won === 0) { banner(game.boss ? `${game.boss.title} is beaten!` : `Wave ${game.wave} cleared!`); window.Sfx.play('win'); }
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
  function over(title, text) { phase = 'over'; $('overTitle').textContent = title; $('overText').textContent = text; $('overOwn').innerHTML = owned(); show('over'); }

  const KIND = { dash: 'Moving', throw: 'Throwing', snow: 'Snow', health: 'Health', shovel: 'Shovel', gold: 'Gold card' };
  function pickCard() {
    const cards = V.drawCards(game.levels, Math.random, 3, !!game.boss);
    if (!cards.length) return nextWave(null);
    phase = 'cards'; game.offer = cards;
    const n = V.waveCount(game.wave + 1), boss = V.bossFor(game.wave + 1);
    $('cardsTitle').textContent = cards[0].kind === 'gold' ? 'Boss reward!' : 'Pick an upgrade';
    $('cardsText').textContent = boss ? `Next up: wave ${game.wave + 1}, and it's ${boss.title}! You also get a heart back.` : `Next up: wave ${game.wave + 1} with ${n} ${n === 1 ? 'opponent' : 'opponents'}. You also get a heart back.`;
    $('cardRow').innerHTML = cards.map((c, i) => {
      const had = game.levels[c.id] || 0, now = V.statsFor(S.BASE, game.levels), then = V.statsFor(S.BASE, { ...game.levels, [c.id]: had + 1 });
      const level = Array.from({ length: c.max }, (_, k) => `<i class="${k < had ? 'on' : k === had ? 'new' : ''}"></i>`).join('');
      return `<button class="card k-${c.kind}" data-card="${i}" style="--i:${i}"><span class="kind">${KIND[c.kind]}</span><span class="scene">${A.card(c.id)}</span><b>${c.name}</b><span class="what">${c.text}</span>`
        + `<span class="stat">${c.stat}<em>${c.show(now, S.BASE)} <span aria-label="becomes">&gt;</span> <strong>${c.show(then, S.BASE)}</strong></em></span>`
        + `<span class="foot"><span class="level" role="img" aria-label="Level ${had} of ${c.max}">${level}</span><kbd>${i + 1}</kbd></span></button>`;
    }).join('');
    $('cardsOwn').innerHTML = owned();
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
    const p = world.players.find(q => q.kind === 'human'), max = V.statsFor(S.BASE, game.levels).maxHearts;
    game.hearts = Math.min(max, p.hearts + 1 + (card?.hearts || 0));
    game.wave++; game.offer = null;
    newRound();
  }
  function setPaused(on) {
    if (!game || !['ready', 'play', 'end'].includes(phase) || paused === on) return;
    paused = on; held.clear(); mouse.left = mouse.right = false;
    if (!on) return show(null);
    $('pausedOwn').innerHTML = owned(); show('paused');
  }
  function toMenu() { phase = 'menu'; game = null; paused = false; banner(''); $('hudLeft').innerHTML = $('hudMid').innerHTML = ''; $('best').textContent = best ? `Best: ${best} ${best === 1 ? 'wave' : 'waves'} cleared` : ''; demo(); show('menu'); }

  const showMaps = () => document.querySelectorAll('.map').forEach((b, i) => b.setAttribute('aria-pressed', i === mapPick));

  // Two bot teams play behind the menu.
  function demo() {
    const bot = side => V.makeBot(0.5, { side });
    world = S.createWorld({ rule: 'team', seed: Math.floor(Math.random() * 1e9), map: MAPS[mapPick], players: [bot(0), bot(0), bot(1), bot(1)] });
    P.reset(world, MAPS[mapPick]); timer = 1.5;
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
    else if (b.dataset.map) { mapPick = +b.dataset.map; try { localStorage.setItem('snowball-map', mapPick); } catch { /* fine */ } showMaps(); demo(); }
    else if (b.dataset.card) choose(+b.dataset.card);
    else if (b.dataset.do === 'resume') setPaused(false);
    else if (b.dataset.do === 'again') start(game.mode);
    else if (b.dataset.do === 'menu') toMenu();
    else if (b.id === 'pauseBtn') { setPaused(!paused); }
    else if (b.id === 'soundBtn') { muted = !muted; window.Sfx.start(); window.Sfx.setMuted(muted); b.innerHTML = A.sound(!muted); b.setAttribute('aria-label', muted ? 'Sound is off' : 'Sound is on'); b.setAttribute('aria-pressed', !muted); if (!paused && game) b.blur(); }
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
      if (n !== tick && n > 0) { tick = n; banner(String(n), game.mode !== 'waves' ? game.map.name : game.boss ? `Boss: ${game.boss.title}` : `Wave ${game.wave}`); window.Sfx.play('tick'); }
      if (timer <= 0) { phase = 'play'; tick = 0; banner('Throw!'); timer = 0.6; window.Sfx.play('go'); }
    } else if (phase === 'play') {
      if (timer > 0 && (timer -= dt) <= 0) banner('');
      S.step(world, inputs(), dt); hud();
      if (world.winner !== null) roundOver();
    } else if (phase === 'end' && (timer -= dt) <= 0) afterRound();
    for (const e of world.events) {
      window.View.event(e);
      if (phase !== 'menu') window.Sfx.play(e.type === 'roar' && e.boss === 'yeti' ? 'huss' : e.type);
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
  for (const el of document.querySelectorAll('[data-figs]')) el.innerHTML = [...el.dataset.figs].map(f => (f === '-' ? A.ball() : P.figure(+f, f === '1' ? 'flip' : ''))).join('');
  $('soundBtn').innerHTML = A.sound(true); $('pauseBtn').innerHTML = A.pause();
  P.init(canvas);
  $('maps').innerHTML = MAPS.map((m, i) => `<button class="map" data-map="${i}"><img src="${P.preview(m)}" alt=""><b>${m.name}</b></button>`).join('');
  showMaps(); toMenu(); resize(); requestAnimationFrame(frame);
})();
