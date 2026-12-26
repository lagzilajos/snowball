// Computer players. They look at the world and answer with the same inputs a person sends.
(function (root) {
  const S = typeof module !== 'undefined' ? require('./sim.js') : root.Sim;

  function thinkBoss(w, p, dt) {
    const r = w.rng, b = p.brain || (p.brain = { wait: 1.6, goT: 0, gx: p.x, gy: p.y, last: '' }), out = { ...S.IDLE };
    if (!S.standing(p)) return out;
    b.goT -= dt; b.wait -= p.cast ? 0 : dt;
    if (b.goT <= 0) { b.goT = 1.2 + r() * 1.4; b.gx = S.MID + 160 + r() * 330; b.gy = S.TOP + 60 + r() * (S.BOTTOM - S.TOP - 110); }
    const dx = b.gx - p.x, dy = b.gy - p.y, d = Math.hypot(dx, dy);
    if (d > 14) { out.mx = dx / d; out.my = dy / d; }
    if (b.wait <= 0 && !p.cast) {
      const helpers = w.players.filter(q => q.side === p.side && q !== p && S.standing(q)).length + w.reserve.length;
      const moves = p.moves.filter(m => m !== b.last && (m !== 'summon' || helpers < 3));
      out.cast = b.last = moves[Math.floor(r() * moves.length)] || p.moves[0];
      b.wait = p.skill.pause * (p.hearts <= p.full / 2 ? 0.65 : 1) * (0.8 + r() * 0.4);
    }
    return out;
  }

  // Find the way around walls: a search over a coarse grid, looked up again a few times a second.
  const CELL = 32, COLS = Math.ceil(S.W / CELL), ROWS = Math.ceil((S.BOTTOM - S.TOP) / CELL);
  const cx = i => (i % COLS + 0.5) * CELL, cy = i => S.TOP + (Math.floor(i / COLS) + 0.5) * CELL;
  const cellAt = (x, y) => S.clamp(Math.floor((y - S.TOP) / CELL), 0, ROWS - 1) * COLS + S.clamp(Math.floor(x / CELL), 0, COLS - 1);
  function clear(w, a, b) { const n = Math.ceil(S.dist(a, b) / 14); for (let i = 1; i < n; i++) if (!S.free(w, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, S.R + 1)) return false; return true; }
  function route(w, p, goal) {
    const left = S.minX(p.side, w) - 4, right = S.maxX(p.side, w) + 4;
    if (clear(w, p, goal)) return goal;
    const from = cellAt(p.x, p.y), to = cellAt(goal.x, goal.y), next = new Int16Array(COLS * ROWS).fill(-1), open = new Map(), queue = [to];
    const ok = i => { if (!open.has(i)) open.set(i, i === from || i === to || S.free(w, cx(i), cy(i), S.R)); return open.get(i); };
    next[to] = to;
    for (let q = 0; q < queue.length && next[from] < 0; q++) {
      const i = queue[q], x = i % COLS, y = Math.floor(i / COLS);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * COLS + nx;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || cx(j) < left || cx(j) > right || next[j] >= 0 || !ok(j)) continue;
        if (dx && dy && !(ok(y * COLS + nx) && ok(ny * COLS + x))) continue; // no cutting corners
        next[j] = i; queue.push(j);
      }
    }
    if (next[from] < 0) return goal; // walled in: just push on
    let way = null;
    for (let i = next[from], n = 0; n < 9; i = next[i], n++) { // the farthest point we can walk to in a straight line
      const at = { x: cx(i), y: cy(i) };
      if (way && !clear(w, p, at)) break;
      way = at; if (i === to) break;
    }
    return way;
  }

  // Capture the flag: where to go now. Every few seconds the bots of a team decide again who attacks and who guards.
  function flagJob(w, p, b, dt) {
    const own = w.flags[p.side], other = w.flags[1 - p.side], base = S.baseOf(w, p.side), mates = w.players.filter(q => q.side === p.side && q !== p);
    b.jobT = (b.jobT || 0) - dt;
    if (b.jobT <= 0) { b.jobT = 6 + w.rng() * 5; const bots = mates.filter(q => q.kind === 'bot' && q.brain?.job); b.job = bots.length ? (bots[0].brain.job === 'attack' ? 'guard' : 'attack') : w.rng() < 0.6 ? 'attack' : 'guard'; b.flank = w.rng() < 0.5 ? 165 : 640; }
    const closest = f => !mates.some(q => S.standing(q) && S.dist(q, f) < S.dist(p, f));
    if (own.by === p.id) return base;
    if (other.by === p.id) return own.home ? base : own.by === null ? own : { x: base.x + (p.side ? -70 : 70), y: base.y };
    if (own.by === null && !own.home && closest(own)) return own;
    // Come close first, then roam a little. Without the two distances a bot on the edge would change its mind every frame.
    const near = (at, inner, outer) => { const d = S.dist(at, p); if (d > outer) b.coming = true; else if (d < inner) b.coming = false; return b.coming ? at : null; };
    if (own.by !== null && b.job === 'guard') return near(own, 110, 190); // chase the thief
    const far = Math.abs(other.x - p.x); if (far > 430) b.inside = false; else if (far < 330) b.inside = true;
    if (b.job === 'attack' && other.by === null) return !b.inside ? { x: other.x + (p.side ? 300 : -300), y: b.flank } : other; // sneak in from the side
    const at = b.job === 'attack' ? other : base; // escort, or stand guard
    return near(at, 130, 250);
  }

  function think(w, p, dt) {
    if (p.boss) return thinkBoss(w, p, dt);
    const k = p.skill, r = w.rng;
    const b = p.brain || (p.brain = { wait: 0.6 + r() * k.pause, gx: p.x, gy: p.y, goT: 0, seen: 0, evadeT: 0, ex: 0, ey: 0, power: 0, err: 0, refill: false, wallT: 0, lx: p.x, ly: p.y, stuckT: 0, aroundT: 0, sign: 1, wanted: false });
    const out = { mx: 0, my: 0, aim: null, throw: false, scoop: false, shovel: false, dash: false };
    if (!S.standing(p)) return out;
    const thief = w.flags.length ? w.players.find(q => q.side !== p.side && S.standing(q) && S.carries(w, q)) : null, job = w.flags.length ? flagJob(w, p, b, dt) : null, loaded = w.flags.length > 0 && S.carries(w, p);
    const man = w.snowmen.find(o => o.side !== p.side), foe = b.atMan && man ? { ...man, y: man.y - 8, vx: 0, vy: 0 } : (thief && S.dist(thief, p) < 600 && thief) || S.nearestFoe(w, p) || (man && { ...man, vx: 0, vy: 0 });

    // Spot snowballs about to hit, and decide once per ball whether to dodge.
    for (const s of w.balls) {
      if (s.side === p.side || s.id <= b.seen) continue;
      const dx = p.x - s.x, dy = p.y - s.y, v2 = s.vx * s.vx + s.vy * s.vy || 1;
      const t = (dx * s.vx + dy * s.vy) / v2;
      if (t < 0 || t > k.react) continue;
      const miss = dx * s.vy - dy * s.vx; // which side of us it passes
      if (Math.abs(miss) / Math.sqrt(v2) > S.R + s.r + 14) continue;
      b.seen = s.id;
      if (r() > k.dodge) continue;
      const v = Math.sqrt(v2), sign = miss > 0 ? 1 : -1;
      b.ex = (s.vy / v) * sign; b.ey = (-s.vx / v) * sign;
      if ((p.y < S.TOP + 60 && b.ey < 0) || (p.y > S.BOTTOM - 60 && b.ey > 0)) { b.ex *= -1; b.ey *= -1; }
      b.evadeT = 0.28;
      out.dash = p.dashCd <= 0;
    }
    for (const d of w.drops) { // get out from under falling snow
      const dx = p.x - d.x, dy = p.y - d.y, l = Math.hypot(dx, dy) || 1;
      if (d.side !== p.side || d.t > 0.7 || l > d.r + 24 || d.id === b.drop) continue;
      b.drop = d.id;
      if (r() < k.dodge + 0.2) { b.evadeT = 0.4; b.ex = l > 1 ? dx / l : 0; b.ey = l > 1 ? dy / l : 1; }
    }
    if (b.evadeT > 0) { b.evadeT -= dt; out.mx = b.ex; out.my = b.ey; }

    // Walking into a hideout and getting nowhere? Back off toward home and go around it.
    const slow = Math.hypot(p.x - b.lx, p.y - b.ly) < 22 * dt;
    b.lx = p.x; b.ly = p.y;
    b.stuckT = b.wanted && slow && p.proneT <= 0 ? b.stuckT + dt : 0;
    if (b.stuckT > 0.25) { b.stuckT = 0; b.aroundT = 0.7; b.sign = r() < 0.5 ? -1 : 1; }
    if (b.aroundT > 0) { b.aroundT -= dt; if (b.evadeT <= 0) { out.mx = p.side ? 0.7 : -0.7; out.my = 0.7 * b.sign; } }

    const go = (x, y) => {
      if (b.evadeT > 0 || b.aroundT > 0) return;
      {
        b.wayT = (b.wayT || 0) - dt;
        if (b.wayT <= 0 || !b.way || S.dist(b.way, p) < 14 || Math.hypot(b.wayX - x, b.wayY - y) > 60) { b.way = route(w, p, { x, y }); b.wayX = x; b.wayY = y; b.wayT = 0.35; }
        x = b.way.x; y = b.way.y;
      }
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d > 10) { out.mx = dx / d; out.my = dy / d; }
    };

    const hurt = w.players.find(q => q !== p && q.side === p.side && q.down);
    const prize = w.pickups.find(o => o.side === p.side);
    if (job) go(job.x, job.y);
    else if (hurt && !w.mini) go(hurt.x, hurt.y + 30);
    else if (prize && !p.giant && k.dodge > 0.2) go(prize.x, prize.y);
    else {
      b.goT -= dt;
      if (b.goT <= 0) {
        b.goT = 0.7 + r() * 1.4;
        const depth = 90 + r() * 420;
        b.gx = p.side ? S.MID + depth : S.MID - depth;
        if (w.flags.length) b.gx = S.clamp(p.x + (r() - 0.5) * 260, S.EDGE + 40, S.W - S.EDGE - 40);
        b.gy = S.TOP + 30 + r() * (S.BOTTOM - S.TOP - 60);
        if (!S.free(w, b.gx, b.gy)) { b.gx = p.x; b.gy = p.y; b.goT = 0.1; } // that spot is inside a wall: stand still a moment, then pick another
        const cover = w.walls.filter(o => o.side === p.side && o.left > o.total * 0.4);
        if (cover.length && r() < 0.3) { // duck behind something
          const o = cover[Math.floor(r() * cover.length)];
          b.gx = o.x + (p.side ? 1 : -1) * (o.hw > 30 ? 12 : o.hw + 26); b.gy = o.y;
        }
      }
      go(b.gx, b.gy);
    }

    b.wanted = Math.hypot(out.mx, out.my) > 0.1;
    if (p.ammo <= 0) b.refill = true;
    if (p.ammo >= p.stats.pocket) b.refill = false;
    const raid = loaded || (job && b.job === 'attack' && (p.side ? p.x < S.MID + 60 : p.x > S.MID - 60));
    if (raid && (p.ammo <= 0 || !foe || S.dist(foe, p) > 300)) return out; // run!
    if (b.refill && !raid && b.evadeT <= 0) { out.scoop = true; return out; }

    if (b.wallT > 0) { b.wallT -= dt; out.shovel = b.wallT > 0; return out; }

    b.wait -= dt;
    if (!foe || b.wait > 0) return out;
    if (!b.power) {
      if (!job && r() < k.wall && p.wallCd <= 0) { b.wallT = 0.1; b.wait = 0.4; return out; }
      b.power = S.clamp((S.dist(foe, p) * 1.2 - 400) / 820, 0.12, 1);
      b.err = (r() + r() - 1) * 2 * k.aimErr;
    }
    const flight = S.dist(foe, p) / S.shotFor(p, b.power).speed;
    const tx = foe.x + foe.vx * flight * k.lead, ty = foe.y + foe.vy * flight * k.lead;
    const a = Math.atan2(ty - p.y, tx - p.x) + b.err;
    out.aim = { x: p.x + Math.cos(a) * 500, y: p.y + Math.sin(a) * 500 };
    out.throw = p.charge < b.power;
    if (!out.throw) { b.power = 0; b.atMan = r() < 0.5; b.wait = k.pause * (0.5 + r()); }
    return out;
  }

  const api = { think };
  if (typeof module !== 'undefined') module.exports = api; else root.Bots = api;
})(this);
