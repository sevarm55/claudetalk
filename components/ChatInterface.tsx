"use client";

import { useState, useCallback, useRef, useEffect, FormEvent } from "react";
import dynamic from "next/dynamic";
import StatusIndicator, { AppStatus } from "./StatusIndicator";
import { SpeechRecognizer } from "@/lib/speech-recognition";
import { streamChatResponse, ChatMessage } from "@/lib/claude";
import { textToSpeech, AudioPlayer } from "@/lib/elevenlabs";
import { playRingtone } from "@/lib/ringtone";
import { playIntroSound } from "@/lib/intro-sound";

const AvatarScene = dynamic(() => import("./AvatarScene"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-16 h-16 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
    </div>
  ),
});

const SPEECH_ERRORS: Record<string, string> = {
  network: "Нет подключения к серверу распознавания. Используйте текстовый ввод.",
  "not-allowed": "Разрешите доступ к микрофону в настройках браузера.",
  "audio-capture": "Микрофон не найден.",
};

export default function ChatInterface() {
  const [status, setStatus] = useState<AppStatus>("idle");
  const [amplitude, setAmplitude] = useState(0);
  const [subtitle, setSubtitle] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState("");
  const [showTextInput, setShowTextInput] = useState(false);
  const [micError, setMicError] = useState("");
  const [callActive, setCallActive] = useState(false);
  const [calling, setCalling] = useState(false);
  const [emotion, setEmotion] = useState("calm");
  const [shape, setShape] = useState("head");
  const [action, setAction] = useState("");
  const shapeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [introStarted, setIntroStarted] = useState(false);

  const startIntro = useCallback(() => {
    if (introStarted) return;
    setIntroStarted(true);
    playIntroSound(5);
    setTimeout(() => setShowIntro(false), 4500);
  }, [introStarted]);

  const recognizerRef = useRef<SpeechRecognizer | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const ringtoneRef = useRef<{ stop: () => void } | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const statusRef = useRef<AppStatus>("idle");
  const callActiveRef = useRef(false);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    callActiveRef.current = callActive;
  }, [callActive]);

  useEffect(() => {
    recognizerRef.current = new SpeechRecognizer();
    playerRef.current = new AudioPlayer();
    return () => {
      recognizerRef.current?.stop();
      playerRef.current?.stop();
    };
  }, []);

  // Interrupt Claude if user starts speaking
  const interruptClaude = useCallback(() => {
    playerRef.current?.stop();
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setAmplitude(0);
  }, []);

  const handleResponse = useCallback(async (userText: string) => {
    setStatus("thinking");
    setSubtitle("");

    // Pause mic while processing
    recognizerRef.current?.pause();

    const newMessages: ChatMessage[] = [
      ...messagesRef.current,
      { role: "user", content: userText },
    ];
    setMessages(newMessages);

    let fullResponse = "";

    await streamChatResponse(
      newMessages,
      (chunk) => {
        fullResponse += chunk;
        setSubtitle(fullResponse.replace(/\[emotion:\w+\]/g, "").replace(/\[shape:\w+\]/g, "").replace(/\[action:\w+\]/g, "").replace(/\[lang:[\w-]+\]/g, ""));
      },
      async (text) => {
        // Parse emotion tag
        const emotionMatch = text.match(/\[emotion:(\w+)\]/);
        if (emotionMatch) {
          setEmotion(emotionMatch[1]);
          // Return to calm after 8 seconds
          if (emotionMatch[1] !== "calm") {
            setTimeout(() => setEmotion("calm"), 8000);
          }
        }
        // Parse lang tag — switch speech recognition language
        const langMatch = text.match(/\[lang:([\w-]+)\]/);
        if (langMatch) {
          recognizerRef.current?.setLanguage(langMatch[1]);
        }

        // Parse action tag
        const actionMatch = text.match(/\[action:(\w+)\]/);
        if (actionMatch) {
          const actionId = actionMatch[1] + "_" + Date.now();
          setAction(actionId);
          // Clear action after animation finishes
          setTimeout(() => setAction(""), 6000);
        }

        // Parse shape tag
        const shapeMatch = text.match(/\[shape:(\w+)\]/);
        if (shapeMatch) {
          setShape(shapeMatch[1]);
          // Return to head after 5 seconds
          if (shapeTimerRef.current) clearTimeout(shapeTimerRef.current);
          if (shapeMatch[1] !== "head") {
            const duration = shapeMatch[1] === "body" ? 10000 : 5000;
            shapeTimerRef.current = setTimeout(() => setShape("head"), duration);
          }
        }
        // Remove tags from visible text
        const cleanText = text.replace(/\[emotion:\w+\]/g, "").replace(/\[shape:\w+\]/g, "").replace(/\[action:\w+\]/g, "").replace(/\[lang:[\w-]+\]/g, "").trim();

        setMessages((prev) => [...prev, { role: "assistant", content: cleanText }]);
        setSubtitle(cleanText);

        setStatus("speaking");
        const onAmp = (amp: number) => setAmplitude(amp);
        const onDone = () => {
          setStatus("listening");
          setSubtitle("");
          setAmplitude(0);
          if (callActiveRef.current) {
            recognizerRef.current?.resume();
          }
        };

        const audioData = await textToSpeech(cleanText);
        if (audioData) {
          await playerRef.current?.play(audioData, onAmp, onDone);
        } else {
          playerRef.current?.speakBrowser(cleanText, onAmp, onDone);
        }
      },
      (error) => {
        console.error("Chat error:", error);
        setSubtitle("Ошибка: не удалось получить ответ");
        setStatus("listening");
        if (callActiveRef.current) {
          recognizerRef.current?.resume();
        }
      }
    );
  }, []);

  const startListening = useCallback(() => {
    const recognizer = recognizerRef.current;
    if (!recognizer) return;

    recognizer.startContinuous(
      (result) => {
        if (statusRef.current === "speaking") {
          interruptClaude();
          setStatus("listening");
        }
        setSubtitle(result.text);
        if (result.isFinal && result.text.trim()) {
          handleResponse(result.text.trim());
        }
      },
      () => {},
      (error) => {
        console.error("Speech recognition error:", error);
        const msg = SPEECH_ERRORS[error] ?? `Ошибка: ${error}`;
        setMicError(msg);
        setShowTextInput(true);
      }
    );
  }, [handleResponse, interruptClaude]);

  // Start/stop the "call"
  const toggleCall = useCallback(() => {
    if (callActive || calling) {
      // End call
      ringtoneRef.current?.stop();
      setCalling(false);
      setCallActive(false);
      recognizerRef.current?.stop();
      playerRef.current?.stop();
      setStatus("idle");
      setSubtitle("");
      setAmplitude(0);
      setMicError("");
      return;
    }

    // Start calling — play ringtone
    setCalling(true);
    setMicError("");
    setSubtitle("Звоним...");

    ringtoneRef.current = playRingtone(() => {
      // Claude "picks up the phone"
      setCalling(false);
      setCallActive(true);
      setStatus("speaking");
      setSubtitle("");

      // Greeting
      const greeting = "Привет!";
      setMessages([{ role: "assistant", content: greeting }]);

      const onAmp = (amp: number) => setAmplitude(amp);
      const onDone = () => {
        setStatus("listening");
        setSubtitle("");
        setAmplitude(0);
        startListening();
      };

      textToSpeech(greeting).then((audioData) => {
        if (audioData) {
          playerRef.current?.play(audioData, onAmp, onDone);
        } else {
          playerRef.current?.speakBrowser(greeting, onAmp, onDone);
        }
      });
    }, 2);
  }, [callActive, calling, startListening]);

  const handleTextSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const text = textInput.trim();
      if (!text || status === "thinking") return;

      // Interrupt if speaking
      if (status === "speaking") {
        interruptClaude();
      }

      setTextInput("");
      handleResponse(text);
    },
    [textInput, status, handleResponse, interruptClaude]
  );

  return (
    <div className="relative w-full h-screen bg-gradient-to-b from-gray-900 via-gray-950 to-black overflow-hidden">
      {/* 3D Avatar */}
      <div className="absolute inset-0">
        <AvatarScene
          amplitude={amplitude}
          isSpeaking={status === "speaking"}
          isThinking={status === "thinking"}
          emotion={emotion}
          shape={shape}
          action={action}
        />
      </div>


      {/* Intro overlay */}
      {showIntro && (
        <div className="absolute inset-0 z-30 flex items-center justify-center"
          style={introStarted ? { animation: "introFade 4.5s ease-in-out forwards" } : undefined}
          onClick={startIntro}
        >
          {!introStarted ? (
            <button
              onClick={startIntro}
              className="flex flex-col items-center gap-6 cursor-pointer group"
            >
              <h1 className="text-7xl md:text-9xl font-bold tracking-widest">
                <span className="text-white/90">Claude</span>
                <span className="text-violet-400">Talk</span>
              </h1>
              <div className="px-8 py-3 bg-violet-600/80 backdrop-blur rounded-full text-white text-lg font-medium group-hover:bg-violet-500 transition-colors animate-pulse">
                Нажми чтобы начать
              </div>
            </button>
          ) : (
            <h1 className="text-7xl md:text-9xl font-bold tracking-widest pointer-events-none">
              <span className="text-white/90">Claude</span>
              <span className="text-violet-400">Talk</span>
            </h1>
          )}
          <style>{`
            @keyframes introFade {
              0% { opacity: 1; }
              70% { opacity: 1; }
              100% { opacity: 0; }
            }
          `}</style>
        </div>
      )}

      {/* Gradient overlays */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/60 via-transparent to-transparent" />

      {/* Top bar */}
      <div className={`absolute top-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 transition-opacity duration-1000 ${showIntro ? 'opacity-0' : 'opacity-100'}`}>
        <StatusIndicator status={status} />
        {calling && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/20 backdrop-blur-md rounded-full">
            <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
            <span className="text-yellow-400 text-xs font-medium">Вызов...</span>
          </div>
        )}
        {callActive && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/20 backdrop-blur-md rounded-full">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-green-400 text-xs font-medium">Звонок активен</span>
          </div>
        )}
      </div>

      {/* Title */}
      <div className="absolute top-6 left-6 z-10">
        <h1 className="text-white/80 text-lg font-semibold tracking-wide">
          Claude<span className="text-violet-400">Talk</span>
        </h1>
      </div>

      {/* Show user's speech only (not Claude's response) */}
      {subtitle && status === "listening" && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 z-10 max-w-xl w-full px-4">
          <div className="bg-black/50 backdrop-blur-md rounded-2xl px-6 py-3 text-center">
            <p className="text-white/90 text-base leading-relaxed">{subtitle}</p>
          </div>
        </div>
      )}

      {/* Thinking animation */}
      {status === "thinking" && !subtitle && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2.5 h-2.5 bg-violet-400 rounded-full animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      )}

      {/* Controls */}
      <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-3 w-full max-w-md px-4 transition-opacity duration-1000 ${showIntro ? 'opacity-0' : 'opacity-100'}`}>
        {micError && (
          <p className="text-amber-400 text-xs text-center bg-black/40 backdrop-blur-sm rounded-lg px-3 py-2">
            {micError}
          </p>
        )}

        <div className="flex items-center gap-4">
          {/* Main call button */}
          <button
            onClick={toggleCall}
            className={`
              relative w-20 h-20 rounded-full flex items-center justify-center
              transition-all duration-300 ease-out cursor-pointer
              ${callActive || calling
                ? "bg-red-500 shadow-[0_0_30px_rgba(239,68,68,0.5)] hover:bg-red-600 hover:scale-105 active:scale-95"
                : "bg-green-500 shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:bg-green-400 hover:scale-105 active:scale-95"
              }
            `}
          >
            {(callActive || calling) && (
              <div className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-20" />
            )}

            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-white">
              {callActive || calling ? (
                // Hang up icon
                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
              ) : (
                // Phone icon
                <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
              )}
            </svg>
          </button>

          {/* Text input toggle */}
          <button
            onClick={() => {
              setShowTextInput(!showTextInput);
              setMicError("");
            }}
            className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors"
            title="Текстовый ввод"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-white/80">
              <path d="M4 4h16v12H5.17L4 17.17V4zm0-2c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2H4z" />
              <path d="M6 12h12v2H6zm0-4h12v2H6zm0-4h12v2H6z" />
            </svg>
          </button>
        </div>

        {callActive && (
          <p className="text-white/40 text-xs">Говорите свободно — можно перебивать</p>
        )}

        {/* Text input */}
        {showTextInput && (
          <form onSubmit={handleTextSubmit} className="w-full flex gap-2">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Напишите сообщение..."
              disabled={status === "thinking"}
              className="flex-1 bg-white/10 backdrop-blur-md text-white placeholder-white/40 rounded-full px-5 py-3 text-sm border border-white/10 focus:border-violet-500 focus:outline-none transition-colors disabled:opacity-50"
              autoFocus
            />
            <button
              type="submit"
              disabled={!textInput.trim() || status === "thinking"}
              className="w-12 h-12 rounded-full bg-violet-600 flex items-center justify-center hover:bg-violet-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-white">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
