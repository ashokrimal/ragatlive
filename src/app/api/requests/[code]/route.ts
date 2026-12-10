import { NextResponse } from "next/server";
import { closeContactRelaysForRequest, countDonorOffers, countDonorResponses, getActiveRequestForWaId, getRequestAlertDelivery, getRequestByCode, setRequestStatus } from "@/server/db";
import { toPublicRequest } from "@/shared/serialize";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";
import { buildShareMessage } from "@/shared/share";
import crypto from "node:crypto";
import { lastFour, requestOrigin } from "@/shared/utils";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  const attempt = await rateLimit(
    `lookup:${clientIp(request)}`,
    LIMITS.requestLookupPerIp,
  );
  if (!attempt.allowed) {
    return rateLimited(attempt, "Too many lookups. Please wait a few minutes.");
  }
  const found = await getRequestByCode(code);
  if (!found) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  const foundRequest = found;
  const responded =
    (await countDonorResponses(foundRequest.id).catch(() => 0)) +
    (await countDonorOffers(foundRequest.id).catch(() => 0));
  const alerts = await getRequestAlertDelivery(foundRequest.id).catch(() => null);
  return NextResponse.json(
    { request: toPublicRequest(foundRequest, responded), alerts },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request, { params }: Context) {
  const { code } = await params;
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const existing = await getRequestByCode(code);
  if (!existing) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  if (existing.status !== "ACTIVE") {
    return NextResponse.json(
      { error: `This request is already ${existing.status.toLowerCase()}.` },
      { status: 409 },
    );
  }

  const action = body.action;
  if (action !== "FULFILLED" && action !== "CANCELLED") {
    return NextResponse.json(
      { error: "action must be FULFILLED or CANCELLED." },
      { status: 400 },
    );
  }

  // Closing a request is gated on a secret token issued at creation time.
  // Legacy rows that predate the token (close_token_hash is null) fall back
  // to the old last-4-digits check so they can still be closed.
  const hasToken = Boolean(existing.closeTokenHash);
  if (hasToken) {
    const attempt = await rateLimit(
      `close:${existing.shortCode}:${clientIp(request)}`,
      LIMITS.fulfilAttemptPerCode,
    );
    if (!attempt.allowed) {
      return rateLimited(
        attempt,
        "Too many attempts for this request. Please wait a few minutes.",
      );
    }

    const provided = String(body.closeToken ?? "").trim();
    const providedHash = provided
      ? crypto.createHash("sha256").update(provided).digest("hex")
      : "";
    const stored = existing.closeTokenHash ?? "";
    const match =
      providedHash.length === stored.length &&
      crypto.timingSafeEqual(
        Buffer.from(providedHash, "hex"),
        Buffer.from(stored, "hex"),
      );
    if (!provided || !match) {
      return NextResponse.json(
        {
          error: "This link is missing the secret close token for the request.",
          field: "closeToken",
        },
        { status: 403 },
      );
    }
  } else if (action === "FULFILLED") {
    const attempt = await rateLimit(
      `verify:${existing.shortCode}:${clientIp(request)}`,
      LIMITS.fulfilAttemptPerCode,
    );
    if (!attempt.allowed) {
      return rateLimited(
        attempt,
        "Too many attempts for this request. Please wait a few minutes.",
      );
    }

    const verify = String(body.verifyLast4 ?? "").replace(/\D/g, "");
    if (!verify || verify !== lastFour(existing.contactPhone)) {
      return NextResponse.json(
        {
          error:
            "Those digits don't match the contact number used to post this request.",
          field: "verifyLast4",
        },
        { status: 403 },
      );
    }
  }

  const updated = await setRequestStatus(existing.shortCode, action);
  await closeContactRelaysForRequest(existing.id).catch(() => undefined);
  if (!updated) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const origin = requestOrigin(request);
  return NextResponse.json({
    request: toPublicRequest(updated),
    shareMessage: buildShareMessage(updated, origin),
  });
}

/** Used by the WhatsApp bot to close the sender's live request without a code. */
export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const waId = String(body.waId ?? "");
  const found = await getActiveRequestForWaId(waId);
  if (!found) {
    return NextResponse.json({ error: "No active request for this number." }, { status: 404 });
  }
  const updated = await setRequestStatus(found.shortCode, "FULFILLED");
  await closeContactRelaysForRequest(found.id).catch(() => undefined);
  return NextResponse.json({ request: updated ? toPublicRequest(updated) : null });
}
