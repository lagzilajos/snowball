// Finds friends: a 4-letter code is a room, and everyone in it sees what the others last said.
// Works on the shared Claude page. Without that, open() answers null and the menu says so.
(function (root) {
  const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
  let ready = null, room = null, stop = [], ticket = 0;
  const open = () => (ready ||= Promise.resolve(root.claude?.use ? root.claude.use('room') : null).catch(() => null));
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const clean = text => String(text).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

  // onChange(peers) runs whenever someone joins, leaves or says something; onLost() when the connection is gone.
  async function enter(code, onChange, onLost) {
    leave();
    const mine = ticket, lobby = await open();
    if (!lobby) throw new Error('offline');
    const joined = await lobby.join('game-' + code.toLowerCase());
    if (mine !== ticket) { joined.leave(); throw new Error('cancelled'); }
    room = joined;
    stop = [room.onPeers(c => onChange(c.peers), onLost)];
    return room;
  }
  function leave() { ticket++; stop.forEach(f => f()); stop = []; if (room) room.leave().catch(() => {}); room = null; }
  const tell = patch => { room?.presence(patch).catch(() => {}); };
  root.Online = { open, newCode, clean, enter, leave, tell, peers: () => (room ? room.peers() : []) };
})(window);
