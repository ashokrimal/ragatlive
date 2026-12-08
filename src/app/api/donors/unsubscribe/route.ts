import { NextResponse } from "next/server";
import { optOutDonorEmail } from "@/server/db";
import { verifyEmailOptOutToken } from "@/server/email/unsubscribe-token";
import { maskEmail } from "@/shared/utils";

export const dynamic = "force-dynamic";

/**
 * Signed email opt-out endpoint. Supports both JSON calls from the
 * `/donor/unsubscribe` UI and RFC 8058 `List-Unsubscribe=One-Click` POSTs.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("token")?.trim() ?? "";

  if (!token) {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as {
        token?: unknown;
      } | null;
      if (typeof body?.token === "string") {
        token = body.token.trim();
      }
    }
  }

  const verified = verifyEmailOptOutToken(token);
  if (!verified) {
    return NextResponse.json(
      { error: "Invalid or expired opt-out link." },
      { status: 400 },
    );
  }

  const updated = await optOutDonorEmail(verified.phone, verified.email);
  if (!updated) {
    return NextResponse.json(
      { error: "No matching donor email subscription found." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    emailOptIn: updated.emailOptIn,
    emailMasked: maskEmail(updated.email),
  });
}
