// Sound, generated in code with WebAudio — no audio files, no network.
// An engine hum that follows speed, beeps for the lights, a chime at the line.

export function makeAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    enabled: false,
    muted: false,
  };

  audio.unlock = () => {
    if (audio.ctx || audio.muted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      const osc = audio.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      osc.connect(filter).connect(audio.engineGain).connect(audio.ctx.destination);
      osc.start();
      audio.engine = osc;
      audio.enabled = true;
    } catch {
      audio.enabled = false;
    }
  };

  audio.setEngine = (speedNorm, racing) => {
    if (!audio.enabled || !audio.engine) return;
    const t = audio.ctx.currentTime;
    audio.engine.frequency.setTargetAtTime(55 + speedNorm * 190, t, 0.08);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.035 + speedNorm * 0.05 : 0, t, 0.1);
  };

  audio.beep = (freq, dur = 0.12, vol = 0.12) => {
    if (!audio.enabled) return;
    try {
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch { /* sound is optional */ }
  };

  audio.countdownBeep = (isGo) => audio.beep(isGo ? 880 : 440, isGo ? 0.35 : 0.14);
  audio.finishChime = () => {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => audio.beep(f, 0.22, 0.1), i * 130);
    });
  };
  return audio;
}
