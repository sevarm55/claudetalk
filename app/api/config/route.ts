import { NextRequest, NextResponse } from "next/server";
import { getWidgetConfig, saveWidgetConfig, createWidgetConfig } from "@/lib/widget-store";

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");

  if (!key) {
    return NextResponse.json({ error: "key required" }, { status: 400 });
  }

  const config = getWidgetConfig(key);
  if (!config) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // Return public-safe config (no API keys)
  return NextResponse.json({
    id: config.id,
    businessName: config.businessName,
    greeting: config.greeting,
    language: config.language,
    primaryColor: config.primaryColor,
    position: config.position,
  }, {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (body.action === "create") {
    const config = createWidgetConfig(body.businessName || "Мой бизнес");
    return NextResponse.json(config);
  }

  if (body.id) {
    const existing = getWidgetConfig(body.id);
    if (!existing) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }

    const updated = { ...existing, ...body, id: existing.id, createdAt: existing.createdAt };
    saveWidgetConfig(updated);
    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: "invalid request" }, { status: 400 });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
