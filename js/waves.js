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

  // Waves: 1 bot, 1 stronger bot, then 2, 3, 4, ...
  const waveCount = n => (n <= 2 ? 1 : n - 1);
  const waveLevel = n => 1 - Math.pow(0.88, n - 1); // always climbs, never quite maxes out
  function waveSpec(n) {
    const bots = [];
    for (let i = 0; i < waveCount(n); i++) {
      const helmet = n >= 5 && i % 4 === 0; // helmets take two hits
      bots.push(makeBot(waveLevel(n), { helmet, hearts: helmet ? 2 : 1 }));
    }
    return bots;
  }

  const pct = (k, f) => s => { s[k] *= f; };
  const add = (k, n) => s => { s[k] += n; };
  const sec = v => `${v.toFixed(v < 1 ? 2 : 1)}s`, part = (v, base) => `${Math.round((v / base) * 100)}%`;
  const CARDS = [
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
    { id: 'wall', kind: 'shovel', stat: 'Hits to break', show: s => String(s.wallHp), name: 'Ice bricks', text: 'Walls take 2 more hits', max: 3, apply: add('wallHp', 2) },
    { id: 'dig', kind: 'shovel', stat: 'Wall every', show: s => sec(s.wallCd), name: 'Mega shovel', text: 'Walls and piles 35% faster', max: 3, apply: s => { s.dig *= 0.65; s.wallCd *= 0.65; } },
  ];

  // levels: {cardId: timesTaken}
  function drawCards(levels, rng, n) {
    const pool = CARDS.filter(c => (levels[c.id] || 0) < c.max), out = [];
    while (pool.length && out.length < n) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }
  function statsFor(base, levels) {
    const s = { ...base };
    for (const c of CARDS) for (let i = 0; i < (levels[c.id] || 0); i++) c.apply(s);
    return s;
  }

  const api = { botSkill, botStats, makeBot, waveCount, waveLevel, waveSpec, CARDS, drawCards, statsFor };
  if (typeof module !== 'undefined') module.exports = api; else root.Waves = api;
})(this);
