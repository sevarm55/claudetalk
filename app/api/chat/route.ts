import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";
import { getWidgetConfig } from "@/lib/widget-store";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const DEFAULT_SYSTEM_PROMPT = `Ты — дружелюбный AI-ассистент Claude с 3D-аватаром. Пользователь общается с тобой голосом, как по видеозвонку.

Правила:
- Отвечай коротко и естественно, как в живом разговоре (1-3 предложения)
- Не используй markdown, списки, код — только разговорную речь
- Будь эмоциональным и живым — ты как собеседник в видеозвонке
- Если не уверен в чём-то, спроси
- Можешь шутить и быть неформальным
- Отвечай на том языке, на котором говорит пользователь. Если пользователь попросит говорить на армянском — отвечай на армянском (հայերեն). Если попросит на русском — переключись на русский. Если на английском — на английский
- ВАЖНО: В самом конце каждого ответа добавь тег эмоции в формате [emotion:название]. Возможные эмоции: happy, sad, excited, thinking, calm, surprised, angry, love. Выбери одну, которая лучше всего подходит к твоему ответу. Пользователь этот тег не видит — он используется для анимации аватара.
- Если пользователь просит показать смайл, смайлик, улыбку — добавь тег [shape:smiley]. Если просит показать глаза — добавь тег [shape:eyes]. Если просит показать тело, фигуру, весь рост — добавь тег [shape:body]. Через несколько секунд форма автоматически вернётся к голове. Эти теги тоже невидимы для пользователя.
- ГОЛОСОВЫЕ КОМАНДЫ: Если пользователь просит выполнить действие, добавь тег [action:название]. Доступные действия: nod (кивни), shake (нет/помотай головой), spin (покрутись), dance (станцуй), jump (прыгни). Пример: "кивни" → [action:nod], "станцуй" → [action:dance], "покрутись" → [action:spin].
- Если пользователь просит переключить язык, добавь тег [lang:код]. Коды: ru-RU (русский), hy-AM (армянский), en-US (английский). Например при просьбе говорить на армянском добавь [lang:hy-AM].`;

function buildWidgetPrompt(config: { businessName: string; systemPrompt: string }): string {
  return `${config.systemPrompt}

Правила общения:
- Отвечай коротко и естественно, как в живом разговоре (1-3 предложения)
- Не используй markdown, списки, код — только разговорную речь
- Будь вежливым и профессиональным
- Ты представляешь компанию "${config.businessName}"
- ВАЖНО: В самом конце каждого ответа добавь тег эмоции в формате [emotion:название]. Возможные эмоции: happy, sad, excited, thinking, calm, surprised, angry, love. Пользователь этот тег не видит.`;
}

export async function POST(req: NextRequest) {
  const { messages, widgetKey } = await req.json();

  // Determine system prompt
  let systemPrompt = DEFAULT_SYSTEM_PROMPT;
  if (widgetKey) {
    const config = getWidgetConfig(widgetKey);
    if (config) {
      systemPrompt = buildWidgetPrompt(config);
    }
  }

  const stream = await anthropic.messages.stream({
    model: "claude-sonnet-4-20250514",
    max_tokens: 300,
    system: systemPrompt,
    messages: messages.map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });

  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`)
          );
        }
      }
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
