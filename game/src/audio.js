// Embervale II — sound. Everything is synthesized with WebAudio: no audio
// files, no network. Short effects for actions, and a quiet pentatonic music
// bed that changes with the phase of day. Silent until the player starts.

export function createAudio() {
  let ctx = null;
  let muted = true;
  let musicTimer = 0;
  let musicOn = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, lowpass, delay) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
  }

  const sfx = {
    unlock() { muted = false; ensure(); },
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    chop() { noise(0.08, 0.2, 900); tone(180, 0.07, 'triangle', 0.12, 90); },
    mine() { tone(520, 0.06, 'square', 0.07, 300); noise(0.05, 0.14, 2400); },
    pickup() { tone(660, 0.09, 'sine', 0.12, 990); },
    eat() { tone(300, 0.12, 'sine', 0.12, 180); tone(420, 0.1, 'sine', 0.09, 260, 0.09); },
    craft() { tone(440, 0.1, 'triangle', 0.11, 660); tone(660, 0.12, 'triangle', 0.11, 880, 0.08); },
    build() { noise(0.18, 0.16, 700); tone(220, 0.16, 'triangle', 0.12, 330, 0.05); },
    denied() { tone(160, 0.14, 'square', 0.07, 120); },
    swing() { noise(0.09, 0.1, 1800); },
    shoot() { noise(0.12, 0.16, 3200); tone(900, 0.08, 'sine', 0.07, 500); },
    hit() { tone(140, 0.12, 'sawtooth', 0.12, 70); noise(0.08, 0.14, 800); },
    hurt() { tone(220, 0.2, 'sawtooth', 0.14, 90); },
    wolfDie() { tone(320, 0.3, 'sawtooth', 0.1, 60); noise(0.2, 0.1, 500); },
    growl() { tone(90, 0.7, 'sawtooth', 0.1, 60); tone(70, 0.7, 'sawtooth', 0.08, 50, 0.1); },
    bossRoar() { tone(60, 1.1, 'sawtooth', 0.16, 40); tone(95, 0.9, 'square', 0.1, 55, 0.15); noise(0.8, 0.12, 400, 0.1); },
    dawn() { tone(523, 0.35, 'sine', 0.1); tone(659, 0.35, 'sine', 0.1, null, 0.16); tone(784, 0.5, 'sine', 0.1, null, 0.32); },
    dusk() { tone(392, 0.4, 'sine', 0.1, 330); tone(311, 0.5, 'sine', 0.09, 262, 0.2); },
    levelup() { tone(523, 0.14, 'triangle', 0.12); tone(659, 0.14, 'triangle', 0.12, null, 0.12); tone(784, 0.2, 'triangle', 0.12, null, 0.24); tone(1046, 0.3, 'triangle', 0.12, null, 0.36); },
    quest() { tone(784, 0.16, 'sine', 0.1, 988); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, null, i * 0.18)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'sine', 0.11, null, i * 0.22)); },
    thunder() { noise(1.4, 0.22, 220); tone(55, 1.2, 'sine', 0.14, 32); },
    snare() { tone(880, 0.1, 'sine', 0.1, 1100); tone(1100, 0.14, 'sine', 0.09, 1320, 0.08); },
  };

  // A slow pentatonic bed: one soft pluck every couple of seconds, lower and
  // sparser at night. Driven from the game loop so it stays in step with play.
  const DAY_SCALE = [262, 294, 330, 392, 440, 523, 587];
  const NIGHT_SCALE = [220, 262, 294, 330, 392, 440];
  sfx.music = function music(dt, night) {
    if (muted) return;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    musicTimer = night ? 2.6 + Math.random() * 2.4 : 1.8 + Math.random() * 1.6;
    if (!musicOn) { musicOn = true; return; }
    const scale = night ? NIGHT_SCALE : DAY_SCALE;
    const note = scale[Math.floor(Math.random() * scale.length)];
    tone(note, 1.6, 'sine', 0.035);
    if (Math.random() < 0.3) tone(note * 2, 1.2, 'sine', 0.02, null, 0.12);
  };

  return sfx;
}
