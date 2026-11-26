// audio.js — every sound in the game is synthesised with WebAudio: no audio
// files, no network. One job: an engine hum that follows the throttle, wind
// that follows the speed, and short cues for rings, landings and crashes.

export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineOsc2 = null, engineGain = null, engineFilter = null;
  let windSource = null, windGain = null, windFilter = null;
  let muted = false;
  let started = false;

  // Build the graph lazily on the first user gesture (autoplay policy).
  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
    } catch {
      return false;
    }
    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 52;
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 26;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();

    // Wind: a looped noise buffer through a band-pass, loudness follows speed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSource.start();
    return true;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    // Call from the take-off click / first keypress.
    start() {
      if (started) return;
      started = true;
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    // Every frame: engine note follows throttle, wind follows airspeed.
    update(throttle, speed01, flying) {
      if (!ctx || muted) return;
      if (ctx.state === 'suspended') return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(46 + throttle * 68, t, 0.08);
      engineOsc2.frequency.setTargetAtTime(23 + throttle * 34, t, 0.08);
      engineFilter.frequency.setTargetAtTime(240 + throttle * 900, t, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.045 + throttle * 0.05 : 0, t, 0.1);
      windFilter.frequency.setTargetAtTime(400 + speed01 * 1400, t, 0.15);
      windGain.gain.setTargetAtTime(flying ? speed01 * speed01 * 0.11 : 0, t, 0.15);
    },
    ringChime() {
      tone(880, 0.35, 'sine', 0.22);
      tone(1318, 0.5, 'sine', 0.18, 0.09);
    },
    landThud() {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      const len = ctx.sampleRate * 0.25;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start(t0);
      tone(196, 0.4, 'triangle', 0.2);
    },
    crashSound() {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      const len = ctx.sampleRate * 0.7;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) * (1 - i / len);
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      const gain = ctx.createGain();
      gain.gain.value = 0.6;
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start(t0);
      tone(82, 0.7, 'sawtooth', 0.22);
    },
    toggleMute() {
      muted = !muted;
      if (ctx && engineGain) {
        engineGain.gain.value = 0;
        windGain.gain.value = 0;
      }
      return muted;
    },
    isMuted() { return muted; },
  };
}
