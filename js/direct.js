// Online play on our own site: browsers talk straight to each other, no server of ours.
// A free public service (PeerJS) only introduces them. Offers the same "room" as the claude.ai page:
// everyone has a small notice board (presence) that the others in the room can read.
(function (root) {
  const PREFIX = 'snow-attack-3-', SERVER = {}, LOST = 9000, GIVE_UP = 15000, BIGGEST = 12000;
  const KEYS = { host: ['role', 'size', 'mini', 'waves', 'slots', 's', 'w', 'set', 'lv', 'offer'], guest: ['role', 'i', 'pick'] }; // all that the other side may write
  // Phones on mobile data often cannot reach each other directly. Then a relay (TURN server) has to pass the messages on.
  // PeerJS had a free one but closed it, so this is our own free one from expressturn.com. Browsers need its name and
  // password, so they cannot be secret here. They only open the relay, not the account.
  const RELAYS = [{ urls: ['turn:free.expressturn.com:3478?transport=udp', 'turn:free.expressturn.com:3478?transport=tcp'], username: '000000002113806724', credential: 'r4WRfWsr96YURPf26O85wGzQ2Kw=' }];
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...RELAYS] };
  let library = null;
  const load = () => (library ||= new Promise((done, fail) => {
    if (root.Peer) return done();
    const tag = document.createElement('script');
    tag.src = 'js/vendor/peerjs.min.js'; tag.onload = done;
    tag.onerror = () => { library = null; tag.remove(); fail(new Error('other')); };
    document.head.append(tag);
  }));

  async function join(name, host) {
    await load();
    const id = host ? PREFIX + name : PREFIX + 'guest-' + Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
    const peer = new root.Peer(id, { debug: 0, config: ICE, ...SERVER }), links = new Map(), hears = new Set();
    let mine = {}, open = false, met = false, count = 0, gone = false, timer = 0, retry = 0;
    const list = () => [{ peer: id, sameTab: true, presence: mine }, ...[...links.values()].filter(l => l.seen).map(l => ({ peer: l.id, sameTab: false, presence: l.presence }))];
    const fire = () => { if (!gone) for (const h of [...hears]) h.change({ peers: list() }); };
    const say = (link, data) => { try { if (link.conn.open) link.conn.send(data); } catch { /* it is closing */ } };
    function drop(link) { if (links.get(link.id) !== link) return; links.delete(link.id); try { link.conn.close(); } catch { /* already closed */ } fire(); }
    function add(conn) {
      const link = { id: conn.peer, conn, fast: null, last: 0, presence: {}, seen: false, heard: performance.now() }, may = KEYS[host ? 'guest' : 'host'];
      const hear = said => {
        if (!said || typeof said !== 'object') return;
        const next = { ...link.presence };
        for (const k of may) if (Object.hasOwn(said, k)) next[k] = said[k];
        link.presence = next; link.seen = true; fire();
      };
      links.set(link.id, link);
      conn.on('open', () => {
        link.heard = performance.now(); say(link, { p: mine });
        // A second line for what changes all the time. It never waits for a lost message: the next one is newer anyway.
        try {
          link.fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 });
          link.fast.onmessage = e => {
            let m; try { m = JSON.parse(e.data); } catch { return; }
            link.heard = performance.now();
            if (!m || !Number.isFinite(m.n) || m.n <= link.last) return; // older than what we have
            link.last = m.n; hear(m.p);
          };
        } catch { link.fast = null; }
      });
      conn.on('data', m => {
        link.heard = performance.now();
        if (!m || typeof m !== 'object') return;
        if (m.bye) return drop(link);
        hear(m.p);
      });
      conn.on('close', () => drop(link)); conn.on('error', () => drop(link));
      return link;
    }
    function leave() {
      if (gone) return; gone = true; clearInterval(timer); clearTimeout(retry); removeEventListener('pagehide', leave);
      for (const link of links.values()) say(link, { bye: 1 });
      setTimeout(() => peer.destroy(), 150); // let the goodbye get out first
    }
    addEventListener('pagehide', leave);
    timer = setInterval(() => { for (const link of [...links.values()]) { if (performance.now() - link.heard > (link.conn.open ? LOST : GIVE_UP)) drop(link); else say(link, { ping: 1 }); } }, 1000);

    try {
      await new Promise((done, fail) => {
        const slow = setTimeout(() => fail(new Error(met ? 'blocked' : 'other')), GIVE_UP);
        const stop = why => { clearTimeout(slow); fail(new Error(why)); };
        peer.on('error', e => {
          if (!open) stop(e.type === 'unavailable-id' ? 'taken' : e.type === 'peer-unavailable' ? 'nobody' : met ? 'blocked' : 'other');
        });
        // Matches go on without the service; it is only needed again when somebody new wants in.
        peer.on('disconnected', () => { if (open && !gone && host) { clearTimeout(retry); retry = setTimeout(() => { if (!gone && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000); } });
        const ready = () => { if (open) return; clearTimeout(slow); open = true; done(); };
        peer.on('open', () => {
          if (host) return ready();
          met = true; // the service works; from here on only the way to the host can fail
          const link = add(peer.connect(PREFIX + name, { reliable: true, serialization: 'json' }));
          link.conn.on('open', ready); link.conn.on('close', () => stop('blocked'));
        });
        peer.on('connection', conn => { if (!host || links.size >= 8) return conn.on('open', () => conn.close()); add(conn); });
      });
    } catch (e) { leave(); throw e; }
    return {
      async presence(patch) {
        mine = { ...mine, ...patch };
        for (const link of links.values()) say(link, { p: patch });
      },
      fast(patch) {
        mine = { ...mine, ...patch }; count++;
        const text = JSON.stringify({ n: count, p: patch });
        for (const link of links.values()) {
          const line = link.fast?.readyState === 'open' ? link.fast : null;
          // A slow line gets fewer pictures of the match, not a growing queue of old ones.
          if (((line || link.conn.dataChannel)?.bufferedAmount || 0) > BIGGEST) continue;
          if (line) try { line.send(text); } catch { /* it is closing */ } else say(link, { p: patch });
        }
      },
      peers: list,
      onPeers(change) { const h = { change }; hears.add(h); queueMicrotask(fire); return () => hears.delete(h); },
      async leave() { leave(); },
    };
  }
  root.Direct = { join };
})(window);
