import { NextResponse } from "next/server";

import {
  createSessionValue,
  recordAdminAction,
  sessionCookieOptions,
  verifyMagicLinkToken,
} from "@/server/auth/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  const verified = token ? verifyMagicLinkToken(token) : null;
  if (!verified) {
    return NextResponse.redirect(new URL("/admin/login?error=invalid", request.url));
  }

  const value = createSessionValue(verified.email);
  const response = NextResponse.redirect(new URL(verified.next, request.url));
  response.cookies.set(sessionCookieOptions(value, 8 * 60 * 60));
  await recordAdminAction(verified.email, "admin.login", null);
  return response;
}