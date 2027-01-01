// Packs a match into a small message (under 4 KB) and unpacks it on the other players' screens.
// The host's computer runs the real game; everyone else only sends their controls.
(function (root) {
  const S = typeof module !== 'undefined' ? require('./sim.js') : root.Sim;
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const MATS = ['snow', 'ice', 'wood'], ACTIONS = ['', 'dig', 'scoop'], BOSSES = ['', 'frosty', 'yeti', 'king'];
  const r0 = Math.round, r2 = v => Math.round(v * 100) / 100;
  const num = (v, lo = -9999, hi = 9999) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0); // messages come from other people: never trust them

  function packBricks(list) { // 3 bricks per letter
    let out = '';
    for (let i = 0; i < list.length; i += 3) out += ABC[list[i] + (list[i + 1] || 0) * 4 + (list[i + 2] || 0) * 16];
    return out;
  }
  function unpackBricks(text, n) {
    const out = [];
    for (const ch of String(text)) { const v = Math.max(0, ABC.indexOf(ch)); out.push(v & 3, (v >> 2) & 3, (v >> 4) & 3); }
    while (out.length < n) out.push(0);
    return out.slice(0, n);
  }

  const pack = (w, balls = 24) => ({
    p: w.players.map(p => [p.side, r0(p.x), r0(p.y), r0(p.vx), r0(p.vy), r2(p.face), p.ammo, +p.giant, +p.charging, r2(p.charge), ACTIONS.indexOf(p.action), r2(p.dashT), r2(p.proneT), r2(p.dashCd), r2(p.inv), r2(p.dx), r2(p.dy), +p.down, +p.out, r2(p.reviveT), +(p.kind === 'human'),
      ...(w.rule === 'waves' ? [p.id, p.hearts, p.full, BOSSES.indexOf(p.boss || ''), +p.helmet, p.shield, p.cast ? r2(p.castT) : 0] : [])]),
    b: w.balls.slice(0, balls).map(b => [b.id, r0(b.x), r0(b.y), r0(b.vx), r0(b.vy), r0(b.r), +b.giant, r2(b.t), r2(b.life), b.side]),
    w: w.walls.map(o => [o.id, o.side, r0(o.x), r0(o.y), MATS.indexOf(o.mat), o.tough, o.cols, o.rows, packBricks(o.bricks)]),
    o: w.piles.map(o => [o.id, o.side, r0(o.x), r0(o.y), o.n]),
    k: w.pickups.map(o => [o.side, r0(o.x), r0(o.y)]),
    g: [w.wind, r2(w.windT)],
    ...(w.rule === 'waves' ? { d: w.drops.slice(0, 16).map(d => [r0(d.x), r0(d.y), d.r, r2(d.t), r2(d.full), d.side]), q: w.reserve.length } : {}),
    n: w.mini ? [r2(w.clock), w.points, w.targets.filter(o => !o.hit).map(o => [o.id, o.side, r0(o.x), r0(o.y), r0(o.r), +o.gold, r2(o.t), o.life]), w.snowmen.map(o => o.hp), w.flags.map(f => [r0(f.x), r0(f.y), w.players.findIndex(p => p.id === f.by), +f.home]), +w.late, r2(w.extraT || 0)] : 0,
  });

  // Put a message into the local copy of the world. Positions glide there in glide().
  function unpack(w, m) {
    if (w.rule === 'waves') { // bots come and go, so everybody is known by their number
      const known = new Map(w.players.map(p => [p.id, p]));
      w.players = m.p.slice(0, 32).map(a => {
        const id = num(a[21], 0, 1e9), boss = BOSSES[a[24]] || null, p = known.get(id) || Object.assign(S.makePlayer(w, { side: a[0] ? 1 : 0, boss, hearts: 1 }), { id });
        p.hearts = num(a[22], 0, 999); p.full = num(a[23], 1, 999); p.helmet = !!a[25]; p.shield = num(a[26], 0, 9); p.castT = num(a[27], 0, 9); p.cast = p.castT > 0 ? 'move' : null;
        return p;
      });
      w.drops = (Array.isArray(m.d) ? m.d : []).slice(0, 16).map(a => ({ x: num(a[0]), y: num(a[1]), r: num(a[2], 1, 90), t: num(a[3], 0, 9), full: num(a[4], 0.1, 9), side: a[5] ? 1 : 0 }));
      w.reserve = Array(num(m.q, 0, 200) | 0).fill(null);
    }
    m.p.slice(0, w.players.length).forEach((a, i) => {
      const p = w.players[i], first = p.tx === undefined;
      p.tx = num(a[1]); p.ty = num(a[2]); p.sx = num(a[3]); p.sy = num(a[4]);
      if (first || Math.hypot(p.tx - p.x, p.ty - p.y) > 150) { p.off = null; if (p.past) p.past = []; p.x = p.tx; p.y = p.ty; }
      p.vx = p.sx; p.vy = p.sy; p.face = num(a[5]); p.ammo = num(a[6], 0, 20); p.giant = !!a[7]; p.charging = !!a[8]; p.charge = num(a[9], 0, 1); p.action = ACTIONS[a[10]] || '';
      p.dashT = num(a[11], 0, 1); p.proneT = num(a[12], 0, 1); p.dashCd = num(a[13], 0, 9); p.inv = num(a[14], 0, 9); p.dx = num(a[15], -1, 1); p.dy = num(a[16], -1, 1);
      p.down = !!a[17]; p.out = !!a[18]; p.reviveT = num(a[19], 0, 9); p.kind = a[20] ? 'human' : 'bot';
    });
    const old = new Map(w.balls.map(b => [b.id, b]));
    w.balls = m.b.slice(0, 24).map(a => {
      const was = old.get(a[0]), x = num(a[1]), y = num(a[2]);
      return { id: a[0], x: was ? was.x + (x - was.x) * 0.3 : x, y: was ? was.y + (y - was.y) * 0.3 : y, vx: num(a[3]), vy: num(a[4]), r: num(a[5], 1, 40), giant: !!a[6], t: num(a[7], 0, 9), life: num(a[8], 0.1, 9), side: a[9] ? 1 : 0 };
    });
    if (m.w) w.walls = m.w.slice(0, 40).map(a => {
      const cols = num(a[6], 1, 12) | 0, rows = num(a[7], 1, 16) | 0, bricks = unpackBricks(a[8], cols * rows);
      return { id: a[0], side: a[1] ? 1 : 0, x: num(a[2]), y: num(a[3]), mat: MATS[a[4]] || 'snow', tough: num(a[5], 1, 3), cols, rows, hw: cols * S.BRICK / 2, hh: rows * S.BRICK / 2, bricks };
    });
    w.piles = m.o.slice(0, 20).map(a => ({ id: a[0], side: a[1] ? 1 : 0, x: num(a[2]), y: num(a[3]), n: num(a[4], 1, 10) | 0 }));
    w.pickups = m.k.slice(0, 4).map(a => ({ side: a[0] ? 1 : 0, x: num(a[1]), y: num(a[2]) }));
    if (w.mini && m.n) {
      w.clock = num(m.n[0], 0, 999); w.late = !!m.n[5]; w.extraT = num(m.n[6], 0, 99); w.points = [num(m.n[1][0], 0, 999) | 0, num(m.n[1][1], 0, 999) | 0];
      w.targets = m.n[2].slice(0, 8).map(a => ({ id: a[0], side: a[1] ? 1 : 0, x: num(a[2]), y: num(a[3]), r: num(a[4], 5, 60), gold: !!a[5], t: num(a[6], 0, 99), life: num(a[7], 1, 99) }));
      w.flags.forEach((f, i) => { const a = m.n[4][i]; f.x = num(a[0]); f.y = num(a[1]); f.by = w.players[a[2]]?.id ?? null; f.home = !!a[3]; });
      w.snowmen.forEach((o, i) => { o.hp = num(m.n[3][i], 0, o.full); });
    }
    w.wind = num(m.g[0], -400, 400); w.windT = num(m.g[1], 0, 9);
  }

  // Between messages: keep everything moving smoothly, and move yourself at once instead of waiting for the host.
  function glide(w, dt, mine, input) {
    w.players.forEach((p, i) => {
      if (p.tx === undefined) return;
      for (const k of ['dashT', 'proneT', 'dashCd', 'inv']) p[k] = Math.max(0, p[k] - dt);
      if (p.out) p.gone = (p.gone || 0) + dt; if (p.cast) p.castT = Math.max(0.01, p.castT - dt);
      p.tx += p.sx * dt; p.ty += p.sy * dt;
      let pull = 14;
      if (i === mine && input && S.standing(p) && !p.dashT && !p.proneT) {
        const l = Math.max(1, Math.hypot(input.mx, input.my)), speed = p.stats.speed * (p.action ? 0.4 : p.charging ? 0.75 : 1) * (S.carries(w, p) ? 0.88 : 1);
        p.vx = input.mx / l * speed; p.vy = input.my / l * speed;
        p.x += p.vx * dt; p.y += p.vy * dt; pull = 5; S.pushOut(w, p);
        if (p.off) { // we know how far off we were: take that away gently, and do not drag yourself back to an old place
          pull = 0; const k = Math.min(1, 9 * dt), ax = p.off[0] * k, ay = p.off[1] * k;
          p.x += ax; p.y += ay; p.off[0] -= ax; p.off[1] -= ay; for (const o of p.past) { o.x += ax; o.y += ay; }
        }
      } else if (i === mine) p.off = null;
      p.x += (p.tx - p.x) * Math.min(1, pull * dt); p.y += (p.ty - p.y) * Math.min(1, pull * dt);
      p.x = S.clamp(p.x, S.minX(p.side, w), S.maxX(p.side, w)); p.y = S.clamp(p.y, S.TOP, S.BOTTOM);
    });
    for (const d of w.drops) d.t = Math.max(0, d.t - dt);
    for (const b of w.balls) { b.x += b.vx * dt; b.y += b.vy * dt; b.t = Math.min(b.life, b.t + dt); }
  }

  // The host's answer is always a little old. So compare it with where you were at that moment, not with where you are now.
  function remember(p, now) { (p.past ||= []).push({ t: now, x: p.x, y: p.y }); while (p.past.length > 90) p.past.shift(); }
  function settle(p, when) {
    if (!p?.past?.length || !Number.isFinite(when)) return;
    let then = null; for (const o of p.past) if (o.t <= when) then = o; else break;
    if (!then) return;
    const x = p.tx - then.x, y = p.ty - then.y;
    if (Math.hypot(x, y) > 110) { p.x += x; p.y += y; p.past = []; p.off = null; } else p.off = [x, y];
  }

  // What a friend's keyboard and mouse are doing. `d` counts dives so a quick tap is never missed.
  const packInput = (i, dives, now = 0) => [r2(i.mx), r2(i.my), i.aim ? r0(i.aim.x) : null, i.aim ? r0(i.aim.y) : null, +i.throw, +i.scoop, +i.shovel, dives, r0(now)];
  function unpackInput(a, memory) {
    if (!Array.isArray(a)) return S.IDLE;
    const dives = num(a[7], 0, 1e9), dash = memory.dives !== undefined && dives !== memory.dives;
    memory.dives = dives;
    return { mx: num(a[0], -1, 1), my: num(a[1], -1, 1), aim: a[2] === null ? null : { x: num(a[2]), y: num(a[3]) }, throw: !!a[4], scoop: !!a[5], shovel: !!a[6], dash, cast: null };
  }

  const api = { pack, unpack, glide, remember, settle, packInput, unpackInput };
  if (typeof module !== 'undefined') module.exports = api; else root.Net = api;
})(this);
