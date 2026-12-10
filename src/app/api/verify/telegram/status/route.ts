import { NextResponse } from "next/server";
import { telegramVerificationStatus } from "@/server/db";

export const dynamic = "force-dynamic";

/** The donor form polls this while the donor shares their number in Telegram. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json({ error: "Missing token." }, { status: 400 });
  }

  const status = await telegramVerificationStatus(token);
  if (!status) {
    return NextResponse.json(
      { verified: false, expired: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
}
