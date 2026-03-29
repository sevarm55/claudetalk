"use client";

import { AppStatus } from "./StatusIndicator";

interface VoiceInputProps {
  status: AppStatus;
  onToggle: () => void;
}

export default function VoiceInput({ status, onToggle }: VoiceInputProps) {
  const isActive = status === "listening";
  const isDisabled = status === "thinking" || status === "speaking";

  return (
    <button
      onClick={onToggle}
      disabled={isDisabled}
      className={`
        relative w-20 h-20 rounded-full flex items-center justify-center
        transition-all duration-300 ease-out
        ${isDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:scale-105 active:scale-95"}
        ${isActive
          ? "bg-red-500 shadow-[0_0_30px_rgba(239,68,68,0.5)]"
          : "bg-violet-600 shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:shadow-[0_0_30px_rgba(139,92,246,0.5)]"
        }
      `}
    >
      {/* Pulse ring when listening */}
      {isActive && (
        <>
          <div className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-20" />
          <div className="absolute -inset-2 rounded-full border-2 border-red-400 animate-pulse opacity-40" />
        </>
      )}

      {/* Microphone icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="w-8 h-8 text-white"
      >
        {isActive ? (
          // Stop icon
          <path d="M6 6h12v12H6z" />
        ) : (
          // Mic icon
          <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
        )}
      </svg>
    </button>
  );
}
