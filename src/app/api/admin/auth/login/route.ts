import { NextResponse } from "next/server";

import { isAdminEmail, createMagicLinkToken } from "@/server/auth/admin";
import { sendTransactionalEmail } from "@/server/email/client";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { email?: string; next?: string } = {};
  try {
    body = (await request.json()) as { email?: string; next?: string };
  } catch {
    body = {};
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const next =
    typeof body.next === "string" && body.next.startsWith("/")
      ? body.next
      : "/admin";

  // Do not reveal whether an address is an admin.
  if (!email || !isAdminEmail(email)) {
    return NextResponse.json({ ok: true });
  }

  const token = createMagicLinkToken(email, next);
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    new URL(request.url).origin;
  const link = new URL("/api/admin/auth/verify", origin);
  link.searchParams.set("token", token);

  const result = await sendTransactionalEmail({
    to: email,
    subject: "Your RagatLive admin sign-in link",
    text: `Sign in to RagatLive admin: ${link.toString()}\nThis link expires in 15 minutes.`,
    html: `<p>Sign in to RagatLive admin:</p><p><a href="${link.toString()}">${link.toString()}</a></p><p>This link expires in 15 minutes.</p>`,
  });

  if (!result.ok && process.env.NODE_ENV !== "production") {
    return NextResponse.json({ ok: true, devLink: link.toString() });
  }
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: "Could not send the sign-in email." },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true });
}