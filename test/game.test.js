const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/sim.js'), V = require('../js/waves.js'), B = require('../js/bots.js');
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

test('tapping the shovel builds a wall that blocks 3 hits; own snowballs pass it', () => {
  const w = duel(), [a, b] = w.players;
  run(w, { [b.id]: I({ shovel: true }) }, 0.1); run(w, {}, 0.1);
  assert.equal(w.walls.length, 1);
  for (let i = 0; i < 3; i++) { a.ammo = 3; run(w, { [a.id]: I({ throw: true }) }, 0.7); run(w, {}, 2); }
  assert.equal(w.walls.length, 0); assert.equal(w.winner, null);
  run(w, { [b.id]: I({ shovel: true }) }, 0.1); run(w, {}, 0.1);
  run(w, { [b.id]: I({ throw: true }) }, 0.7); run(w, {}, 2);
  assert.equal(w.winner, 1);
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

test('waves: 1, 1, 2, 3, 4 bots, better every time', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(n => V.waveSpec(n).length), [1, 1, 2, 3, 4]);
  for (let n = 1; n < 30; n++) {
    const a = V.waveSpec(n)[0], b = V.waveSpec(n + 1)[0];
    assert.ok(b.stats.speed > a.stats.speed && b.skill.aimErr < a.skill.aimErr);
  }
});

test('big waves arrive in groups and still have to be cleared', () => {
  const bots = V.waveSpec(20);
  const w = S.createWorld({ rule: 'waves', chaos: false, cap: 8, players: [{ side: 0, hearts: 3 }, ...bots.slice(0, 8)], reserve: bots.slice(8) });
  let seen = new Set();
  for (let i = 0; i < 200 && w.winner === null; i++) {
    for (const p of w.players) if (p.side) { seen.add(p.id); p.inv = 0; S.hitPlayer(w, p, { vx: 1, vy: 0 }); }
    S.step(w, {}, DT);
  }
  assert.equal(w.winner, 0); assert.equal(seen.size, 19);
});

test('cards: three different ones, stop at their max, none left is fine', () => {
  const got = V.drawCards({}, S.makeRng(4), 3);
  assert.equal(new Set(got.map(c => c.id)).size, 3);
  const all = Object.fromEntries(V.CARDS.map(c => [c.id, c.max]));
  assert.deepEqual(V.drawCards(all, S.makeRng(1), 3), []);
  const s = V.statsFor(S.BASE, { dashCd: 1, scoop: 1 });
  assert.ok(s.dashCd < S.BASE.dashCd && s.scoop < S.BASE.scoop);
  for (const [k, v] of Object.entries(V.statsFor(S.BASE, all))) assert.ok(Number.isFinite(v), k);
});

test('bot matches always finish, with chaos on', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const bot = side => V.makeBot(0.5, { side });
    const w = S.createWorld({ rule: 'team', seed, players: [bot(0), bot(0), bot(1), bot(1)] });
    let t = 0;
    while (w.winner === null && t < 600) {
      const inp = {}; for (const p of w.players) inp[p.id] = B.think(w, p, DT);
      S.step(w, inp, DT); w.events.length = 0; t += DT;
      for (const p of w.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    }
    assert.notEqual(w.winner, null, 'seed ' + seed);
  }
});
