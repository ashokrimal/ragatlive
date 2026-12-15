import { getActiveCountryPack } from "@/data/countries";
import { NextResponse } from "next/server";
import { isEligibleToDonate } from "@/shared/blood-logic";
import { donorInputSchema } from "@/features/donors/schema";
import { z } from "zod";
import {
  getDonorById,
  getDonorByPhone,
  isEmailVerified,
  isPhoneVerified,
  listDonors,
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
import { isSmsConfigured } from "@/server/sms";

const COUNTRY = getActiveCountryPack();

export const dynamic = "force-dynamic";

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
  // Overwriting an existing number needs the same proof as PATCH. A new
  // number registers freely (existing behaviour); a known number being
  // re-registered by someone who cannot prove it is rejected, so a second
  // person cannot wipe or redirect the first person's profile by phone alone.
  const existingByPhone = await getDonorByPhone(phone as string);
  if (
    existingByPhone &&
    !donorFromRequest(request) &&
    !phoneVerified &&
    !(email && emailVerified)
  ) {
    return NextResponse.json(
      {
        error:
          "This number is already registered. Verify your phone number or email address to update it.",
        field: "contactPhone",
      },
      { status: 403 },
    );
  }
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

  const donor = await registerDonor({
    name,
    bloodGroup: bloodGroup as BloodGroup,
    phone: phone as string,
    city: city || district,
    district,
    email,
    emailOptIn,
    whatsappOptIn,
    smsOptIn,
    predictiveOptIn,
    lastDonatedAt,
    publicListed,
    phoneVerified,
    emailVerified,
    locationConsent,
    locationLat: locationConsent && rawLat !== null ? Math.round(rawLat * 100) / 100 : null,
    locationLng: locationConsent && rawLng !== null ? Math.round(rawLng * 100) / 100 : null,
  });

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
        predictiveOptIn: donor.predictiveOptIn ?? false,
        emailMasked: maskEmail(donor.email),
        lastDonatedAt: donor.lastDonatedAt,
        publicListed: Boolean(donor.publicListed),
        phoneVerified: Boolean(donor.phoneVerified),
        emailVerified: Boolean(donor.emailVerified),
        eligibleNow: isEligibleToDonate(donor.lastDonatedAt),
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

  // A claimed device may manage the profile without sending the number again.
  // If it does send one, it must be the same number the cookie was signed for.
  const claim = donorFromRequest(request);
  const supplied = normalizePhone(String(body.contactPhone ?? body.phone ?? ""));
  if (claim && supplied && supplied !== claim.phone) {
    return NextResponse.json(
      { error: "That number does not belong to this device claim." },
      { status: 403 },
    );
  }
  // Proof of ownership. A signed device claim counts. Without one, the
  // phone itself is not proof: numbers are public identifiers. A caller
  // without a claim must have a verified phone (30-day window) before any
  // write.
  let verified = false;
  if (!claim && supplied) {
    verified = await isPhoneVerified(supplied);
  }
  if (!claim && !verified && supplied) {
    return NextResponse.json(
      {
        error: "Verify your phone number before changing your donor profile.",
        field: "contactPhone",
      },
      { status: 403 },
    );
  }

  const phone = claim?.phone ?? supplied;
  if (!phone) {
    return NextResponse.json(
      { error: "Enter the number you registered with.", field: "contactPhone" },
      { status: 400 },
    );
  }

  // Rate-limit profile writes per phone and per connection. This runs
  // before the ownership check below, so guessing is throttled either way.
  const perPhonePatch = await rateLimit(
    `donor-update:${phone}`,
    LIMITS.updateDonorPerPhone,
  );
  if (!perPhonePatch.allowed) {
    return rateLimited(
      perPhonePatch,
      "Too many donor updates from this number. Please try again shortly.",
    );
  }
  const perIpPatch = await rateLimit(
    `donor-update-ip:${clientIp(request)}`,
    LIMITS.updateDonorPerIp,
  );
  if (!perIpPatch.allowed) {
    return rateLimited(
      perIpPatch,
      "Too many donor updates from this connection. Please try again shortly.",
    );
  }

  const existing = claim
    ? await getDonorById(claim.donorId)
    : await getDonorByPhone(phone);
  // Defence in depth: the claim must still name this donor and number.
  if (claim && existing && existing.phone !== claim.phone) {
    return NextResponse.json(
      { error: "That number does not belong to this device claim." },
      { status: 403 },
    );
  }
  if (!existing) {
    return NextResponse.json(
      { error: "No donor found with that number. Register below first." },
      { status: 404 },
    );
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
