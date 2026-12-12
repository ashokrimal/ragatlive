import { NextResponse } from "next/server";
import { renewRequestByToken } from "@/server/db";
import { toPublicRequest } from "@/shared/serialize";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

/**
 * One-tap renew from the WhatsApp reminder. The token is single use: the
 * database clears its hash in the same update that adds 24 hours. No account
 * or phone number is needed, so the link works for the person who posted it.
 */
export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  const attempt = await rateLimit(
    `renew:${code.trim().toUpperCase()}:${clientIp(request)}`,
    LIMITS.renewPerCode,
  );
  if (!attempt.allowed) {
    return rateLimited(attempt, "Too many renew attempts. Please wait a few minutes.");
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const token = String(body.token ?? "").trim();
  if (!token) {
    return NextResponse.json({ error: "This renew link has no token." }, { status: 400 });
  }

  const updated = await renewRequestByToken(code, token);
  if (!updated) {
    return NextResponse.json(
      {
        error:
          "This renew link is invalid, has already been used, or the request is closed.",
      },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { request: toPublicRequest(updated) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
