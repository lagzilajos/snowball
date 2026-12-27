// Finds friends: a 4-letter code is a room, and everyone in it sees what the others last said.
// On the shared Claude page it uses that page's rooms, anywhere else direct.js.
(function (root) {
  const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
  let ready = null, room = null, stop = [], ticket = 0;
  const open = () => (ready ||= Promise.resolve(root.claude?.use ? root.claude.use('room') : root.Direct).catch(() => null));
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const clean = text => String(text).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

  // onChange(peers) runs whenever someone joins, leaves or says something; onLost() when the connection is gone.
  async function enter(code, onChange, onLost, host = false) {
    leave();
    const mine = ticket, lobby = await open();
    if (!lobby) throw new Error('offline');
    const joined = await lobby.join('game-' + code.toLowerCase(), host);
    if (mine !== ticket) { joined.leave(); throw new Error('cancelled'); }
    room = joined;
    stop = [room.onPeers(c => onChange(c.peers), onLost)];
    return room;
  }
  function leave() { ticket++; stop.forEach(f => f()); stop = []; if (room) room.leave().catch(() => {}); room = null; }
  const tell = patch => { room?.presence(patch).catch(() => {}); };
  const quick = () => !!room?.fast, hurry = patch => (quick() ? room.fast(patch) : tell(patch)); // for what is outdated a moment later
  // On our own site a link can carry the code: ...#BCDF
  const link = code => (root.claude || !/^http/.test(location.protocol) ? '' : location.origin + location.pathname + '#' + code);
  const linked = () => { const code = root.claude ? '' : clean(location.hash); return code.length === 4 && /^#[a-z]{4}$/i.test(location.hash) ? code : ''; };
  root.Online = { open, link, linked, newCode, clean, enter, leave, tell, quick, hurry, said: () => room?.peers().find(p => p.sameTab)?.presence || {}, peers: () => (room ? room.peers() : []) };
})(window);
