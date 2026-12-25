// The main menu: a tree that opens to the next choice, with drawn branches.
(function (root) {
  const TREE = [
    { id: 'single', name: 'Single player', figs: '0', kids: [
      { mode: 'waves', name: '1 vs bots', text: 'Waves, bosses, cards', figs: '0-111' },
      { mode: 'pair', name: '2 vs bots', text: 'A bot buddy helps you', figs: '00-111' }] },
    { id: 'multi', name: 'Multiplayer', figs: '0-1', kids: [
      { id: 'local', name: 'Local', text: '2 players, one keyboard', kids: [
        { mode: 'duel', name: '1v1', text: 'One hit wins the round', figs: '0-1' },
        { mode: 'buddies', name: '2v2 rivals', text: 'You each get a bot', figs: '00-11' },
        { mode: 'coop', name: '2v2 together', text: 'Team up against 2 bots', figs: '00-11' }] },
      { id: 'online', name: 'Online', text: 'Everyone on their own screen', kids: [
        { host: 1, name: '1v1', text: 'You against a friend', figs: '0-1' },
        { host: 2, name: '2v2', text: 'Up to 4 players', figs: '00-11' },
        { join: true, name: 'Join a friend', text: 'Type their code' }] }] },
  ];
  const $ = id => document.getElementById(id), flat = [];
  (function walk(list) { for (const n of list) { n.key = flat.push(n) - 1; if (n.kids) walk(n.kids); } })(TREE);
  let path = [], notes = {}, onPick = () => {};

  const figs = s => (s ? `<span class="figs">${[...s].map(f => (f === '-' ? root.Art.ball() : root.View.figure(+f, f === '1' ? 'flip' : ''))).join('')}</span>` : '');
  const locked = n => n.id === 'local' && !root.Touch.hasKeyboard();
  function node(n) {
    if (locked(n)) return `<button class="node locked" disabled><span class="say"><b>${n.name}</b><small>Needs a keyboard</small></span></button>`;
    const isOpen = path.includes(n), note = notes[n.mode];
    return `<button class="node${n.kids ? '' : ' leaf'}" data-node="${n.key}"${n.kids ? ` aria-expanded="${isOpen}"` : ''}>${figs(n.figs)}<span class="say"><b>${n.name}</b>${n.text ? `<small>${n.text}</small>` : ''}${note ? `<small class="best">${note}</small>` : ''}</span>${n.kids ? `<i class="knob" aria-hidden="true">${isOpen ? '-' : '+'}</i>` : ''}</button>`;
  }
  function render(focus) {
    const cols = [TREE, ...path.map(n => n.kids)];
    $('treeCols').innerHTML = cols.map((list, i) => `<div class="col${i === cols.length - 1 && i ? ' new' : ''}">${list.map(node).join('')}</div>`).join('');
    if (focus !== undefined) document.querySelector(`[data-node="${focus}"]`)?.focus({ preventScroll: true });
    if (path.length) $('treeCols').lastElementChild.scrollIntoView({ block: 'nearest' });
    lines();
  }
  function lines() {
    const tree = $('tree'), box = tree.getBoundingClientRect(); if (!box.width) return;
    const cols = [...document.querySelectorAll('.col')], down = getComputedStyle(tree).flexDirection === 'column';
    const at = (el, end) => { let x = 0, y = 0, e = el; while (e && e !== tree) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return down ? [x + el.offsetWidth / 2, y + (end ? el.offsetHeight : 0)] : [x + (end ? el.offsetWidth : 0), y + el.offsetHeight / 2]; };
    let d = '';
    cols.forEach((col, i) => {
      const from = i ? document.querySelector(`[data-node="${path[i - 1].key}"]`) : $('hub'), [x1, y1] = at(from, true);
      for (const kid of col.children) {
        const [x2, y2] = at(kid, false), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        d += down ? `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}` : `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      }
    });
    $('lines').innerHTML = `<path class="under" d="${d}"/><path d="${d}"/>`;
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
    if (e.target.closest('#hub')) { path = []; render(); }
  });
  new ResizeObserver(lines).observe($('tree'));
  document.fonts?.ready.then(lines);
  root.Menu = { refresh: () => render(), init(pick) { onPick = pick; render(); }, note(n) { notes = n; render(); }, back() { if (!path.length) return; const was = path.pop(); render(was.key); } };
})(window);
