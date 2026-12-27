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

  // ---------- menus and cards ----------
  // Phones drop a tap when the finger slides a little, so we decide ourselves: down on a button and up on (or just beside) it is a press.
  const NEAR = 12, SLIDE = 26;
  let tap = null;
  const gap = (b, t) => { const r = b.getBoundingClientRect(); return Math.hypot(Math.max(r.left - t.clientX, 0, t.clientX - r.right), Math.max(r.top - t.clientY, 0, t.clientY - r.bottom)); };
  const dropTap = () => { tap?.b.classList.remove('pressed'); tap = null; };
  function buttonAt(t, target) {
    if (pad.contains(target) || target.closest?.('input')) return null;
    const hit = target.closest?.('button'); if (hit) return hit.disabled ? null : hit;
    const near = [...document.querySelectorAll('.screen:not([hidden]) button, nav button')].filter(b => !b.disabled && b.offsetWidth).map(b => [gap(b, t), b]).sort((a, b) => a[0] - b[0])[0];
    return near && near[0] <= NEAR ? near[1] : null;
  }
  document.addEventListener('touchstart', e => {
    const t = e.changedTouches[0], b = buttonAt(t, e.target);
    if (!b) return;
    dropTap(); tap = { b, id: t.identifier, y: t.clientY, scrolls: !!b.closest('.toolong') }; b.classList.add('pressed');
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    const t = tap && [...e.changedTouches].find(o => o.identifier === tap.id);
    if (t && tap.scrolls && Math.abs(t.clientY - tap.y) > 10) dropTap(); // scrolling a tiny window, not pressing
  }, { passive: true });
  document.addEventListener('touchend', e => {
    const t = tap && [...e.changedTouches].find(o => o.identifier === tap.id); if (!t) return;
    const b = tap.b; dropTap();
    if (e.cancelable) e.preventDefault(); // no second click from the browser
    if (b.isConnected && b.offsetWidth && gap(b, t) <= SLIDE) b.click();
  }, { passive: false });
  document.addEventListener('touchcancel', dropTap);

  // Fast tapping must never bring up the phone's own Select, Copy and Paste bubble. Only the box for the code keeps it.
  const typing = el => !!el?.closest?.('input, textarea, a');
  for (const t of ['touchstart', 'touchend']) document.addEventListener(t, e => {
    if (typing(e.target)) return;
    if (t === 'touchstart' && !e.target.closest?.('button') && typing(document.activeElement)) document.activeElement.blur(); // a tap beside the box still closes the keyboard
    if (e.cancelable && !(t === 'touchstart' && e.target.closest?.('.toolong'))) e.preventDefault(); // a tiny window must still scroll
  }, { passive: false });
  document.addEventListener('selectstart', e => { const el = e.target.nodeType === 3 ? e.target.parentElement : e.target; if (on && !typing(el)) e.preventDefault(); });
  document.addEventListener('contextmenu', e => { if (on && !typing(e.target)) e.preventDefault(); });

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
