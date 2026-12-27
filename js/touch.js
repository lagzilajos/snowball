// Phone and tablet controls: a stick that appears under your left thumb, and four buttons on the right.
(function (root) {
  const $ = id => document.getElementById(id), REACH = 32, DRAG = 48, AIM_FROM = 18, SHORTEST = 100;
  const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0, cx: 0, cy: 0 }, lift = [], held = {}, timers = {};
  let aim = null, aimTimer = 0, on = matchMedia('(pointer: coarse)').matches, keys = false;
  const pad = $('pad'), zone = $('stickZone'), base = $('stick'), nub = $('nub'), sync = () => document.body.classList.toggle('touch', on);

  function reset() {
    Object.assign(stick, { x: 0, y: 0, id: null }); aim = null; clearTimeout(aimTimer);
    for (const k in held) { held[k] = false; clearTimeout(timers[k]); }
    base.classList.remove('live', 'over'); base.style.transform = nub.style.transform = '';
    for (const b of pad.querySelectorAll('[data-pad]')) { b.classList.remove('down'); b.style.removeProperty('--aim'); b.classList.remove('aiming'); }
  }

  // ---------- stick ----------
  // It appears right under your thumb, wherever that is on the left half. The newest finger always wins, so it can never get stuck on an old one.
  function grab(e) {
    try { zone.setPointerCapture(e.pointerId); } catch { /* that finger is already gone */ }
    base.style.transform = nub.style.transform = ''; const r = base.getBoundingClientRect(), field = $('field').getBoundingClientRect(), x = e.clientX, y = e.clientY;
    Object.assign(stick, { x: 0, y: 0, id: e.pointerId, ox: x, oy: y, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    base.classList.add('live'); base.classList.toggle('over', x + r.width / 2 > field.left && y - r.height / 2 < field.bottom); // see-through on top of the field
    place();
  }
  const place = () => { base.style.transform = `translate(${stick.ox - stick.cx}px, ${stick.oy - stick.cy}px)`; };
  zone.addEventListener('pointerdown', e => { e.preventDefault(); grab(e); });
  zone.addEventListener('pointermove', e => {
    if (stick.id === null && e.pointerType === 'touch') grab(e); // still holding on after a pause or the cards
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy) || 1;
    if (d > DRAG) { stick.ox += dx * (1 - DRAG / d); stick.oy += dy * (1 - DRAG / d); place(); } // a far thumb pulls the stick along, so turning back works at once
    const push = d < 8 ? 0 : Math.min(1, d / 32), far = Math.min(d, REACH); dx /= d; dy /= d;
    stick.x = dx * push; stick.y = dy * push;
    nub.style.transform = `translate(${dx * far}px, ${dy * far}px)`;
  });
  const freeStick = () => { Object.assign(stick, { x: 0, y: 0, id: null }); base.classList.remove('live', 'over'); base.style.transform = nub.style.transform = ''; };
  for (const t of ['pointerup', 'pointercancel']) zone.addEventListener(t, e => { if (e.pointerId === stick.id) freeStick(); });

  // ---------- buttons ----------
  for (const b of pad.querySelectorAll('[data-pad]')) {
    const k = b.dataset.pad; let id = null, x = 0, y = 0, since = 0;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* that finger is already gone */ } clearTimeout(timers[k]);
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
    lift.push([b, () => { if (id !== null) up({ pointerId: id }); }]);
  }
  // Phones sometimes forget to say that a finger was lifted. Every touch lists the fingers that are really down, so let go of what nobody holds.
  lift.push([zone, () => { if (stick.id !== null) freeStick(); }]);
  for (const t of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(t, e => { for (const [el, free] of lift) if (![...e.touches].some(o => el.contains(o.target))) free(); }, { capture: true, passive: true });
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
