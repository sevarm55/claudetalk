"use client";

export type AppStatus = "idle" | "listening" | "thinking" | "speaking";

interface StatusIndicatorProps {
  status: AppStatus;
}

const statusConfig: Record<AppStatus, { label: string; color: string; pulse: boolean }> = {
  idle: { label: "Позвонить Claude", color: "bg-gray-400", pulse: false },
  listening: { label: "Слушаю...", color: "bg-green-500", pulse: true },
  thinking: { label: "Думаю...", color: "bg-yellow-500", pulse: true },
  speaking: { label: "Говорю...", color: "bg-violet-500", pulse: true },
};

export default function StatusIndicator({ status }: StatusIndicatorProps) {
  const config = statusConfig[status];

  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-black/30 backdrop-blur-md rounded-full">
      <div className="relative">
        <div className={`w-3 h-3 rounded-full ${config.color}`} />
        {config.pulse && (
          <div
            className={`absolute inset-0 w-3 h-3 rounded-full ${config.color} animate-ping opacity-75`}
          />
        )}
      </div>
      <span className="text-white text-sm font-medium">{config.label}</span>
    </div>
  );
}
