// Computer players. They look at the world and answer with the same inputs a person sends.
(function (root) {
  const S = typeof module !== 'undefined' ? require('./sim.js') : root.Sim;

  function think(w, p, dt) {
    const k = p.skill, r = w.rng;
    const b = p.brain || (p.brain = { wait: 0.6 + r() * k.pause, gx: p.x, gy: p.y, goT: 0, seen: 0, evadeT: 0, ex: 0, ey: 0, power: 0, err: 0, refill: false, wallT: 0 });
    const out = { mx: 0, my: 0, aim: null, throw: false, scoop: false, shovel: false, dash: false };
    if (!S.standing(p)) return out;
    const foe = S.nearestFoe(w, p);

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
    if (b.evadeT > 0) { b.evadeT -= dt; out.mx = b.ex; out.my = b.ey; }

    const go = (x, y) => {
      if (b.evadeT > 0) return;
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d > 10) { out.mx = dx / d; out.my = dy / d; }
    };

    const hurt = w.players.find(q => q !== p && q.side === p.side && q.down);
    const prize = w.pickups.find(o => o.side === p.side);
    if (hurt) go(hurt.x, hurt.y + 30);
    else if (prize && !p.giant && k.dodge > 0.2) go(prize.x, prize.y);
    else {
      b.goT -= dt;
      if (b.goT <= 0) {
        b.goT = 0.7 + r() * 1.4;
        const depth = 90 + r() * 420;
        b.gx = p.side ? S.MID + depth : S.MID - depth;
        b.gy = S.TOP + 30 + r() * (S.BOTTOM - S.TOP - 60);
      }
      go(b.gx, b.gy);
    }

    if (p.ammo <= 0) b.refill = true;
    if (p.ammo >= p.stats.pocket) b.refill = false;
    if (b.refill && b.evadeT <= 0) { out.scoop = true; return out; }

    if (b.wallT > 0) { b.wallT -= dt; out.shovel = b.wallT > 0; return out; }

    b.wait -= dt;
    if (!foe || b.wait > 0) return out;
    if (!b.power) {
      if (r() < k.wall && p.wallCd <= 0) { b.wallT = 0.1; b.wait = 0.4; return out; }
      b.power = S.clamp((S.dist(foe, p) * 1.2 - 400) / 820, 0.12, 1);
      b.err = (r() + r() - 1) * 2 * k.aimErr;
    }
    const flight = S.dist(foe, p) / S.shotFor(p, b.power).speed;
    const tx = foe.x + foe.vx * flight * k.lead, ty = foe.y + foe.vy * flight * k.lead;
    const a = Math.atan2(ty - p.y, tx - p.x) + b.err;
    out.aim = { x: p.x + Math.cos(a) * 500, y: p.y + Math.sin(a) * 500 };
    out.throw = p.charge < b.power;
    if (!out.throw) { b.power = 0; b.wait = k.pause * (0.5 + r()); }
    return out;
  }

  const api = { think };
  if (typeof module !== 'undefined') module.exports = api; else root.Bots = api;
})(this);
