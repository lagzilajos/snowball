// Game rules. No drawing and no browser code here, so a server can run it later.
(function (root) {
  const W = 1280, H = 720, MID = W / 2, R = 20;
  const TOP = 96, BOTTOM = 690, EDGE = 34, GAP = 30; // GAP: how close you can get to the middle line
  const TAP = 0.22; // shovel held for less than this = wall, longer = pile
  const PILE_MAX = 10, REVIVE_TIME = 1.2, MAX_WALLS = 3;

  const BASE = {
    speed: 215, pocket: 3, scoop: 0.6, pileScoop: 0.14, throwSpeed: 1, chargeTime: 0.6, ballR: 8,
    dashCd: 1.6, dashTime: 0.26, dashSpeed: 620, getUp: 0.42, wallHp: 3, wallCd: 1.4, dig: 0.34,
    regen: 14, maxHearts: 3, split: 0, giantEvery: 0,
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
    const n = w.players.filter(p => p.side === o.side).length;
    return {
      id: w.nextId++, side: o.side, kind: o.kind || 'human', name: o.name || '', skill: o.skill || null,
      stats, hearts: o.hearts || 1, helmet: !!o.helmet,
      x: o.x ?? (o.side ? W - 220 : 220), y: o.y ?? 390 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 130,
      vx: 0, vy: 0, face: o.side ? Math.PI : 0, ammo: o.ammo ?? stats.pocket, giant: false,
      charge: 0, charging: false, throwCd: 0, scoopT: 0, shovelT: 0, digT: 0, wallCd: 0,
      dashT: 0, proneT: 0, dashCd: 0, dx: 0, dy: 0, dashHeld: false, throwHeld: false, inv: 0, regenT: 0,
      down: false, out: false, reviveT: 0, throws: 0, action: '',
    };
  }

  // rule: 'duel' (one hit), 'team' (knocked down, can be revived), 'waves' (side 0 has hearts)
  function createWorld(o) {
    const w = {
      rule: o.rule, rng: makeRng(o.seed ?? 1), chaos: o.chaos !== false, time: 0, nextId: 1,
      players: [], balls: [], walls: [], piles: [], ice: [], pickups: [], events: [],
      reserve: (o.reserve || []).slice(), cap: o.cap || 8, winner: null,
      wind: 0, windT: 0, nextWind: 20, nextGiant: 9,
    };
    for (const p of o.players) w.players.push(makePlayer(w, p));
    if (w.chaos) {
      w.nextWind = 16 + w.rng() * 12;
      const x = 150 + w.rng() * 330, y = 200 + w.rng() * 370, rx = 70 + w.rng() * 45;
      w.ice.push({ x, y, rx, ry: rx * 0.55 }, { x: W - x, y, rx, ry: rx * 0.55 });
    }
    return w;
  }

  const standing = p => !p.down && !p.out;
  const foes = (w, p) => w.players.filter(q => q.side !== p.side && standing(q));
  const nearestFoe = (w, p) => foes(w, p).sort((a, b) => dist(a, p) - dist(b, p))[0] || null;
  const onIce = (w, p) => w.ice.some(i => ((p.x - i.x) / i.rx) ** 2 + ((p.y - i.y) / i.ry) ** 2 < 1);
  const minX = side => (side ? MID + GAP : EDGE);
  const maxX = side => (side ? W - EDGE : MID - GAP);
  const emit = (w, type, o) => w.events.push({ type, ...o });

  function shotFor(p, power) {
    const speed = (430 + 330 * power) * p.stats.throwSpeed;
    return { speed, range: (400 + 820 * power) };
  }

  function throwBall(w, p, aim) {
    const foe = aim || nearestFoe(w, p) || { x: p.side ? 0 : W, y: p.y };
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
      w.balls.push({
        id: w.nextId++, owner: p.id, side: p.side, giant, r: giant ? 27 : p.stats.ballR,
        x: p.x + c * 24, y: p.y + s * 24, vx: c * speed - s * side0, vy: s * speed + c * side0,
        ax: -s * curve, ay: c * curve, t: 0, life: range / speed,
      });
    }
    p.ammo--; p.giant = false; p.charge = 0; p.charging = false; p.throwCd = 0.16; p.face = angle;
    emit(w, 'throw', { x: p.x, y: p.y, giant, id: p.id });
  }

  function buildWall(w, p) {
    const dir = p.side ? -1 : 1, hw = 10, hh = 40;
    const x = clamp(p.x + dir * 48, minX(p.side) - 6, maxX(p.side) + 6);
    const mine = w.walls.filter(o => o.owner === p.id);
    if (mine.length >= MAX_WALLS) w.walls.splice(w.walls.indexOf(mine[0]), 1);
    const wall = { id: w.nextId++, owner: p.id, side: p.side, x, y: clamp(p.y, TOP + 20, BOTTOM - 20), hw, hh, hp: p.stats.wallHp, max: p.stats.wallHp };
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
      const cx = clamp(p.x, o.x - o.hw, o.x + o.hw), cy = clamp(p.y, o.y - o.hh, o.y + o.hh);
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d >= R) continue;
      if (d > 0.001) { p.x = cx + (dx / d) * R; p.y = cy + (dy / d) * R; }
      else p.x = o.x + (p.side ? 1 : -1) * (o.hw + R); // inside the wall: step out toward home
    }
    p.x = clamp(p.x, minX(p.side), maxX(p.side));
    p.y = clamp(p.y, TOP, BOTTOM);
  }

  function stepPlayer(w, p, input, dt) {
    const s = p.stats;
    for (const k of ['throwCd', 'wallCd', 'dashCd', 'inv']) p[k] = Math.max(0, p[k] - dt);
    if (!standing(p)) { p.vx = p.vy = 0; return; }

    if (p.hearts < s.maxHearts && w.rule === 'waves' && p.side === 0) {
      p.regenT += dt;
      if (p.regenT >= s.regen) { p.regenT = 0; p.hearts++; emit(w, 'heal', { x: p.x, y: p.y }); }
    } else p.regenT = 0;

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

    const digging = input.shovel && !input.throw, scooping = input.scoop && !digging && !p.charging && p.ammo < s.pocket;
    p.action = digging ? 'dig' : scooping ? 'scoop' : '';

    if (p.dashT > 0) {
      p.dashT = Math.max(0, p.dashT - dt);
      p.vx = p.dx * s.dashSpeed; p.vy = p.dy * s.dashSpeed;
      if (!p.dashT) { p.vx *= 0.4; p.vy *= 0.4; p.proneT = s.getUp; emit(w, 'flop', { x: p.x, y: p.y }); }
    } else if (p.proneT > 0) {
      p.proneT = Math.max(0, p.proneT - dt);
      const k = Math.min(1, (onIce(w, p) ? 1 : 7) * dt); // belly slide, longer on ice
      p.vx -= p.vx * k; p.vy -= p.vy * k;
    } else {
      const speed = s.speed * (p.action ? 0.4 : p.charging ? 0.75 : 1);
      const k = Math.min(1, (onIce(w, p) ? 1.7 : 15) * dt);
      p.vx += (mx * speed - p.vx) * k; p.vy += (my * speed - p.vy) * k;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    pushOut(w, p);

    if (input.aim) p.face = Math.atan2(input.aim.y - p.y, input.aim.x - p.x);
    else { const f = nearestFoe(w, p); if (f) p.face = Math.atan2(f.y - p.y, f.x - p.x); }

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

  // Returns true when the ball actually hit.
  function hitPlayer(w, p, b) {
    if (!standing(p) || p.inv > 0 || p.dashT > 0) return false;
    p.hearts--; p.regenT = 0; p.inv = 1.3; p.charging = false; p.charge = 0;
    const d = Math.hypot(b.vx, b.vy) || 1, k = b.giant ? 900 : 420;
    p.vx += (b.vx / d) * k; p.vy += (b.vy / d) * k;
    if (p.hearts <= 0) {
      p.hearts = 0; p.proneT = 0; p.shovelT = p.digT = 0; p.action = '';
      if (w.rule === 'team') { p.down = true; p.reviveT = 0; } else p.out = true;
      emit(w, 'knock', { x: p.x, y: p.y, side: p.side, id: p.id });
    } else emit(w, 'hit', { x: p.x, y: p.y, side: p.side, id: p.id });
    return true;
  }

  // Shortest distance from point q to the path a->b, so fast balls never skip past things.
  function sweep(ax, ay, bx, by, q) {
    const dx = bx - ax, dy = by - ay, t = clamp(((q.x - ax) * dx + (q.y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(q.x - ax - dx * t, q.y - ay - dy * t);
  }

  function stepBall(w, b, dt) {
    const px = b.x, py = b.y;
    b.vx += b.ax * dt; b.vy += (b.ay + w.wind) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
    for (const o of w.walls) {
      if (o.side === b.side || o.hp <= 0) continue;
      if (Math.abs(b.x - o.x) < o.hw + b.r && Math.abs(b.y - o.y) < o.hh + b.r * 0.6) {
        o.hp = b.giant ? 0 : o.hp - 1;
        emit(w, o.hp > 0 ? 'crack' : 'break', { x: o.x, y: o.y });
        if (!b.giant) return false;
      }
    }
    for (const o of w.piles) {
      if (o.side === b.side || o.n < 2) continue;
      if (dist(o, b) < 16 + o.n + b.r) {
        o.n -= b.giant ? 99 : 2;
        emit(w, 'splat', { x: b.x, y: b.y, giant: b.giant });
        if (!b.giant) return false;
      }
    }
    for (const p of w.players) {
      if (p.side !== b.side && sweep(px, py, b.x, b.y, p) < R + b.r && hitPlayer(w, p, b) && !b.giant) return false;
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
      const x = 330 + w.rng() * 230, y = 150 + w.rng() * 480; // one each side, so it stays fair
      for (const [side, gx] of [[0, x], [1, W - x]]) {
        if (!w.pickups.some(k => k.side === side)) w.pickups.push({ side, x: gx, y });
      }
    }
  }

  const IDLE = { mx: 0, my: 0, aim: null, throw: false, scoop: false, shovel: false, dash: false };

  function step(w, inputs, dt) {
    if (w.winner !== null) return;
    w.time += dt;
    stepChaos(w, dt);
    for (const p of w.players) stepPlayer(w, p, inputs[p.id] || IDLE, dt);
    w.balls = w.balls.filter(b => stepBall(w, b, dt));
    w.walls = w.walls.filter(o => o.hp > 0);
    w.piles = w.piles.filter(o => o.n > 0);

    for (const p of w.players) {
      if (!p.down) continue;
      const helper = w.players.some(q => q !== p && q.side === p.side && standing(q) && dist(p, q) < 58);
      p.reviveT = helper ? p.reviveT + dt : Math.max(0, p.reviveT - dt);
      if (p.reviveT >= REVIVE_TIME) {
        p.down = false; p.hearts = 1; p.inv = 1.3; p.reviveT = 0;
        emit(w, 'revive', { x: p.x, y: p.y });
      }
    }

    if (w.rule === 'waves') {
      w.players = w.players.filter(p => {
        if (p.side === 1 && p.out) { p.gone = (p.gone || 0) + dt; return p.gone < 2; }
        return true;
      });
      while (w.reserve.length && w.players.filter(p => p.side === 1 && standing(p)).length < w.cap) {
        const p = makePlayer(w, { ...w.reserve.shift(), x: W - EDGE, y: 130 + w.rng() * 520 });
        w.players.push(p);
        emit(w, 'spawn', { x: p.x, y: p.y });
      }
    }
    const up = side => w.players.some(p => p.side === side && standing(p));
    const a = up(0), b = up(1);
    if (!a || !b) w.winner = a ? 0 : b || w.rule === 'waves' ? 1 : -1; // -1: both hit at once, play it again
  }

  const api = { W, H, MID, R, TOP, BOTTOM, EDGE, GAP, BASE, REVIVE_TIME, IDLE, clamp, dist, makeRng, createWorld, step, standing, nearestFoe, shotFor, hitPlayer };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);
