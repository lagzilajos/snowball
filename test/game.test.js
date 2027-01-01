const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/sim.js'), V = require('../js/waves.js'), B = require('../js/bots.js'), M = require('../js/maps.js'), N = require('../js/net.js');
const DT = 1 / 60;

const duel = (o = {}) => S.createWorld({ rule: 'duel', chaos: false, players: [{ side: 0, y: 400 }, { side: 1, y: 400 }], ...o });
const run = (w, inputs, secs) => { for (let t = 0; t < secs - 1e-9; t += DT) S.step(w, inputs, DT); };
const I = o => ({ ...S.IDLE, ...o });

test('nobody can cross the middle line or leave the field', () => {
  const w = duel(), [a, b] = w.players;
  run(w, { [a.id]: I({ mx: 1, my: 1 }), [b.id]: I({ mx: -1, my: -1 }) }, 5);
  assert.ok(a.x < S.MID && b.x > S.MID);
  assert.ok(a.y <= S.BOTTOM && b.y >= S.TOP);
});

test('diagonal running is not faster', () => {
  const w = duel(), a = w.players[0];
  run(w, { [a.id]: I({ mx: 1, my: 1 }) }, 0.5);
  assert.ok(Math.hypot(a.vx, a.vy) <= a.stats.speed + 1);
});

test('hold then release throws at the opponent and wins the round', () => {
  const w = duel(), [a, b] = w.players;
  run(w, { [a.id]: I({ throw: true }) }, 0.7);
  assert.equal(w.balls.length, 0);
  run(w, {}, 2);
  assert.ok(b.out); assert.equal(w.winner, 0); assert.equal(a.ammo, 2);
});

test('a throw while running curves but still reaches a still target', () => {
  const w = duel(), [a, b] = w.players;
  run(w, { [a.id]: I({ my: 1, throw: true }) }, 0.7);
  run(w, { [a.id]: I({ my: 1 }) }, 2);
  assert.ok(b.out);
});

test('a quick tap lands short', () => {
  const w = duel();
  run(w, { [w.players[0].id]: I({ throw: true }) }, 0.03);
  run(w, {}, 2);
  assert.equal(w.winner, null);
});

test('aiming with the cursor goes where the cursor is, not at the opponent', () => {
  const w = duel(), a = w.players[0], aim = { x: 640, y: 150 };
  run(w, { [a.id]: I({ throw: true, aim }) }, 0.6);
  run(w, { [a.id]: I({ aim }) }, DT);
  assert.ok(w.balls[0].vy < 0);
});

test('no snowballs means no throw; scooping stops at a full pocket', () => {
  const w = duel(), a = w.players[0];
  a.ammo = 0;
  run(w, { [a.id]: I({ throw: true }) }, 0.5); run(w, {}, 0.1);
  assert.equal(w.balls.length, 0); assert.equal(a.ammo, 0);
  run(w, { [a.id]: I({ scoop: true }) }, 5);
  assert.equal(a.ammo, a.stats.pocket);
});

test('holding the shovel makes a pile, and a pile refills faster than the ground', () => {
  const time = pile => {
    const w = duel(), a = w.players[0];
    if (pile) { run(w, { [a.id]: I({ shovel: true }) }, 3); assert.ok(w.piles[0].n >= 5); }
    a.ammo = 0; let t = 0;
    while (a.ammo < 3) { S.step(w, { [a.id]: I({ scoop: true }) }, DT); t += DT; }
    assert.equal(w.walls.length, 0);
    return t;
  };
  assert.ok(time(true) < time(false) / 2);
});

const shoot = (w, p) => { p.ammo = 3; run(w, { [p.id]: I({ throw: true }) }, 0.7); run(w, {}, 2); };
const wallFor = (w, p) => { run(w, { [p.id]: I({ shovel: true }) }, 0.1); run(w, {}, 0.1); };

test('a snowball takes a bite out of a wall where it hits, and a hole lets the next one through', () => {
  const w = duel(), [a, b] = w.players;
  wallFor(w, b);
  const wall = w.walls[0], before = wall.left;
  shoot(w, a);
  assert.ok(wall.left < before && wall.left > before / 2, 'only a little is gone');
  assert.ok(wall.bricks.slice(0, 6).every(Boolean), 'the far end is untouched');
  assert.equal(w.winner, null);
  shoot(w, a); assert.equal(w.winner, null);
  shoot(w, a); assert.equal(w.winner, 0);
});

test('own snowballs pass your own wall; a giant smashes right through', () => {
  let w = duel(), [a, b] = w.players;
  wallFor(w, b); shoot(w, b);
  assert.equal(w.winner, 1); assert.equal(w.walls[0].left, w.walls[0].total);
  w = duel(); [a, b] = w.players;
  wallFor(w, b); a.giant = true; shoot(w, a);
  assert.equal(w.winner, 0); assert.equal(w.walls.length, 0);
});

test('maps: same hideouts on both sides, nobody starts inside one, tougher stuff lasts longer', () => {
  assert.equal(M.MAPS.length, 7);
  for (const map of M.MAPS) {
    const w = S.createWorld({ rule: 'waves', map, players: [{ side: 0 }, { side: 0 }, { side: 0 }, { side: 0 }, ...V.waveSpec(9)] });
    assert.equal(w.walls.filter(o => o.side === 0).length, w.walls.filter(o => o.side === 1).length);
    const at = w.players.map(p => [p.x, p.y]);
    S.step(w, {}, DT);
    w.players.forEach((p, i) => assert.deepEqual([p.x, p.y], at[i], map.id));
  }
  const hits = mat => {
    const map = { ice: [], hideouts: [{ x: 500, y: 400, mat, shape: Array(10).fill('###') }] }, w = duel({ map });
    let n = 0; while (w.winner === null && n < 30) { shoot(w, w.players[0]); n++; }
    return n;
  };
  assert.ok(hits('snow') < hits('ice') && hits('ice') < hits('wood') && hits('wood') < 30);
});

test('a wall placed on top of a teammate pushes them out', () => {
  const w = S.createWorld({ rule: 'team', chaos: false, players: [{ side: 0, x: 200, y: 400 }, { side: 0, x: 248, y: 400 }, { side: 1 }] });
  run(w, { 1: I({ shovel: true }) }, 0.1); run(w, {}, 0.1);
  assert.ok(Math.abs(w.players[1].x - w.walls[0].x) >= w.walls[0].hw + S.R - 0.01);
});

test('you cannot be hit while dashing, and dash has a cooldown', () => {
  const w = duel(), a = w.players[0], ball = { vx: -1, vy: 0 };
  S.step(w, { 1: I({ dash: true, my: 1 }) }, DT);
  assert.equal(S.hitPlayer(w, a, ball), false);
  run(w, { 1: I({ my: 1 }) }, 0.4);
  const cd = a.dashCd; S.step(w, { 1: I({ dash: true, my: 1 }) }, DT);
  assert.ok(cd > 0 && a.dashT === 0);
  assert.equal(S.hitPlayer(w, a, ball), true);
});

test('jumping over a snowball: it flies on, and cannot hit you when you land on it', () => {
  const w = duel(), [a, foe] = w.players;
  S.step(w, { 1: I({ dash: true, my: 1 }) }, DT);
  w.balls.push({ id: 99, side: 1, owner: foe.id, x: a.x + 30, y: a.y + 40, vx: -60, vy: 200, r: 8, t: 0, life: 3, hit: [] });
  let jumps = 0, touching = false;
  for (let i = 0; i < 40; i++) { S.step(w, {}, DT); jumps += w.events.filter(e => e.type === 'jump').length; w.events.length = 0; if (a.proneT > 0 && w.balls[0]) { w.balls[0].x = a.x; w.balls[0].y = a.y; touching = true; } }
  assert.ok(jumps === 1 && touching && S.standing(a) && w.winner === null);
  w.balls.push({ id: 100, side: 1, owner: foe.id, x: a.x, y: a.y, vx: -60, vy: 0, r: 8, t: 0, life: 3 });
  S.step(w, {}, DT); assert.ok(!S.standing(a), 'a new ball still hits you on the ground');
});

test('after a dive you lie on your stomach: hittable and helpless, then you get up', () => {
  const w = duel(), a = w.players[0], hold = I({ throw: true, shovel: true });
  run(w, { 1: I({ throw: true }) }, 0.3);
  S.step(w, { 1: I({ dash: true, my: 1, throw: true }) }, DT);
  assert.ok(a.dashT > 0 && !a.charging && a.ammo === 3); // the wind-up is lost, the snowball is not
  run(w, { 1: hold }, a.stats.dashTime + 0.05);
  assert.ok(a.dashT === 0 && a.proneT > 0);
  assert.ok(!a.charging && w.balls.length === 0 && w.walls.length === 0 && w.piles.length === 0);
  const y = a.y; run(w, { 1: I({ my: -1 }) }, 0.1); assert.ok(a.y >= y); // cannot run off
  run(w, {}, a.stats.getUp); assert.equal(a.proneT, 0);
  run(w, { 1: I({ throw: true }) }, 0.2); assert.ok(a.charging);
  const v = duel(), b = v.players[0];
  S.step(v, { 1: I({ dash: true, my: 1 }) }, DT); run(v, {}, b.stats.dashTime + 0.05);
  assert.ok(b.proneT > 0 && S.hitPlayer(v, b, { vx: 1, vy: 0 }));
});

test('both hit at once is a draw', () => {
  const w = duel();
  for (const p of w.players) S.hitPlayer(w, p, { vx: 1, vy: 0 });
  S.step(w, {}, DT);
  assert.equal(w.winner, -1);
});

test('2v2: knocked down, a teammate revives you; both down loses', () => {
  const mk = x => S.createWorld({ rule: 'team', chaos: false, players: [{ side: 0, x: 200, y: 400 }, { side: 0, x, y: 400 }, { side: 1 }, { side: 1 }] });
  let w = mk(240);
  S.hitPlayer(w, w.players[0], { vx: 1, vy: 0 }); S.step(w, {}, DT);
  assert.ok(w.players[0].down); assert.equal(w.winner, null);
  run(w, {}, 1.4); assert.ok(!w.players[0].down);
  w = mk(500);
  S.hitPlayer(w, w.players[0], { vx: 1, vy: 0 }); run(w, {}, 3);
  assert.ok(w.players[0].down);
  S.hitPlayer(w, w.players[1], { vx: 1, vy: 0 }); S.step(w, {}, DT);
  assert.equal(w.winner, 1);
});

test('solo: 3 hearts, they grow back, the third hit ends it', () => {
  const w = S.createWorld({ rule: 'waves', chaos: false, players: [{ side: 0, hearts: 3 }, { side: 1 }] }), a = w.players[0];
  const hit = () => { a.inv = 0; S.hitPlayer(w, a, { vx: 1, vy: 0 }); };
  hit(); assert.equal(a.hearts, 2);
  run(w, {}, 14.2); assert.equal(a.hearts, 3);
  hit(); hit(); assert.equal(w.winner, null); hit(); S.step(w, {}, DT);
  assert.equal(w.winner, 1);
});

test('waves: 1, 1, 2, 3 bots, then a boss; bots get better every time', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(n => V.waveSpec(n).length), [1, 1, 2, 3, 2]);
  for (const n of [5, 10, 15, 20]) assert.equal(V.waveSpec(n).filter(b => b.boss).length, 1);
  assert.equal(V.waveSpec(6).length, 5);
  for (let n = 1; n < 30; n++) {
    const a = V.waveSpec(n).at(-1), b = V.waveSpec(n + 1).at(-1);
    assert.ok(b.stats.speed > a.stats.speed && b.skill.aimErr < a.skill.aimErr);
  }
});

test('big waves arrive in groups and still have to be cleared', () => {
  const bots = V.waveSpec(21);
  const w = S.createWorld({ rule: 'waves', chaos: false, cap: 8, players: [{ side: 0, hearts: 3 }, ...bots.slice(0, 8)], reserve: bots.slice(8) });
  let seen = new Set();
  for (let i = 0; i < 200 && w.winner === null; i++) {
    for (const p of w.players) if (p.side) { seen.add(p.id); p.inv = 0; S.hitPlayer(w, p, { vx: 1, vy: 0 }); }
    S.step(w, {}, DT);
  }
  assert.equal(w.winner, 0); assert.equal(seen.size, 20);
});

test('cards: three different ones, stop at their max, none left is fine', () => {
  const got = V.drawCards({}, S.makeRng(4), 3);
  assert.equal(new Set(got.map(c => c.id)).size, 3);
  const all = Object.fromEntries(V.CARDS.map(c => [c.id, c.max]));
  assert.ok(V.drawCards(all, S.makeRng(1), 3, true).every(c => c.kind === 'super'), 'everything at the top: only super cards are left');
  assert.deepEqual(V.drawCards(Object.fromEntries(V.ALL.map(c => [c.id, c.max])), S.makeRng(1), 3, true), []);
  for (let i = 0; i < 40; i++) {
    assert.ok(V.drawCards({}, S.makeRng(i), 3).every(c => c.kind !== 'gold'));
    assert.ok(V.drawCards({}, S.makeRng(i), 3, true).every(c => c.kind === 'gold'));
  }
  const s = V.statsFor(S.BASE, { dashCd: 1, scoop: 1 });
  assert.ok(s.dashCd < S.BASE.dashCd && s.scoop < S.BASE.scoop);
  for (const [k, v] of Object.entries(V.statsFor(S.BASE, all))) assert.ok(Number.isFinite(v), k);
});

test('bot matches always finish, with chaos on', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const bot = side => V.makeBot(0.5, { side });
    const w = S.createWorld({ rule: 'team', seed, map: M.MAPS[seed % 4], players: [bot(0), bot(0), bot(1), bot(1)] });
    let t = 0;
    while (w.winner === null && t < 600) {
      const inp = {}; for (const p of w.players) inp[p.id] = B.think(w, p, DT);
      S.step(w, inp, DT); w.events.length = 0; t += DT;
      for (const p of w.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    }
    assert.notEqual(w.winner, null, 'seed ' + seed);
  }
});

const solo = (stats, foes, o = {}) => S.createWorld({ rule: 'waves', chaos: false, players: [{ side: 0, hearts: 3, stats, y: 400 }, ...foes], ...o });

test('bosses take many hits and every move can hurt you', () => {
  for (const move of ['fan', 'giant', 'slam', 'rain']) {
    const boss = V.waveSpec(5)[0], w = solo({}, [{ ...boss, y: 400 }]), [me, b] = w.players;
    S.step(w, { [b.id]: I({ cast: move }) }, DT);
    assert.equal(w.balls.length + w.drops.length, 0, 'winds up first');
    run(w, {}, 4.5);
    assert.ok(me.hearts < 3, move);
  }
  const w = solo({}, [{ ...V.waveSpec(5)[0] }]), b = w.players[1]; let n = 0;
  while (!b.out) { b.inv = 0; S.hitPlayer(w, b, { vx: 1, vy: 0 }); n++; }
  assert.equal(n, 8); S.step(w, {}, DT); assert.equal(w.winner, 0);
});

test('the Ice King calls helpers that must be beaten too', () => {
  const king = V.waveSpec(15)[0], w = solo({}, [king]), k = w.players[1];
  S.step(w, { [k.id]: I({ cast: 'summon' }) }, DT); run(w, {}, 1);
  assert.equal(w.players.length, 3);
  k.out = true; S.step(w, {}, DT); assert.equal(w.winner, null);
});

test('new cards do what they say', () => {
  const card = (id, n = 1) => V.statsFor(S.BASE, { [id]: n }), foe = { side: 1, y: 400, hearts: 2 };
  let w = solo(card('bubble'), [foe]), me = w.players[0];
  S.hitPlayer(w, me, { vx: 1, vy: 0 }); assert.equal(me.hearts, 3); me.inv = 0;
  S.hitPlayer(w, me, { vx: 1, vy: 0 }); assert.equal(me.hearts, 2);
  w = solo(card('power'), [foe]); shoot(w, w.players[0]); assert.equal(w.winner, 0);
  w = solo(card('early'), [foe]); assert.equal(w.piles[0].n, 5);
  w = solo({ ...card('magnet'), ...{} }, [foe]); me = w.players[0]; me.ammo = 0;
  S.step(w, { [me.id]: I({ dash: true, my: 1 }) }, DT); run(w, {}, 0.5); assert.equal(me.ammo, 1);
  w = solo(card('diveBomb'), [foe]); me = w.players[0];
  S.step(w, { [me.id]: I({ dash: true, my: 1 }) }, DT); run(w, {}, 0.4); assert.equal(w.balls.length, 2); assert.equal(me.ammo, 3);
  w = solo(card('bomb'), [{ ...foe, y: 650 }]); me = w.players[0];
  run(w, { [me.id]: I({ throw: true, aim: { x: 900, y: 400 } }) }, 0.7);
  let most = 0; for (let i = 0; i < 180; i++) { S.step(w, { [me.id]: I({ aim: { x: 900, y: 400 } }) }, DT); most = Math.max(most, w.balls.length); }
  assert.equal(most, 4); assert.equal(w.balls.length, 0);
  w = solo(card('cookie'), Array(9).fill({ side: 1 })); me = w.players[0]; me.hearts = 1;
  w.players.slice(1, 9).forEach(p => S.hitPlayer(w, p, { vx: 1, vy: 0 })); assert.equal(me.hearts, 2);
  const miss = homing => { const v = solo(homing ? card('homing', 3) : {}, [{ side: 1, y: 400, x: 1000 }]), m = v.players[0], aim = { x: 1000, y: 320 }; run(v, { [m.id]: I({ throw: true, aim }) }, 0.7); run(v, { [m.id]: I({ aim }) }, 2); return v.winner; };
  assert.equal(miss(false), null); assert.equal(miss(true), 0);
});

test('a buddy fights along, but the wave is lost when you go down', () => {
  const w = S.createWorld({ rule: 'waves', chaos: false, players: [{ side: 0, hearts: 1 }, V.makeBot(0.5, { side: 0 }), { side: 1 }] });
  S.hitPlayer(w, w.players[0], { vx: 1, vy: 0 }); S.step(w, {}, DT);
  assert.equal(w.winner, 1);
});

test('online: a busy match fits in one message and looks the same on the other side', () => {
  let biggest = 0;
  for (const map of M.MAPS) {
    const make = seed => S.createWorld({ rule: 'team', map, seed, chaos: !!seed, players: [0, 1, 0, 1].map(side => V.makeBot(0.9, { side })) });
    for (let seed = 1; seed <= 4; seed++) {
      const w = make(seed), copy = make(0);
      for (const p of w.players) p.skill = { ...p.skill, wall: 0.9, dodge: 0 };
      for (let i = 0; i < 1500 && w.winner === null; i++) {
        const inp = {}; for (const p of w.players) { inp[p.id] = B.think(w, p, DT); p.inv = 9; }
        S.step(w, inp, DT);
        const m = JSON.parse(JSON.stringify(N.pack(w)));
        biggest = Math.max(biggest, JSON.stringify(m).length);
        N.unpack(copy, m);
      }
      assert.deepEqual(copy.walls.map(o => o.bricks), w.walls.map(o => o.bricks));
      assert.equal(copy.balls.length, w.balls.length);
      for (let i = 0; i < 60; i++) N.glide(copy, DT, -1, null);
      assert.ok(copy.players.every(p => Number.isFinite(p.x)));
    }
  }
  assert.ok(biggest > 500 && biggest < 3300, 'biggest message: ' + biggest);
});

test('online: controls survive the trip, a quick dive counts once, junk is harmless', () => {
  const send = (o, dives) => N.packInput({ ...S.IDLE, aim: { x: 700, y: 300 }, ...o }, dives), mem = {};
  assert.equal(N.unpackInput(send({ mx: 1, throw: true }, 0), mem).dash, false);
  const got = N.unpackInput(send({ mx: 1, throw: true }, 1), mem);
  assert.ok(got.dash && got.throw && got.mx === 1 && got.aim.x === 700);
  assert.equal(N.unpackInput(send({}, 1), mem).dash, false);
  const thumb = N.unpackInput(JSON.parse(JSON.stringify(N.packInput({ ...S.IDLE, mx: 0.501234, my: -0.3 }, 1))), mem);
  assert.ok(thumb.aim === null && thumb.mx === 0.5 && thumb.my === -0.3, 'a phone without a drag aims by itself');
  assert.equal(N.unpackInput('nonsense', {}).mx, 0);
  const bad = N.unpackInput([1e9, 'x', null, {}, 1, 1, 1, NaN], {});
  assert.ok(bad.mx === 1 && bad.my === 0 && bad.aim === null);
  assert.equal(N.unpackInput([0, 0, {}, 'y'], {}).aim.x, 0);
});

const mini = (rule, players) => S.createWorld({ rule, seed: 5, chaos: false, map: M.MAPS[0], players });
test('target shoot: same targets for both sides, straight throws score, most points wins', () => {
  const w = mini('aim', [{ side: 0 }, { side: 1 }]), [a, b] = w.players;
  S.step(w, {}, DT);
  const mine = w.targets.filter(o => o.side === 0), theirs = w.targets.filter(o => o.side === 1);
  assert.equal(mine.length, 3);
  mine.forEach((o, i) => { assert.ok(Math.abs(o.x + theirs[i].x - S.W) < 1e-6); assert.equal(o.base, theirs[i].base); assert.ok(o.x > S.MID); });
  const o = mine[0]; o.sway = 0; a.y = o.base; b.y = o.base;
  run(w, { [a.id]: I({ throw: true }) }, 0.8); run(w, {}, 1.4);
  assert.equal(w.points[0], o.gold ? 3 : 1); assert.ok(S.standing(b), 'nobody gets knocked down here');
  run(w, {}, 50); assert.equal(w.winner, 0);
  const solo = mini('aim', [{ side: 0 }]); run(solo, {}, 46); assert.equal(solo.winner, 0);
});
test('snowman smash: hits wear it down, breaking it wins', () => {
  const w = mini('snowman', [{ side: 0 }, { side: 1 }]), man = w.snowmen[1];
  const shoot = giant => { w.balls.push({ id: w.nextId++, side: 0, x: man.x - 80, y: man.y, vx: 600, vy: 0, ax: 0, ay: 0, r: 8, t: 0, life: 2, giant }); run(w, {}, 0.3); };
  shoot(false); assert.equal(man.hp, S.SNOWMAN_HP - 1);
  shoot(true); assert.equal(man.hp, S.SNOWMAN_HP - 4);
  man.hp = 1; shoot(false); assert.equal(w.winner, 0);
});
test('snow rush: a hit is a point, you get up again, a tie goes on until the next hit', () => {
  const w = mini('rush', [{ side: 0 }, { side: 1 }]), [a, b] = w.players, ball = { vx: 1, vy: 0 };
  S.hitPlayer(w, b, ball); assert.deepEqual(w.points, [1, 0]); assert.ok(!S.standing(b));
  run(w, {}, 2.2); assert.ok(S.standing(b) && w.winner === null);
  S.hitPlayer(w, a, ball); run(w, {}, 60); assert.equal(w.winner, null);
  b.inv = 0; S.hitPlayer(w, b, ball); S.step(w, {}, DT); assert.equal(w.winner, 0);
});
test('mini games with bots end on time and fit in an online message', () => {
  for (const rule of ['snowman', 'rush']) for (let seed = 1; seed <= 6; seed++) {
    const w = S.createWorld({ rule, seed, map: M.MAPS[seed % 3], players: [0, 1].map(side => V.makeBot(0.5, { side })) }), copy = mini(rule, [{ side: 0 }, { side: 1 }]);
    let t = 0, big = 0;
    while (w.winner === null && t < 130) { const inp = {}; for (const p of w.players) inp[p.id] = B.think(w, p, DT); S.step(w, inp, DT); t += DT; big = Math.max(big, JSON.stringify(N.pack(w)).length); }
    N.unpack(copy, JSON.parse(JSON.stringify(N.pack(w))));
    assert.ok(w.winner !== null && big < 3300); assert.deepEqual(copy.points, w.points); assert.ok(w.points[0] + w.points[1] > 0);
  }
});

test('capture the flag: grab, drop when hit, carry your own flag home, score only with your flag at home', () => {
  const w = mini('flag', [{ side: 0 }, { side: 1 }]), [a, b] = w.players, [red, blue] = w.flags, put = (p, o) => { p.x = o.x; p.y = o.y; }, ball = { vx: 1, vy: 0 };
  w.walls = [];
  run(w, { [a.id]: I({ mx: 1 }) }, 4.2); assert.ok(a.x > S.MID + 100, 'you can cross the middle');
  put(a, blue); S.step(w, {}, DT); assert.ok(blue.by === a.id && S.carries(w, a));
  a.x = 700; a.y = 300; S.step(w, {}, DT); S.hitPlayer(w, a, ball); run(w, {}, 0.1);
  assert.ok(blue.by === null && !blue.home && Math.abs(blue.x - 700) < 20, 'dropped where they fell');
  run(w, {}, 2.2); assert.ok(S.standing(a) && a.x < 300, 'gets up at the own base');
  put(b, blue); S.step(w, {}, DT); assert.equal(blue.by, b.id); assert.ok(!blue.home, 'has to be carried back');
  put(b, S.baseOf(w, 1)); S.step(w, {}, DT); assert.ok(blue.home && w.points[1] === 0);
  put(b, red); S.step(w, {}, DT); put(b, { x: 900, y: 200 }); put(a, blue); S.step(w, {}, DT); put(a, S.baseOf(w, 0)); S.step(w, {}, DT);
  assert.ok(w.points[0] === 0 && blue.by === a.id, 'no point while your own flag is gone');
  b.inv = 0; S.hitPlayer(w, b, ball); S.step(w, {}, DT); put(a, red); S.step(w, {}, DT); assert.equal(red.by, a.id);
  put(a, S.baseOf(w, 0)); S.step(w, {}, DT); assert.ok(w.points[0] === 1 && red.home && blue.home);
  w.points[0] = 3; S.step(w, {}, DT); assert.equal(w.winner, 0);
});
test('capture the flag: bots really steal flags, on every map, and it fits online', () => {
  let points = 0, big = 0;
  const all = [...M.FLAG_MAPS, ...M.MAPS];
  for (let seed = 0; seed < 14; seed++) {
    const map = all[seed % all.length], w = S.createWorld({ rule: 'flag', seed, map, players: [0, 1, 0, 1].map(side => V.flagBot({ side })) }), copy = mini('flag', [0, 1, 0, 1].map(side => ({ side })));
    let t = 0;
    while (w.winner === null && t < 230) { const inp = {}; for (const p of w.players) inp[p.id] = B.think(w, p, DT); S.step(w, inp, DT); t += DT; if (Math.round(t * 60) % 6 === 0) { const m = JSON.parse(JSON.stringify(N.pack(w))); big = Math.max(big, JSON.stringify(m).length); N.unpack(copy, m); assert.equal(copy.players.findIndex(p => p.id === copy.flags[0].by), w.players.findIndex(p => p.id === w.flags[0].by)); } }
    assert.ok(w.winner !== null); points += w.points[0] + w.points[1];
    if (process.env.SHOW) console.log(map.id, w.points, t.toFixed(0), big);
  }
  assert.ok(points >= 14 && big < 3300, points + ' ' + big);
});

test('flag maps: fair for both sides, room to start and get up, and a way from base to base', () => {
  assert.ok(M.FLAG_MAPS.length >= 4);
  for (const map of [...M.FLAG_MAPS, ...M.MAPS]) {
    const v = S.createWorld({ rule: 'flag', seed: 1, chaos: false, map, players: [0, 1, 0, 1].map(side => ({ side })) });
    const flip = y => (map.turn ? S.TOP + S.BOTTOM - y : y), [red, blue] = [0, 1].map(side => S.baseOf(v, side));
    assert.deepEqual(blue, { x: S.W - red.x, y: flip(red.y) });
    for (let x = 40; x < S.W; x += 26) for (let y = S.TOP; y < S.BOTTOM; y += 27) assert.equal(S.free(v, x, y), S.free(v, S.W - x, flip(y)), `${map.id} ${x},${y}`);
    for (const p of v.players) assert.ok(S.free(v, p.x, p.y, S.R), map.id + ' start');
    for (const side of [0, 1]) { const o = S.baseOf(v, side); for (const dy of [-70, 0, 70]) assert.ok(S.free(v, o.x + (dy ? (side ? -60 : 60) : 0), o.y + dy, S.R), map.id + ' base'); }
    const runner = Object.assign(v.players[0], V.flagBot({ side: 0 }), { id: v.players[0].id, x: v.players[0].x, y: v.players[0].y, stats: v.players[0].stats });
    v.players = [runner];
    run(v, {}, 0); for (let t = 0; t < 60 && !v.points[0]; t += DT) S.step(v, { [runner.id]: B.think(v, runner, DT) }, DT);
    assert.ok(v.points[0] > 0, map.id + ': a lone runner brings the flag home');
  }
});

test('always changing: 8 or more maps in one match, nobody gets stuck, guests can follow', () => {
  const all = [...M.FLAG_MAPS, ...M.MAPS];
  for (let seed = 1; seed <= 4; seed++) {
    const w = S.createWorld({ rule: 'flag', seed, map: all[0], maps: all, players: [0, 1, 0, 1].map(side => V.flagBot({ side })) }), copy = mini('flag', [0, 1, 0, 1].map(side => ({ side })));
    const seen = new Set([w.map.id]); let t = 0;
    while (w.winner === null && t < 230) {
      const inp = {}; for (const p of w.players) inp[p.id] = B.think(w, p, DT);
      const had = w.flags.map(f => f.by); S.step(w, inp, DT); t += DT;
      if (w.events.some(e => e.type === 'newmap')) {
        seen.add(w.map.id);
        w.players.forEach(p => assert.ok(S.free(w, p.x, p.y, S.R), 'nobody inside a wall'));
        w.flags.forEach((f, i) => { if (f.home) assert.deepEqual({ x: f.x, y: f.y }, S.baseOf(w, f.side)); else if (had[i] !== null && f.by !== null) assert.equal(f.by, had[i], 'still carrying it'); });
        S.swapMap(copy, w.map); N.unpack(copy, JSON.parse(JSON.stringify(N.pack(w))));
        assert.deepEqual(copy.walls.map(o => [o.x, o.y, o.bricks]), w.walls.map(o => [Math.round(o.x), Math.round(o.y), o.bricks])); assert.deepEqual(copy.ice, w.ice);
      }
      w.events = [];
    }
    if (t >= 179) assert.ok(seen.size >= 8);
    if (process.env.SHOW) console.log('changing', w.points, t.toFixed(0), seen.size);
  }
});
test('bots do not tremble: nobody turns back and forth on the spot, in any mode', () => {
  const all = [...M.FLAG_MAPS, ...M.MAPS]; let shaky = 0, frames = 0;
  const watch = (rule, map, seed, players) => {
    const w = S.createWorld({ rule, seed, map, players }), past = new Map();
    for (let i = 0; i < 60 * 45 && w.winner === null; i++) {
      const inp = {}; for (const p of w.players) inp[p.id] = p.kind === 'bot' ? B.think(w, p, DT) : S.IDLE;
      S.step(w, inp, DT); w.events = [];
      for (const p of w.players) {
        const q = inp[p.id], a = past.get(p.id) || []; past.set(p.id, a);
        if (p.kind !== 'bot' || !S.standing(p) || p.proneT > 0 || p.dashT > 0) { a.length = 0; continue; }
        a.push([q.mx, q.my, p.x, p.y]); if (a.length > 60) a.shift(); if (a.length < 60) continue;
        let flips = 0; for (let k = 1; k < 60; k++) if (a[k][0] * a[k - 1][0] + a[k][1] * a[k - 1][1] < -0.2) flips++;
        frames++; if (flips >= 4 && Math.hypot(a[59][2] - a[0][2], a[59][3] - a[0][3]) < 70) shaky++;
      }
    }
  };
  for (const map of all) watch('flag', map, 3, [{ side: 0 }, V.flagBot({ side: 0 }), V.flagBot({ side: 1 }), V.flagBot({ side: 1 })]);
  for (const map of M.MAPS) { watch('team', map, 3, [0, 1, 0, 1].map(side => V.makeBot(0.45, { side }))); watch('waves', map, 3, [{ side: 0, hearts: 3 }, ...V.waveSpec(4)]); }
  assert.ok(shaky / frames < 0.005, `${shaky} of ${frames}`);
});

test('online: your own moves are corrected against the past, not dragged back, and walls stop you at once', () => {
  const make = () => S.createWorld({ rule: 'duel', chaos: false, map: M.MAPS[0], players: [{ side: 0 }, { side: 1 }] });
  const host = make(), mine = make(), LATE = 9, line = []; let back = 0;
  mine.walls = []; host.walls = [];
  for (let i = 0; i < 120; i++) { // the host sees every key 9 frames late, and its answer needs 9 more
    const input = { ...S.IDLE, mx: i < 100 ? -1 : 0 }, now = i * 1000 / 60;
    line.push({ input, now });
    const old = line[i - LATE];
    S.step(host, { [host.players[1].id]: old ? old.input : S.IDLE }, DT);
    line[i].seen = { m: N.pack(host), ak: old ? old.now : 0 };
    const got = line[i - LATE]?.seen;
    if (got && i % 2 === 0) { N.unpack(mine, { ...got.m, w: null }); N.settle(mine.players[1], got.ak); }
    const x = mine.players[1].x; N.glide(mine, DT, 1, input); N.remember(mine.players[1], now);
    if (i > 40 && i < 100 && mine.players[1].x > x + 0.2) back++;
  }
  assert.equal(back, 0, 'pulled back');
  assert.ok(Math.abs(mine.players[1].x - host.players[1].x) < 25, 'both end up in the same place');
});

test('cards between friends: no hearts or gold, junk levels are cleaned, bots can wear them too', () => {
  for (let i = 0; i < 40; i++) { const c = V.drawFriends({}, Math.random, 3); assert.equal(new Set(c.map(o => o.id)).size, 3); assert.ok(c.every(o => !['health', 'gold'].includes(o.kind) && !/bots/.test(o.text))); }
  assert.deepEqual(V.cleanLevels({ size: 99, arm: -4, heart: 2, bomb: 1, nope: 3, split: 'x', dig: 1.7 }), { size: 3, dig: 1 });
  assert.deepEqual(V.cleanLevels(null), {});
  const full = Object.fromEntries(V.FRIENDS.map(c => [c.id, c.max]));
  assert.equal(V.drawFriends({ ...full, ...Object.fromEntries(V.SUPERS.map(c => [c.id, 1])) }, Math.random, 3).length, 0);
  const bot = V.makeBot(0.5, { side: 0 }), stats = V.statsFor({ ...S.BASE, ...bot.stats }, full);
  assert.ok(Object.values(stats).every(Number.isFinite) && stats.speed > bot.stats.speed);
  assert.equal(S.createWorld({ rule: 'duel', map: M.MAPS[0], players: [{ side: 0, stats }, { side: 1 }] }).players[0].hearts, 1);
});

test('card limit: 12 different ones alone, 5 with friends, then only better levels of your own', () => {
  for (const [slots, draw] of [[V.SLOTS.solo, (l, r) => V.drawCards(l, r, 3)], [V.SLOTS.friends, (l, r) => V.drawFriends(l, r, 3)]]) {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = S.makeRng(seed), levels = {}; let picks = 0;
      for (let hand; (hand = draw(levels, rng)).length; picks++) { const c = hand[Math.floor(rng() * hand.length)]; levels[c.id] = (levels[c.id] || 0) + 1; assert.ok(levels[c.id] <= c.max && picks < 200); }
      assert.equal(V.kinds(levels), slots);
      for (const c of V.SUPERS) assert.equal(!!levels[c.id], V.topped(levels, c.from) && levels[c.needs] > 0, c.name);
    }
  }
});

test('super cards: every card has one, it needs the top level and the other card, and it does something', () => {
  assert.deepEqual(V.SUPERS.map(c => c.from).sort(), V.CARDS.map(c => c.id).sort());
  for (const c of V.SUPERS) {
    const from = V.byId(c.from), other = V.byId(c.needs), has = { [from.id]: from.max, [other.id]: 1 }, near = { ...has, [from.id]: from.max - 1 };
    assert.ok(from && other && from !== other && V.ready(has).includes(c), c.name);
    assert.ok(!V.ready(near).includes(c) && !V.ready({ [from.id]: from.max }).includes(c), c.name);
    assert.ok(V.drawCards(has, Math.random, 3).includes(c) && V.unlocks(near, from.id).includes(c) && V.unlocks({ [from.id]: from.max }, other.id).includes(c));
    assert.notDeepEqual(V.statsFor(S.BASE, has), V.statsFor(S.BASE, { ...has, [c.id]: 1 }));
    assert.notEqual(c.show(V.statsFor(S.BASE, has), S.BASE), c.show(V.statsFor(S.BASE, { ...has, [c.id]: 1 }), S.BASE), c.name);
  }
  assert.equal(V.SUPERS.filter(c => V.friendCard(c.id)).length, 16);
  assert.deepEqual(V.cleanLevels({ arm: 4, charge: 1, superthrow: 5, rapid: 1, avalanche: 1, fireheart: 1 }), { arm: 4, charge: 1, superthrow: 1 });
  assert.ok(V.friendCard('superthrow') && !V.friendCard('knight') && !V.friendCard('nope'));
  const w = S.createWorld({ rule: 'duel', chaos: false, map: M.MAPS[0], players: [{ side: 0, ammo: 0, stats: V.statsFor(S.BASE, { scoop: 4, pocket: 3, machine: 1 }) }, { side: 1, ammo: 0 }] });
  for (let i = 0; i < 160; i++) S.step(w, {}, DT);
  assert.deepEqual(w.players.map(p => p.ammo), [2, 0], 'the snow machine works alone');
});

test('waves with friends: more bots, a friend pulls you up, and it is only over when everybody is down', () => {
  assert.deepEqual([1, 2, 5, 9].map(n => V.waveCount(n)), [1, 1, 2, 8]);
  assert.deepEqual([1, 2, 3, 4].map(p => V.waveSpec(9, p).length), [8, 16, 24, 32]);
  assert.ok(V.waveSpec(5, 3)[0].hearts > V.waveSpec(5)[0].hearts);
  const make = () => S.createWorld({ rule: 'waves', chaos: false, players: [{ side: 0, y: 300 }, { side: 0, y: 340 }, { side: 1 }] });
  let w = make(), [a, b] = w.players;
  S.hitPlayer(w, a, { vx: 1, vy: 0 }); assert.ok(a.down && !a.out); run(w, {}, S.REVIVE_TIME + 0.1);
  assert.equal(w.winner, null); assert.ok(!a.down && a.hearts === 1);
  w = make(); [a, b] = w.players;
  S.hitPlayer(w, a, { vx: 1, vy: 0 }); S.hitPlayer(w, b, { vx: 1, vy: 0 }); S.step(w, {}, DT); assert.equal(w.winner, 1);
  w = make(); [a, b] = w.players; b.kind = 'bot'; // a friend left: the bot in their place stays in the game
  S.hitPlayer(w, b, { vx: 1, vy: 0 }); run(w, {}, 0.5); assert.equal(w.players[1], b); assert.ok(b.down);
});

test('waves online: friends see the same bots, bosses, hearts and falling snow, in small messages', () => {
  let big = 0;
  for (const n of [4, 5, 10, 14]) {
    const spec = V.waveSpec(n, 4), hero = () => ({ side: 0, hearts: 9, stats: V.statsFor(S.BASE, { heart: 3 }) });
    const w = S.createWorld({ rule: 'waves', seed: n, map: M.MAPS[n % 7], reserve: spec.slice(8), cap: 8, players: [hero(), hero(), hero(), hero(), ...spec.slice(0, 8)] });
    const copy = S.createWorld({ rule: 'waves', chaos: false, map: w.map, players: [] });
    const brains = w.players.slice(0, 4).map(p => ({ skill: V.botSkill(0.6) }));
    for (let i = 0; i < 60 * 40 && w.winner === null; i++) {
      const inp = {}; w.players.forEach((p, k) => { if (k < 4) p.skill = brains[k].skill; inp[p.id] = B.think(w, p, DT); });
      S.step(w, inp, DT);
      if (i % 6) continue;
      const m = JSON.parse(JSON.stringify(N.pack(w))); big = Math.max(big, JSON.stringify(m).length);
      N.unpack(copy, m); N.glide(copy, DT, 0, S.IDLE);
      assert.deepEqual(copy.players.map(p => [p.id, p.side, p.hearts, p.boss, p.down, p.out]), w.players.map(p => [p.id, p.side, p.hearts, p.boss, p.down, p.out]));
      assert.equal(copy.drops.length, Math.min(16, w.drops.length)); assert.equal(copy.reserve.length, w.reserve.length);
    }
  }
  console.log('biggest wave message', big); assert.ok(big < 5000, String(big));
  assert.deepEqual(V.cleanLevels({ heart: 99, nope: 3, cookie: 1 }, true), { cookie: 1, heart: 3 }); assert.deepEqual(V.cleanLevels({ heart: 2 }), {});
});

test('3v3 and 4v4: everybody has a free spot on every map and the match ends', () => {
  for (const n of [3, 4]) M.MAPS.forEach((map, i) => {
    const w = S.createWorld({ rule: 'team', seed: i, map, players: Array.from({ length: n * 2 }, (_, k) => V.makeBot(0.6, { side: k % 2 })) });
    for (const p of w.players) assert.ok(S.free(w, p.x, p.y, S.R), map.id);
    let t = 0; while (w.winner === null && t < 400) { const inp = {}; for (const p of w.players) inp[p.id] = B.think(w, p, DT); S.step(w, inp, DT); t += DT; }
    assert.ok(w.winner !== null, `${n}v${n} ${map.id}`);
  });
});
