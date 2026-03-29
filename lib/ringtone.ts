// Generate phone ringing sound using Web Audio API
export function playRingtone(
  onEnd: () => void,
  rings = 3
): { stop: () => void } {
  const ctx = new AudioContext();
  let stopped = false;
  let currentTimeout: ReturnType<typeof setTimeout> | null = null;

  const playRing = (count: number) => {
    if (stopped || count >= rings) {
      ctx.close();
      onEnd();
      return;
    }

    // Ring tone (two frequencies like a real phone)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.frequency.value = 440;
    osc2.frequency.value = 480;
    gain.gain.value = 0.15;

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();

    // Ring for 1 second
    currentTimeout = setTimeout(() => {
      osc1.stop();
      osc2.stop();

      // Pause 2 seconds between rings
      currentTimeout = setTimeout(() => {
        playRing(count + 1);
      }, 2000);
    }, 1000);
  };

  playRing(0);

  return {
    stop: () => {
      stopped = true;
      if (currentTimeout) clearTimeout(currentTimeout);
      ctx.close().catch(() => {});
    },
  };
}
