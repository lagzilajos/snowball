// Menus, keyboard and mouse, and the match flow.
(function () {
  const S = window.Sim, V = window.Waves, B = window.Bots, A = window.Art, P = window.View, MAPS = window.Maps.MAPS, ARENAS = [...window.Maps.FLAG_MAPS, ...MAPS], ALL = [...MAPS, ...window.Maps.FLAG_MAPS], N = window.Net, O = window.Online, T = window.Touch, $ = id => document.getElementById(id);
  const STEP = 1 / 60, GOALS = [3, 5, 7, 10], PICK_TIME = 20;
  const KEYS = [ // physical key positions, so other keyboard layouts work too
    { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', throw: 'KeyF', scoop: 'KeyG', shovel: 'KeyH', dash: 'Space' },
    { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', throw: 'KeyJ', scoop: 'KeyK', shovel: 'KeyL', dash: 'KeyM' },
  ];
  const SOLO = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', scoop: 'KeyE', shovel: 'KeyQ', dash: 'Space' };
  const USED = new Set([...KEYS, SOLO].flatMap(Object.values));

  const canvas = $('field'), held = new Set(), mouse = { x: 900, y: 380, left: false, right: false };
  let game = null, world = null, phase = 'menu', timer = 0, tick = 0, paused = false, muted = false, acc = 0;
  let arena = -1, chosen = null; // capture the flag: the map (-1 is a surprise, -2 changes all the time) and what to do once it is picked
  let mapPick = 0, lastMap = 0; try { mapPick = Math.max(-1, Math.min(MAPS.length - 1, +localStorage.getItem('snowball-map') || 0)); } catch { /* fine */ }
  const BEST = { waves: 'snowball-best', duo: 'snowball-best-duo', pair: 'snowball-best-pair', 'aim-solo': 'snowball-best-aim' }, best = { waves: 0, duo: 0, pair: 0, 'aim-solo': 0 };
  const GAMES = { aim: ['Target shoot', 'Hit your colour. Gold is worth 3!'], snowman: ['Snowman smash', 'Break theirs, guard yours'], rush: ['Snow rush', 'Most hits in 60 seconds'], flag: ['Capture the flag', 'Steal their flag and bring it home'] };
  for (const k in BEST) try { best[k] = +localStorage.getItem(BEST[k]) || 0; } catch { /* storage can be blocked */ }
  const rules = { goal: 5, cards: false, together: false }; // for matches that are played in rounds
  try { const was = JSON.parse(localStorage.getItem('snowball-rules')) || {}; if (GOALS.includes(was.goal)) rules.goal = was.goal; rules.cards = !!was.cards; rules.together = !!was.together; } catch { /* fine */ }
  const inRounds = g => !!g && !g.waves && !g.mini;
  let net = null; // online: { host, code, size, slots, ... }

  const LIVE = ['ready', 'play', 'end', 'guest'];

  // ---------- screens ----------
  // An iPhone can keep the hidden code box active, and then fast taps bring up Paste and the magnifier. Switched off, it cannot be active.
  function codeBoxOn(on) { const box = $('codeInput'); if (!on) box.blur(); box.disabled = !on; }
  function show(id) {
    if (id !== 'lobby') codeBoxOn(false);
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    document.body.classList.toggle('atmenu', id === 'menu' || (['arenas', 'maps', 'rules', 'lobby', 'install', 'help'].includes(id) && !game));
    document.body.classList.toggle('ingame', !!game && (game.solo || !!net)); // on a phone the field keeps its place behind the pause screen and the cards
    document.body.classList.toggle('mouseaim', !id && !!game && (game.solo || !!net));
    $('pauseBtn').hidden = !game || phase === 'menu' || phase === 'over' || id === 'lobby';
    if (id && !T.active()) $(id).querySelector('button')?.focus({ preventScroll: true });
    resize();
  }
  function banner(text, small = '') { $('banner').hidden = !text; $('banner').classList.toggle('top', text === 'Blizzard!' || text === 'New map in 3!' || ALL.some(m => m.name === text)); if (text !== $('bannerText').textContent) { $('bannerText').textContent = text; $('bannerText').style.animation = 'none'; void $('bannerText').offsetWidth; $('bannerText').style.animation = ''; } $('bannerSmall').textContent = small; }
  const owned = () => V.ALL.filter(c => game?.levels[c.id]).map(c => `<span class="own k-${c.kind}" title="${c.name}">${A.card(c.id)}<b${c.kind !== 'super' && game.levels[c.id] >= c.max ? ' class="top"' : ''}>${c.kind === 'super' ? '★' : game.levels[c.id] >= c.max ? 'MAX' : game.levels[c.id]}</b></span>`).join('');
  function setHud(left, mid, board = '') {
    if (game.hud === left + mid + board) return;
    game.hud = left + mid + board; $('board').innerHTML = board; $('hudLeft').innerHTML = left; $('hudMid').innerHTML = mid;
  }
  function hud() {
    if (!game) return;
    if (game.waves) {
      const heroes = net ? [world.players[net.me]] : world.players.slice(0, game.seats), boss = world.players.find(q => q.boss), left = world.players.filter(q => q.side && !q.boss && S.standing(q)).length + world.reserve.length;
      const total = boss || game.bossGone ? left : V.waveCount(game.wave, game.seats), hearts = p => `<span class="hearts" role="img" aria-label="${p.hearts} of ${p.stats.maxHearts} hearts">${heroes.length > 1 ? `<b>${p.name}</b>` : ''}${Array.from({ length: p.stats.maxHearts }, (_, i) => A.heart(i < p.hearts)).join('')}</span>`;
      const foes = total > 10 ? `${P.face(1)}<b>${left} left</b>` : Array.from({ length: total }, (_, i) => P.face(1, i < left ? '' : 'gone')).join('');
      setHud(heroes.map(hearts).join(''),
        `<strong class="tag">Wave ${game.wave}</strong>${boss ? `<span class="bossbar" role="img" aria-label="${boss.title}: ${Math.max(0, boss.hearts)} of ${boss.full}"><b>${boss.title}</b><i><i style="width:${Math.max(0, boss.hearts) / boss.full * 100}%"></i></i></span>` : ''}<span class="foes" role="img" aria-label="${left} opponents left">${foes}</span>`);
    } else if (game.mini) {
      // The score and the clock hang on the field itself; the bar above only says who is who.
      const secs = Math.ceil(world.late ? world.extraT || 0 : world.clock), alone = !world.players.some(p => p.side === 1);
      const score = side => `<strong class="points ${side ? 'blue' : 'red'}" role="img" aria-label="${game.names[side]}: ${world.points[side]} points">${world.points[side]}</strong>`;
      setHud('', `<span class="team">${P.face(0)}<b>${game.names[0]}</b></span>${alone ? '' : `<span class="team blue"><b>${game.names[1]}</b>${P.face(1)}</span>`}`,
        `${world.late ? '<strong class="tag last">Last hit!</strong>' : ''}<div>${score(0)}<strong class="clock${secs <= 10 ? ' hurry' : ''}" aria-label="${secs} seconds left">${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</strong>${alone ? '' : score(1)}</div>`);
    } else {
      const pips = side => { const n = game.score[side], a = Array.from({ length: game.goal > 7 ? 0 : game.goal }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`); return (side ? a : a.reverse()).join(''); };
      const team = side => [P.face(side), `<b>${game.names[side]}</b>`, `<span class="pips" role="img" aria-label="${game.score[side]} of ${game.goal} points">${pips(side)}</span>`];
      setHud('', `<span class="team">${team(0).join('')}</span><strong class="tag">${game.score[0]} : ${game.score[1]}</strong><span class="team blue">${team(1).reverse().join('')}</span>`);
    }
  }

  // ---------- match flow ----------
  function start(mode) {
    window.Sfx.start();
    const [rule, who] = mode.split('-'), mini = net ? net.mini : GAMES[rule] ? rule : null, waves = ['waves', 'pair', 'duo'].includes(mode) || !!net?.waves, size = rule === 'team' ? +who : 0, together = !!size && rules.together;
    const seats = net?.waves ? net.slots.filter(Boolean).length : mode === 'duo' ? 2 : 1;
    game = { mode, waves, mini, size, together, seats, solo: mode === 'waves' || mode === 'pair' || who === 'solo', score: [0, 0], wave: 1, life: Array(seats).fill(S.BASE.maxHearts), levels: {}, names: together ? ['You two', 'Bots'] : mode === 'flag-solo' ? ['Your team', 'Bots'] : who === 'solo' ? ['You', 'Bot'] : ['Red', 'Blue'] };
    if (inRounds(game)) Object.assign(game, { goal: rules.goal, cards: rules.cards });
    if (inRounds(game) || (waves && !game.solo)) Object.assign(game, { deck: Array.from({ length: 8 }, () => ({})), deal: null });
    if (net) O.tell({ set: [rules.goal, +rules.cards], lv: [], offer: null });
    newRound();
  }
  // The map from the menu, or a different one every time for a surprise. The waves move on to the next map after every boss.
  function pickMap() {
    if (mapPick >= 0) lastMap = mapPick; else if (!game?.waves || game.wave === 1) { const was = lastMap; while (lastMap === was) lastMap = Math.floor(Math.random() * MAPS.length); }
    return MAPS[(lastMap + (game?.waves ? Math.floor((game.wave - 1) / 5) : 0)) % MAPS.length];
  }
  let lastArena = null;
  function pickArena(then) { chosen = then; show('arenas'); }
  function newRound() {
    const seed = Math.floor(Math.random() * 2 ** 31), buddy = side => (game.mini === 'flag' ? V.flagBot({ side, name: 'Bot' }) : V.makeBot(0.45, { side, name: 'Bot' }));
    const surprise = ARENAS.filter(m => m !== lastArena), map = game.mini === 'flag' ? ARENAS[arena === -2 ? 1 : arena] || surprise[Math.floor(Math.random() * surprise.length)] : pickMap(), opts = { seed, map };
    if (game.waves) {
      const { seats } = game, cards = i => (game.deck ? game.deck[i] : game.levels), bots = V.waveSpec(game.wave, seats), cap = net && !O.quick() ? 6 : 8;
      const heroes = Array.from({ length: seats }, (_, i) => { // everybody has their own cards; a bot plays for a friend who left
        const bot = net && !net.slots[i] ? V.makeBot(0.45, {}) : null, name = bot ? 'Buddy' : net ? (i === net.me ? 'You' : 'P' + (i + 1)) : seats > 1 ? 'P' + (i + 1) : '';
        return { ...bot, side: 0, seat: true, name, hearts: game.life[i], stats: V.statsFor({ ...S.BASE, ...bot?.stats }, cards(i)) };
      });
      const helpers = Math.min(8 - seats, heroes.reduce((n, p) => n + p.stats.buddies, 0) + (game.mode === 'pair')), pals = Array.from({ length: helpers }, () => V.makeBot(0.4 + game.wave * 0.02, { side: 0, name: 'Buddy' }));
      game.boss = V.bossFor(game.wave); game.bossGone = !!game.boss; if (net) game.levels = game.deck[net.me];
      Object.assign(opts, { rule: 'waves', cap, reserve: bots.slice(cap), players: [...heroes, ...pals, ...bots.slice(0, cap)] });
    } else if (net) Object.assign(opts, { rule: game.mini || (net.size === 1 ? 'duel' : 'team'), players: Array.from({ length: net.size * 2 }, (_, i) => (net.slots[i] ? { side: i % 2, name: i === net.me ? 'You' : 'P' + (i + 1) } : buddy(i % 2))) });
    else if (game.mini === 'flag') Object.assign(opts, { rule: 'flag', players: game.solo ? [{ side: 0, name: '' }, V.flagBot({ side: 0, name: 'Buddy' }), buddy(1), buddy(1)] : [{ side: 0, name: 'P1' }, buddy(0), { side: 1, name: 'P2' }, buddy(1)] });
    else if (game.mini) Object.assign(opts, { rule: game.mini, players: [{ side: 0, name: game.solo ? '' : 'P1' }, ...(!game.solo ? [{ side: 1, name: 'P2' }] : game.mini === 'aim' ? [] : [V.makeBot(0.5, { side: 1, name: 'Bot' })])] });
    else if (game.mode === 'duel') Object.assign(opts, { rule: 'duel', players: [{ side: 0, name: 'P1' }, { side: 1, name: 'P2' }] });
    else Object.assign(opts, { rule: 'team', players: Array.from({ length: game.size * 2 }, (_, i) => (i === 0 ? { side: 0, name: 'P1' } : i === (game.together ? 2 : 1) ? { side: +!game.together, name: 'P2' } : buddy(i % 2))) });
    if (game.mini === 'aim') opts.chaos = false;
    if (game.mini === 'flag' && arena === -2) opts.maps = [map, ...ARENAS.filter(m => m !== map).map(m => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map(a => a[1])];
    if (game.deck && !game.waves) { opts.players.forEach((p, i) => { p.stats = V.statsFor({ ...S.BASE, ...p.stats }, game.deck[i]); }); if (net) game.levels = game.deck[net.me]; }
    world = S.createWorld(opts);
    if (game.mini === 'flag') lastArena = map;
    game.changing = !!opts.maps;
    game.map = map; game.round = net ? net.rounds = (net.rounds || 0) + 1 : (game.round || 0) + 1; // online it keeps counting, so guests notice a rematch
    P.reset(world, map);
    phase = 'ready'; timer = 2.4; tick = 0; paused = false; acc = 0; game.hud = '';
    mouse.left = mouse.right = false;
    show(null); hud(); resize();
  }
  const wins = side => (['You', 'Bots'].includes(game.names[side]) ? 'win' : 'wins');
  function roundOver() {
    const won = world.winner;
    phase = 'end'; timer = 1.8;
    if (game.waves) {
      if (won === 0) { banner(game.boss ? `${game.boss.title} is beaten!` : `Wave ${game.wave} cleared!`); sfx('win'); }
      else { banner('Snowed under!'); sfx('lose'); }
      return;
    }
    if (game.mini) {
      hud();
      const alone = !world.players.some(p => p.side === 1);
      banner(alone ? "Time's up!" : won < 0 ? "It's a tie!" : `${game.names[won]} ${wins(won)}!`);
      return sfx(game.solo && won ? 'lose' : 'win');
    }
    if (won < 0) return banner('Both hit!', 'Nobody gets a point');
    game.score[won]++; hud();
    const team = game.together;
    banner(`${game.names[won]} ${team ? 'win' : 'wins'} the round!`);
    sfx(team && won ? 'lose' : 'win');
  }
  function afterRound() {
    banner('');
    if (game.waves) {
      if (world.winner === 0) return game.deck ? deal() : pickCard();
      const cleared = game.wave - 1, record = cleared > best[game.mode], known = game.mode in BEST;
      if (record) { best[game.mode] = cleared; try { localStorage.setItem(BEST[game.mode], cleared); } catch { /* fine */ } }
      return over('Snowed under!', `You cleared ${cleared} ${cleared === 1 ? 'wave' : 'waves'}${game.seats > 1 ? ' together' : ''}. ${!known ? '' : record ? "That's your new best!" : `Your best is ${best[game.mode]}.`}`.trim());
    }
    if (game.mini) {
      const [a, b] = world.points, name = GAMES[game.mini][0], won = world.winner;
      if (!world.players.some(p => p.side === 1)) {
        const record = a > best[game.mode];
        if (record) { best[game.mode] = a; try { localStorage.setItem(BEST[game.mode], a); } catch { /* fine */ } }
        return over(`${a} ${a === 1 ? 'point' : 'points'}!`, record ? "That's your new best!" : `Your best is ${best[game.mode]}.`);
      }
      return over(won < 0 ? "It's a tie!" : `${game.names[won]} ${wins(won)}!`, game.mini === 'snowman' ? `${name}: snowman health ${a} to ${b}.` : `${name}: ${a} to ${b}.`);
    }
    const champ = game.score.findIndex(s => s >= game.goal);
    if (champ < 0) return game.cards ? deal() : newRound();
    over(`${game.names[champ]} ${game.together ? 'win' : 'wins'} the match!`, `Final score ${game.score[0]} to ${game.score[1]}.`);
  }
  function over(title, text) { phase = 'over'; $('overTitle').textContent = title; $('overText').textContent = text; $('overOwn').innerHTML = owned(); $('againBtn').hidden = !!net && !net.host; $('arenaBtn').hidden = game.mini !== 'flag' || $('againBtn').hidden; $('rulesBtn').hidden = !inRounds(game) || $('againBtn').hidden; if (net) game.over = [title, text]; show('over'); }

  const KIND = { dash: 'Moving', throw: 'Throwing', snow: 'Snow', health: 'Health', shovel: 'Shovel', gold: 'Gold card', super: 'Super card' };
  const headline = (cards, plain) => (cards[0]?.kind === 'super' ? 'Super card!' : cards[0]?.kind === 'gold' ? 'Boss reward!' : plain);
  function nextUp() {
    const next = game.wave + 1, n = V.waveCount(next, game.seats), boss = V.bossFor(next);
    return boss ? `Next up: wave ${next}, and it's ${boss.title}! You also get a heart back.` : `Next up: wave ${next} with ${n} ${n === 1 ? 'opponent' : 'opponents'}. You also get a heart back.`;
  }
  function pickCard() {
    const cards = V.drawCards(game.levels, Math.random, 3, !!game.boss);
    if (!cards.length) return nextWave([]);
    phase = 'cards'; game.offer = cards;
    $('cardsTitle').textContent = headline(cards, 'Pick an upgrade');
    $('cardsText').textContent = nextUp();
    showCards(cards, game.levels);
  }
  // How to get the super card: this card at its top level, plus the other one.
  const icon = (c, cls = '') => `<span class="mini k-${c.kind} ${cls}" title="${c.name}">${A.card(c.id)}</span>`;
  function pairSays(c, levels) {
    if (c.kind === 'super') return `<span class="pair">${icon(V.byId(c.from))}+${icon(V.byId(c.needs))}</span>`;
    const now = V.unlocks(levels, c.id)[0], s = V.superOf(c.id), other = V.partner(c.id);
    if (now) return `<span class="pair now">${icon(now)}Unlocks ${now.name}!</span>`;
    if (game.deck && !game.waves && !V.friendCard(s.id)) return ''; // not in matches between friends
    return `<span class="pair" role="img" aria-label="At the top level, with ${other.name}, you get ${s.name}"><em>MAX</em>+${icon(other, levels[other.id] ? 'got' : '')}<span>${other.name}</span>=${icon(s)}</span>`;
  }
  // The pause screen: what you have, and how far every super card is.
  const recipes = () => (game?.deck && !game.waves ? V.FRIENDS : V.CARDS).filter(c => game.levels[c.id] && !game.levels[V.superOf(c.id).id]).map(c => { const s = V.superOf(c.id), n = game.levels[c.id], other = V.partner(c.id), ok = [n >= c.max, !!game.levels[other.id]]; return `<span class="recipe${ok[0] && ok[1] ? ' done' : ''}" role="img" aria-label="${c.name} ${n} of ${c.max}, with ${other.name}, makes ${s.name}">${icon(c, ok[0] ? 'got' : '')}<b>${n}/${c.max}</b>+${icon(other, ok[1] ? 'got' : 'no')}=${icon(s)}</span>`; }).join('');
  const slots = levels => { const max = game.waves ? V.SLOTS.solo : V.SLOTS.friends, n = V.kinds(levels); return `<span class="slots${n >= max ? ' full' : ''}">${n} of ${max} cards</span>`; };
  function showCards(cards, levels) {
    $('cardRow').innerHTML = cards.map((c, i) => {
      const had = levels[c.id] || 0, now = V.statsFor(S.BASE, levels), then = V.statsFor(S.BASE, { ...levels, [c.id]: had + 1 });
      const level = Array.from({ length: c.max }, (_, k) => `<i class="${k < had ? 'on' : k === had ? 'new' : ''}"></i>`).join('');
      return `<button class="card k-${c.kind}" data-card="${i}" style="--i:${i}"><span class="kind">${KIND[c.kind]}</span><span class="scene">${A.card(c.id)}</span><b>${c.name}</b><span class="what">${c.text}</span>`
        + `<span class="stat">${c.stat}<em>${c.show(now, S.BASE)} <span aria-label="becomes">&gt;</span> <strong>${c.show(then, S.BASE)}</strong></em></span>`
        + pairSays(c, levels)
        + `<span class="foot"><span class="level" role="img" aria-label="Level ${had} of ${c.max}">${level}</span><kbd>${i + 1}</kbd></span></button>`;
    }).join('');
    $('cardsOwn').innerHTML = slots(levels) + owned();
    show('cards'); document.activeElement?.blur(); // so Space can't pick a card by accident
    game.offerAt = performance.now();
  }
  function choose(i) {
    const card = game.offer?.[i];
    if (phase !== 'cards' || !card || performance.now() - game.offerAt < 350) return;
    window.Sfx.play('card');
    if (net && !net.host) { game.offer = null; O.tell({ pick: [net.dealt, i] }); return waitCards(card); }
    if (game.deal) return take(game.picker, i);
    game.levels[card.id] = (game.levels[card.id] || 0) + 1;
    nextWave([card]);
  }
  function nextWave(cards) { // the card everybody took
    game.life = game.life.map((_, i) => Math.min(V.statsFor(S.BASE, game.deck ? game.deck[i] : game.levels).maxHearts, world.players[i].hearts + 1 + (cards[i]?.hearts || 0)));
    game.wave++; game.offer = null;
    newRound();
  }
  // Cards after a round between friends: everybody gets three and keeps one. Bots take any.
  const any = hand => Math.floor(Math.random() * hand.length);
  function deal() {
    const team = game.waves ? world.players.slice(0, game.seats) : world.players, hands = team.map((p, i) => (game.waves ? V.drawCards(game.deck[i], Math.random, 3, !!game.boss) : V.drawFriends(game.deck[i], Math.random, 3)));
    game.deal = { hands, got: hands.map(() => null) }; phase = 'cards'; timer = PICK_TIME; paused = false; T.reset(); held.clear();
    if (net) net.dealt = (net.dealt || 0) + 1;
    team.forEach((p, i) => { if (p.kind === 'bot' || !hands[i].length) keep(i, any(hands[i])); });
    passOn();
  }
  function keep(i, c) {
    const d = game.deal, card = d.hands[i][c];
    d.got[i] = card ? c : -1; if (card) game.deck[i][card.id] = (game.deck[i][card.id] || 0) + 1;
  }
  function take(i, c) { if (!game?.deal || game.deal.got[i] !== null || !game.deal.hands[i]?.[c]) return; keep(i, c); passOn(); }
  function passOn() { // who is next, or on to the next round
    const d = game.deal, next = net ? (d.got[net.me] === null ? net.me : -1) : d.got.indexOf(null), done = !d.got.includes(null);
    if (net) O.tell(done ? { lv: game.deck, offer: null } : { offer: [net.dealt, d.hands.map(h => h.map(c => c.id)), d.got] });
    if (done) { game.deal = game.offer = null; return game.waves ? nextWave(d.hands.map((h, i) => h[d.got[i]])) : newRound(); }
    if (next < 0) return waitCards(d.hands[net.me][d.got[net.me]]);
    if (game.offer === d.hands[next]) return; // already looking at them
    game.picker = next; game.offer = d.hands[next];
    const p = world.players[next];
    handOut(d.hands[next], game.deck[next], net ? headline(d.hands[next], 'Pick a card') : `${game.together || game.waves ? p.name : game.names[p.side]}: pick a card`);
  }
  function handOut(cards, levels, title) {
    $('cardsTitle').textContent = title; $('cardsText').textContent = `${game.waves ? nextUp() : `${game.score[0]} : ${game.score[1]}. First to ${game.goal} wins.`}${net ? ` You have ${PICK_TIME} seconds.` : ''}`;
    game.levels = levels; showCards(cards, levels); if (!net) game.levels = {};
  }
  function waitCards(card) {
    $('cardsTitle').textContent = card ? `You got ${card.name}!` : 'Get ready!'; $('cardsText').textContent = 'Waiting for the others to pick...';
    $('cardRow').innerHTML = ''; $('cardsOwn').innerHTML = owned(); show('cards');
  }
  function guestOffer(offer) {
    if (!game || !Array.isArray(offer) || offer[0] === net.dealt || !Array.isArray(offer[1]?.[net.me])) return;
    const cards = offer[1][net.me].slice(0, 3).map(id => (game.waves ? V.ALL.find(c => c.id === id) : V.friendCard(id))).filter(Boolean);
    net.dealt = offer[0]; phase = 'cards'; paused = false; T.reset(); held.clear(); banner(''); game.offer = cards;
    if (cards.length) handOut(cards, game.levels, headline(cards, 'Pick a card')); else waitCards(null);
  }

  function setPaused(on, auto = false) {
    if (!game || !LIVE.includes(phase) || paused === on) return;
    if (on && auto && net) { T.reset(); held.clear(); mouse.left = mouse.right = false; return; } // a friend is waiting: online never pauses by itself
    T.reset(); paused = on; held.clear(); mouse.left = mouse.right = false;
    if (!on) return show(null);
    $('pausedTitle').textContent = net ? 'Still playing!' : 'Paused'; $('restartBtn').hidden = !!net;
    $('pausedOwn').innerHTML = owned(); $('pausedNext').innerHTML = recipes(); show('paused');
  }
  function toMenu() {
    if (net) { O.leave(); net = null; }
    phase = 'menu'; game = null; paused = false; banner(''); $('hudLeft').innerHTML = $('hudMid').innerHTML = $('board').innerHTML = '';
    window.Menu.note(Object.fromEntries(Object.entries(best).filter(e => e[1]).map(([k, n]) => [k, `Best: ${n} ${k === 'aim-solo' ? 'point' : 'wave'}${n === 1 ? '' : 's'}`])));
    demo(); show('menu');
  }

  // ---------- online ----------
  const title = () => `Online ${net.waves ? 'waves' : net.mini ? GAMES[net.mini][0] : `${net.size}v${net.size}`}`;
  const says = (goal, cards) => (net.mini || net.waves ? '' : ` First to ${goal}${cards ? ', with a card after every round' : ''}.`);
  const seats = () => net.slots.map(x => x || ''), sideOf = i => (net.waves ? 0 : i % 2); // in the waves everybody is on the same side
  function lobby(title, text, o = {}) {
    show('lobby');
    $('lobbyTitle').textContent = title; $('lobbyText').textContent = text;
    $('codeBox').hidden = !o.code; $('codeBox').textContent = o.code || '';
    $('joinForm').hidden = !o.ask; $('startBtn').hidden = !o.start; $('linkBtn').hidden = !o.link || !O.link(net.code); $('linkBtn').textContent = 'Copy the link'; $('seats').hidden = !o.seats;
    $('seats').classList.toggle('many', net?.size > 2);
    if (o.seats) $('seats').innerHTML = Array.from({ length: net.size * 2 }, (_, i) => `<span class="seat ${sideOf(i) ? 'blue' : 'red'} ${net.slots[i] ? 'on' : ''}">${P.face(sideOf(i))}<b>${net.slots[i] ? (i === net.me ? 'You' : 'Player ' + (i + 1)) : net.waves ? 'Free spot' : net.size === 1 ? 'Waiting...' : 'Bot'}</b></span>`).join('');
    codeBoxOn(!!o.ask); if (o.ask) $('codeInput').focus(); else if (o.start) $('startBtn').focus();
  }
  const NOPE = { offline: "Online needs the shared Claude page. Open the game's claude.ai link while signed in, and invite your friends to it.", other: "Couldn't connect. Check your internet and try again. Some school or work networks block online play.", blocked: "The two phones can't reach each other. This happens on mobile data. Get on the same Wi-Fi, or one of you turns on a hotspot and the other joins it. Then try again." };
  const failed = e => { if (!net || e?.message === 'cancelled') return; net = null; O.leave(); lobby('No connection', NOPE[e?.message] || NOPE.other); };
  function dropped(title, text) { O.leave(); net = null; game = null; paused = false; phase = 'menu'; banner(''); $('hudLeft').innerHTML = $('hudMid').innerHTML = $('board').innerHTML = ''; demo(); lobby(title, text); }

  async function hostGame(size, mini = null, waves = false) {
    const me = net = { host: true, size, mini, waves, slots: [], me: 0, code: O.newCode(), memory: {}, log: [], seq: 0, sent: 0 };
    lobby(title(), 'Connecting...');
    try {
      let room = null;
      for (let n = 0; !room; n++) try { room = await O.enter(me.code, hostPeers, () => net === me && failed(), true); } catch (e) { if (e?.message !== 'taken' || n > 3 || net !== me) throw e; me.code = O.newCode(); } // somebody else has that code
      if (net !== me) return; me.id = room.peers().find(p => p.sameTab)?.peer; hostPeers(room.peers()); } catch (e) { if (net === me) failed(e); }
  }
  function hostPeers(peers) {
    if (!net?.host) return;
    net.id ||= peers.find(p => p.sameTab)?.peer;
    if (!net.id) return;
    const here = new Set(peers.filter(p => p.presence.role === 'guest').map(p => p.peer)), before = seats().join();
    net.slots[0] = net.id;
    for (let i = 1; i < net.size * 2; i++) if (net.slots[i] && !here.has(net.slots[i])) {
      net.slots[i] = null;
      if (game && phase !== 'over') {
        if (net.size === 1) return dropped('Your friend left', 'The match is over.');
        const p = world.players[i]; Object.assign(p, V.makeBot(0.45, { side: p.side }), { stats: p.stats, name: net.waves ? 'Buddy' : 'Bot', brain: null }); // a bot takes over
        if (game.deal) take(i, any(game.deal.hands[i]));
      }
    }
    if (net.waves && (!game || phase === 'over')) net.slots = net.slots.filter(Boolean); // no empty places in between
    if (!game || phase === 'over') for (const id of here) if (!net.slots.includes(id)) { let i = 1; while (i < net.size * 2 && net.slots[i]) i++; if (i < net.size * 2) net.slots[i] = id; }
    const now = performance.now(); net.inputs ||= {}; net.heardAt ||= {};
    for (const p of peers) {
      const i = p.presence.i; if (i !== net.inputs[p.peer]) { net.inputs[p.peer] = i; net.heardAt[p.peer] = now; }
      const pick = p.presence.pick; if (game?.deal && Array.isArray(pick) && pick[0] === net.dealt && net.slots.indexOf(p.peer) > 0) take(net.slots.indexOf(p.peer), pick[1]);
    }
    if (before !== seats().join() || !net.told) { net.told = true; O.tell({ role: 'host', size: net.size, mini: net.mini, waves: +net.waves, set: [rules.goal, +rules.cards], slots: seats() }); if (!game) hostLobby(); }
  }
  function hostLobby() {
    const n = net.slots.filter(Boolean).length;
    lobby(title(), (n < 2 ? 'Tell your friend this code. They pick Online, then Join a friend.' + (O.link(net.code) ? ' Or send them the link.' : '') : net.size === 1 ? 'Your friend is here!' : 'Start now, or wait for more friends.' + (net.waves ? '' : ' Bots fill the empty spots.')) + says(rules.goal, rules.cards), { code: net.code, seats: true, start: n > 1, link: n < net.size * 2 });
  }
  function hostSend(now) {
    if (!net?.host || !game || now - net.sent < (O.quick() ? (net.size > 2 ? 40 : 30) : 50)) return;
    net.sent = now; net.log = net.log.filter(e => now - e.at < 600).slice(-14);
    const small = balls => {
      // Walls are the biggest part and seldom change, so they travel only when they do.
      const { w: walls, ...rest } = N.pack(world, balls), look = game.round + JSON.stringify(walls);
      if (look !== net.walls) { net.walls = look; O.tell({ w: [game.round, walls] }); }
      // `ak`: the moment on each guest's own clock that this picture belongs to.
      const ak = net.slots.map(id => { const t = net.inputs?.[id]?.[8]; return Number.isFinite(t) ? Math.round(t + Math.max(0, now - net.heardAt[id])) : 0; });
      return { s: { ...rest, ak, ...(game.waves ? { wv: [game.wave, game.seats] } : {}), rd: game.round, m: ALL.indexOf(game.map), sc: game.score, bn: [$('banner').hidden ? '' : $('bannerText').textContent, $('bannerSmall').textContent], ov: phase === 'over' ? game.over : null, e: net.log.map(e => e.data) } };
    };
    let say = small(24);
    if (!O.quick()) for (const n of [12, 5]) if (JSON.stringify({ ...O.said(), ...say }).length > 3900) say = small(n); // the claude.ai page takes 4 KB at most: then show fewer snowballs
    O.hurry(say);
  }
  const logEvent = e => { if (net?.host && game) net.log.push({ at: performance.now(), data: [++net.seq, e.type, Math.round(e.x || 0), Math.round(e.y || 0), +!!e.giant, e.mat || '', e.side || 0, ...(e.boss ? [e.boss] : [])] }); };
  const sfx = name => { window.Sfx.play(name); logEvent({ type: 'sfx-' + name }); };

  async function copyLink() {
    const url = O.link(net.code), done = () => { $('linkBtn').textContent = 'Copied! Send it to them'; };
    if (T.active() && navigator.share) return navigator.share({ title: 'Snow Attack', url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); return done(); } catch { /* not allowed here: the old way */ }
    const box = document.createElement('textarea'); box.value = url; document.body.append(box); box.select();
    const ok = document.execCommand('copy'); box.remove(); if (ok) done(); else $('linkBtn').textContent = url;
  }
  function joinByLink() { const code = O.linked(); if (!code) return; history.replaceState(null, '', location.pathname); if (net || game) toMenu(); joinGame(code); }
  addEventListener('hashchange', joinByLink);
  function askCode() { net = null; $('codeInput').value = ''; lobby('Join a friend', 'Type the 4 letters your friend sees.', { ask: true }); }
  async function joinGame(text) {
    const code = O.clean(text);
    if (code.length < 4) { $('lobbyText').textContent = 'The code has 4 letters.'; return; }
    const me = net = { host: false, code, size: 1, slots: [], me: -1, dives: 0, seen: 0, heard: performance.now() };
    lobby('Join a friend', 'Connecting...');
    try { await O.enter(code, guestPeers, () => net === me && failed()); if (net !== me) return; O.tell({ role: 'guest' }); lobby('Join a friend', 'Looking for the game...', { code }); setTimeout(() => { if (net === me && !me.hostId) dropped('No game found', `Nobody is hosting ${code} right now. Check the letters with your friend.`); }, 7000); } catch (e) { if (net !== me) return; if (e?.message === 'nobody') dropped('No game found', `Nobody is hosting ${code} right now. Check the letters with your friend.`); else failed(e); }
  }
  function guestPeers(peers) {
    if (!net || net.host) return;
    const host = net.hostId ? peers.find(p => p.peer === net.hostId) : peers.find(p => p.presence.role === 'host');
    if (!host) { if (net.hostId) dropped('The host left', 'The match is over.'); return; }
    const say = host.presence;
    net.hostId = host.peer; net.size = Math.max(1, Math.min(4, say.size | 0)); net.waves = !!say.waves; net.mini = Object.hasOwn(GAMES, say.mini) ? say.mini : null;
    if (Array.isArray(say.set)) { net.goal = Math.max(1, Math.min(20, say.set[0] | 0)); net.cards = !!say.set[1]; if (game) game.goal = net.goal; }
    if (say.lv !== net.lastLv) { net.lastLv = say.lv; net.levels = Array.isArray(say.lv) ? say.lv.slice(0, 8).map(o => V.cleanLevels(o, net.waves)) : []; dress(); }
    if (say.slots !== net.lastSlots && Array.isArray(say.slots)) {
      net.lastSlots = say.slots; net.slots = say.slots.slice(0, 8); net.me = net.slots.indexOf(peers.find(p => p.sameTab)?.peer);
      if (!game) lobby(title(), net.me < 0 ? 'This game is full or has already started. Wait here for a free spot.' : 'You are in! The host starts the match.' + says(net.goal, net.cards), { code: net.code, seats: true });
    }
    if (say.s && say.s !== net.last && net.me >= 0) { net.last = say.s; net.heard = performance.now(); try { guestHear(say.s, say.w); } catch { /* skip a broken message */ } }
    if (say.offer !== net.lastOffer) { net.lastOffer = say.offer; guestOffer(say.offer); }
  }
  // Everybody's cards, so your own moves feel right on your own screen too.
  function dress() { if (!game || !world || game.mode !== 'net') return; world.players.forEach((p, i) => { p.stats = V.statsFor(S.BASE, net.levels?.[i] || {}); }); game.levels = net.levels?.[net.me] || {}; }
  function guestHear(m, w) {
    if (net.waves && m.p.length <= net.me) return;
    if (!game || game.round !== m.rd) {
      const map = ALL[m.m] || MAPS[0];
      game = { mode: 'net', waves: net.waves, seats: 1, wave: 1, mini: net.mini, score: [0, 0], levels: {}, names: ['Red', 'Blue'], goal: net.goal || 5, deck: net.mini ? null : [], round: m.rd, map };
      world = S.createWorld({ rule: net.waves ? 'waves' : net.mini || (net.size === 1 ? 'duel' : 'team'), chaos: false, map, players: net.waves ? [] : m.p.slice(0, 8).map((a, i) => ({ side: a[0] ? 1 : 0, name: i === net.me ? 'You' : 'P' + (i + 1) })) });
      if (net.waves) {
        game.wave = Math.max(1, Math.min(999, m.wv?.[0] | 0)); game.seats = Math.max(1, Math.min(4, m.wv?.[1] | 0)); game.boss = V.bossFor(game.wave); game.bossGone = !!game.boss;
        N.unpack(world, { ...m, w: null });
      }
      dress(); P.reset(world, map); phase = 'guest'; paused = false; show(null); resize();
    }
    if (ALL[m.m] && ALL[m.m] !== game.map) { game.map = ALL[m.m]; S.swapMap(world, game.map); P.repaint(world, game.map); } // the field changed
    N.unpack(world, { ...m, w: w?.[0] === m.rd && Array.isArray(w[1]) ? w[1] : null });
    if (Array.isArray(m.ak)) N.settle(world.players[net.me], m.ak[net.me]);
    world.players.forEach((p, i) => { p.name = i === net.me ? 'You' : p.kind !== 'bot' ? 'P' + (i + 1) : !net.waves ? 'Bot' : p.side ? '' : 'Buddy'; if (p.boss) p.title = V.BOSSES.find(b => b.boss === p.boss).title; });
    game.score = m.sc.map(n => Math.max(0, Math.min(game.goal, n | 0))).slice(0, 2); hud();
    banner(String(m.bn[0]).slice(0, 40), String(m.bn[1]).slice(0, 60));
    for (const [n, type, x, y, giant, mat, side, who] of m.e) {
      if (n <= net.seen) continue;
      net.seen = n;
      if (type.startsWith('sfx-')) { window.Sfx.play(type.slice(4)); continue; }
      P.event({ type, x, y, giant: !!giant, mat: ['snow', 'ice', 'wood'].includes(mat) ? mat : 'snow', side, boss: who }); window.Sfx.play(type === 'roar' && who === 'yeti' ? 'huss' : type);
    }
    if (m.ov && phase !== 'over') { banner(''); paused = false; over(String(m.ov[0]).slice(0, 40), `${String(m.ov[1]).slice(0, 60)} The host can start another match.`); }
  }
  const myInput = () => {
    if (T.active()) return paused ? S.IDLE : T.read(myself());
    return paused ? { ...S.IDLE, aim: mouse } : { ...readKeys(SOLO), aim: mouse, throw: mouse.left, scoop: mouse.right || held.has(SOLO.scoop) };
  };
  function guestStep(dt, now) {
    const input = myInput();
    if (input.dash && !net.dashWas) net.dives++;
    net.dashWas = input.dash;
    const say = N.packInput(input, net.dives, now), text = say.slice(0, 8).join();
    if (text !== net.saidText || now - net.saidAt > (O.quick() ? 30 : 250)) { net.saidText = text; net.saidAt = now; O.hurry({ i: say }); }
    N.glide(world, dt, net.me, input); N.remember(world.players[net.me], now);
    if (now - net.heard > 2500) banner('Waiting...', 'The host has to keep the game open on screen');
  }

  function showMaps() {
    for (const b of document.querySelectorAll('[data-map]')) b.setAttribute('aria-pressed', +b.dataset.map === mapPick);
    const m = MAPS[mapPick]; $('mapBtn').innerHTML = `${m ? `<img src="${P.preview(m)}" alt="">` : '<i aria-hidden="true">?</i>'}<span><small>Map</small><b>${m ? m.name : 'Surprise me'}</b></span>`;
  }

  // Two bot teams play behind the menu.
  function demo() {
    const bot = side => V.makeBot(0.5, { side }), map = pickMap();
    world = S.createWorld({ rule: 'team', seed: Math.floor(Math.random() * 1e9), map, players: [bot(0), bot(0), bot(1), bot(1)] });
    P.reset(world, map); timer = 1.5;
  }

  const leaveArenas = () => { chosen = null; if (game) show('over'); else toMenu(); };

  function pickRules(then, teams = false) { chosen = then; $('teamRule').hidden = !teams; showRules(); show('rules'); }
  function showRules() {
    $('goalRow').innerHTML = GOALS.map(n => `<button class="pick" data-goal="${n}" aria-pressed="${n === rules.goal}">${n}</button>`).join('');
    for (const b of document.querySelectorAll('[data-team]')) b.setAttribute('aria-pressed', !!+b.dataset.team === rules.together);
    for (const b of document.querySelectorAll('[data-deal]')) b.setAttribute('aria-pressed', !!+b.dataset.deal === rules.cards);
  }
  function setRules(o) { Object.assign(rules, o); try { localStorage.setItem('snowball-rules', JSON.stringify(rules)); } catch { /* fine */ } showRules(); }

  // ---------- input ----------
  const myself = () => (net ? world.players[net.me] : world.players.find(p => p.kind === 'human'));
  const readKeys = k => ({
    mx: held.has(k.right) - held.has(k.left), my: held.has(k.down) - held.has(k.up), aim: null,
    throw: held.has(k.throw), scoop: held.has(k.scoop), shovel: held.has(k.shovel), dash: held.has(k.dash),
  });
  function inputs() {
    const out = {}; let n = 0;
    for (const p of world.players) {
      if (p.kind === 'bot') { out[p.id] = B.think(world, p, STEP); continue; }
      if (net) { const i = world.players.indexOf(p); out[p.id] = i === net.me ? myInput() : N.unpackInput(net.inputs?.[net.slots[i]], net.memory[net.slots[i]] ||= {}); continue; }
      if (game.solo) out[p.id] = myInput();
      else out[p.id] = readKeys(KEYS[n++]);
    }
    return out;
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') toMenu(); return; }
    if (e.code === 'Escape' && !($('arenas').hidden && $('rules').hidden)) return leaveArenas();
    if (e.code === 'Escape' && phase === 'menu') { if ($('menu').hidden) toMenu(); else window.Menu.back(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (game && !e.repeat) setPaused(!paused); return; }
    if (phase === 'cards' && !e.repeat && /^(Digit|Numpad)[1-3]$/.test(e.code)) return choose(+e.code.slice(-1) - 1);
    if (!game || paused || !LIVE.includes(phase)) return; // let menus use the keyboard normally
    if (USED.has(e.code)) { held.add(e.code); e.preventDefault(); }
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); mouse.left = mouse.right = false; setPaused(true, true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true, true); });
  addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * S.W; mouse.y = ((e.clientY - r.top) / r.height) * S.H;
  });
  $('stage').addEventListener('mousedown', e => {
    if (T.active() || e.target.closest('button') || !['play', 'guest'].includes(phase) || paused) return;
    if (e.button === 0) mouse.left = true; if (e.button === 2) mouse.right = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; });
  $('stage').addEventListener('contextmenu', e => e.preventDefault());

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.map) { mapPick = +b.dataset.map; try { localStorage.setItem('snowball-map', mapPick); } catch { /* fine */ } showMaps(); toMenu(); }
    else if (b.dataset.do === 'maps') show('maps');
    else if (b.dataset.team) setRules({ together: !!+b.dataset.team });
    else if (b.dataset.card) choose(+b.dataset.card);
    else if (b.dataset.do === 'resume') setPaused(false);
    else if (b.dataset.do === 'again') start(game.mode);
    else if (b.dataset.arena) { arena = +b.dataset.arena; const then = chosen; chosen = null; then?.(); }
    else if (b.dataset.do === 'arenas') pickArena(() => start(game.mode));
    else if (b.dataset.goal) setRules({ goal: +b.dataset.goal });
    else if (b.dataset.deal) setRules({ cards: !!+b.dataset.deal });
    else if (b.dataset.do === 'rules') pickRules(() => start(game.mode), !!game.size);
    else if (b.dataset.do === 'rulesok') { const then = chosen; chosen = null; then?.(); }
    else if (b.dataset.do === 'noarena' || b.dataset.do === 'norules') leaveArenas();
    else if (b.dataset.do === 'menu') toMenu();
    else if (b.dataset.do === 'help') show('help');
    else if (b.id === 'linkBtn' && net?.host) copyLink();
    else if (b.id === 'startBtn' && net?.host && net.slots.filter(Boolean).length > 1) start('net');
    else if (b.id === 'pauseBtn') { setPaused(!paused); }
    else if (b.id === 'soundBtn') { muted = !muted; window.Sfx.start(); window.Sfx.setMuted(muted); b.innerHTML = A.sound(!muted); b.setAttribute('aria-label', muted ? 'Sound is off' : 'Sound is on'); b.setAttribute('aria-pressed', !muted); if (!paused && game) b.blur(); }
  });

  // ---------- loop ----------
  // Nothing scrolls: a screen that is too tall for the window is drawn smaller until it fits.
  function fit() {
    const el = document.querySelector('.screen:not([hidden])'); if (!el) return;
    const tooTall = () => { const css = getComputedStyle(el), kids = [...el.children].filter(k => k.offsetHeight), a = kids[0], z = kids[kids.length - 1]; return a && z.offsetTop + z.offsetHeight - a.offsetTop + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) > el.clientHeight + 1; };
    let zoom = T.active() && el.querySelector('.box') ? 1.3 : 1; el.style.zoom = zoom === 1 ? '' : zoom; el.classList.remove('toolong');
    while (tooTall() && zoom > 0.5) { zoom = Math.round((zoom - 0.03) * 100) / 100; el.style.zoom = zoom; }
    if (tooTall()) el.classList.add('toolong'); // a tiny window: better to scroll than to be unreadable
    if (el.id === 'menu') window.Menu.lines();
  }
  const screens = new MutationObserver(fit);
  for (const el of document.querySelectorAll('.screen')) screens.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  document.fonts?.ready.then(fit);
  document.addEventListener('touchmove', e => { if (!e.target.closest?.('.toolong')) e.preventDefault(); }, { passive: false });
  addEventListener('focusout', () => scrollTo(0, 0)); // phones push the page up for their keyboard
  function resize() {
    fit();
    const box = $('stage').getBoundingClientRect(), css = getComputedStyle($('stage')), side = (parseFloat(css.paddingLeft) || 0) + (parseFloat(css.paddingRight) || 0), full = (box.height * S.W) / S.H, w = Math.max(1, document.body.classList.contains('atmenu') ? Math.max(box.width, full) : Math.min(box.width - side, full)), dpr = Math.min(2, devicePixelRatio || 1);
    canvas.style.width = w + 'px'; canvas.style.height = (w * S.H) / S.W + 'px';
    $('board').style.left = canvas.offsetLeft + w / 2 + 'px'; $('board').style.top = canvas.offsetTop + 'px';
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
      if (n !== tick && n > 0) { tick = n; banner(String(n), game.mini === 'flag' ? `${game.changing ? 'The map keeps changing!' : game.map.name + '.'} ${GAMES.flag[1]}` : game.mini ? GAMES[game.mini][1] : !game.waves ? game.map.name : game.boss ? `Boss: ${game.boss.title}` : `Wave ${game.wave}`); sfx('tick'); }
      if (timer <= 0) { phase = 'play'; tick = 0; banner('Throw!'); timer = 0.6; sfx('go'); }
    } else if (phase === 'play') {
      if (timer > 0 && (timer -= dt) <= 0) banner('');
      S.step(world, inputs(), dt); hud();
      if (world.winner !== null) roundOver();
    } else if (phase === 'end') { if ((timer -= dt) <= 0) afterRound();
    } else if (phase === 'cards' && net?.host && game.deal && (timer -= dt) <= 0) { // too slow: any card will do
      game.deal.got.forEach((c, i) => { if (c === null) keep(i, any(game.deal.hands[i])); }); passOn();
    }
    for (const e of world.events) {
      window.View.event(e); logEvent(e);
      if (phase !== 'menu') window.Sfx.play(e.type === 'roar' && e.boss === 'yeti' ? 'huss' : e.type);
      if (e.type === 'mapsoon' && phase === 'play') { banner('New map in 3!'); timer = 1.4; }
      if (e.type === 'newmap') { game.map = world.map; P.repaint(world, game.map); if (phase === 'play') { banner(game.map.name); timer = 1.4; } }
      if (e.type === 'capture' && phase === 'play' && world.winner === null) { banner(`${game.names[e.side]} ${game.names[e.side] === 'Bots' ? 'score' : 'scores'}!`); timer = 1.3; }
      if (e.type === 'overtime' && phase === 'play') { banner('Next hit wins!'); timer = 1.6; }
      if (e.type === 'blizzard' && phase === 'play') { banner('Blizzard!', 'The wind is bending your throws'); timer = 1.6; }
    }
    world.events.length = 0;
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (phase === 'guest') guestStep(dt, now);
    else if (!paused || net) { acc += dt; while (acc >= STEP) { acc -= STEP; update(STEP); } }
    hostSend(now);
    const live = (game?.solo || net) && ['play', 'guest'].includes(phase) && !paused, me = live && T.active() ? myself() : null;
    if (me) $('pad').classList.toggle('empty', me.ammo === 0);
    window.View.draw(world, paused && !net ? 0 : dt, live ? (T.active() ? T.aimFrom(me, 240) : mouse) : null);
    requestAnimationFrame(frame);
  }
  // Full screen: a real button where the browser can do it. An iPhone only does it from the Home Screen, so there we explain that.
  const page = document.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, fullNow = () => document.fullscreenElement || document.webkitFullscreenElement;
  const canFull = !!goFull && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), asApp = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const iPhone = /iPhone|iPod/.test(navigator.userAgent) && !window.claude;
  // An iPhone bug: an app opened from the Home Screen while the phone is sideways gets a page that is too short, with an empty strip beside it.
  // Nothing can be drawn in the strip, but turning the phone upright and back makes the page whole again. So say that.
  if (asApp && /iPhone|iPod/.test(navigator.userAgent)) {
    const check = () => document.body.classList.toggle('short', matchMedia('(orientation: landscape)').matches && Math.min(screen.width, screen.height) - innerHeight > 30);
    for (const t of ['resize', 'orientationchange', 'pageshow']) addEventListener(t, () => { check(); setTimeout(check, 400); }); // the right size can come a moment after turning
    check();
  }
  $('fullBtn').hidden = asApp || !(canFull || iPhone);
  $('fullBtn').addEventListener('click', async () => {
    if (!canFull) return show('install');
    try {
      if (fullNow()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { await goFull.call(page); if (T.active()) await screen.orientation?.lock?.('landscape'); }
    } catch { /* the browser said no, or cannot turn the screen */ }
  });
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => { $('fullBtn').textContent = fullNow() ? 'Exit full screen' : 'Full screen'; });
  $('soundBtn').innerHTML = A.sound(true); $('pauseBtn').innerHTML = A.pause();
  P.init(canvas);
  $('mapRow').innerHTML = MAPS.map((m, i) => `<button class="arena" data-map="${i}"><img src="${P.preview(m)}" alt=""><b>${m.name}</b></button>`).join('') + '<button class="arena" data-map="-1"><i aria-hidden="true">?</i><b>Surprise me</b></button>';
  $('arenaRow').innerHTML = `<button class="arena wide" data-arena="-2"><span class="strip">${ARENAS.map(m => `<img src="${P.preview(m, 'flag')}" alt="">`).join('')}</span><b>Always changing</b></button>` + ARENAS.map((m, i) => `<button class="arena" data-arena="${i}"><img src="${P.preview(m, 'flag')}" alt=""><b>${m.name}</b></button>`).join('') + '<button class="arena" data-arena="-1"><i aria-hidden="true">?</i><b>Surprise me</b></button>';
  for (const b of document.querySelectorAll('[data-pad] i')) b.innerHTML = b.dataset.art === 'ball' ? A.ball() : A.card(b.dataset.art);
  $('joinForm').addEventListener('submit', e => { e.preventDefault(); window.Sfx.start(); joinGame($('codeInput').value); });
  const go = n => (n.mode ? start(n.mode) : n.host ? hostGame(n.host, n.mini, n.waves) : askCode());
  window.Menu.init(n => (n.mini === 'flag' || n.mode?.startsWith('flag') ? pickArena(() => go(n)) : n.mode === 'duel' || n.mode?.startsWith('team') || (n.host && !n.mini && !n.waves) ? pickRules(() => go(n), !!n.mode?.startsWith('team')) : go(n)));
  O.open(); // get the connection ready early
  showMaps(); toMenu(); resize(); joinByLink(); requestAnimationFrame(frame);
})();
