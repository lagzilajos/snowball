// Phone and tablet controls: a stick for your left thumb that never covers the field, and four buttons on the right.
(function (root) {
  const $ = id => document.getElementById(id), REACH = 32, AIM_FROM = 18, SHORTEST = 100;
  const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, held = {}, timers = {};
  let aim = null, aimTimer = 0, on = matchMedia('(pointer: coarse)').matches, keys = false;
  const pad = $('pad'), zone = $('stickZone'), base = $('stick'), nub = $('nub'), sync = () => document.body.classList.toggle('touch', on);

  function reset() {
    Object.assign(stick, { x: 0, y: 0, id: null }); aim = null; clearTimeout(aimTimer);
    for (const k in held) { held[k] = false; clearTimeout(timers[k]); }
    base.classList.remove('live'); base.style.transform = nub.style.transform = '';
    for (const b of pad.querySelectorAll('[data-pad]')) { b.classList.remove('down'); b.style.removeProperty('--aim'); b.classList.remove('aiming'); }
  }

  // ---------- stick ----------
  zone.addEventListener('pointerdown', e => {
    if (stick.id !== null) return;
    e.preventDefault(); zone.setPointerCapture(e.pointerId);
    base.style.transform = ''; const r = base.getBoundingClientRect();
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY });
    // The stick comes to your thumb, but stops at the edge of the field so it can't hide anyone.
    const field = $('field').getBoundingClientRect(), beside = field.left >= r.width; let x = e.clientX, y = e.clientY;
    if (beside) x = Math.min(x, field.left - r.width / 2 - 6); else y = Math.max(y, field.bottom + r.height / 2 + 10);
    x = Math.max(x, r.width / 2 + 4); y = Math.min(y, innerHeight - r.height / 2 - 6);
    base.classList.add('live'); base.style.transform = `translate(${x - r.left - r.width / 2}px, ${y - r.top - r.height / 2}px)`;
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy) || 1, far = Math.min(d, REACH);
    const push = d < 8 ? 0 : Math.min(1, d / 32);
    stick.x = dx / d * push; stick.y = dy / d * push;
    nub.style.transform = `translate(${dx / d * far}px, ${dy / d * far}px)`;
  });
  const letGo = e => { if (e.pointerId !== stick.id) return; Object.assign(stick, { x: 0, y: 0, id: null }); base.classList.remove('live'); base.style.transform = nub.style.transform = ''; };
  for (const t of ['pointerup', 'pointercancel']) zone.addEventListener(t, letGo);

  // ---------- buttons ----------
  for (const b of pad.querySelectorAll('[data-pad]')) {
    const k = b.dataset.pad; let id = null, x = 0, y = 0, since = 0;
    b.addEventListener('pointerdown', e => {
      if (id !== null && held[k]) return;
      e.preventDefault(); b.setPointerCapture(e.pointerId); clearTimeout(timers[k]);
      id = e.pointerId; x = e.clientX; y = e.clientY; since = performance.now(); held[k] = true; b.classList.add('down');
      if (k === 'throw') { clearTimeout(aimTimer); aim = null; }
    });
    b.addEventListener('pointermove', e => {
      if (k !== 'throw' || e.pointerId !== id || !held[k]) return;
      const dx = e.clientX - x, dy = e.clientY - y, d = Math.hypot(dx, dy);
      if (d < AIM_FROM) { aim = null; b.classList.remove('aiming'); return; }
      aim = { x: dx / d, y: dy / d }; b.classList.add('aiming'); b.style.setProperty('--aim', Math.atan2(dy, dx) + 'rad');
    });
    const up = e => {
      if (e.pointerId !== id) return;
      id = null; b.classList.remove('down', 'aiming');
      // A very quick tap still has to last long enough for the game to see it.
      timers[k] = setTimeout(() => { held[k] = false; if (k === 'throw') aimTimer = setTimeout(() => { aim = null; }, 250); }, Math.max(0, SHORTEST - (performance.now() - since)));
    };
    for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, up);
  }
  pad.addEventListener('contextmenu', e => e.preventDefault());

  // Use whatever the player touched last: the screen, or a mouse and keyboard.
  addEventListener('pointerdown', e => { const now = e.pointerType === 'touch'; if (now !== on) { on = now; sync(); } }, true);
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !/^(Key|Arrow|Space)/.test(e.code)) return; if (!keys) { keys = true; root.Menu?.refresh(); } if (on) { on = false; reset(); sync(); } }, true);
  sync();

  root.Touch = {
    reset, active: () => on,
    hasKeyboard: () => keys || matchMedia('(any-pointer: fine)').matches,
    // Without a drag, aim stays empty and the throw goes to the nearest opponent by itself.
    aimFrom: (p, far = 500) => (aim && p ? { x: p.x + aim.x * far, y: p.y + aim.y * far } : null),
    read: p => ({ mx: stick.x, my: stick.y, aim: root.Touch.aimFrom(p), throw: !!held.throw, scoop: !!held.scoop, shovel: !!held.shovel, dash: !!held.dash }),
  };
})(window);
