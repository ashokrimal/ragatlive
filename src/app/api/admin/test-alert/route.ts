import { NextResponse } from "next/server";
import { alertConfig, buildAlertParams } from "@/server/alerts";
import { sendWhatsAppTemplate } from "@/features/whatsapp/client";
import { bearerMatches } from "@/server/auth/cron";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return bearerMatches(request.headers.get("authorization"), secret);
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const to = String(body.to ?? "").trim();
  if (!to) {
    return NextResponse.json(
      { error: "Provide a recipient number in `to`." },
      { status: 400 },
    );
  }

  const config = alertConfig();
  if (!config.configured || !config.template) {
    return NextResponse.json(
      { error: "Donor alerts are not configured." },
      { status: 409 },
    );
  }

  const origin =
    (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "") ||
    "http://localhost:3000";
  const params = buildAlertParams(
    {
      bloodGroup: "O+",
      unitsNeeded: 2,
      hospitalName: "Test Hospital",
      city: "Kathmandu",
      shortCode: "R000",
    } as never,
    origin,
  );

  const result = await sendWhatsAppTemplate(
    to,
    config.template,
    config.language,
    params,
  );

  return NextResponse.json(
    {
      ok: result.ok,
      messageId: result.messageId,
      template: config.template,
      language: config.language,
      params,
    },
    { status: result.ok ? 200 : 502 },
  );
}