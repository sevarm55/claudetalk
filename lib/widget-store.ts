import fs from "fs";
import path from "path";
import { WidgetConfig } from "@/types/widget";

const DATA_FILE = path.join(process.cwd(), "data", "widgets.json");

function readAll(): Record<string, WidgetConfig> {
  try {
    const data = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return {};
  }
}

function writeAll(data: Record<string, WidgetConfig>) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

export function getWidgetConfig(id: string): WidgetConfig | null {
  const all = readAll();
  return all[id] || null;
}

export function saveWidgetConfig(config: WidgetConfig): void {
  const all = readAll();
  all[config.id] = config;
  writeAll(all);
}

export function createWidgetConfig(businessName: string): WidgetConfig {
  const id = crypto.randomUUID();
  const config: WidgetConfig = {
    id,
    businessName,
    systemPrompt: `Ты — AI-ресепшн компании "${businessName}". Отвечай коротко и помогай клиентам: запись, информация, ответы на вопросы. Будь вежливым и профессиональным.`,
    greeting: `Здравствуйте! Добро пожаловать в ${businessName}. Чем могу помочь?`,
    language: "ru-RU",
    primaryColor: "#7c3aed",
    position: "bottom-right",
    createdAt: new Date().toISOString(),
  };
  saveWidgetConfig(config);
  return config;
}

export function listWidgets(): WidgetConfig[] {
  return Object.values(readAll());
}
