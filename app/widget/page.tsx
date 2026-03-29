"use client";

import { Suspense, useState, useCallback, useRef, useEffect, FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { SpeechRecognizer } from "@/lib/speech-recognition";
import { streamChatResponse, ChatMessage } from "@/lib/claude";
import { AudioPlayer } from "@/lib/elevenlabs";

const AvatarScene = dynamic(() => import("@/components/AvatarScene"), {
  ssr: false,
  loading: () => (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 40, height: 40, border: "3px solid #7c3aed", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
    </div>
  ),
});

interface WidgetConfig {
  id: string;
  businessName: string;
  greeting: string;
  language: string;
  primaryColor: string;
  position: string;
}

function WidgetChat() {
  const searchParams = useSearchParams();
  const widgetKey = searchParams.get("key") || "";

  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [status, setStatus] = useState<"loading" | "idle" | "listening" | "thinking" | "speaking">("loading");
  const [amplitude, setAmplitude] = useState(0);
  const [subtitle, setSubtitle] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState("");
  const [showTextInput, setShowTextInput] = useState(false);
  const [emotion, setEmotion] = useState("calm");
  const [callActive, setCallActive] = useState(false);

  const recognizerRef = useRef<SpeechRecognizer | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const statusRef = useRef(status);
  const callActiveRef = useRef(false);

  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { callActiveRef.current = callActive; }, [callActive]);

  useEffect(() => {
    recognizerRef.current = new SpeechRecognizer();
    playerRef.current = new AudioPlayer();
    return () => {
      recognizerRef.current?.stop();
      playerRef.current?.stop();
    };
  }, []);

  // Fetch config and auto-start
  useEffect(() => {
    if (!widgetKey) return;
    fetch(`/api/config?key=${widgetKey}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setStatus("idle");
          return;
        }
        setConfig(data);
        if (data.language && recognizerRef.current) {
          recognizerRef.current.setLanguage(data.language);
        }
      })
      .catch(() => setStatus("idle"));
  }, [widgetKey]);

  // Auto-start call once config is loaded
  useEffect(() => {
    if (!config || callActive) return;
    startCall();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const ttsWithWidgetKey = useCallback(async (text: string): Promise<ArrayBuffer | null> => {
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, widgetKey }),
      });
      if (!response.ok) return null;
      return response.arrayBuffer();
    } catch {
      return null;
    }
  }, [widgetKey]);

  const interruptClaude = useCallback(() => {
    playerRef.current?.stop();
    setAmplitude(0);
  }, []);

  const handleResponse = useCallback(async (userText: string) => {
    setStatus("thinking");
    setSubtitle("");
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
        setSubtitle(fullResponse.replace(/\[emotion:\w+\]/g, "").replace(/\[lang:[\w-]+\]/g, ""));
      },
      async (text) => {
        const emotionMatch = text.match(/\[emotion:(\w+)\]/);
        if (emotionMatch) {
          setEmotion(emotionMatch[1]);
          if (emotionMatch[1] !== "calm") {
            setTimeout(() => setEmotion("calm"), 8000);
          }
        }

        const langMatch = text.match(/\[lang:([\w-]+)\]/);
        if (langMatch) {
          recognizerRef.current?.setLanguage(langMatch[1]);
        }

        const cleanText = text
          .replace(/\[emotion:\w+\]/g, "")
          .replace(/\[lang:[\w-]+\]/g, "")
          .replace(/\[shape:\w+\]/g, "")
          .replace(/\[action:\w+\]/g, "")
          .trim();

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

        const audioData = await ttsWithWidgetKey(cleanText);
        if (audioData) {
          await playerRef.current?.play(audioData, onAmp, onDone);
        } else {
          playerRef.current?.speakBrowser(cleanText, onAmp, onDone);
        }
      },
      (error) => {
        console.error("Chat error:", error);
        setSubtitle("Error getting response");
        setStatus("listening");
        if (callActiveRef.current) {
          recognizerRef.current?.resume();
        }
      },
      widgetKey
    );
  }, [widgetKey, ttsWithWidgetKey]);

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
        setShowTextInput(true);
      }
    );
  }, [handleResponse, interruptClaude]);

  const startCall = useCallback(() => {
    if (!config) return;
    setCallActive(true);
    setStatus("speaking");
    setSubtitle("");

    const greeting = config.greeting;
    setMessages([{ role: "assistant", content: greeting }]);

    const onAmp = (amp: number) => setAmplitude(amp);
    const onDone = () => {
      setStatus("listening");
      setSubtitle("");
      setAmplitude(0);
      startListening();
    };

    ttsWithWidgetKey(greeting).then((audioData) => {
      if (audioData) {
        playerRef.current?.play(audioData, onAmp, onDone);
      } else {
        playerRef.current?.speakBrowser(greeting, onAmp, onDone);
      }
    });
  }, [config, startListening, ttsWithWidgetKey]);

  const endCall = useCallback(() => {
    setCallActive(false);
    recognizerRef.current?.stop();
    playerRef.current?.stop();
    setStatus("idle");
    setSubtitle("");
    setAmplitude(0);
  }, []);

  const handleTextSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const text = textInput.trim();
      if (!text || status === "thinking") return;
      if (status === "speaking") interruptClaude();
      setTextInput("");
      handleResponse(text);
    },
    [textInput, status, handleResponse, interruptClaude]
  );

  const closeWidget = () => {
    window.parent.postMessage({ type: "claudetalk-close" }, "*");
  };

  const primaryColor = config?.primaryColor || "#7c3aed";

  return (
    <div style={{ position: "relative", width: "100%", height: "100vh", background: "linear-gradient(to bottom, #111827, #000)", overflow: "hidden" }}>
      {/* 3D Avatar */}
      <div style={{ position: "absolute", inset: 0 }}>
        <AvatarScene
          amplitude={amplitude}
          isSpeaking={status === "speaking"}
          isThinking={status === "thinking"}
          emotion={emotion}
        />
      </div>

      {/* Close button */}
      <button
        onClick={closeWidget}
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          zIndex: 20,
          width: 32,
          height: 32,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.1)",
          border: "none",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "rgba(255,255,255,0.7)",
          fontSize: 18,
          lineHeight: 1,
        }}
      >
        &times;
      </button>

      {/* Business name */}
      {config && (
        <div style={{ position: "absolute", top: 10, left: 12, zIndex: 10 }}>
          <span style={{ color: "rgba(255,255,255,0.8)", fontSize: 13, fontWeight: 600 }}>
            {config.businessName}
          </span>
        </div>
      )}

      {/* Status indicator */}
      <div style={{ position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 10 }}>
        {status === "loading" && (
          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 12 }}>Loading...</span>
        )}
        {status === "listening" && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", background: "rgba(34,197,94,0.2)", borderRadius: 999 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", animation: "pulse 2s infinite" }} />
            <span style={{ color: "#4ade80", fontSize: 11, fontWeight: 500 }}>Listening</span>
          </div>
        )}
        {status === "thinking" && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", background: "rgba(139,92,246,0.2)", borderRadius: 999 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#a78bfa", animation: "pulse 2s infinite" }} />
            <span style={{ color: "#a78bfa", fontSize: 11, fontWeight: 500 }}>Thinking</span>
          </div>
        )}
        {status === "speaking" && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", background: "rgba(59,130,246,0.2)", borderRadius: 999 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#60a5fa", animation: "pulse 2s infinite" }} />
            <span style={{ color: "#60a5fa", fontSize: 11, fontWeight: 500 }}>Speaking</span>
          </div>
        )}
      </div>

      {/* Gradient overlay */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "linear-gradient(to top, rgba(0,0,0,0.6), transparent)" }} />

      {/* Subtitle */}
      {subtitle && (
        <div style={{ position: "absolute", bottom: 100, left: "50%", transform: "translateX(-50%)", zIndex: 10, maxWidth: "90%", width: "100%" }}>
          <div style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(8px)", borderRadius: 12, padding: "8px 16px", textAlign: "center" }}>
            <p style={{ color: "rgba(255,255,255,0.9)", fontSize: 13, lineHeight: 1.4, margin: 0 }}>{subtitle}</p>
          </div>
        </div>
      )}

      {/* Thinking dots */}
      {status === "thinking" && !subtitle && (
        <div style={{ position: "absolute", bottom: 110, left: "50%", transform: "translateX(-50%)", zIndex: 10, display: "flex", gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: 8,
                height: 8,
                background: "#a78bfa",
                borderRadius: "50%",
                animation: `bounce 0.6s ${i * 0.15}s infinite alternate`,
              }}
            />
          ))}
        </div>
      )}

      {/* Controls */}
      <div style={{ position: "absolute", bottom: 12, left: "50%", transform: "translateX(-50%)", zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, width: "90%", maxWidth: 360 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Call / End button */}
          <button
            onClick={callActive ? endCall : startCall}
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: callActive ? "#ef4444" : primaryColor,
              boxShadow: callActive ? "0 0 20px rgba(239,68,68,0.4)" : `0 0 20px ${primaryColor}66`,
              transition: "all 0.3s",
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="white" width={22} height={22}>
              {callActive ? (
                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
              ) : (
                <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
              )}
            </svg>
          </button>

          {/* Text input toggle */}
          <button
            onClick={() => setShowTextInput(!showTextInput)}
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(255,255,255,0.1)",
              transition: "background 0.2s",
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="rgba(255,255,255,0.7)" width={18} height={18}>
              <path d="M4 4h16v12H5.17L4 17.17V4zm0-2c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2H4z" />
              <path d="M6 12h12v2H6zm0-4h12v2H6zm0-4h12v2H6z" />
            </svg>
          </button>
        </div>

        {/* Text input */}
        {showTextInput && (
          <form onSubmit={handleTextSubmit} style={{ width: "100%", display: "flex", gap: 8 }}>
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type a message..."
              disabled={status === "thinking"}
              style={{
                flex: 1,
                background: "rgba(255,255,255,0.1)",
                color: "white",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 999,
                padding: "8px 16px",
                fontSize: 13,
                outline: "none",
              }}
              autoFocus
            />
            <button
              type="submit"
              disabled={!textInput.trim() || status === "thinking"}
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: primaryColor,
                opacity: !textInput.trim() || status === "thinking" ? 0.5 : 1,
                flexShrink: 0,
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="white" width={16} height={16}>
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </form>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        @keyframes bounce {
          from { transform: translateY(0); }
          to { transform: translateY(-6px); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default function WidgetPage() {
  return (
    <Suspense fallback={<div style={{ width: "100%", height: "100vh", background: "#1a1a2e" }} />}>
      <WidgetChat />
    </Suspense>
  );
}
