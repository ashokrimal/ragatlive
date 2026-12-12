import { NextResponse } from "next/server";
import { z } from "zod";

import { handleIncomingMessage } from "@/features/whatsapp/handlers";
import { isLang } from "@/shared/i18n";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

function requestOrigin(request: Request): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "")
    .trim()
    .replace(/\/$/, "");
  if (configured) return configured;

  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    return `${proto}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

const chatSchema = z.object({
  // 24 hex characters keep "web:" + id inside the varchar(30) wa_id columns.
  sessionId: z.string().regex(/^[A-Za-z0-9-]{8,24}$/),
  message: z.string().trim().min(1).max(1000),
  // UI language chosen in the site header; lets SCHEDULE replies use the
  // same language as the page instead of guessing from the message text.
  lang: z.string().trim().max(8).optional(),
});

/**
 * The website chat uses the same brain as WhatsApp, Telegram and Discord.
 * The browser gets an opaque session id; the server namespaces it as
 * "web:<id>" so the existing session store and donor records can link it.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Send a message and a valid chat session.",
        errors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 },
    );
  }

  const { sessionId, message, lang } = parsed.data;
  const perSession = await rateLimit(
    `chat-session:${sessionId}`,
    LIMITS.webChatPerSession,
  );
  if (!perSession.allowed) {
    return rateLimited(
      perSession,
      "Too many chat messages. Please wait a minute and try again.",
    );
  }

  const perIp = await rateLimit(
    `chat-ip:${clientIp(request)}`,
    LIMITS.webChatPerIp,
  );
  if (!perIp.allowed) {
    return rateLimited(
      perIp,
      "Too many chat messages from this connection. Please wait and try again.",
    );
  }

  try {
    const origin = requestOrigin(request);
    const result = await handleIncomingMessage(
      `web:${sessionId}`,
      message,
      origin,
      null,
      "WEB",
      lang && isLang(lang) ? lang : undefined,
    );

    return NextResponse.json(
      {
        replies: result.replies,
        code: result.code ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ragatlive] web chat failed", error);
    return NextResponse.json(
      { error: "The assistant is unavailable right now. Please try again." },
      { status: 500 },
    );
  }
}
