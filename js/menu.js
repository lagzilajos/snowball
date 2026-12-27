// The main menu: a tree that opens to the next choice, with drawn branches.
(function (root) {
  const TREE = [
    { id: 'single', name: 'Single', figs: '0', kids: [
      { mode: 'waves', name: '1 vs bots', text: 'Waves, bosses, cards', figs: '0-111' },
      { mode: 'pair', name: '2 vs bots', text: 'A bot buddy helps you', figs: '02-111' },
      { name: 'Mini games', text: '4 quick games', kids: [{ mode: 'flag-solo', name: 'Capture the flag', text: '2v2, first to 3 flags' }, { mode: 'aim-solo', name: 'Target shoot', text: 'Beat your best score' }, { mode: 'snowman-solo', name: 'Snowman smash', text: 'Break theirs, guard yours' }, { mode: 'rush-solo', name: 'Snow rush', text: 'Most hits in 60 seconds' }] }] },
    { id: 'multi', name: 'Multi', figs: '0-1', kids: [
      { id: 'local', name: 'Local', text: '2 players, one keyboard', kids: [
        { mode: 'duel', name: '1v1', text: 'One hit wins the round', figs: '0-1' },
        { name: 'Team battle', text: '2v2, 3v3 or 4v4', kids: [{ mode: 'team-2', name: '2v2', text: 'With 2 bots', figs: '00-11' }, { mode: 'team-3', name: '3v3', text: 'With 4 bots', figs: '000-111' }, { mode: 'team-4', name: '4v4', text: 'With 6 bots', figs: '0000-1111' }] },
        { mode: 'duo', name: 'Waves together', text: 'You two against the bots', figs: '00-111' },
        { name: 'Mini games', text: '4 quick games', kids: [{ mode: 'flag-duel', name: 'Capture the flag', text: '2v2, first to 3 flags' }, { mode: 'aim-duel', name: 'Target shoot', text: 'Who aims better?' }, { mode: 'snowman-duel', name: 'Snowman smash', text: 'Break theirs, guard yours' }, { mode: 'rush-duel', name: 'Snow rush', text: 'Most hits in 60 seconds' }] }] },
      { id: 'online', name: 'Online', text: 'Play with a code', kids: [
        { host: 1, name: '1v1', text: 'You against a friend', figs: '0-1' },
        { name: 'Team battle', text: '2v2, 3v3 or 4v4', kids: [{ host: 2, name: '2v2', text: 'Up to 4 players', figs: '00-11' }, { host: 3, name: '3v3', text: 'Up to 6 players', figs: '000-111' }, { host: 4, name: '4v4', text: 'Up to 8 players', figs: '0000-1111' }] },
        { host: 2, waves: true, name: 'Waves together', text: '2 to 4 friends', figs: '00-111' },
        { name: 'Mini games', text: '4 quick games', kids: [{ host: 2, mini: 'flag', name: 'Capture the flag', text: '2v2, first to 3 flags' }, { host: 1, mini: 'aim', name: 'Target shoot', text: 'Who aims better?' }, { host: 1, mini: 'snowman', name: 'Snowman smash', text: 'Break theirs, guard yours' }, { host: 1, mini: 'rush', name: 'Snow rush', text: 'Most hits in 60 seconds' }] },
        { join: true, name: 'Join a friend', text: 'Type their code' }] }] },
  ];
  const $ = id => document.getElementById(id), flat = [];
  (function walk(list) { for (const n of list) { n.key = flat.push(n) - 1; if (n.kids) walk(n.kids); } })(TREE);
  let drawn = '', path = [], notes = {}, onPick = () => {};

  const figs = s => (s ? `<span class="figs${s.length > 6 ? ' many' : ''}">${[...s].map(f => (f === '-' ? root.Art.ball() : root.View.figure(+f, f === '1' ? 'flip' : ''))).join('')}</span>` : '');
  const locked = n => n.id === 'local' && !root.Touch.hasKeyboard();
  function node(n) {
    if (locked(n)) return `<button class="node locked" disabled><span class="say"><b>${n.name}</b><small>Needs a keyboard</small></span></button>`;
    const isOpen = path.includes(n), note = notes[n.mode];
    return `<button class="node${n.kids ? '' : ' leaf'}" data-node="${n.key}"${n.kids ? ` aria-expanded="${isOpen}"` : ''}>${figs(n.figs)}<span class="say"><b>${n.name}</b>${n.text ? `<small>${n.text}</small>` : ''}${note ? `<small class="best">${note}</small>` : ''}</span>${n.kids ? `<i class="knob" aria-hidden="true">${isOpen ? '-' : '+'}</i>` : ''}</button>`;
  }
  function render(focus) {
    const cols = [TREE, ...path.map(n => n.kids)];
    $('tree').className = path.length ? (path.length > 1 ? 'deep' : '') : 'start';
    $('treeCols').innerHTML = cols.map((list, i) => `<div class="col${i === cols.length - 1 && i ? ' new' : ''}">${list.map(node).join('')}</div>`).join('');
    if (focus !== undefined && !root.Touch.active()) document.querySelector(`[data-node="${focus}"]`)?.focus({ preventScroll: true });
    lines();
  }
  function lines() {
    const tree = $('tree'), box = tree.getBoundingClientRect(); if (!box.width) return;
    const cols = [...document.querySelectorAll('.col')], down = getComputedStyle(tree).flexDirection === 'column';
    const at = (el, end) => { let x = 0, y = 0, e = el; while (e && e !== tree) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return down ? [x + el.offsetWidth / 2, y + (end ? el.offsetHeight : 0)] : [x + (end ? el.offsetWidth : 0), y + el.offsetHeight / 2]; };
    let d = '';
    cols.forEach((col, i) => {
      if (!i) return;
      const [x1, y1] = at(document.querySelector(`[data-node="${path[i - 1].key}"]`), true);
      for (const kid of col.children) {
        const [x2, y2] = at(kid, false), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        d += down ? `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}` : `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      }
    });
    if (d !== drawn) { drawn = d; $('lines').innerHTML = `<path class="under" d="${d}"/><path d="${d}"/>`; }
  }
  function click(key) {
    const n = flat[key]; if (!n) return;
    if (!n.kids) return onPick(n);
    const depth = [TREE, ...path.map(p => p.kids)].findIndex(list => list.includes(n));
    path = path.includes(n) ? path.slice(0, depth) : [...path.slice(0, depth), n];
    render(key);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-node]'); if (b) click(+b.dataset.node);
  });
  new ResizeObserver(lines).observe($('tree'));
  document.fonts?.ready.then(lines);
  root.Menu = { lines, refresh: () => render(), init(pick) { onPick = pick; render(); }, note(n) { notes = n; render(); }, back() { if (!path.length) return; const was = path.pop(); render(was.key); } };
})(window);
