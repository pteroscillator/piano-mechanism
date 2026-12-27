// Sound of one key. Two banks: a Steinway D (The bitKlavier Grand, Princeton University, CC BY 4.0) and an upright
// (Versilian Community Sample Library, CC0: a Yamaha for the note, a Knight for the pedal noises).
// The hammer speed chooses the recording; the damper stops the note.
(function (root) {
  const RESTRIKE = 0.03, DAMP = 0.09, LEAD = 0.012;  // seconds: old note under a new strike, damper felt, constant scheduling delay
  // pedals that change the tone (estimates). gain: dB, dull: dB taken off above freq, Hz. Grand: two strings of three. Upright: a felt over the strings.
  // The soft pedal of the upright needs nothing here: its hammer is really slower
  const MUTE = { soft: { gain: -3.5, dull: -7, freq: 1500 }, muffler: { gain: -7, dull: -20, freq: 420 } };
  const db = x => Math.pow(10, x / 20);
  // notes: [file, level as recorded (dB under the loudest one), how much the file was raised]. top: hammer speed of the loudest, m/s
  // below: how willingly a louder recording is turned down rather than a softer one turned up. dull: tone lost per dB turned down
  // noises: [file, level]. Their files are raised to the same peak (-6 dB), so the levels compare directly
  const BANKS = {
    grand: { top: 5.9, trim: 0, below: 1, up: 3, dull: 0, notes: [...Array(16)].map((_, i) => ['C3v' + (i + 1), (i - 15) * 1.767, 0]), noises: { key: ['rel70', -30], down: ['pedalD1', -38], up: ['pedalU1', -25] } },
    upright: { top: 6, trim: -3, below: 0.6, up: 6, dull: 0.6, notes: [['C3u1', -37.9, 38], ['C3u2', -29.7, 30], ['C3u3', -10.4, 11], ['C3u4', -5.4, 6], ['C3u5', 0, 0], ['C3u6', 0, 0]], noises: { key: ['relU', -34.94], down: ['pedalDU', -32], up: ['pedalUU', -25] } }
  };
  // sound pressure follows the hammer speed: twice the speed is 6 dB louder. has: which files are loaded, other: avoid the same take twice
  function pick(v, bank = 'grand', has = () => true, other = null) {
    const B = BANKS[bank], want = 20 * Math.log10(Math.max(0.05, v) / B.top); let best = null, cost = 1e9;
    for (const [file, level, raised] of B.notes) { if (!has(file)) continue; const d = want - level, c = (d < 0 ? -d * B.below : d) + (file === other ? 0.2 : 0); if (c < cost) { cost = c; best = { file, gain: db(Math.min(B.up, d) - raised + B.trim), tone: d < -1.5 ? (d + 1.5) * B.dull : 0 }; } }
    return best;
  }
  let shared = null; const live = new Set();         // one audio context for both pianos
  function create(folder, localScript, bank = 'grand') {
    const BANK = BANKS[bank], files = [...BANK.notes.map(n => n[0]), ...Object.values(BANK.noises).map(n => n[0])];
    const s = { on: false, ready: 0, total: files.length, keyNoise: 1, noises: {}, ctx: null, out: null, voice: null, last: null }, buf = {};
    const dec = new OfflineAudioContext(2, 1, 44100);
    const add = async (l, bytes) => { buf[l] = await dec.decodeAudioData(bytes); s.ready++; if (s.onload) s.onload(s.ready); };
    // a page opened from the disk cannot fetch files: it reads a local copy of the same MP3s instead
    s.load = async () => {
      if (location.protocol === 'file:') {
        await new Promise((ok, no) => { const e = document.createElement('script'); e.src = localScript; e.onload = ok; e.onerror = () => no(Error('sounds not found')); document.head.append(e); });
        const L = root.LOCAL_SOUNDS[bank]; root.LOCAL_SOUNDS[bank] = null; await Promise.all(files.map(f => add(f, Uint8Array.from(atob(L[f]), c => c.charCodeAt(0)).buffer)));
      } else await Promise.all(files.map(async f => { const r = await fetch(`${folder}/${f}.mp3`); if (!r.ok) throw Error('sounds not found'); await add(f, await r.arrayBuffer()); }));
    };
    s.start = () => {                                 // must be called from a click or a key press
      shared = shared || new (root.AudioContext || root.webkitAudioContext)({ latencyHint: 'interactive' });
      if (!s.ctx) { s.ctx = shared; s.out = s.ctx.createGain(); s.out.connect(s.ctx.destination); }
      s.on = true; live.add(s); return s.ctx.resume();
    };
    s.stop = () => { s.on = false; live.delete(s); end(0.03, 0); for (const n in s.noises) s.hush(n); if (s.ctx) setTimeout(() => { if (!live.size) s.ctx.suspend(); }, 250); };
    function end(tau, at) {
      const v = s.voice; if (!v) return; s.voice = null; const t = Math.max(s.ctx.currentTime, at);
      v.g.gain.setTargetAtTime(0, t, tau); v.src.stop(t + tau * 9);
    }
    // age: how long ago it happened in the simulation, seconds
    const when = age => s.ctx.currentTime + Math.max(0, LEAD - age);
    s.strike = (v, age = 0, muted = '') => {
      if (!s.on || !s.ready) return;
      const p = pick(v, bank, f => buf[f], s.last && s.last.level); if (!p) return; const t = when(age), src = s.ctx.createBufferSource(), g = s.ctx.createGain(), m = MUTE[muted], tone = p.tone + (m ? m.dull : 0);
      end(RESTRIKE, t); src.buffer = buf[p.file]; g.gain.value = p.gain * (m ? db(m.gain) : 1);
      if (tone) { const f = s.ctx.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = m ? m.freq : 900; f.gain.value = tone; src.connect(f).connect(g); } else src.connect(g);
      g.connect(s.out); src.start(t);
      s.voice = { src, g }; s.last = { level: p.file, gain: g.gain.value, t }; src.onended = () => { if (s.voice && s.voice.src === src) s.voice = null; };
    };
    // a noise of the mechanism: key (going back up), down, up (sustain pedal). force: 0 to 1, delay in seconds
    s.noise = (name, force = 1, delay = 0) => {
      const [file, level] = BANK.noises[name], loud = db(level) * force * (name === 'key' ? s.keyNoise : 1); if (!s.on || !buf[file] || loud < 1e-4) return;
      const src = s.ctx.createBufferSource(), g = s.ctx.createGain(), t = s.ctx.currentTime + delay;
      s.hush(name); src.buffer = buf[file]; g.gain.value = loud; src.connect(g).connect(s.out); src.start(t); s.noises[name] = { src, g, loud };
    };
    s.hush = (name, tau = 0.04) => { const n = s.noises[name]; if (!n) return; delete s.noises[name]; const t = s.ctx.currentTime; n.g.gain.setTargetAtTime(0, t, tau); n.src.stop(t + tau * 9); };
    s.damp = (age = 0) => { if (s.ctx) end(DAMP, when(age)); };
    return s;
  }
  root.ActionSound = { create, pick }; if (typeof module !== 'undefined') module.exports = root.ActionSound;
})(typeof window !== 'undefined' ? window : globalThis);
