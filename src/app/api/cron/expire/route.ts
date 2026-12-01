import { NextResponse } from "next/server";
import { expireStale } from "@/lib/db";
import { pruneProcessedWhatsAppMessages } from "@/lib/whatsapp/idempotency";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const expired = await expireStale();
  await pruneProcessedWhatsAppMessages();
  return NextResponse.json({
    ok: true,
    expired,
    ranAt: new Date().toISOString(),
    note: "ACTIVE requests older than 24h are marked EXPIRED and their numbers hidden.",
  });
}

export const POST = GET;
