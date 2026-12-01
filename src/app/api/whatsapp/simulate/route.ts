import { NextResponse } from "next/server";
import { getActiveRequestForWaId } from "@/lib/db";
import { toPublicRequest } from "@/lib/serialize";
import { handleIncomingMessage } from "@/lib/whatsapp/handlers";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/utils";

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

  const waId = normalizePhone(String(body.waId ?? "+9779800000001"));
  const text = String(body.text ?? "").trim().slice(0, 2000);
  if (!waId) {
    return NextResponse.json({ error: "Enter a valid Nepali WhatsApp number." }, { status: 400 });
  }
  const perIp = await rateLimit(`whatsapp-sim-ip:${clientIp(request)}`, LIMITS.whatsappSimulatorPerIp);
  if (!perIp.allowed) return rateLimited(perIp, "The demo is receiving too many messages from this connection. Try again shortly.");
  const perSender = await rateLimit(`whatsapp-sim-sender:${waId}`, LIMITS.whatsappMessagePerSender);
  if (!perSender.allowed) return rateLimited(perSender, "This demo number has reached its hourly message limit.");
  if (!text) {
    return NextResponse.json({ error: "Message text is required." }, { status: 400 });
  }

  const origin = new URL(request.url).origin;
  const result = await handleIncomingMessage(waId, text, origin);
  const active = await getActiveRequestForWaId(waId);

  return NextResponse.json({
    replies: result.replies,
    interactive: result.interactive ?? null,
    code: result.code ?? null,
    activeRequest: active ? toPublicRequest(active) : null,
    botNumber: process.env.WHATSAPP_BOT_NUMBER ?? "",
  });
}
