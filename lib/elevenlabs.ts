export async function textToSpeech(text: string): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      console.warn(`ElevenLabs error ${response.status}, falling back to browser TTS`);
      return null;
    }

    return response.arrayBuffer();
  } catch {
    return null;
  }
}

export class AudioPlayer {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private isPlaying = false;
  private animationFrame: number | null = null;

  private getContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new AudioContext();
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(this.audioContext.destination);
    }
    return this.audioContext;
  }

  get playing(): boolean {
    return this.isPlaying;
  }

  // Play audio buffer (ElevenLabs)
  async play(
    audioBuffer: ArrayBuffer,
    onAmplitude?: (amplitude: number) => void,
    onEnd?: () => void
  ) {
    this.stop();

    const ctx = this.getContext();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const buffer = await ctx.decodeAudioData(audioBuffer.slice(0));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser!);
    this.currentSource = source;
    this.isPlaying = true;

    if (onAmplitude && this.analyser) {
      const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.isPlaying) return;
        this.analyser!.getByteFrequencyData(dataArray);
        const sum = dataArray.reduce((a, b) => a + b, 0);
        const avg = sum / dataArray.length / 255;
        onAmplitude(avg);
        this.animationFrame = requestAnimationFrame(tick);
      };
      tick();
    }

    source.onended = () => {
      this.isPlaying = false;
      if (this.animationFrame) {
        cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
      }
      onAmplitude?.(0);
      onEnd?.();
    };

    source.start();
  }

  // Free browser TTS fallback
  speakBrowser(
    text: string,
    onAmplitude?: (amplitude: number) => void,
    onEnd?: () => void
  ) {
    this.stop();

    if (typeof window === "undefined" || !window.speechSynthesis) {
      onEnd?.();
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    this.isPlaying = true;

    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang.startsWith("ru")) ||
      voices.find(v => v.lang.startsWith("en") && v.name.includes("Google")) ||
      voices[0];
    if (voice) utterance.voice = voice;

    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    if (onAmplitude) {
      const tick = () => {
        if (!this.isPlaying) return;
        const t = Date.now() * 0.015;
        const amp = 0.3 + Math.sin(t) * 0.15 + Math.sin(t * 2.3) * 0.1 + Math.random() * 0.15;
        onAmplitude(Math.max(0, Math.min(1, amp)));
        this.animationFrame = requestAnimationFrame(tick);
      };
      tick();
    }

    utterance.onend = () => {
      this.isPlaying = false;
      if (this.animationFrame) {
        cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
      }
      onAmplitude?.(0);
      onEnd?.();
    };

    utterance.onerror = () => {
      this.isPlaying = false;
      if (this.animationFrame) {
        cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
      }
      onAmplitude?.(0);
      onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  }

  stop() {
    if (this.currentSource) {
      try { this.currentSource.stop(); } catch { /* */ }
      this.currentSource = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    this.isPlaying = false;
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }
}
