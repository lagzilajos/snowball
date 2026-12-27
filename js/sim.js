// Game rules. No drawing and no browser code here, so a server can run it later.
(function (root) {
  const W = 1280, H = 720, MID = W / 2, R = 20;
  const TOP = 96, BOTTOM = 690, EDGE = 34, GAP = 30; // GAP: how close you can get to the middle line
  const TAP = 0.22; // shovel held for less than this = wall, longer = pile
  const PILE_MAX = 10, REVIVE_TIME = 1.2, MAX_WALLS = 3;
  const MAP_TIME = 25; // seconds until the field changes, when it does: 8 maps in one match
  const BRICK = 8, TOUGH = { snow: 1, ice: 2, wood: 3 }; // walls are made of small bricks

  // Mini games are played against the clock. Nobody is out for good: you get up again by yourself.
  const MINI = { aim: 45, snowman: 100, rush: 60, flag: 180 }, OVERTIME = 20, FLAGS_TO_WIN = 3, FLAG_X = 92, FLAG_Y = 390, SNOWMAN_HP = 12;

  const BASE = {
    speed: 215, pocket: 3, scoop: 0.6, pileScoop: 0.14, throwSpeed: 1, chargeTime: 0.6, ballR: 8,
    dashCd: 1.6, dashTime: 0.36, dashSpeed: 450, getUp: 0.42, wallHp: 1, wallCd: 1.4, dig: 0.34,
    regen: 14, maxHearts: 3, split: 0, giantEvery: 0,
    safe: 1.3, dmg: 1, wallDmg: 1, snackEvery: 0, diveBalls: 0, diveScoop: 0, startPile: 0, homing: 0, bomb: 0, shield: 0, buddies: 0, reload: 0,
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const makeRng = seed => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function makePlayer(w, o) {
    const stats = { ...BASE, ...o.stats };
    const n = w.players.filter(p => p.side === o.side).length, column = Math.floor(n / 4) * 95;
    return {
      id: w.nextId++, side: o.side, kind: o.kind || 'human', name: o.name || '', skill: o.skill || null,
      stats, hearts: o.hearts || 1, seat: o.seat ?? o.kind !== 'bot', // a person's place, also when a bot took it over
      helmet: !!o.helmet,
      boss: o.boss || null, title: o.title || '', moves: o.moves || null, minion: o.minion || null, r: o.boss ? 46 : R, full: o.hearts || 1, cast: null, castT: 0,
      shield: stats.shield, knocks: 0,
      x: o.x ?? (o.side ? W - 220 + column : 220 - column), y: o.y ?? [390, 520, 260, 640][n % 4],
      vx: 0, vy: 0, face: o.side ? Math.PI : 0, ammo: o.ammo ?? stats.pocket, giant: false,
      charge: 0, charging: false, throwCd: 0, scoopT: 0, shovelT: 0, digT: 0, wallCd: 0,
      dashT: 0, proneT: 0, dashCd: 0, dx: 0, dy: 0, dashHeld: false, throwHeld: false, inv: 0, regenT: 0,
      down: false, out: false, reviveT: 0, throws: 0, action: '',
    };
  }

  // rule: 'duel' (one hit), 'team' (knocked down, can be revived), 'waves' (side 0 has hearts), or a mini game: 'aim', 'snowman', 'rush', 'flag'
  function createWorld(o) {
    const w = {
      rule: o.rule, map: o.map || null, rng: makeRng(o.seed ?? 1), chaos: o.chaos !== false, time: 0, nextId: 1,
      players: [], balls: [], walls: [], piles: [], ice: [], pickups: [], events: [], drops: [], extra: [],
      reserve: (o.reserve || []).slice(), cap: o.cap || 8, winner: null,
      wind: 0, windT: 0, nextWind: 20, nextGiant: 9,
      mini: o.rule in MINI, clock: MINI[o.rule] || 0, points: [0, 0], late: false, targets: [], specs: [], used: [0, 0], snowmen: [], flags: [],
    };
    if (o.rule === 'flag') w.flags = [0, 1].map(side => ({ side, ...baseOf(w, side), home: true, by: null, t: 0 }));
    if (o.rule === 'snowman') { w.snowmen = [0, 1].map(side => ({ side, x: side ? W - 105 : 105, y: 390, hp: SNOWMAN_HP, full: SNOWMAN_HP })); w.points = [SNOWMAN_HP, SNOWMAN_HP]; }
    for (const p of o.players) w.players.push(makePlayer(w, p));
    w.coop = o.rule === 'waves' && w.players.filter(p => p.seat && !p.side).length > 1; // friends in the waves can pull each other up
    if (o.rule === 'flag') for (const side of [0, 1]) w.players.filter(p => p.side === side).forEach((p, i) => { const b = baseOf(w, side); p.x = b.x + (side ? -128 : 128); p.y = b.y + (i % 2) * (b.y > 500 ? -130 : 130); });
    for (const p of w.players) if (p.stats.startPile) w.piles.push({ id: w.nextId++, side: p.side, x: p.x + (p.side ? 50 : -50), y: p.y, n: Math.min(PILE_MAX, p.stats.startPile) });
    if (o.map) placeMap(w);
    if (o.maps?.length > 1) { w.maps = o.maps; w.mapAt = 0; w.mapT = MAP_TIME; }
    if (w.chaos) {
      w.nextWind = 16 + w.rng() * 12;
      if (o.map) return w;
      const x = 150 + w.rng() * 330, y = 200 + w.rng() * 370, rx = 70 + w.rng() * 45;
      w.ice.push({ x, y, rx, ry: rx * 0.55 }, { x: W - x, y, rx, ry: rx * 0.55 });
    }
    return w;
  }

  // Put the ponds and hideouts of w.map on the field.
  function placeMap(w) {
    const flipY = (side, y) => (side && w.map.turn ? FLIP - y : y), flipRows = (side, rows) => { const out = side ? rows.map(row => [...row].reverse().join('')) : rows; return side && w.map.turn ? [...out].reverse() : out; };
    for (const side of [0, 1]) {
      for (const i of w.map.ice) w.ice.push({ ...i, x: side ? W - i.x : i.x, y: flipY(side, i.y) });
      if (w.rule !== 'aim') for (const h of w.map.hideouts) w.walls.push(makeWall(w, { side, owner: -1, x: side ? W - h.x : h.x, y: flipY(side, h.y), mat: h.mat, tough: TOUGH[h.mat], shape: flipRows(side, h.shape) }));
    }
  }
  // The field changes during the match: new hideouts and ponds, flags at home move to the new bases, everybody plays on.
  function swapMap(w, map) {
    w.map = map; w.walls = []; w.ice = []; w.pickups = [];
    placeMap(w);
    for (const f of w.flags) if (f.home) Object.assign(f, baseOf(w, f.side));
    for (const o of [...w.players, ...w.flags.filter(f => !f.home && f.by === null)]) Object.assign(o, roomNear(w, o));
    w.piles = w.piles.filter(o => free(w, o.x, o.y));
  }
  function roomNear(w, o) {
    for (let d = 0; d < 260; d += 12) for (let k = 0; k < (d ? 16 : 1); k++) {
      const x = o.x + Math.cos(k * Math.PI / 8) * d, y = o.y + Math.sin(k * Math.PI / 8) * d;
      if (x >= EDGE && x <= W - EDGE && y >= TOP && y <= BOTTOM && free(w, x, y, R + 1)) return { x, y };
    }
    return { x: o.x, y: o.y };
  }

  function makeWall(w, o) {
    const rows = o.shape.length, cols = o.shape[0].length, bricks = o.shape.flatMap(row => [...row].map(c => (c === '#' ? o.tough : 0)));
    const left = bricks.filter(Boolean).length;
    return { id: w.nextId++, owner: o.owner, side: o.side, x: o.x, y: o.y, mat: o.mat, tough: o.tough, rows, cols, hw: cols * BRICK / 2, hh: rows * BRICK / 2, bricks, left, total: left };
  }
  // Calls fn(index, brick centre x, y) for every brick still there.
  function eachBrick(o, fn) {
    for (let i = 0; i < o.bricks.length; i++) if (o.bricks[i] > 0) fn(i, o.x - o.hw + (i % o.cols + 0.5) * BRICK, o.y - o.hh + (Math.floor(i / o.cols) + 0.5) * BRICK);
  }
  // Take a round bite out of a wall.
  function bite(w, o, x, y, radius, dmg) {
    eachBrick(o, (i, bx, by) => {
      if (Math.hypot(bx - x, by - y) > radius) return;
      o.bricks[i] = Math.max(0, o.bricks[i] - dmg);
      if (!o.bricks[i]) o.left--;
    });
    if (o.left <= o.total * 0.2) o.left = 0; // too little left to stand up
    emit(w, o.left ? 'crack' : 'break', { x: o.left ? x : o.x, y: o.left ? y : o.y, mat: o.mat });
  }

  const standing = p => !p.down && !p.out;
  const foes = (w, p) => w.players.filter(q => q.side !== p.side && standing(q));
  const nearestFoe = (w, p) => foes(w, p).sort((a, b) => dist(a, p) - dist(b, p))[0] || null;
  const onIce = (w, p) => w.ice.some(i => ((p.x - i.x) / i.rx) ** 2 + ((p.y - i.y) / i.ry) ** 2 < 1);
  const FLIP = TOP + BOTTOM; // turning a map around: y becomes FLIP - y
  const baseOf = (w, side) => { const b = w.map?.base || { x: FLAG_X, y: FLAG_Y }; return { x: side ? W - b.x : b.x, y: side && w.map?.turn ? FLIP - b.y : b.y }; };
  // Is there room for a player here?
  const free = (w, x, y, room = R + 4) => !w.walls.some(o => { if (Math.abs(x - o.x) > o.hw + room || Math.abs(y - o.y) > o.hh + room) return false; let hit = false; eachBrick(o, (i, bx, by) => { hit ||= Math.hypot(Math.max(0, Math.abs(x - bx) - BRICK / 2), Math.max(0, Math.abs(y - by) - BRICK / 2)) < room; }); return hit; });
  const carries = (w, p) => w.flags.some(f => f.by === p.id);
  // Everybody stays on their own half, except when there is a flag to steal.
  const minX = (side, w) => (side && w?.rule !== 'flag' ? MID + GAP : EDGE);
  const maxX = (side, w) => (side || w?.rule === 'flag' ? W - EDGE : MID - GAP);
  const emit = (w, type, o) => w.events.push({ type, ...o });

  function shotFor(p, power) {
    const speed = (430 + 330 * power) * p.stats.throwSpeed;
    return { speed, range: (400 + 820 * power) };
  }

  function addBall(w, p, angle, speed, range, r, giant = false) {
    const c = Math.cos(angle), s = Math.sin(angle), st = p.stats, from = p.r + 4;
    const b = {
      id: w.nextId++, owner: p.id, side: p.side, giant, r, dmg: st.dmg, wallDmg: st.wallDmg, homing: st.homing, bomb: st.bomb,
      x: p.x + c * from, y: p.y + s * from, vx: c * speed, vy: s * speed, ax: 0, ay: 0, t: 0, life: range / speed,
    };
    w.balls.push(b);
    return b;
  }

  // Who a throw goes to when nobody aims it.
  function autoTarget(w, p) {
    if (w.rule === 'aim') return { x: p.side ? 0 : W, y: p.y };
    const man = w.snowmen.find(o => o.side !== p.side);
    if (!man) return nearestFoe(w, p);
    return [man, ...foes(w, p)].sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0]; // the one straight across from you
  }

  function throwBall(w, p, aim) {
    if (w.rule === 'aim') aim ||= autoTarget(w, p); // straight ahead: lining it up is the game
    const foe = aim || autoTarget(w, p) || { x: p.side ? 0 : W, y: p.y };
    const angle = Math.atan2(foe.y - p.y, foe.x - p.x);
    p.throws++;
    const giant = p.giant || (p.stats.giantEvery > 0 && p.throws % p.stats.giantEvery === 0);
    let { speed, range } = shotFor(p, p.charge);
    if (giant) { speed *= 0.8; range = Math.max(range, 900); }
    // Auto-aimed throws bend the way you are running, but still come back to the target.
    const curve = aim ? 0 : (-Math.sin(angle) * p.vx + Math.cos(angle) * p.vy) * 1.7;
    const flight = Math.min(dist(foe, p), range) / speed;
    const side0 = (-curve * flight) / 2;
    for (let i = -p.stats.split; i <= p.stats.split; i++) {
      const a = angle + i * 0.15;
      const c = Math.cos(a), s = Math.sin(a);
      const b = addBall(w, p, a, speed, range, giant ? 27 : p.stats.ballR, giant);
      b.vx -= s * side0; b.vy += c * side0; b.ax = -s * curve; b.ay = c * curve;
    }
    p.ammo--; p.giant = false; p.charge = 0; p.charging = false; p.throwCd = 0.16; p.face = angle;
    emit(w, 'throw', { x: p.x, y: p.y, giant, id: p.id });
  }

  function buildWall(w, p) {
    const dir = w.rule === 'flag' ? (Math.cos(p.face) < 0 ? -1 : 1) : p.side ? -1 : 1;
    const mine = w.walls.filter(o => o.owner === p.id);
    if (mine.length >= MAX_WALLS) w.walls.splice(w.walls.indexOf(mine[0]), 1);
    const wall = makeWall(w, { side: p.side, owner: p.id, mat: 'snow', tough: p.stats.wallHp, shape: Array(10).fill('###'), x: clamp(p.x + dir * 48, minX(p.side, w) - 6, maxX(p.side, w) + 6), y: clamp(p.y, TOP + 20, BOTTOM - 20) });
    w.walls.push(wall);
    p.wallCd = p.stats.wallCd;
    emit(w, 'wall', { x: wall.x, y: wall.y });
  }

  const nearPile = (w, p) => w.piles.find(o => o.side === p.side && dist(o, p) < 66);

  function dig(w, p) {
    let pile = nearPile(w, p);
    if (!pile) {
      pile = { id: w.nextId++, side: p.side, x: clamp(p.x + (p.side ? 40 : -40), EDGE, W - EDGE), y: p.y, n: 0 };
      w.piles.push(pile);
    }
    if (pile.n < PILE_MAX) { pile.n++; emit(w, 'dig', { x: pile.x, y: pile.y }); }
  }

  function pushOut(w, p) {
    for (const o of w.walls) {
      if (Math.abs(p.x - o.x) > o.hw + R || Math.abs(p.y - o.y) > o.hh + R) continue;
      const half = BRICK / 2;
      let inside = false;
      eachBrick(o, (i, bx, by) => { inside ||= Math.abs(p.x - bx) <= half && Math.abs(p.y - by) <= half; });
      if (inside) { p.x = o.x + (p.side ? 1 : -1) * (o.hw + R); continue; } // a wall appeared on top of them: step out toward home
      eachBrick(o, (i, bx, by) => {
        const dx = p.x - clamp(p.x, bx - half, bx + half), dy = p.y - clamp(p.y, by - half, by + half), d = Math.hypot(dx, dy);
        if (d >= R || d < 0.001) return;
        p.x += (dx / d) * (R - d); p.y += (dy / d) * (R - d);
      });
    }
    p.x = clamp(p.x, minX(p.side, w), maxX(p.side, w));
    p.y = clamp(p.y, TOP, BOTTOM);
  }

  function flop(w, p) {
    emit(w, 'flop', { x: p.x, y: p.y });
    p.ammo = Math.min(p.stats.pocket, p.ammo + p.stats.diveScoop);
    const foe = nearestFoe(w, p), n = p.stats.diveBalls;
    if (!n || !foe) return;
    const a = Math.atan2(foe.y - p.y, foe.x - p.x);
    for (let i = 0; i < n; i++) addBall(w, p, a + (i - (n - 1) / 2) * 0.16, 560, 950, p.stats.ballR);
    emit(w, 'throw', { x: p.x, y: p.y, id: p.id });
  }

  // Bosses stomp around, wind up (so you can see it coming) and then do one of their moves.
  const WINDUP = 0.8;
  function stepBoss(w, p, input, dt) {
    p.inv = Math.max(0, p.inv - dt);
    if (!standing(p)) { p.vx = p.vy = 0; return; }
    const foe = nearestFoe(w, p), angry = p.hearts <= p.full / 2;
    if (foe) p.face = Math.atan2(foe.y - p.y, foe.x - p.x);
    if (p.cast) {
      p.castT -= dt * (angry ? 1.35 : 1);
      if (p.castT <= 0) { bossMove(w, p, p.cast, foe); p.cast = null; }
    } else if (input.cast) { p.cast = input.cast; p.castT = WINDUP; emit(w, 'roar', { x: p.x, y: p.y, boss: p.boss }); }
    const speed = p.cast ? 0 : p.stats.speed * (angry ? 1.3 : 1), k = Math.min(1, 6 * dt);
    p.vx += (input.mx * speed - p.vx) * k; p.vy += (input.my * speed - p.vy) * k;
    p.x = clamp(p.x + p.vx * dt, MID + 70, W - 60); p.y = clamp(p.y + p.vy * dt, TOP + 30, BOTTOM - 20);
    for (const o of w.walls) { // hideouts in the way get trampled
      if (o.side !== p.side || Math.abs(o.x - p.x) > o.hw + 34 || Math.abs(o.y - p.y) > o.hh + 34) continue;
      let touch = false; eachBrick(o, (i, x, y) => { touch ||= Math.hypot(x - p.x, y - p.y) < 34; });
      if (touch) bite(w, o, p.x, p.y, 40, 9);
    }
  }
  function bossMove(w, p, move, foe) {
    if (!foe) return;
    const a = Math.atan2(foe.y - p.y, foe.x - p.x), angry = p.hearts <= p.full / 2;
    const fan = (n, gap, speed) => { for (let i = 0; i < n; i++) addBall(w, p, a + (i - (n - 1) / 2) * gap, speed, 1300, 11); };
    if (move === 'fan') fan(angry ? 7 : 5, 0.17, 440);
    if (move === 'slam') fan(angry ? 13 : 11, 0.24, 330);
    if (move === 'giant') addBall(w, p, a, 500, 1300, 30, true);
    if (move === 'summon' && p.minion) w.reserve.push(p.minion);
    if (move === 'rain') {
      for (let i = 0; i < (angry ? 7 : 5); i++) {
        const near = i ? 250 : 0; // the first one lands right where you stand
        w.drops.push({ id: w.nextId++, side: 1 - p.side, r: 46, t: 1.1 + i * 0.13, full: 1.1 + i * 0.13, x: clamp(foe.x + (w.rng() - 0.5) * 2 * near, minX(foe.side), maxX(foe.side)), y: clamp(foe.y + (w.rng() - 0.5) * 2 * near, TOP, BOTTOM) });
      }
    }
    emit(w, move === 'slam' || move === 'giant' ? 'slam' : 'throw', { x: p.x, y: p.y, id: p.id });
  }
  function stepDrops(w, dt) {
    w.drops = w.drops.filter(d => {
      if ((d.t -= dt) > 0) return true;
      for (const p of w.players) if (p.side === d.side && dist(p, d) < d.r + R * 0.6) hitPlayer(w, p, { vx: 0, vy: 1 });
      for (const o of w.walls) if (o.side === d.side && Math.abs(o.x - d.x) < o.hw + d.r && Math.abs(o.y - d.y) < o.hh + d.r) bite(w, o, d.x, d.y, d.r, 1);
      emit(w, 'splat', { x: d.x, y: d.y, giant: true });
      return false;
    });
  }

  function stepPlayer(w, p, input, dt) {
    if (p.boss) return stepBoss(w, p, input, dt);
    const s = p.stats;
    for (const k of ['throwCd', 'wallCd', 'dashCd', 'inv']) p[k] = Math.max(0, p[k] - dt);
    if (!standing(p)) { p.vx = p.vy = 0; return; }

    if (p.hearts < s.maxHearts && w.rule === 'waves' && p.kind === 'human') {
      p.regenT += dt;
      if (p.regenT >= s.regen) { p.regenT = 0; p.hearts++; emit(w, 'heal', { x: p.x, y: p.y }); }
    } else p.regenT = 0;

    if (s.reload && p.ammo < s.pocket) { p.loadT = (p.loadT || 0) + dt; if (p.loadT >= s.reload) { p.loadT = 0; p.ammo++; } } else p.loadT = 0; // the snow machine

    const len = Math.hypot(input.mx, input.my) || 1, m = Math.min(1, len);
    const mx = (input.mx / len) * m, my = (input.my / len) * m;

    // Dash: a dive through the air, then lying on your stomach for a moment.
    if (input.dash && !p.dashHeld && p.dashCd <= 0 && p.proneT <= 0) {
      const l = Math.hypot(mx, my);
      p.dx = l ? mx / l : Math.cos(p.face); p.dy = l ? my / l : Math.sin(p.face);
      p.dashT = s.dashTime; p.dashCd = s.dashCd;
      emit(w, 'dash', { x: p.x, y: p.y });
    }
    p.dashHeld = input.dash;
    const lying = p.dashT > 0 || p.proneT > 0;
    if (lying) { // hands are busy: drop any wind-up or shovelling
      input = { ...input, throw: false, scoop: false, shovel: false };
      p.charging = false; p.charge = 0; p.shovelT = p.digT = 0;
    }

    const digging = input.shovel && !input.throw && w.rule !== 'aim', scooping = input.scoop && !digging && !p.charging && p.ammo < s.pocket;
    p.action = digging ? 'dig' : scooping ? 'scoop' : '';

    if (p.dashT > 0) {
      p.dashT = Math.max(0, p.dashT - dt);
      p.vx = p.dx * s.dashSpeed; p.vy = p.dy * s.dashSpeed;
      if (!p.dashT) { p.vx *= 0.4; p.vy *= 0.4; p.proneT = s.getUp; flop(w, p); }
    } else if (p.proneT > 0) {
      p.proneT = Math.max(0, p.proneT - dt);
      const k = Math.min(1, (onIce(w, p) ? 1 : 7) * dt); // belly slide, longer on ice
      p.vx -= p.vx * k; p.vy -= p.vy * k;
    } else {
      const speed = s.speed * (p.action ? 0.4 : p.charging ? 0.75 : 1) * (carries(w, p) ? 0.88 : 1);
      const k = Math.min(1, (onIce(w, p) ? 1.7 : 15) * dt);
      p.vx += (mx * speed - p.vx) * k; p.vy += (my * speed - p.vy) * k;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    pushOut(w, p);

    if (input.aim) p.face = Math.atan2(input.aim.y - p.y, input.aim.x - p.x);
    else { const f = autoTarget(w, p); if (f) p.face = Math.atan2(f.y - p.y, f.x - p.x); }

    // Shovel: a tap builds a wall, holding piles up snow.
    if (digging) {
      p.shovelT += dt;
      if (p.shovelT > TAP) { p.digT += dt; if (p.digT >= s.dig) { p.digT -= s.dig; dig(w, p); } }
    } else {
      if (p.shovelT > 0 && p.shovelT <= TAP && p.wallCd <= 0) buildWall(w, p);
      p.shovelT = p.digT = 0;
    }

    if (scooping) {
      const pile = nearPile(w, p), need = pile ? s.pileScoop : s.scoop;
      p.scoopT += dt;
      if (p.scoopT >= need) {
        p.scoopT = 0; p.ammo++;
        if (pile && --pile.n <= 0) w.piles.splice(w.piles.indexOf(pile), 1);
        emit(w, 'scoop', { x: p.x, y: p.y, id: p.id });
      }
    } else p.scoopT = 0;

    // Hold to charge, let go to throw.
    if (input.throw && p.ammo > 0 && p.throwCd <= 0) {
      p.charging = true; p.charge = Math.min(1, p.charge + dt / s.chargeTime);
    } else if (input.throw && p.ammo <= 0 && !p.throwHeld) emit(w, 'empty', { x: p.x, y: p.y, id: p.id });
    else if (!input.throw && p.charging) throwBall(w, p, input.aim);
    p.throwHeld = input.throw;

    for (let i = w.pickups.length - 1; i >= 0; i--) {
      if (!p.giant && dist(w.pickups[i], p) < 44) {
        w.pickups.splice(i, 1); p.giant = true; p.ammo = Math.max(1, p.ammo);
        emit(w, 'giant', { x: p.x, y: p.y });
      }
    }
  }

  function snack(w) { // the cookie card: a heart for every few knock-outs
    for (const p of w.players) {
      if (p.kind !== 'human' || !p.stats.snackEvery || !standing(p) || ++p.knocks % p.stats.snackEvery) continue;
      if (p.hearts < p.stats.maxHearts) { p.hearts++; emit(w, 'heal', { x: p.x, y: p.y }); }
    }
  }

  // Returns true when the ball actually hit.
  function hitPlayer(w, p, b) {
    if (!standing(p) || p.inv > 0 || p.dashT > 0) return false;
    if (p.shield > 0) { p.shield--; p.inv = p.stats.safe; emit(w, 'shield', { x: p.x, y: p.y }); return true; }
    p.hearts -= b.dmg || 1; p.regenT = 0; p.inv = p.boss ? 0.25 : p.stats.safe; p.charging = false; p.charge = 0;
    const d = Math.hypot(b.vx, b.vy) || 1, k = p.boss ? 50 : b.giant ? 900 : 420;
    p.vx += (b.vx / d) * k; p.vy += (b.vy / d) * k;
    if (p.hearts <= 0) {
      p.hearts = 0; p.proneT = 0; p.shovelT = p.digT = 0; p.action = '';
      if (w.rule === 'team' || w.mini || (w.coop && p.seat && !p.side)) { p.down = true; p.reviveT = 0; } else p.out = true;
      emit(w, 'knock', { x: p.x, y: p.y, side: p.side, id: p.id, boss: p.boss });
      if (w.rule === 'waves' && p.side === 1) snack(w);
      if (w.rule === 'rush') w.points[1 - p.side]++;
    } else emit(w, 'hit', { x: p.x, y: p.y, side: p.side, id: p.id });
    return true;
  }

  // Shortest distance from point q to the path a->b, so fast balls never skip past things.
  function sweep(ax, ay, bx, by, q) {
    const dx = bx - ax, dy = by - ay, t = clamp(((q.x - ax) * dx + (q.y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(q.x - ax - dx * t, q.y - ay - dy * t);
  }

  // Follows the ball's path in small steps so it hits the exact brick in its way.
  function hitWalls(w, b, px, py) {
    const n = Math.ceil(Math.hypot(b.x - px, b.y - py) / 6) || 1, reach = b.r * 0.7;
    for (let k = 1; k <= n; k++) {
      const x = px + (b.x - px) * k / n, y = py + (b.y - py) * k / n;
      for (const o of w.walls) {
        if (o.side === b.side || !o.left || Math.abs(x - o.x) > o.hw + reach || Math.abs(y - o.y) > o.hh + reach) continue;
        let best = null, bd = reach + BRICK / 2;
        eachBrick(o, (i, bx, by) => { const d = Math.max(Math.abs(bx - x), Math.abs(by - y)); if (d < bd) { bd = d; best = [bx, by]; } });
        if (!best) continue;
        bite(w, o, best[0], best[1], b.giant ? 46 : b.r + 4, b.giant ? 9 : b.wallDmg || 1);
        if (!b.giant) { b.x = x; b.y = y; return true; }
      }
    }
    return false;
  }
  function explode(w, b) {
    if (!b.bomb || b.mini) return;
    const n = 2 + b.bomb * 3, start = w.rng() * 6;
    for (let i = 0; i < n; i++) {
      const a = start + (i / n) * Math.PI * 2;
      w.extra.push({ ...b, id: w.nextId++, mini: true, giant: false, homing: 0, r: 6, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, ax: 0, ay: 0, t: 0, life: 0.24 });
    }
  }

  function stepBall(w, b, dt) {
    const px = b.x, py = b.y;
    if (b.homing) { // gently steer toward whoever is ahead
      const foe = w.players.filter(p => p.side !== b.side && standing(p)).sort((p, q) => dist(p, b) - dist(q, b))[0];
      if (foe && dist(foe, b) < 380) {
        const v = Math.hypot(b.vx, b.vy), now = Math.atan2(b.vy, b.vx);
        let turn = Math.atan2(foe.y - b.y, foe.x - b.x) - now;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        if (Math.abs(turn) < 1.2) { const a = now + clamp(turn, -b.homing * 1.5 * dt, b.homing * 1.5 * dt); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
      }
    }
    b.vx += b.ax * dt; b.vy += (b.ay + w.wind) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
    if (hitWalls(w, b, px, py)) return false;
    for (const o of w.piles) {
      if (o.side === b.side || o.n < 2) continue;
      if (dist(o, b) < 16 + o.n + b.r) {
        o.n -= b.giant ? 99 : 2;
        emit(w, 'splat', { x: b.x, y: b.y, giant: b.giant });
        if (!b.giant) return false;
      }
    }
    for (const o of w.targets) {
      if (o.side !== b.side || o.hit || sweep(px, py, b.x, b.y, o) >= o.r + b.r) continue;
      o.hit = true; w.points[o.side] += o.gold ? 3 : 1;
      emit(w, 'point', { x: o.x, y: o.y, giant: o.gold, side: o.side });
      if (!b.giant) return false;
    }
    for (const o of w.snowmen) {
      if (o.side === b.side || o.hp <= 0 || b.dented || sweep(px, py, b.x, b.y, { x: o.x, y: o.y - 8 }) >= 34 + b.r) continue;
      o.hp = Math.max(0, o.hp - (b.giant ? 3 : 1)); b.dented = true;
      emit(w, o.hp ? 'dent' : 'crumble', { x: o.x, y: o.y, side: o.side });
      if (!b.giant) return false;
    }
    if (w.rule !== 'aim') for (const p of w.players) {
      if (p.side === b.side || b.over === p.id || sweep(px, py, b.x, b.y, p) >= p.r + b.r) continue;
      if (p.dashT > 0 && standing(p)) { b.over = p.id; emit(w, 'jump', { x: p.x, y: p.y, side: p.side }); continue; } // jumped over: this ball can't hit them on landing either
      if (hitPlayer(w, p, b) && !b.giant) return false;
    }
    if (b.t >= b.life || b.x < -40 || b.x > W + 40 || b.y < 40 || b.y > H + 40) {
      emit(w, 'splat', { x: b.x, y: b.y, giant: b.giant });
      return false;
    }
    return true;
  }

  function stepChaos(w, dt) {
    if (!w.chaos) return;
    if (w.windT > 0) { w.windT -= dt; if (w.windT <= 0) { w.wind = 0; w.nextWind = 18 + w.rng() * 14; } }
    else if ((w.nextWind -= dt) <= 0) {
      w.windT = 7; w.wind = (w.rng() < 0.5 ? -1 : 1) * 210;
      emit(w, 'blizzard', {});
    }
    if ((w.nextGiant -= dt) <= 0) {
      w.nextGiant = 13 + w.rng() * 6;
      let x, y, tries = 0; // one each side, so it stays fair
      do { x = 330 + w.rng() * 230; y = 150 + w.rng() * 480; } while (++tries < 12 && !(free(w, x, y) && free(w, W - x, y)));
      for (const [side, gx] of [[0, x], [1, W - x]]) {
        if (!w.pickups.some(k => k.side === side)) w.pickups.push({ side, x: gx, y });
      }
    }
  }

  // Both sides get the very same targets in the same order, mirrored, so it is fair.
  function targetSpec(w, n) {
    while (w.specs.length <= n) {
      const r = w.rng, gold = r() < 0.2;
      w.specs.push({ gold, r: gold ? 17 : 23 + r() * 11, far: 160 + r() * 390, sway: gold || r() < 0.4 ? 35 + r() * 30 : 0, off: (r() - 0.5) * 90, life: gold ? 5 : 7 });
    }
    return w.specs[n];
  }
  function stepTargets(w, dt) {
    for (const side of [0, 1]) for (let lane = 0; lane < 3; lane++) {
      if (!w.players.some(p => p.side === side) || w.targets.some(o => o.side === side && o.lane === lane)) continue;
      const s = targetSpec(w, w.used[side]++), base = 195 + lane * 195 + s.off;
      w.targets.push({ id: w.nextId++, side, lane, x: side ? MID - s.far : MID + s.far, y: base, base, r: s.r, gold: s.gold, sway: s.sway, t: 0, life: s.life, wait: 0.35 });
    }
    w.targets = w.targets.filter(o => {
      if (o.hit) return (o.wait -= dt) > 0;
      o.t += dt; o.y = o.base + Math.sin(o.t * 1.9) * o.sway;
      return o.t < o.life;
    });
  }
  function stepFlags(w, dt) {
    const goHome = f => { Object.assign(f, baseOf(w, f.side), { home: true, by: null, t: 0 }); };
    for (const f of w.flags) {
      const p = w.players.find(q => q.id === f.by);
      if (p && standing(p)) { f.x = p.x; f.y = p.y; continue; }
      if (f.by !== null) { f.by = null; f.t = 0; emit(w, 'drop', { x: f.x, y: f.y, side: f.side }); }
      if (!f.home && (f.t += dt) > 20) { goHome(f); emit(w, 'flagback', { x: f.x, y: f.y, side: f.side }); } // nobody came for it
    }
    for (const p of w.players) {
      if (!standing(p)) continue;
      const own = w.flags[p.side], other = w.flags[1 - p.side];
      for (const f of [own, other]) if (f.by === null && !(f === own && f.home) && dist(f, p) < 42) { f.by = p.id; f.home = false; f.x = p.x; f.y = p.y; emit(w, 'grab', { x: p.x, y: p.y, side: f.side }); }
      if (dist(p, baseOf(w, p.side)) > 56) continue;
      if (own.by === p.id) { goHome(own); emit(w, 'flagback', { x: own.x, y: own.y, side: own.side }); }
      if (other.by !== p.id) continue;
      if (own.home) { goHome(other); w.points[p.side]++; emit(w, 'capture', { x: p.x, y: p.y, side: p.side }); }
      else if (w.time > (p.toldT || 0)) { p.toldT = w.time + 2.5; emit(w, 'needflag', { x: p.x, y: p.y, side: p.side }); }
    }
  }
  function stepMini(w, dt) {
    if (w.rule === 'flag') stepFlags(w, dt);
    if (w.rule === 'aim') stepTargets(w, dt);
    if (w.rule === 'snowman') w.points = w.snowmen.map(o => o.hp);
    if (w.maps) {
      const was = w.mapT; w.mapT -= dt;
      if (was > 3 && w.mapT <= 3) emit(w, 'mapsoon', {});
      if (w.mapT <= 0) { w.mapT = MAP_TIME; w.mapAt = (w.mapAt + 1) % w.maps.length; swapMap(w, w.maps[w.mapAt]); emit(w, 'newmap', { x: MID, y: 390 }); }
    }
    w.clock = Math.max(0, w.clock - dt);
    w.extraT = w.late ? Math.max(0, w.lateUntil - w.time) : 0; // what is left of overtime
    const [a, b] = w.points, alone = !w.players.some(p => p.side === 1), leader = a === b ? -1 : a > b ? 0 : 1;
    if (w.rule === 'snowman' && (!a || !b)) w.winner = leader;
    else if (w.rule === 'flag' && Math.max(a, b) >= FLAGS_TO_WIN) w.winner = leader;
    else if (w.clock <= 0) {
      if (alone) w.winner = 0;
      else if (leader >= 0 || (w.late && w.time > w.lateUntil)) w.winner = leader;
      else if (!w.late) { w.late = true; w.lateUntil = w.time + OVERTIME * (w.rule === 'flag' ? 2 : 1); emit(w, 'overtime', {}); }
    }
  }

  const IDLE = { mx: 0, my: 0, aim: null, throw: false, scoop: false, shovel: false, dash: false, cast: null };

  function step(w, inputs, dt) {
    if (w.winner !== null) return;
    w.time += dt;
    stepChaos(w, dt);
    for (const p of w.players) stepPlayer(w, p, inputs[p.id] || IDLE, dt);
    w.balls = w.balls.filter(b => stepBall(w, b, dt) || explode(w, b));
    if (w.extra.length) { w.balls.push(...w.extra); w.extra = []; }
    stepDrops(w, dt);
    w.walls = w.walls.filter(o => o.left > 0);
    w.piles = w.piles.filter(o => o.n > 0);

    for (const p of w.players) {
      if (!p.down) continue;
      const helper = w.mini || w.players.some(q => q !== p && q.side === p.side && standing(q) && dist(p, q) < 58);
      p.reviveT = helper ? p.reviveT + dt * (w.mini ? 0.65 : 1) : Math.max(0, p.reviveT - dt);
      if (p.reviveT >= REVIVE_TIME) {
        p.down = false; p.hearts = 1; p.inv = 1.3; p.reviveT = 0;
        if (w.rule === 'flag') { const o = baseOf(w, p.side); p.x = o.x + (p.side ? -60 : 60); p.y = o.y + (p.id % 2 ? 70 : -70); p.ammo = p.stats.pocket; } // back to your own base
        emit(w, 'revive', { x: p.x, y: p.y });
      }
    }

    if (w.rule === 'waves') {
      w.players = w.players.filter(p => {
        if (p.kind === 'bot' && p.out) { p.gone = (p.gone || 0) + dt; return p.gone < 2; }
        return true;
      });
      while (w.reserve.length && w.players.filter(p => p.side === 1 && standing(p)).length < w.cap) {
        const p = makePlayer(w, { ...w.reserve.shift(), x: W - EDGE, y: 130 + w.rng() * 520 });
        w.players.push(p);
        emit(w, 'spawn', { x: p.x, y: p.y });
      }
    }
    if (w.mini) return stepMini(w, dt);
    const up = side => w.players.some(p => p.side === side && standing(p) && (side || w.rule !== 'waves' || p.kind === 'human'));
    const a = up(0), b = up(1);
    if (!a || !b) w.winner = a ? 0 : b || w.rule === 'waves' ? 1 : -1; // -1: both hit at once, play it again
  }

  const api = { W, H, MID, R, BRICK, WINDUP, TOP, BOTTOM, EDGE, GAP, BASE, REVIVE_TIME, MINI, SNOWMAN_HP, MAP_TIME, swapMap, makePlayer, baseOf, free, pushOut, carries, minX, maxX, IDLE, clamp, dist, makeRng, createWorld, step, standing, nearestFoe, shotFor, hitPlayer };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);
