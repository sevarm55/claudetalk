// Cinematic sci-fi intro sound
export function playIntroSound(duration = 5): { stop: () => void } {
  const ctx = new AudioContext();
  const now = ctx.currentTime;
  const end = now + duration;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(0.2, now + 0.8);
  master.gain.setValueAtTime(0.2, end - 1.5);
  master.gain.linearRampToValueAtTime(0, end);
  master.connect(ctx.destination);

  // Reverb using convolver (simulated)
  const convolver = ctx.createConvolver();
  const reverbLen = ctx.sampleRate * 2;
  const reverbBuf = ctx.createBuffer(2, reverbLen, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = reverbBuf.getChannelData(ch);
    for (let i = 0; i < reverbLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.6));
    }
  }
  convolver.buffer = reverbBuf;
  const reverbGain = ctx.createGain();
  reverbGain.gain.value = 0.3;
  convolver.connect(reverbGain);
  reverbGain.connect(master);

  const dry = ctx.createGain();
  dry.gain.value = 0.7;
  dry.connect(master);

  // Sub bass — cinematic rumble
  const sub = ctx.createOscillator();
  sub.type = "sine";
  sub.frequency.setValueAtTime(35, now);
  sub.frequency.linearRampToValueAtTime(55, end);
  const subGain = ctx.createGain();
  subGain.gain.value = 0.4;
  sub.connect(subGain);
  subGain.connect(dry);
  subGain.connect(convolver);
  sub.start(now);
  sub.stop(end);

  // Cinematic brass-like pad (stacked sines with detune)
  const padNotes = [110, 165, 220, 330];
  padNotes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 0.98, now);
    osc.frequency.linearRampToValueAtTime(freq, now + 2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.06 - i * 0.01, now + 1.5 + i * 0.3);
    g.gain.setValueAtTime(0.06 - i * 0.01, end - 2);
    g.gain.linearRampToValueAtTime(0, end);
    osc.connect(g);
    g.connect(dry);
    g.connect(convolver);
    osc.start(now);
    osc.stop(end);

    // Detuned copy for richness
    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = freq * 1.003;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0, now);
    g2.gain.linearRampToValueAtTime(0.03, now + 2);
    g2.gain.linearRampToValueAtTime(0, end);
    osc2.connect(g2);
    g2.connect(dry);
    osc2.start(now);
    osc2.stop(end);
  });

  // Noise sweep — whoosh
  const noiseLen = ctx.sampleRate * duration;
  const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) {
    noiseData[i] = Math.random() * 2 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(200, now);
  noiseFilter.frequency.exponentialRampToValueAtTime(4000, now + 3);
  noiseFilter.frequency.exponentialRampToValueAtTime(500, end);
  noiseFilter.Q.value = 2;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0, now);
  noiseGain.gain.linearRampToValueAtTime(0.04, now + 1.5);
  noiseGain.gain.linearRampToValueAtTime(0, end);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(dry);
  noiseGain.connect(convolver);
  noise.start(now);
  noise.stop(end);

  // Impact hit at 0.5s
  const impact = ctx.createOscillator();
  impact.type = "sine";
  impact.frequency.setValueAtTime(80, now + 0.5);
  impact.frequency.exponentialRampToValueAtTime(30, now + 1.5);
  const impactGain = ctx.createGain();
  impactGain.gain.setValueAtTime(0, now);
  impactGain.gain.setValueAtTime(0.3, now + 0.5);
  impactGain.gain.exponentialRampToValueAtTime(0.001, now + 2);
  impact.connect(impactGain);
  impactGain.connect(dry);
  impactGain.connect(convolver);
  impact.start(now);
  impact.stop(now + 2);

  // High crystalline tones
  const chimes = [
    { time: 1.0, freq: 1047, vol: 0.04 },
    { time: 1.8, freq: 1319, vol: 0.03 },
    { time: 2.5, freq: 1568, vol: 0.03 },
    { time: 3.2, freq: 2093, vol: 0.02 },
  ];
  chimes.forEach(({ time, freq, vol }) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now + time);
    g.gain.linearRampToValueAtTime(vol, now + time + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + time + 2);
    osc.connect(g);
    g.connect(dry);
    g.connect(convolver);
    osc.start(now + time);
    osc.stop(now + time + 2);
  });

  let stopped = false;
  setTimeout(() => {
    if (!stopped) ctx.close().catch(() => {});
  }, duration * 1000 + 1000);

  return {
    stop: () => { stopped = true; ctx.close().catch(() => {}); },
  };
}
