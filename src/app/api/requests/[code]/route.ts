import { NextResponse } from "next/server";
import { closeContactRelaysForRequest, countDonorOffers, countDonorResponses, getActiveRequestForWaId, getDonorByPhone, getRequestAlertDelivery, getRequestByCode, listDonorResponses, setRequestStatus, setRequestOutcome, setRequestOutcomeByDonor, updateRequestManage } from "@/server/db";
import { sendWhatsAppText } from "@/features/whatsapp/client";
import { dictionaries } from "@/shared/i18n";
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
  const action = String(body.action ?? "");

  const outcomeActions = new Set([
    "SET_OUTCOME",
    "MARK_ARRANGED",
    "MARK_NOT_ARRANGED",
    "OUTCOME",
    "RECORD_OUTCOME",
  ]);
  if (existing.status !== "ACTIVE" && !outcomeActions.has(action)) {
    return NextResponse.json(
      { error: `This request is already ${existing.status.toLowerCase()}.` },
      { status: 409 },
    );
  }

  const manageActions = new Set([
    "FULFILLED",
    "CANCELLED",
    "UPDATE_UNITS",
    "EXTEND",
    "SET_ARRANGED",
    "SET_OUTCOME",
    "MARK_ARRANGED",
    "MARK_NOT_ARRANGED",
    "OUTCOME",
    "RECORD_OUTCOME",
  ]);
  if (!manageActions.has(action)) {
    return NextResponse.json(
      { error: "Unsupported action." },
      { status: 400 },
    );
  }
  const isClose = action === "FULFILLED" || action === "CANCELLED";
  const donorPhone = String(body.donorPhone ?? body.phone ?? "").trim();
  const isOutcomeAction = outcomeActions.has(action);

  // Closing a request is gated on a secret token issued at creation time.
  // Legacy rows that predate the token (close_token_hash is null) fall back
  // to the old last-4-digits check so they can still be closed.
  const hasToken = Boolean(existing.closeTokenHash);
  const useDonorMarking = isOutcomeAction && donorPhone.length > 0 && !String(body.closeToken ?? "").trim();
  if (!useDonorMarking) {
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
  }
  } else if (!isClose && !useDonorMarking) {
    return NextResponse.json(
      { error: "This request predates manage links." },
      { status: 403 },
    );
  } else if (isClose && action === "FULFILLED") {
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

  let updated: Awaited<ReturnType<typeof setRequestStatus>> = null;
  if (isClose) {
    updated = await setRequestStatus(
      existing.shortCode,
      action as "FULFILLED" | "CANCELLED",
    );
    await closeContactRelaysForRequest(existing.id).catch(() => undefined);
  } else if (action === "UPDATE_UNITS") {
    const units = Number(body.unitsNeeded);
    if (!Number.isFinite(units) || units < 1) {
      return NextResponse.json(
        { error: "unitsNeeded must be a positive number." },
        { status: 400 },
      );
    }
    updated = await updateRequestManage(existing.shortCode, {
      unitsNeeded: units,
    });
  } else if (action === "EXTEND") {
    const hours = Number(body.hours ?? 24);
    updated = await updateRequestManage(existing.shortCode, {
      extendHours: Number.isFinite(hours) && hours > 0 ? hours : 24,
    });
  } else if (action === "SET_ARRANGED") {
    const arranged = Number(body.unitsArranged);
    if (!Number.isFinite(arranged) || arranged < 0) {
      return NextResponse.json(
        { error: "unitsArranged must be a non-negative number." },
        { status: 400 },
      );
    }
    updated = await updateRequestManage(existing.shortCode, {
      unitsArranged: arranged,
    });
  } else if (outcomeActions.has(action)) {
    let outcomeValue: unknown = body.outcome ?? body.arranged ?? body.result ?? body.value;
    if (action === "MARK_ARRANGED") outcomeValue = "ARRANGED";
    if (action === "MARK_NOT_ARRANGED") outcomeValue = "NOT_ARRANGED";
    if (useDonorMarking) {
      updated = await setRequestOutcomeByDonor(existing.shortCode, donorPhone, outcomeValue);
    } else {
      updated = await setRequestOutcome(existing.shortCode, outcomeValue);
    }
    if (!updated) {
      return NextResponse.json(
        { error: "outcome must be arranged or not_arranged." },
        { status: 400 },
      );
    }
  }

  if (!updated) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const origin = requestOrigin(request);
  if (updated?.outcome === "ARRANGED" && existing?.outcome !== "ARRANGED") {
    if (useDonorMarking && donorPhone) {
      const donor = await getDonorByPhone(donorPhone).catch(() => null);
      if (donor) {
        await sendWhatsAppText(
          donor.waId || donor.phone,
          `${dictionaries.en.donorForm.donationProofMessage} ${origin}/donors/${donor.id}/certificate`,
        ).catch(() => undefined);
      }
    } else {
      const responses = await listDonorResponses(updated.id).catch(() => []);
      for (const response of responses) {
        const donor = await getDonorByPhone(response.phone).catch(() => null);
        if (!donor) continue;
        await sendWhatsAppText(
          donor.waId || donor.phone,
          `${dictionaries.en.donorForm.donationProofMessage} ${origin}/donors/${donor.id}/certificate`,
        ).catch(() => undefined);
      }
    }
  }
  return NextResponse.json({
    request: toPublicRequest(updated, (await countDonorResponses(updated.id).catch(() => 0)) + (await countDonorOffers(updated.id).catch(() => 0))),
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
