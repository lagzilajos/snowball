// Every sound is made up on the spot, so there are no sound files.
(function (root) {
  let ctx = null, out = null, noise = null, muted = false;
  function start() {
    try {
      if (!ctx) {
        ctx = new (root.AudioContext || root.webkitAudioContext)();
        out = ctx.createGain(); out.gain.value = muted ? 0 : 0.35; out.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      ctx.resume()?.catch?.(() => {});
    } catch { ctx = null; }
  }
  function env(vol, len, at) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
    g.connect(out); return g;
  }
  function tone(type, from, to, len, vol = 0.5, delay = 0) {
    const at = ctx.currentTime + delay, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
    o.connect(env(vol, len, at)); o.start(at); o.stop(at + len);
  }
  function hiss(freq, len, vol = 0.6, q = 1, delay = 0) {
    const at = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(env(vol, len, at)); s.start(at); s.stop(at + len);
  }
  const SOUNDS = {
    throw: () => hiss(1500, 0.14, 0.4, 2),
    splat: () => hiss(700, 0.13, 0.5),
    hit: () => { hiss(500, 0.2, 1); tone('square', 420, 110, 0.18, 0.25); },
    knock: () => { hiss(450, 0.28, 1); tone('triangle', 1000, 90, 0.6, 0.6); }, // cartoon slide whistle
    wall: () => { tone('triangle', 160, 70, 0.14, 0.9); hiss(900, 0.1, 0.4); },
    crack: () => hiss(2200, 0.09, 0.6, 3),
    break: () => { hiss(1300, 0.3, 0.9); tone('triangle', 130, 50, 0.25, 0.8); },
    dig: () => hiss(1000, 0.08, 0.35),
    scoop: () => tone('sine', 380, 720, 0.08, 0.35),
    empty: () => tone('square', 130, 100, 0.08, 0.18),
    point: () => { tone('square', 660, 660, 0.07, 0.22); tone('square', 990, 990, 0.12, 0.22, 0.07); },
    mapsoon: () => [0, 0.16].forEach(at => tone('square', 440, 440, 0.09, 0.2, at)),
    newmap: () => { hiss(500, 0.5, 0.8, 1); tone('sine', 300, 900, 0.35, 0.3); },
    grab: () => { tone('square', 520, 780, 0.1, 0.22); tone('square', 780, 1040, 0.12, 0.22, 0.09); },
    drop: () => tone('square', 500, 180, 0.22, 0.25),
    flagback: () => { tone('sine', 600, 600, 0.1, 0.35); tone('sine', 900, 900, 0.16, 0.35, 0.1); },
    capture: () => [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.13, 0.24, i * 0.09)),
    dent: () => hiss(900, 0.12, 0.6, 1.5),
    crumble: () => { hiss(300, 0.6, 0.9, 1); tone('sawtooth', 160, 40, 0.5, 0.4); },
    jump: () => tone('square', 420, 980, 0.14, 0.18),
    dash: () => hiss(2600, 0.2, 0.35, 1.5),
    flop: () => { hiss(380, 0.18, 0.8); tone('triangle', 190, 60, 0.14, 0.7); },
    roar: () => { tone('sawtooth', 120, 60, 0.5, 0.45); hiss(260, 0.5, 0.5, 2); },
    huss: () => [0, 0.27, 0.54].forEach(d => { tone('sawtooth', 210, 95, 0.15, 0.5, d); hiss(420, 0.13, 0.7, 2, d); hiss(5200, 0.17, 0.9, 1.5, d + 0.1); }), // the Yeti: "huss huss huss"
    slam: () => { tone('triangle', 110, 35, 0.4, 1); hiss(300, 0.3, 0.9); },
    shield: () => { tone('sine', 1400, 700, 0.2, 0.4); hiss(3000, 0.12, 0.4, 3); },
    revive: () => [440, 660, 880].forEach((f, i) => tone('triangle', f, f, 0.14, 0.4, i * 0.07)),
    heal: () => [520, 780].forEach((f, i) => tone('sine', f, f, 0.18, 0.4, i * 0.09)),
    giant: () => tone('sawtooth', 90, 300, 0.35, 0.3),
    blizzard: () => { hiss(500, 0.5, 0.8, 4); tone('sine', 300, 620, 0.9, 0.15); },
    spawn: () => tone('triangle', 240, 400, 0.12, 0.25),
    tick: () => tone('square', 440, 440, 0.08, 0.2),
    go: () => tone('square', 880, 880, 0.25, 0.2),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.2, 0.45, i * 0.1)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.96, 0.25, 0.45, i * 0.15)),
    card: () => { tone('sine', 600, 1200, 0.15, 0.4); },
  };
  const last = {};
  function play(name) {
    if (!ctx || muted || !SOUNDS[name]) return;
    if (ctx.currentTime - (last[name] ?? -1) < 0.03) return; // big spreads shouldn't be deafening
    last[name] = ctx.currentTime;
    try { SOUNDS[name](); } catch { /* sound is never worth crashing for */ }
  }
  root.Sfx = { start, play, setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.35; } };
})(window);
