import { NextResponse } from "next/server";

import {
  getDonorById,
  getDonorByPhone,
  markDonorPhoneVerified,
  verifyPhoneOtp,
} from "@/server/db";
import {
  DONOR_DEVICE_COOKIE,
  DONOR_DEVICE_TTL_SECONDS,
  donorFromRequest,
  signDonorDeviceToken,
} from "@/server/donor-device";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { normalizePhone } from "@/shared/utils";
import type { Donor } from "@/shared/types";

export const dynamic = "force-dynamic";

function profile(donor: Donor) {
  return {
    id: donor.id,
    name: donor.name,
    bloodGroup: donor.bloodGroup,
    city: donor.city,
    district: donor.district,
    isAvailable: donor.isAvailable,
    availabilitySchedule: donor.availabilitySchedule ?? [],
    availabilityUpdatedAt: donor.availabilityUpdatedAt ?? null,
    publicListed: Boolean(donor.publicListed),
    predictiveOptIn: donor.predictiveOptIn ?? false,
    phoneVerified: Boolean(donor.phoneVerified),
    emailVerified: Boolean(donor.emailVerified),
    donationCount: donor.donationCount ?? 0,
    lastDonatedAt: donor.lastDonatedAt,
    emailOptIn: donor.emailOptIn,
    whatsappOptIn: donor.whatsappOptIn,
    smsOptIn: donor.smsOptIn ?? false,
    voiceOptIn: donor.voiceOptIn ?? false,
    alertsPaused: donor.alertsPaused ?? false,
    dailyAlertCap: donor.dailyAlertCap ?? null,
    quietHoursStart: donor.quietHoursStart ?? null,
    quietHoursEnd: donor.quietHoursEnd ?? null,
    alertPlatform: donor.alertPlatform ?? null,
    alertDistricts: donor.alertDistricts ?? [],
    alertBloodGroups: donor.alertBloodGroups ?? [],
    locationConsent: donor.locationConsent ?? false,
  };
}

function setDeviceCookie(response: NextResponse, token: string) {
  response.cookies.set({
    name: DONOR_DEVICE_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DONOR_DEVICE_TTL_SECONDS,
  });
  return response;
}

/**
 * Claim this device for a donor account.
 *
 * The SMS code proves the number. On success the server sets a signed,
 * HttpOnly cookie for 180 days. No MAC address or browser fingerprint is
 * collected; clearing cookies or pressing "Forget this device" ends the claim.
 */
export async function POST(request: Request) {
  const limited = await rateLimit(`claim:${clientIp(request)}`, {
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "Too many claim attempts. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const phone = normalizePhone(String(body.phone ?? ""));
  const code = String(body.code ?? "").trim();
  if (!phone) {
    return NextResponse.json(
      { error: "Enter the number you registered with." },
      { status: 400 },
    );
  }
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter the 6-digit code sent to your phone." },
      { status: 400 },
    );
  }

  const verification = await verifyPhoneOtp(phone, code);
  if (!verification.ok) {
    const message =
      verification.reason === "expired"
        ? "That code has expired. Send a new one."
        : verification.reason === "too-many-attempts"
          ? "Too many wrong attempts. Send a new code."
          : "That code is not correct.";
    return NextResponse.json({ error: message }, { status: 401 });
  }

  await markDonorPhoneVerified(phone);
  const donor = await getDonorByPhone(phone);
  if (!donor) {
    return NextResponse.json(
      {
        error:
          "No donor is registered with that number. Register first, then claim this device.",
      },
      { status: 404 },
    );
  }

  const token = signDonorDeviceToken(donor.id, donor.phone);
  if (!token) {
    return NextResponse.json(
      { error: "Device claim is not configured on this deployment." },
      { status: 503 },
    );
  }

  return setDeviceCookie(
    NextResponse.json({ ok: true, donor: profile(donor) }),
    token,
  );
}

/** Who is this device claimed for? Used to show the manage panel on reload. */
export async function GET(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ donor: null }, { status: 401 });
  }

  const donor = await getDonorById(claim.donorId);
  if (!donor || donor.phone !== claim.phone) {
    return NextResponse.json({ donor: null }, { status: 401 });
  }

  return NextResponse.json(
    { donor: profile(donor) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Forget this device. The cookie is cleared; other devices are unaffected. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: DONOR_DEVICE_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
