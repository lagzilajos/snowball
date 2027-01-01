// Solo mode: how hard each wave is, and the upgrade cards between waves.
(function (root) {
  const mix = (a, b, t) => a + (b - a) * t;

  // level 0 = clumsy beginner, 1 = scary good
  function botSkill(level) {
    const t = Math.max(0, Math.min(1, level));
    return {
      aimErr: mix(0.2, 0.035, t), lead: mix(0, 0.85, t), react: mix(0.28, 0.6, t), dodge: mix(0.08, 0.7, t),
      pause: mix(1.5, 0.45, t), wall: t < 0.15 ? 0 : mix(0.1, 0.25, t),
    };
  }
  const botStats = level => {
    const t = Math.max(0, Math.min(1, level));
    return { speed: mix(135, 225, t), chargeTime: mix(1, 0.55, t), throwSpeed: mix(0.8, 1.1, t), scoop: mix(0.9, 0.5, t), dashCd: mix(4, 1.8, t) };
  };
  const makeBot = (level, o) => ({ side: 1, kind: 'bot', stats: botStats(level), skill: botSkill(level), ...o });

  // Capture the flag needs runners: they dodge well, but throw less often.
  const flagBot = o => { const b = makeBot(0.5, o); b.stats.speed = 200; b.skill = { ...b.skill, dodge: 0.7, react: 0.5, pause: 1.9, aimErr: 0.13 }; return b; };

  // Waves: 1 bot, 1 stronger bot, then 2, 3, 4, ...
  // Every 5th wave is a boss with a few helpers.
  const BOSSES = [
    { boss: 'frosty', title: 'Big Frosty', moves: ['fan', 'giant'] },
    { boss: 'yeti', title: 'The Yeti', moves: ['slam', 'rain', 'giant'] },
    { boss: 'king', title: 'The Ice King', moves: ['rain', 'summon', 'fan'] },
  ];
  const bossFor = n => (n % 5 ? null : BOSSES[(n / 5 - 1) % BOSSES.length]);
  // With friends there are as many bots for each player as there are alone, and bosses are that much tougher.
  const waveCount = (n, players = 1) => (bossFor(n) ? 1 + n / 5 * players : (n <= 2 ? 1 : n - 1) * players);
  const waveLevel = n => 1 - Math.pow(0.88, n - 1); // always climbs, never quite maxes out
  function waveSpec(n, players = 1) {
    const bots = [], boss = bossFor(n);
    if (boss) {
      const round = n / 5;
      bots.push({ side: 1, kind: 'bot', ...boss, hearts: (4 + round * 4) * players, stats: { speed: 105 + round * 12 }, skill: { pause: Math.max(0.8, 2.4 - round * 0.25) }, minion: makeBot(waveLevel(n) * 0.8), y: 400 });
    }
    while (bots.length < waveCount(n, players)) {
      const i = bots.length;
      const helmet = n >= 5 && i % 4 === 0; // helmets take two hits
      bots.push(makeBot(waveLevel(n), { helmet, hearts: helmet ? 2 : 1 }));
    }
    return bots;
  }

  const pct = (k, f) => s => { s[k] *= f; };
  const add = (k, n) => s => { s[k] += n; };
  const sec = v => `${v.toFixed(v < 1 ? 2 : 1)}s`, part = (v, base) => `${Math.round((v / base) * 100)}%`;
  const CARDS = [
    { id: 'cookie', kind: 'health', stat: 'A heart every', show: s => (s.snackEvery ? `${s.snackEvery} hits` : 'never'), name: 'Cookie break', text: 'Knock out bots to win back hearts', max: 3, apply: s => { s.snackEvery = s.snackEvery ? s.snackEvery - 2 : 8; } },
    { id: 'coat', kind: 'health', stat: 'Safe after a hit', show: s => sec(s.safe), name: 'Puffy coat', text: 'Stay safe longer after you get hit', max: 3, apply: add('safe', 0.6) },
    { id: 'magnet', kind: 'snow', stat: 'Snowballs per dive', show: s => String(s.diveScoop), name: 'Belly scoop', text: 'Diving picks up snowballs', max: 3, apply: add('diveScoop', 1) },
    { id: 'diveBomb', kind: 'dash', stat: 'Snowballs per dive', show: s => String(s.diveBalls), name: 'Dive bomb', text: 'Landing a dive throws snowballs at the bots', max: 3, apply: add('diveBalls', 2) },
    { id: 'hard', kind: 'throw', stat: 'Wall damage', show: s => String(s.wallDmg), name: 'Hard snow', text: 'Smash through walls and hideouts', max: 2, apply: add('wallDmg', 1) },
    { id: 'early', kind: 'shovel', stat: 'Pile at the start', show: s => String(s.startPile), name: 'Early digger', text: 'Start every wave with a snow pile', max: 2, apply: add('startPile', 5) },
    // Gold cards: only after beating a boss.
    { id: 'homing', kind: 'gold', stat: 'Steering', show: s => String(s.homing), name: 'Smart snow', text: 'Your snowballs steer toward bots', max: 3, apply: add('homing', 1) },
    { id: 'power', kind: 'gold', stat: 'Hearts per hit', show: s => String(s.dmg), name: 'Power pitch', text: 'Your snowballs hit harder', max: 2, apply: add('dmg', 1) },
    { id: 'bomb', kind: 'gold', stat: 'Pieces', show: s => String(s.bomb ? 1 + s.bomb * 3 : 0), name: 'Snow bomb', text: 'Your snowballs burst into little ones', max: 2, apply: add('bomb', 1) },
    { id: 'bubble', kind: 'gold', stat: 'Free hits per wave', show: s => String(s.shield), name: 'Ice bubble', text: 'Blocks the first hit of every wave', max: 3, apply: add('shield', 1) },
    { id: 'buddy', kind: 'gold', stat: 'Helpers', show: s => String(s.buddies), name: 'Snow buddy', text: 'A friendly bot fights next to you', max: 2, apply: add('buddies', 1) },
    { id: 'dashCd', kind: 'dash', stat: 'Dive every', show: s => sec(s.dashCd), name: 'Quick feet', text: 'Dive again sooner, get up faster', max: 4, apply: s => { s.dashCd *= 0.75; s.getUp *= 0.75; } },
    { id: 'dashLen', kind: 'dash', stat: 'Dive distance', show: (s, b) => part(s.dashSpeed, b.dashSpeed), name: 'Long slide', text: 'Dive 20% farther', max: 3, apply: pct('dashSpeed', 1.2) },
    { id: 'scoop', kind: 'snow', stat: 'Per snowball', show: s => sec(s.scoop), name: 'Fast mittens', text: 'Pick up snowballs 30% faster', max: 4, apply: s => { s.scoop *= 0.7; s.pileScoop *= 0.7; } },
    { id: 'pocket', kind: 'snow', stat: 'Snowballs', show: s => String(s.pocket), name: 'Big pockets', text: 'Carry 2 more snowballs', max: 3, apply: add('pocket', 2) },
    { id: 'arm', kind: 'throw', stat: 'Throw speed', show: (s, b) => part(s.throwSpeed, b.throwSpeed), name: 'Strong arm', text: 'Snowballs fly 18% faster', max: 4, apply: pct('throwSpeed', 1.18) },
    { id: 'charge', kind: 'throw', stat: 'Full wind-up', show: s => sec(s.chargeTime), name: 'Quick wind-up', text: 'Charge throws 25% faster', max: 3, apply: pct('chargeTime', 0.75) },
    { id: 'size', kind: 'throw', stat: 'Snowball size', show: (s, b) => part(s.ballR, b.ballR), name: 'Fat snowballs', text: 'Your snowballs are bigger', max: 3, apply: add('ballR', 4) },
    { id: 'speed', kind: 'dash', stat: 'Run speed', show: (s, b) => part(s.speed, b.speed), name: 'Snow boots', text: 'Run 10% faster', max: 4, apply: pct('speed', 1.1) },
    { id: 'heart', kind: 'health', stat: 'Hearts', show: s => String(s.maxHearts), name: 'Hot cocoa', text: 'One extra heart, filled up', max: 3, apply: add('maxHearts', 1), hearts: 1 },
    { id: 'regen', kind: 'health', stat: 'New heart every', show: s => sec(s.regen), name: 'Warm scarf', text: 'Hearts come back 30% faster', max: 3, apply: pct('regen', 0.7) },
    { id: 'split', kind: 'throw', stat: 'Per throw', show: s => String(1 + 2 * s.split), name: 'Triple throw', text: 'Throw a spread: 2 more snowballs each time', max: 2, apply: add('split', 1) },
    { id: 'giant', kind: 'throw', stat: 'Giant throws', show: s => (s.giantEvery ? `every ${s.giantEvery}th` : 'none'), name: 'Snow boulder', text: 'Some of your throws turn into giant snowballs', max: 2, apply: s => { s.giantEvery = s.giantEvery ? 4 : 6; } },
    { id: 'wall', kind: 'shovel', stat: 'Hits per brick', show: s => String(s.wallHp), name: 'Ice bricks', text: 'The bricks in your walls get tougher', max: 3, apply: add('wallHp', 1) },
    { id: 'dig', kind: 'shovel', stat: 'Wall every', show: s => sec(s.wallCd), name: 'Mega shovel', text: 'Walls and piles 35% faster', max: 3, apply: s => { s.dig *= 0.65; s.wallCd *= 0.65; } },
  ];

  // Every card has a stronger version, its super card. It comes up in the next pick when the card (`from`) is at its top level
  // and you also own the card it needs (`needs`), at any level.
  const SUPERS = [
    { id: 'superthrow', from: 'arm', needs: 'charge', stat: 'Throw speed', show: (s, b) => part(s.throwSpeed, b.throwSpeed), name: 'Super throw', text: 'Full power in a blink, and even faster', apply: s => { s.throwSpeed *= 1.25; s.chargeTime *= 0.35; } },
    { id: 'avalanche', from: 'giant', needs: 'size', stat: 'Giant throws', show: s => (s.giantEvery === 2 ? 'every 2nd' : `every ${s.giantEvery}th`), name: 'Avalanche', text: 'Every second throw is a giant snowball', apply: s => { s.giantEvery = 2; } },
    { id: 'storm', from: 'split', needs: 'hard', stat: 'Per throw', show: s => String(1 + 2 * s.split), name: 'Snowstorm', text: 'A wide storm of snow that eats walls', apply: s => { s.split += 1; s.wallDmg += 2; } },
    { id: 'bolt', from: 'speed', needs: 'dashCd', stat: 'Run speed', show: (s, b) => part(s.speed, b.speed), name: 'Lightning feet', text: 'Run 20% faster, dive twice as often', apply: s => { s.speed *= 1.2; s.dashCd *= 0.5; s.getUp *= 0.6; } },
    { id: 'meteor', from: 'diveBomb', needs: 'dashLen', stat: 'Snowballs per dive', show: s => String(s.diveBalls), name: 'Meteor dive', text: 'Every landing is an explosion of snow', apply: add('diveBalls', 8) },
    { id: 'machine', from: 'scoop', needs: 'pocket', stat: 'A snowball every', show: s => (s.reload ? sec(s.reload) : 'never'), name: 'Snow machine', text: 'Your pockets fill up by themselves', apply: s => { s.reload = 1.2; } },
    { id: 'fortress', from: 'wall', needs: 'dig', stat: 'Hits per brick', show: s => String(s.wallHp), name: 'Ice fortress', text: 'Walls twice as tough, twice as often', apply: s => { s.wallHp *= 2; s.wallCd *= 0.5; } },
    { id: 'snowmagnet', from: 'magnet', needs: 'early', stat: 'Snowballs per dive', show: s => (s.diveScoop > 9 ? 'all' : String(s.diveScoop)), name: 'Snow magnet', text: 'One dive fills all your pockets', apply: add('diveScoop', 9) },
    { id: 'fireheart', from: 'heart', needs: 'regen', stat: 'Hearts', show: s => String(s.maxHearts), name: 'Heart of fire', text: 'Two more hearts, and they heal twice as fast', apply: s => { s.maxHearts += 2; s.regen *= 0.5; }, hearts: 2 },
    { id: 'armor', from: 'cookie', needs: 'coat', stat: 'A heart every', show: s => `${s.snackEvery} hits`, name: 'Ginger armor', text: 'Every 2 hits give a heart, and you stay safe longer', apply: s => { s.snackEvery = 2; s.safe += 1; } },
    { id: 'fireworks', from: 'bomb', needs: 'homing', stat: 'Pieces', show: s => String(s.bomb ? 1 + s.bomb * 3 : 0), name: 'Fireworks', text: 'Snowballs hunt bots down and burst wide', apply: s => { s.homing += 2; s.bomb += 1; } },
    { id: 'knight', from: 'bubble', needs: 'power', stat: 'Free hits per wave', show: s => String(s.shield), name: 'Frost knight', text: 'Two more free hits, and you hit even harder', apply: s => { s.dmg += 1; s.shield += 2; } },
    { id: 'rapid', from: 'charge', needs: 'arm', stat: 'Full wind-up', show: s => sec(s.chargeTime), name: 'Rapid fire', text: 'Almost no wind-up, and one more snowball', apply: s => { s.chargeTime *= 0.3; s.pocket += 1; } },
    { id: 'mega', from: 'size', needs: 'giant', stat: 'Snowball size', show: (s, b) => part(s.ballR, b.ballR), name: 'Mega snowballs', text: 'Every snowball is nearly a giant', apply: add('ballR', 5) },
    { id: 'drill', from: 'hard', needs: 'split', stat: 'Wall damage', show: s => String(s.wallDmg), name: 'Ice drill', text: 'Drills through any wall, and flies faster', apply: s => { s.wallDmg += 3; s.throwSpeed *= 1.1; } },
    { id: 'ninja', from: 'dashCd', needs: 'speed', stat: 'Dive every', show: s => sec(s.dashCd), name: 'Ninja feet', text: 'Dive again and again, up in a blink', apply: s => { s.dashCd *= 0.6; s.getUp *= 0.3; } },
    { id: 'rocket', from: 'dashLen', needs: 'diveBomb', stat: 'Dive distance', show: (s, b) => part(s.dashSpeed, b.dashSpeed), name: 'Rocket slide', text: 'Dive 30% farther, and a bit more often', apply: s => { s.dashSpeed *= 1.3; s.dashCd *= 0.85; } },
    { id: 'backpack', from: 'pocket', needs: 'scoop', stat: 'Snowballs', show: s => String(s.pocket), name: 'Snow backpack', text: 'Carry 5 more snowballs', apply: add('pocket', 5) },
    { id: 'plow', from: 'dig', needs: 'wall', stat: 'Wall every', show: s => sec(s.wallCd), name: 'Snow plow', text: 'Walls and piles twice as fast', apply: s => { s.dig *= 0.5; s.wallCd *= 0.5; } },
    { id: 'mine', from: 'early', needs: 'magnet', stat: 'Snowball from a pile', show: s => sec(s.pileScoop), name: 'Snow mine', text: 'Grab snow from piles three times as fast', apply: s => { s.pileScoop *= 0.3; s.dig *= 0.7; } },
    { id: 'soup', from: 'regen', needs: 'heart', stat: 'New heart every', show: s => sec(s.regen), name: 'Hot soup', text: 'Hearts come back more than twice as fast', apply: pct('regen', 0.4) },
    { id: 'yeticoat', from: 'coat', needs: 'cookie', stat: 'Safe after a hit', show: s => sec(s.safe), name: 'Yeti coat', text: 'Safe much longer, and one free hit', apply: s => { s.safe += 1.5; s.shield += 1; } },
    { id: 'eagle', from: 'homing', needs: 'bomb', stat: 'Steering', show: s => String(s.homing), name: 'Eagle eye', text: 'Snowballs hardly ever miss, and fly faster', apply: s => { s.homing += 2; s.throwSpeed *= 1.15; } },
    { id: 'hammer', from: 'power', needs: 'bubble', stat: 'Hearts per hit', show: s => String(s.dmg), name: 'Ice hammer', text: 'Smashes bosses and walls', apply: s => { s.dmg += 2; s.wallDmg += 2; } },
    { id: 'squad', from: 'buddy', needs: 'coat', stat: 'Helpers', show: s => String(s.buddies), name: 'Snow squad', text: 'Two more friendly bots', apply: add('buddies', 2) },
  ].map(c => ({ ...c, kind: 'super', max: 1 }));
  const ALL = [...CARDS, ...SUPERS], byId = id => ALL.find(c => c.id === id), SLOTS = { solo: 12, friends: 5 }; // how many different cards you can have; super cards are extra
  const superOf = id => SUPERS.find(c => c.from === id), partner = id => byId(superOf(id)?.needs);
  const kinds = levels => CARDS.filter(c => levels[c.id]).length, topped = (levels, id) => (levels[id] || 0) >= byId(id).max;
  const ready = levels => SUPERS.filter(c => !levels[c.id] && topped(levels, c.from) && levels[c.needs] > 0);
  const unlocks = (levels, id) => { const had = ready(levels); return ready({ ...levels, [id]: (levels[id] || 0) + 1 }).filter(c => c.id !== id && !had.includes(c)); }; // what taking this card makes possible
  const open = (list, levels, slots) => { const full = kinds(levels) >= slots; return list.filter(c => !topped(levels, c.id) && (levels[c.id] || !full)); };

  // levels: {cardId: timesTaken}
  function drawCards(levels, rng, n, gold = false) {
    const free = open(CARDS, levels, SLOTS.solo), out = ready(levels).slice(0, n);
    const pools = [free.filter(c => c.kind !== 'gold')];
    if (gold) pools.unshift(free.filter(c => c.kind === 'gold'));
    for (const pool of pools) while (pool.length && out.length < n) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }
  function statsFor(base, levels) {
    const s = { ...base };
    for (const c of ALL) for (let i = 0; i < (levels[c.id] || 0); i++) c.apply(s);
    return s;
  }

  // Cards in a match between friends. One hit ends the round there, so hearts and the solo helpers are left out.
  const FRIENDS = CARDS.filter(c => !['health', 'gold'].includes(c.kind));
  const SAYS = { diveBomb: 'Landing a dive throws snowballs at them', early: 'Start every round with a snow pile' };
  function drawFriends(levels, rng, n) {
    const pool = open(FRIENDS, levels, SLOTS.friends), out = ready(levels).slice(0, n);
    while (pool.length && out.length < n) { const c = pool.splice(Math.floor(rng() * pool.length), 1)[0]; out.push(SAYS[c.id] ? { ...c, text: SAYS[c.id] } : c); }
    return out;
  }
  // Levels that came from someone else: only cards that exist, never above their top level.
  function cleanLevels(o, all = false) {
    const out = {}, put = c => { const n = Math.max(0, Math.min(c.max, Math.floor(+o?.[c.id]) || 0)); if (n) out[c.id] = n; };
    (all ? CARDS : FRIENDS).forEach(put); ready(out).forEach(put);
    return out;
  }
  const friendCard = id => { const c = FRIENDS.find(o => o.id === id) || SUPERS.find(o => o.id === id && [o.from, o.needs].every(x => FRIENDS.some(f => f.id === x))); return c && SAYS[id] ? { ...c, text: SAYS[id] } : c; };

  const api = { BOSSES, FRIENDS, SAYS, SUPERS, ALL, SLOTS, kinds, topped, ready, unlocks, byId, superOf, partner, friendCard, drawFriends, cleanLevels, botSkill, botStats, makeBot, flagBot, waveCount, waveLevel, bossFor, waveSpec, CARDS, drawCards, statsFor };
  if (typeof module !== 'undefined') module.exports = api; else root.Waves = api;
})(this);
