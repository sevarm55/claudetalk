export interface WidgetConfig {
  id: string;
  businessName: string;
  systemPrompt: string;
  greeting: string;
  language: string; // e.g. "ru-RU", "en-US", "hy-AM"
  primaryColor: string; // hex color
  position: "bottom-right" | "bottom-left";
  elevenLabsVoiceId?: string;
  createdAt: string;
}
