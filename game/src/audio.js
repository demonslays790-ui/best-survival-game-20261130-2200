// Synthesized sound effects for Embervale: WebAudio only, no audio files.
// Every effect is built from oscillators and filtered noise at call time.
// The context is created lazily on the first user gesture; before that (and in
// screenshot staging) every call is a silent no-op.

export function createAudio() {
  const audio = { ctx: null, master: null, muted: false, nightDrone: null };

  function ensure() {
    if (audio.muted) return null;
    try {
      if (!audio.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audio.ctx = new AC();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.22;
        audio.master.connect(audio.ctx.destination);
      }
      if (audio.ctx.state === 'suspended') void audio.ctx.resume();
      return audio.ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, delay = 0) {
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    setMuted(m) { audio.muted = m; if (audio.master) audio.master.gain.value = m ? 0 : 0.22; },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.35, 70); },
    mine() { tone(1200, 0.06, 'square', 0.12, 500); noise(0.06, 0.3, 2400); },
    pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
    eat() { tone(300, 0.07, 'triangle', 0.3, 180); tone(300, 0.07, 'triangle', 0.25, 180, 0.09); },
    craft() { tone(520, 0.08, 'square', 0.15, 520); tone(780, 0.1, 'square', 0.15, 780, 0.09); },
    build() { noise(0.16, 0.45, 700); tone(180, 0.14, 'triangle', 0.35, 90); },
    swing() { noise(0.1, 0.16, 1600); },
    hurt() { tone(220, 0.22, 'sawtooth', 0.35, 60); noise(0.12, 0.3, 500); },
    wolfDie() { tone(320, 0.4, 'sawtooth', 0.3, 50); },
    growl() { tone(70, 0.7, 'sawtooth', 0.22, 55); tone(93, 0.6, 'sawtooth', 0.14, 60, 0.05); },
    denied() { tone(160, 0.12, 'square', 0.18, 120); },
    dawn() { tone(523, 0.35, 'sine', 0.25); tone(659, 0.35, 'sine', 0.25, null, 0.12); tone(784, 0.5, 'sine', 0.25, null, 0.24); },
    dusk() { tone(392, 0.4, 'sine', 0.22); tone(311, 0.5, 'sine', 0.22, null, 0.15); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.28, null, i * 0.13)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.26, null, i * 0.16)); },
  };
}
