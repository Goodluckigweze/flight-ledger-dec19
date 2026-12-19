// audio.js — WebAudio engine hum, ring chime, cargo thunk, storm rumble and
// touchdown thud, all synthesised: no assets, no network, M mutes.

export function createFlightAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensureContext() {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer; noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
      windGain = ctx.createGain(); windGain.gain.value = 0.0;
      noise.connect(windFilter).connect(windGain).connect(ctx.destination);
      noise.start();
    } catch { ctx = null; }
  }

  function updateEngine(throttle, speed, turbulence) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
    engineGain.gain.setTargetAtTime(0.018 + throttle * 0.045, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.09, speed / 2600 + turbulence * 0.06), t, 0.12);
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock: ensureContext,
    updateEngine,
    ringChime(tight) { tone(tight ? 1180 : 880, 0.34, 'sine', 0.16, tight ? 1560 : 1180); },
    cargoDrop() { tone(320, 0.4, 'triangle', 0.12, 120); },
    cargoLanded(scored) { tone(scored ? 660 : 180, 0.4, 'sine', 0.15, scored ? 990 : 110); },
    beaconPing() { tone(1320, 0.5, 'sine', 0.14, 1760); },
    touchdownThud(hard) { tone(hard ? 70 : 110, 0.5, 'sine', 0.28, 42); },
    warningBeep() { tone(980, 0.14, 'square', 0.05); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    isMuted: () => muted,
  };
}
