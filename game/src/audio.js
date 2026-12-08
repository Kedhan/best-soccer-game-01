// Synthesised sound effects, no audio files: a kick thump, a pass tick, the
// referee's whistle and a crowd swell on a goal. Everything is lazy and guarded,
// so a browser without audio still plays fine.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  function noise(dur, vol, filterFreq) {
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const len = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = ac.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  return {
    kick(power) {
      tone(160, 0.12, 'sine', 0.9, 55);
      noise(0.08, 0.35, 900);
      void power;
    },
    pass() {
      tone(520, 0.07, 'triangle', 0.5, 700);
    },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.18, 'square', 0.22);
      setTimeout(() => tone(2350, long ? 0.55 : 0.18, 'square', 0.22), long ? 620 : 220);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.22), 1240);
    },
    cheer() {
      noise(1.4, 0.8, 1200);
      noise(1.1, 0.5, 2400);
    },
    click() {
      tone(880, 0.05, 'triangle', 0.4);
    },
  };
}
