import { getActiveCountryPack } from "@/data/countries";
import { NextResponse } from "next/server";
import { startTelegramVerification } from "@/server/db";
import { telegramBot } from "@/server/bot-links";
import { normalizePhone } from "@/shared/utils";
import { clientIp, rateLimit } from "@/server/rate-limit";

const COUNTRY = getActiveCountryPack();

export const dynamic = "force-dynamic";

/**
 * Start a free phone check through Telegram. The response carries a one-time
 * deep link; the donor's number is only proven when the bot receives their own
 * shared contact.
 */
export async function POST(request: Request) {
  const perIp = await rateLimit(`tg-verify-ip:${clientIp(request)}`, {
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

  const perPhone = await rateLimit(`tg-verify-phone:${phone}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!perPhone.allowed) {
    return NextResponse.json(
      { error: "Too many links for this number. Try again later." },
      { status: 429 },
    );
  }

  const bot = telegramBot();
  if (!bot) {
    return NextResponse.json(
      { error: "Telegram is not set up on this deployment." },
      { status: 503 },
    );
  }

  const { token, expiresAt } = await startTelegramVerification(phone);
  return NextResponse.json({
    ok: true,
    url: `${bot.href}?start=verify_${token}`,
    token,
    expiresAt,
  });
}
