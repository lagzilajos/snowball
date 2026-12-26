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

  // Capture the flag: where to go now. Every few seconds the bots of a team decide again who attacks and who guards.
  function flagJob(w, p, b, dt) {
    const own = w.flags[p.side], other = w.flags[1 - p.side], base = S.baseOf(p.side), mates = w.players.filter(q => q.side === p.side && q !== p);
    b.jobT = (b.jobT || 0) - dt;
    if (b.jobT <= 0) { b.jobT = 6 + w.rng() * 5; const bots = mates.filter(q => q.kind === 'bot' && q.brain?.job); b.job = bots.length ? (bots[0].brain.job === 'attack' ? 'guard' : 'attack') : w.rng() < 0.6 ? 'attack' : 'guard'; b.flank = w.rng() < 0.5 ? 165 : 640; }
    const closest = f => !mates.some(q => S.standing(q) && S.dist(q, f) < S.dist(p, f));
    if (own.by === p.id) return base;
    if (other.by === p.id) return own.home ? base : own.by === null ? own : { x: base.x + (p.side ? -70 : 70), y: base.y };
    if (own.by === null && !own.home && closest(own)) return own;
    if (own.by !== null && b.job === 'guard') return S.dist(own, p) > 170 ? own : null; // chase the thief
    if (b.job === 'attack' && other.by === null) return Math.abs(other.x - p.x) > 330 ? { x: other.x + (p.side ? 300 : -300), y: b.flank } : other; // sneak in from the side
    const at = b.job === 'attack' ? other : base; // escort, or stand guard
    if (S.dist(at, p) > 230) return at;
    return null;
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
