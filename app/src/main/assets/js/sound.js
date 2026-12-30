// Each theme has its own instrument, synthesised on the spot: piano, overdriven guitar, vibraphone.
CH.sound = (() => {
  let ctx, out;
  const ready = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  };
  const osc = (type, freq, t, end, to) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    o.connect(to); o.start(t); o.stop(end); return o;
  };
  const env = (peak, t, decay, to) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    g.connect(to); return g;
  };
  const voices = {
    engraved(f, t) { // piano
      [1, 2, 3, 4, 5, 6].forEach((n, i) => {
        const d = 1.6 / (1 + i * 0.6);
        osc('sine', f * n * (1 + 0.0004 * n * n), t, t + d, env(0.34 / (n * n * 0.55 + 0.45), t, d, out));
      });
    },
    guitar(f, t) {
      const shape = ctx.createWaveShaper(), low = ctx.createBiquadFilter();
      shape.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 5));
      low.type = 'lowpass'; low.frequency.value = 2300; low.Q.value = 0.8;
      const after = env(0.17, t, 1.1, out); shape.connect(low); low.connect(after);
      const pre = env(0.5, t, 1.4, shape);
      osc('sawtooth', f, t, t + 1.1, pre); osc('sawtooth', f * 1.004, t, t + 1.1, pre);
    },
    handwritten(f, t) { // vibraphone
      const trem = ctx.createGain(); trem.gain.value = 0.8; trem.connect(out);
      const depth = ctx.createGain(); depth.gain.value = 0.2; depth.connect(trem.gain);
      osc('sine', 5.2, t, t + 1.7, depth);
      osc('sine', f, t, t + 1.7, env(0.42, t, 1.7, trem));
      osc('sine', f * 4, t, t + 0.4, env(0.11, t, 0.35, trem));
      osc('sine', f * 10, t, t + 0.1, env(0.03, t, 0.08, trem));
    },
  };
  const play = (midi, delay = 0) => {
    try {
      if (!ready()) return;
      const th = CH.theme();
      voices[th === CH.THEMES.rock ? 'guitar' : th.glyphs](440 * 2 ** ((midi - 69) / 12), ctx.currentTime + 0.01 + delay);
    } catch (e) { /* no audio on this device: the app works without it */ }
  };
  return { play, on: () => CH.store.setting('sound', true), toggle() { CH.store.setSetting('sound', !this.on()); return this.on(); } };
})();
