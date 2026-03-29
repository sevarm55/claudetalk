import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { text, widgetKey } = await req.json();

  if (!text) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  // Use custom voice if widget has one configured
  let voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (widgetKey) {
    const { getWidgetConfig } = await import("@/lib/widget-store");
    const config = getWidgetConfig(widgetKey);
    if (config?.elevenLabsVoiceId) {
      voiceId = config.elevenLabsVoiceId;
    }
  }

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": process.env.ELEVENLABS_API_KEY!,
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.5,
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    return NextResponse.json(
      { error: `ElevenLabs error: ${error}` },
      { status: response.status }
    );
  }

  const audioBuffer = await response.arrayBuffer();

  return new Response(audioBuffer, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-cache",
    },
  });
}
