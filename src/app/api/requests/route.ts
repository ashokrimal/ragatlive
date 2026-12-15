import { NextResponse } from "next/server";
import { HONEYPOT_FIELD, honeypotTripped } from "@/shared/anti-abuse";
import { getStats, listRequests } from "@/server/db";
import { parseRequestFilters } from "@/shared/request-filters";
import { toPublicRequest } from "@/shared/serialize";
import { buildShareMessage } from "@/shared/share";
import { boardListPerIp, clientIp, rateLimit, rateLimited } from "@/server/rate-limit";
import { createBloodRequest } from "@/features/requests/service";
import { requestInputSchema } from "@/features/requests/schema";
import { z } from "zod";
import { BLOOD_GROUPS } from "@/shared/types";
import { requestOrigin } from "@/shared/utils";

export const dynamic = "force-dynamic";

/**
 * Filtered, paged board. Filtering happens in SQL: the board polls this every
 * 10 seconds, so it must never scan or serialise the whole table.
 */
export async function GET(request: Request) {
  const attempt = await rateLimit(`board:${clientIp(request)}`, boardListPerIp);
  if (!attempt.allowed) {
    return rateLimited(attempt, "Too many lookups. Please wait a minute.");
  }
  const url = new URL(request.url);
  const filters = parseRequestFilters(url.searchParams);
  const [page, stats] = await Promise.all([
    listRequests(filters),
    getStats(),
  ]);

  return NextResponse.json(
    { requests: page.requests.map(toPublicRequest), stats, total: page.total },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Thin by design: parse, screen the honeypot, hand off to the shared service
 * and translate its outcome into a response. Every rule about whether a
 * request may exist lives in `features/requests/service.ts`, which the
 * WhatsApp bot calls too.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // The hidden field is invisible to a person and never filled in by one.
  // Answering generically means a bot learns nothing from the rejection.
  if (honeypotTripped(body[HONEYPOT_FIELD])) {
    return NextResponse.json(
      { error: "This request could not be accepted." },
      { status: 400 },
    );
  }

  const parsed = requestInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fix the highlighted fields.",
        errors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 },
    );
  }

  const origin = requestOrigin(request);
  const outcome = await createBloodRequest(parsed.data as Record<string, unknown>, {
    channel: "WEB",
    origin,
    ip: clientIp(request),
  });

  if (!outcome.ok) {
    switch (outcome.reason) {
      case "invalid":
        return NextResponse.json(
          { error: "Please fix the highlighted fields.", errors: outcome.fieldErrors },
          { status: 400 },
        );
      case "duplicate":
        return NextResponse.json({ error: outcome.message }, { status: 409 });
      case "rate-limited":
        return NextResponse.json(
          { error: outcome.message, retryAfterSeconds: outcome.retryAfterSeconds },
          {
            status: 429,
            headers: {
              "Cache-Control": "no-store",
              "Retry-After": String(outcome.retryAfterSeconds),
            },
          },
        );
      case "too-many-active":
        return NextResponse.json({ error: outcome.message }, { status: 429 });
    }
  }

  const { request: created, alerts } = outcome;

  return NextResponse.json(
    {
      request: toPublicRequest(created),
      shareUrl: `${origin}/r/${created.shortCode}?token=${created.closeToken}`,
      shareMessage: buildShareMessage(created, origin),
      closeToken: created.closeToken,
      availableGroups: BLOOD_GROUPS,
      donorAlerts: {
        configured: alerts.configured,
        sent: alerts.sent,
        telegramSent: alerts.telegramSent,
        emailConfigured: Boolean(alerts.email?.configured),
        emailSent: alerts.email?.sent ?? 0,
      },
    },
    { status: 201 },
  );
}
