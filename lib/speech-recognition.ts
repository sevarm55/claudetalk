export interface SpeechRecognitionResult {
  text: string;
  isFinal: boolean;
}

type SpeechRecognitionCallback = (result: SpeechRecognitionResult) => void;

export class SpeechRecognizer {
  private recognition: SpeechRecognition | null = null;
  private isListening = false;
  private shouldRestart = false;
  private onResultCb: SpeechRecognitionCallback | null = null;
  private onEndCb: (() => void) | null | undefined = null;
  private onErrorCb: ((error: string) => void) | null | undefined = null;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSpeechTime = 0;

  // How long to wait after last speech before sending (ms)
  silenceTimeout = 1500;

  constructor() {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = "ru-RU";
      }
    }
  }

  get supported(): boolean {
    return this.recognition !== null;
  }

  get listening(): boolean {
    return this.isListening;
  }

  setLanguage(lang: string) {
    if (this.recognition) {
      this.recognition.lang = lang;
    }
  }

  startContinuous(
    onResult: SpeechRecognitionCallback,
    onEnd?: () => void,
    onError?: (error: string) => void
  ) {
    if (!this.recognition) {
      onError?.("Speech recognition not supported");
      return;
    }

    this.shouldRestart = true;
    this.onResultCb = onResult;
    this.onEndCb = onEnd;
    this.onErrorCb = onError;

    let currentTranscript = "";

    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      this.lastSpeechTime = Date.now();

      // Collect all results
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += t;
        } else {
          interim += t;
        }
      }

      if (final) {
        currentTranscript += final;
        onResult({ text: currentTranscript, isFinal: false });

        // Reset silence timer — wait for more speech or silence
        this.resetSilenceTimer(() => {
          if (currentTranscript.trim()) {
            onResult({ text: currentTranscript.trim(), isFinal: true });
            currentTranscript = "";
          }
        });
      } else if (interim) {
        onResult({ text: currentTranscript + interim, isFinal: false });

        this.resetSilenceTimer(() => {
          if (currentTranscript.trim()) {
            onResult({ text: currentTranscript.trim(), isFinal: true });
            currentTranscript = "";
          }
        });
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      // Auto-restart if should keep listening
      if (this.shouldRestart) {
        setTimeout(() => {
          if (this.shouldRestart && this.recognition) {
            try {
              this.recognition.start();
              this.isListening = true;
            } catch {
              // already started
            }
          }
        }, 100);
      } else {
        onEnd?.();
      }
    };

    this.recognition.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") {
        // Not real errors — just restart
        return;
      }
      onError?.(event.error);
    };

    try {
      this.recognition.start();
      this.isListening = true;
    } catch {
      // already started
    }
  }

  private resetSilenceTimer(onSilence: () => void) {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
    }
    this.silenceTimer = setTimeout(onSilence, this.silenceTimeout);
  }

  // Temporarily pause (while Claude is speaking) but stay in continuous mode
  pause() {
    if (this.recognition && this.isListening) {
      this.shouldRestart = false;
      try {
        this.recognition.stop();
      } catch { /* */ }
      this.isListening = false;
    }
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  // Resume continuous listening with saved callbacks
  resume() {
    if (!this.recognition || this.isListening) return;
    if (this.onResultCb) {
      this.startContinuous(this.onResultCb, this.onEndCb ?? undefined, this.onErrorCb ?? undefined);
    } else {
      this.shouldRestart = true;
      try {
        this.recognition.start();
        this.isListening = true;
      } catch { /* */ }
    }
  }

  stop() {
    this.shouldRestart = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch { /* */ }
      this.isListening = false;
    }
  }
}
