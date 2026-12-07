// WebAudio synth sounds only — no audio files. All sounds are built from
// oscillators and filtered noise, so the game needs no network at all.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* audio is decoration; never break the game */ }
  }

  function noise(dur, vol, filterFreq, when = 0) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + when;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start(t0);
    } catch { /* audio is decoration; never break the game */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    kick() { tone(120, 0.12, 'sine', 0.5); noise(0.08, 0.25, 900); },
    pass() { tone(220, 0.07, 'triangle', 0.25); },
    whistle(long = false) {
      tone(2350, 0.18, 'square', 0.12);
      tone(2350, 0.18, 'square', 0.12, 0.22);
      if (long) tone(2350, 0.5, 'square', 0.12, 0.46);
    },
    cheer() {
      noise(1.4, 0.5, 1200);
      noise(1.1, 0.35, 2400, 0.1);
      tone(523, 0.4, 'triangle', 0.08, 0.05);
      tone(659, 0.4, 'triangle', 0.08, 0.15);
    },
    click() { tone(660, 0.05, 'square', 0.1); },
    post() { tone(980, 0.25, 'square', 0.2); tone(740, 0.3, 'square', 0.15, 0.02); },
  };
}
