import { NextResponse } from "next/server";

import {
  clearSessionCookieOptions,
  getAdminSession,
  recordAdminAction,
} from "@/server/auth/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = (await getAdminSession()) ?? "unknown";
  await recordAdminAction(actor, "admin.logout", null);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(clearSessionCookieOptions());
  return response;
}