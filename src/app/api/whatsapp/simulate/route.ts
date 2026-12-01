import { NextResponse } from "next/server";
import { getActiveRequestForWaId } from "@/lib/db";
import { toPublicRequest } from "@/lib/serialize";
import { handleIncomingMessage } from "@/lib/whatsapp/handlers";

export const dynamic = "force-dynamic";

/**
 * Demo endpoint: runs the exact same handler as the Meta webhook, so the
 * WhatsApp flow can be tested in the browser without Cloud API credentials.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const waId = String(body.waId ?? "").trim() || "+9779800000001";
  const text = String(body.text ?? "").trim();
  if (!text) {
    return NextResponse.json({ error: "Message text is required." }, { status: 400 });
  }

  const origin = new URL(request.url).origin;
  const result = await handleIncomingMessage(waId, text, origin);
  const active = await getActiveRequestForWaId(
    waId.startsWith("+") ? waId : `+${waId.replace(/\D/g, "")}`,
  );

  return NextResponse.json({
    replies: result.replies,
    interactive: result.interactive ?? null,
    code: result.code ?? null,
    activeRequest: active ? toPublicRequest(active) : null,
    botNumber: process.env.WHATSAPP_BOT_NUMBER ?? "",
  });
}
