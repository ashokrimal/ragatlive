import { getActiveCountryPack } from "@/data/countries";
import { NextResponse } from "next/server";
import { startWhatsAppVerification } from "@/server/db";
import { whatsappBot } from "@/server/bot-links";
import { normalizePhone } from "@/shared/utils";
import { clientIp, rateLimit } from "@/server/rate-limit";

const COUNTRY = getActiveCountryPack();

export const dynamic = "force-dynamic";

/**
 * Start a free phone check through WhatsApp. The response carries a `wa.me`
 * link with a one-time token; the number is proven only when the message
 * arrives from that number.
 */
export async function POST(request: Request) {
  const perIp = await rateLimit(`wa-verify-ip:${clientIp(request)}`, {
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!perIp.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const phone = normalizePhone(String(body.phone ?? "").trim());
  if (!phone) {
    return NextResponse.json(
      { error: `Enter a valid ${COUNTRY.demonym} mobile number (${COUNTRY.phone.placeholderHint}).`, field: "phone" },
      { status: 400 },
    );
  }

  const perPhone = await rateLimit(`wa-verify-phone:${phone}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!perPhone.allowed) {
    return NextResponse.json(
      { error: "Too many links for this number. Try again later." },
      { status: 429 },
    );
  }

  const bot = whatsappBot();
  if (!bot) {
    return NextResponse.json(
      { error: "WhatsApp is not set up on this deployment." },
      { status: 503 },
    );
  }

  const { token, expiresAt } = await startWhatsAppVerification(phone);
  return NextResponse.json({
    ok: true,
    url: `${bot.href}?text=${encodeURIComponent(`VERIFY ${token}`)}`,
    token,
    expiresAt,
  });
}
