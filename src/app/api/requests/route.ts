import { NextResponse } from "next/server";
import {
  HONEYPOT_FIELD,
  duplicateRequestMessage,
  honeypotTripped,
} from "@/lib/anti-abuse";
import { dispatchDonorAlerts } from "@/lib/alerts";
import {
  countActiveRequestsForPhone,
  createRequest,
  findRecentDuplicateRequest,
  getStats,
  listRequests,
} from "@/server/db";
import { parseRequestFilters } from "@/lib/request-filters";
import { toPublicRequest } from "@/lib/serialize";
import { buildShareMessage } from "@/lib/share";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/lib/rate-limit";
import { BLOOD_GROUPS, URGENCIES, type BloodGroup, type Urgency } from "@/lib/types";
import { isBloodGroup, normalizePhone, requestOrigin } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * Filtered, paged board. Filtering happens in SQL: the board polls this every
 * 10 seconds, so it must never scan or serialise the whole table.
 */
export async function GET(request: Request) {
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

  const bloodGroup = body.bloodGroup;
  if (!isBloodGroup(bloodGroup)) {
    return NextResponse.json(
      { error: "Choose a valid blood group.", field: "bloodGroup" },
      { status: 400 },
    );
  }

  const hospitalName = String(body.hospitalName ?? "").trim();
  const district = String(body.district ?? "").trim();
  const city = String(body.city ?? "").trim();
  const contactRaw = String(body.contactPhone ?? "").trim();
  const notes = String(body.notes ?? "").trim().slice(0, 300);
  const patientName = String(body.patientName ?? "").trim().slice(0, 100);
  const units = Number(body.unitsNeeded ?? 1);
  const urgency = URGENCIES.includes(body.urgency as Urgency)
    ? (body.urgency as Urgency)
    : "URGENT";

  const errors: Record<string, string> = {};
  if (hospitalName.length < 2) errors.hospitalName = "Hospital name is required.";
  if (district.length < 2) errors.district = "Choose a district.";
  const phone = normalizePhone(contactRaw);
  if (!phone) errors.contactPhone = "Enter a valid Nepali mobile number (98XXXXXXXX).";
  if (!Number.isFinite(units) || units < 1 || units > 10) {
    errors.unitsNeeded = "Units must be between 1 and 10.";
  }
  if (Object.keys(errors).length > 0 || !phone) {
    return NextResponse.json({ error: "Please fix the highlighted fields.", errors }, { status: 400 });
  }

  // Spam guard: a short window per number and per client address.
  const perPhone = await rateLimit(
    `create:${phone}`,
    LIMITS.createRequestPerPhone,
  );
  if (!perPhone.allowed) {
    return rateLimited(
      perPhone,
      "Too many requests from this number. Please wait a few minutes and try again.",
    );
  }
  const perPhoneDay = await rateLimit(
    `create-day:${phone}`,
    LIMITS.createRequestPerPhoneDaily,
  );
  if (!perPhoneDay.allowed) {
    return rateLimited(
      perPhoneDay,
      "Too many requests from this number today. Please wait before posting another.",
    );
  }
  const perIp = await rateLimit(
    `create-ip:${clientIp(request)}`,
    LIMITS.createRequestPerIp,
  );
  if (!perIp.allowed) {
    return rateLimited(
      perIp,
      "Too many requests from this connection. Please wait a few minutes and try again.",
    );
  }

  // A second copy of the same request is noise on the board and wastes donor
  // alerts. Point the requester at the request they already have instead.
  const duplicate = await findRecentDuplicateRequest({
    phone,
    bloodGroup,
    district,
    hospitalName,
  });
  if (duplicate) {
    return NextResponse.json(
      { error: duplicateRequestMessage(duplicate) },
      { status: 409 },
    );
  }

  // Basic anti-spam: no more than 3 live requests per phone number.
  const activeForPhone = await countActiveRequestsForPhone(phone);
  if (activeForPhone >= 3) {
    return NextResponse.json(
      {
        error:
          "This number already has 3 active requests. Close one before posting another.",
      },
      { status: 429 },
    );
  }

  const created = await createRequest({
    bloodGroup: bloodGroup as BloodGroup,
    unitsNeeded: Math.round(units),
    urgency,
    patientName,
    hospitalName,
    city: city || district,
    district,
    contactPhone: phone,
    notes,
    source: "WEB",
    requesterWaId: phone,
  });

  const origin = requestOrigin(request);

  // Notify matching donors when a template is approved. A failed alert never
  // blocks the post itself.
  const alerts = await dispatchDonorAlerts(created, origin);

  return NextResponse.json(
    {
      request: toPublicRequest(created),
      shareUrl: `${origin}/r/${created.shortCode}`,
      shareMessage: buildShareMessage(created, origin),
      availableGroups: BLOOD_GROUPS,
      donorAlerts: {
        configured: alerts.configured,
        sent: alerts.sent,
        emailConfigured: Boolean(alerts.email?.configured),
        emailSent: alerts.email?.sent ?? 0,
      },
    },
    { status: 201 },
  );
}
