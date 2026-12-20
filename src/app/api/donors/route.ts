import { getActiveCountryPack } from "@/data/countries";
import { NextResponse } from "next/server";
import { isEligibleToDonate } from "@/shared/blood-logic";
import { isEligibleDonor, toEligibilityDonor } from "@/shared/donor-eligibility";
import { donorInputSchema } from "@/features/donors/schema";
import { z } from "zod";
import {
  confirmDonorEligibility,
  getDonorById,
  isEmailVerified,
  isPhoneVerified,
  listDonors,
  markDonorDonatedById,
  registerDonor,
  updateDonorAlertPreferences,
} from "@/server/db";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/server/rate-limit";
import { validateSchedule, type AvailabilitySchedule } from "@/shared/availability";
import {
  BLOOD_GROUPS,
  type AlertChannel,
  type BloodGroup,
  type Donor,
} from "@/shared/types";
import {
  isBloodGroup,
  maskEmail,
  normalizeEmail,
  normalizePhone,
} from "@/shared/utils";
import { donorFromRequest } from "@/server/donor-device";
import { getPool, ready } from "@/server/db/client";
import { recordDataRequest } from "@/server/db";
import { isSmsConfigured } from "@/server/sms";
import { isVoiceConfigured } from "@/server/voice";

const COUNTRY = getActiveCountryPack();

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }
  if (await ready()) {
    await recordDataRequest("donor", claim.donorId, "delete");
    await getPool().query(
      `DELETE FROM donors WHERE id = $1::uuid AND phone = $2`,
      [claim.donorId, claim.phone],
    );
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: "ragat_donor_device",
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

function resolveChannelFlags(body: Record<string, unknown>): {
  whatsappOptIn: boolean;
  emailOptIn: boolean;
  explicitChannel: boolean;
} {
  const channel =
    typeof body.alertChannel === "string"
      ? (body.alertChannel.toUpperCase() as AlertChannel)
      : null;

  if (channel === "EMAIL") {
    return { whatsappOptIn: false, emailOptIn: true, explicitChannel: true };
  }
  if (channel === "BOTH") {
    return { whatsappOptIn: true, emailOptIn: true, explicitChannel: true };
  }
  if (channel === "WHATSAPP") {
    return { whatsappOptIn: true, emailOptIn: false, explicitChannel: true };
  }

  const hasEmailOpt = typeof body.emailOptIn === "boolean";
  const hasWaOpt = typeof body.whatsappOptIn === "boolean";
  const emailOptIn = hasEmailOpt ? Boolean(body.emailOptIn) : false;
  const whatsappOptIn = hasWaOpt ? Boolean(body.whatsappOptIn) : true;
  return {
    whatsappOptIn,
    emailOptIn,
    explicitChannel: hasEmailOpt || hasWaOpt,
  };
}

export async function GET() {
  const donors = await listDonors();
  const byGroup: Record<string, number> = {};
  for (const group of BLOOD_GROUPS) byGroup[group] = 0;
  for (const donor of donors) byGroup[donor.bloodGroup] += 1;

  const byDistrict = Object.entries(
    donors.reduce<Record<string, number>>((acc, donor) => {
      acc[donor.district] = (acc[donor.district] ?? 0) + 1;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([district, count]) => ({ district, count }));

  return NextResponse.json(
    {
      total: donors.length,
      available: donors.filter((d) => d.isAvailable).length,
      eligibleNow: donors.filter(
        (d) => d.isAvailable && isEligibleToDonate(d.lastDonatedAt),
      ).length,
      emailOptIn: donors.filter((d) => d.emailOptIn).length,
      byGroup,
      byDistrict,
    },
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

  const donorParsed = donorInputSchema.safeParse(body);
  if (!donorParsed.success) {
    return NextResponse.json(
      {
        error: "Please fix the highlighted fields.",
        errors: z.flattenError(donorParsed.error).fieldErrors,
      },
      { status: 400 },
    );
  }

  const bloodGroup = body.bloodGroup;
  const district = String(body.district ?? "").trim();
  const city = String(body.city ?? "").trim();
  const name = String(body.name ?? "").trim().slice(0, 100);
  const phone = normalizePhone(String(body.contactPhone ?? body.phone ?? ""));
  const rawEmail = String(body.email ?? "").trim();
  const email = rawEmail ? normalizeEmail(rawEmail) : null;
  const { whatsappOptIn, emailOptIn } = resolveChannelFlags(body);
  const smsOptIn = body.smsOptIn === true;
  const voiceOptIn = body.voiceOptIn === true;
  const predictiveOptIn = body.predictiveOptIn === true;
  if (smsOptIn && !isSmsConfigured()) {
    return NextResponse.json(
      {
        error: "SMS alerts are not available right now.",
        field: "smsOptIn",
      },
      { status: 400 },
    );
  }
  if (voiceOptIn && !isVoiceConfigured()) {
    return NextResponse.json(
      {
        error: "Voice alerts are not available right now.",
        field: "voiceOptIn",
      },
      { status: 400 },
    );
  }

  const errors: Record<string, string> = {};
  if (!isBloodGroup(bloodGroup)) errors.bloodGroup = "Choose your blood group.";
  if (!district) errors.district = "Choose your district.";
  if (!phone) errors.contactPhone = `Enter a valid ${COUNTRY.demonym} mobile number.`;
  if (rawEmail && !email) {
    errors.email = "Enter a valid email address.";
  } else if (emailOptIn && !email) {
    errors.email = "Enter a valid email address for email alerts.";
  }
  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      { error: "Please fix the highlighted fields.", errors },
      { status: 400 },
    );
  }

  const perPhone = await rateLimit(
    `donor:${phone}`,
    LIMITS.registerDonorPerPhone,
  );
  if (!perPhone.allowed) {
    return rateLimited(
      perPhone,
      "Too many registrations from this number. Please try again shortly.",
    );
  }
  const perIp = await rateLimit(
    `donor-ip:${clientIp(request)}`,
    LIMITS.registerDonorPerIp,
  );
  if (!perIp.allowed) {
    return rateLimited(
      perIp,
      "Too many registrations from this connection. Please try again shortly.",
    );
  }

  // Verification is optional. A checked contact earns a badge and is the only
  // way into the public directory; an unchecked donor can still get alerts.
  const phoneVerified = await isPhoneVerified(phone as string);
  const emailVerified = email ? await isEmailVerified(email) : false;
  const publicListed = body.publicListed === true;
  if (publicListed && !phoneVerified && !emailVerified) {
    return NextResponse.json(
      {
        error:
          "Verify your phone number or email address to join the public donor directory.",
        field: "publicListed",
      },
      { status: 403 },
    );
  }

  const donatedRecently = body.donatedRecently === true;
  const lastDonatedAt = donatedRecently ? new Date().toISOString() : null;
  const locationConsent = body.locationConsent === true;
  const rawLat = typeof body.locationLat === "number" ? body.locationLat : null;
  const rawLng = typeof body.locationLng === "number" ? body.locationLng : null;

  let donor = await registerDonor({
    name,
    bloodGroup: bloodGroup as BloodGroup,
    phone: phone as string,
    city: city || district,
    district,
    email,
    emailOptIn,
    whatsappOptIn,
    smsOptIn,
    voiceOptIn,
    predictiveOptIn,
    lastDonatedAt,
    publicListed,
    phoneVerified,
    emailVerified,
    locationConsent,
    locationLat: locationConsent && rawLat !== null ? Math.round(rawLat * 100) / 100 : null,
    locationLng: locationConsent && rawLng !== null ? Math.round(rawLng * 100) / 100 : null,
  });

  if (body.eligibilityConfirmed === true) {
    const confirmed = await confirmDonorEligibility(phone as string, {
      age: typeof body.age === "number" ? body.age : null,
      weightKg: typeof body.weightKg === "number" ? body.weightKg : null,
      healthOk: typeof body.healthOk === "boolean" ? body.healthOk : null,
    }).catch(() => null);
    if (confirmed) donor = confirmed;
  }

  return NextResponse.json(
    {
      donor: {
        donorCode: donor.donorCode ?? null,
        name: donor.name,
        bloodGroup: donor.bloodGroup,
        city: donor.city,
        district: donor.district,
        isAvailable: donor.isAvailable,
        emailOptIn: donor.emailOptIn,
        whatsappOptIn: donor.whatsappOptIn,
                 smsOptIn: donor.smsOptIn ?? false,
         voiceOptIn: donor.voiceOptIn ?? false,
         predictiveOptIn: donor.predictiveOptIn ?? false,
        emailMasked: maskEmail(donor.email),
        lastDonatedAt: donor.lastDonatedAt,
        publicListed: Boolean(donor.publicListed),
        phoneVerified: Boolean(donor.phoneVerified),
        emailVerified: Boolean(donor.emailVerified),
        eligibleNow: isEligibleDonor(toEligibilityDonor(donor)),
      },
    },
    { status: 201 },
  );
}

export async function PATCH(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Only a device claimed with the SMS code may change a donor profile. A
  // phone number typed in the form is not proof that the caller owns it.
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json(
      {
        error: "Verify your phone before you change your alert settings.",
        field: "code",
      },
      { status: 401 },
    );
  }
  const supplied = normalizePhone(String(body.contactPhone ?? body.phone ?? ""));
  if (supplied && supplied !== claim.phone) {
    return NextResponse.json(
      { error: "That number does not belong to this device claim." },
      { status: 403 },
    );
  }
  const phone = claim.phone;

  const existing = await getDonorById(claim.donorId);
  if (!existing || existing.phone !== claim.phone) {
    return NextResponse.json(
      {
        error: "Verify your phone before you change your alert settings.",
        field: "code",
      },
      { status: 401 },
    );
  }

  const markDonated =
    body.donated === true ||
    body.markDonated === true ||
    body.iDonated === true;
  if (markDonated) {
    const donor = await markDonorDonatedById(claim.donorId);
    if (!donor) {
      return NextResponse.json(
        { error: "No donor found with that number. Register below first." },
        { status: 404 },
      );
    }
    return NextResponse.json({
      donor: {
        donorCode: donor.donorCode ?? null,
        name: donor.name,
        bloodGroup: donor.bloodGroup,
        district: donor.district,
        city: donor.city,
        isAvailable: donor.isAvailable,
        availabilitySchedule: donor.availabilitySchedule ?? [],
        availabilityUpdatedAt: donor.availabilityUpdatedAt ?? null,
        emailOptIn: donor.emailOptIn,
        whatsappOptIn: donor.whatsappOptIn,
        smsOptIn: donor.smsOptIn ?? false,
        predictiveOptIn: donor.predictiveOptIn ?? false,
        alertPlatform: donor.alertPlatform ?? null,
        publicListed: Boolean(donor.publicListed),
        phoneVerified: Boolean(donor.phoneVerified),
        emailVerified: Boolean(donor.emailVerified),
        donationCount: donor.donationCount ?? 0,
        lastDonatedAt: donor.lastDonatedAt,
        emailMasked: maskEmail(donor.email),
      },
    });
  }

  const hasRawEmail = typeof body.email === "string";
  const rawEmail = hasRawEmail ? String(body.email).trim() : "";
  const parsedEmail = rawEmail ? normalizeEmail(rawEmail) : null;
  if (rawEmail && !parsedEmail) {
    return NextResponse.json(
      { error: "Enter a valid email address.", field: "email" },
      { status: 400 },
    );
  }

  let normalizedSchedule: AvailabilitySchedule | undefined;
  if (body.availabilitySchedule !== undefined) {
    const parsedSchedule = validateSchedule(body.availabilitySchedule);
    if (parsedSchedule === null) {
      return NextResponse.json(
        {
          error: "Choose valid weekly schedule windows.",
          field: "availabilitySchedule",
        },
        { status: 400 },
      );
    }
    normalizedSchedule = parsedSchedule;
  }

  if (body.publicListed === true && !existing.phoneVerified && !existing.emailVerified) {
    return NextResponse.json(
      {
        error:
          "Verify your phone number or email address to join the public donor directory.",
        field: "publicListed",
      },
      { status: 403 },
    );
  }

  const channelInfo = resolveChannelFlags(body);
  if (body.smsOptIn === true && !isSmsConfigured()) {
    return NextResponse.json(
      {
        error: "SMS alerts are not available right now.",
        field: "smsOptIn",
      },
      { status: 400 },
    );
  }
  if (body.voiceOptIn === true && !isVoiceConfigured()) {
    return NextResponse.json(
      {
        error: "Voice alerts are not available right now.",
        field: "voiceOptIn",
      },
      { status: 400 },
    );
  }

  let normalizedAlertPlatform: Donor["alertPlatform"] | undefined;
  if (body.alertPlatform !== undefined) {
    if (body.alertPlatform === null) {
      normalizedAlertPlatform = null;
    } else {
      const upper = String(body.alertPlatform).toUpperCase();
      if (upper === "ALL" || upper === "") {
        normalizedAlertPlatform = null;
      } else if (
        upper === "WHATSAPP" ||
        upper === "TELEGRAM" ||
        upper === "DISCORD" ||
        upper === "SMS"
      ) {
        normalizedAlertPlatform = upper as Donor["alertPlatform"];
      } else {
        return NextResponse.json(
          { error: "Choose a valid alert platform, or all.", field: "alertPlatform" },
          { status: 400 },
        );
      }
    }
  }

  const nextEmail = hasRawEmail ? parsedEmail : existing.email;

  if (channelInfo.explicitChannel && channelInfo.emailOptIn && !nextEmail) {
    return NextResponse.json(
      {
        error: "Enter a valid email address for email alerts.",
        field: "email",
      },
      { status: 400 },
    );
  }

  const donor = await updateDonorAlertPreferences(phone, {
    ...(body.isAvailable !== undefined
      ? { isAvailable: body.isAvailable !== false }
      : {}),
    ...(typeof body.alertsPaused === "boolean"
      ? { alertsPaused: body.alertsPaused }
      : {}),
    ...(typeof body.dailyAlertCap === "number" || body.dailyAlertCap === null
      ? { dailyAlertCap: body.dailyAlertCap as number | null }
      : {}),
    ...(body.quietHoursStart !== undefined
      ? { quietHoursStart: body.quietHoursStart as number | null }
      : {}),
    ...(body.quietHoursEnd !== undefined
      ? { quietHoursEnd: body.quietHoursEnd as number | null }
      : {}),
    ...(hasRawEmail ? { email: parsedEmail } : {}),
    ...(channelInfo.explicitChannel
      ? {
          emailOptIn: channelInfo.emailOptIn,
          whatsappOptIn: channelInfo.whatsappOptIn,
        }
      : {}),
    ...(typeof body.smsOptIn === "boolean"
      ? { smsOptIn: body.smsOptIn }
      : {}),
    ...(typeof body.voiceOptIn === "boolean"
      ? { voiceOptIn: body.voiceOptIn }
      : {}),
    ...(typeof body.predictiveOptIn === "boolean"
      ? { predictiveOptIn: body.predictiveOptIn }
      : {}),
    ...(Array.isArray(body.alertDistricts)
      ? { alertDistricts: body.alertDistricts as string[] }
      : {}),
    ...(Array.isArray(body.alertBloodGroups)
      ? { alertBloodGroups: body.alertBloodGroups as string[] }
      : {}),
    ...(normalizedAlertPlatform !== undefined
      ? { alertPlatform: normalizedAlertPlatform }
      : {}),
    ...(typeof body.publicListed === "boolean"
      ? { publicListed: body.publicListed }
      : {}),
    ...(normalizedSchedule !== undefined
      ? { availabilitySchedule: normalizedSchedule }
      : {}),
  });

  if (!donor) {
    return NextResponse.json(
      { error: "No donor found with that number. Register below first." },
      { status: 404 },
    );
  }

  if (typeof body.locationConsent === "boolean") {
    if (await ready()) {
      const consent = body.locationConsent === true;
      const lat =
        consent && typeof body.locationLat === "number"
          ? Math.round(body.locationLat * 100) / 100
          : consent
            ? donor.locationLat ?? null
            : null;
      const lng =
        consent && typeof body.locationLng === "number"
          ? Math.round(body.locationLng * 100) / 100
          : consent
            ? donor.locationLng ?? null
            : null;
      await getPool().query(
        `UPDATE donors SET location_consent = $1, location_lat = $2, location_lng = $3 WHERE phone = $4 OR wa_id = $4`,
        [consent, lat, lng, phone],
      );
    }
  }

  return NextResponse.json({
    donor: {
      donorCode: donor.donorCode ?? null,
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      district: donor.district,
      city: donor.city,
      isAvailable: donor.isAvailable,
      availabilitySchedule: donor.availabilitySchedule ?? [],
      availabilityUpdatedAt: donor.availabilityUpdatedAt ?? null,
      emailOptIn: donor.emailOptIn,
      whatsappOptIn: donor.whatsappOptIn,
      smsOptIn: donor.smsOptIn ?? false,
      predictiveOptIn: donor.predictiveOptIn ?? false,
      alertPlatform: donor.alertPlatform ?? null,
      publicListed: Boolean(donor.publicListed),
      phoneVerified: Boolean(donor.phoneVerified),
      emailVerified: Boolean(donor.emailVerified),
      donationCount: donor.donationCount ?? 0,
      emailMasked: maskEmail(donor.email),
    },
  });
}
