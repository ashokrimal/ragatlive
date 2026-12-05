import { NextResponse } from "next/server";
import { dispatchDonorAlerts } from "@/lib/alerts";
import { createRequest, getStats, listRequests } from "@/lib/db";
import { toPublicRequest } from "@/lib/serialize";
import { buildShareMessage } from "@/lib/share";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/lib/rate-limit";
import { BLOOD_GROUPS, URGENCIES, type BloodGroup, type Urgency } from "@/lib/types";
import { isBloodGroup, normalizePhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const district = url.searchParams.get("district");
  const bloodGroup = url.searchParams.get("bloodGroup");
  const status = url.searchParams.get("status");
  const urgency = url.searchParams.get("urgency");

  let requests = await listRequests();
  if (district && district !== "all") {
    requests = requests.filter((r) => r.district === district);
  }
  if (bloodGroup && bloodGroup !== "all") {
    requests = requests.filter((r) => r.bloodGroup === bloodGroup);
  }
  if (status && status !== "all") {
    requests = requests.filter((r) => r.status === status);
  }
  if (urgency && urgency !== "all") {
    requests = requests.filter((r) => r.urgency === urgency);
  }

  return NextResponse.json(
    { requests: requests.map(toPublicRequest), stats: await getStats() },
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

  // Basic anti-spam: no more than 3 live requests per phone number.
  const existing = await listRequests();
  const activeForPhone = existing.filter(
    (r) => r.status === "ACTIVE" && r.contactPhone === phone,
  );
  if (activeForPhone.length >= 3) {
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

  const origin = new URL(request.url).origin;

  // Notify matching donors when a template is approved. A failed alert never
  // blocks the post itself.
  const alerts = await dispatchDonorAlerts(created, origin);

  return NextResponse.json(
    {
      request: toPublicRequest(created),
      shareUrl: `${origin}/r/${created.shortCode}`,
      shareMessage: buildShareMessage(created, origin),
      availableGroups: BLOOD_GROUPS,
      donorAlerts: { configured: alerts.configured, sent: alerts.sent },
    },
    { status: 201 },
  );
}
