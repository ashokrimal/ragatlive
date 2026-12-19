import { NextResponse } from "next/server";

import { donorFromRequest } from "@/server/donor-device";
import { getDonorById } from "@/server/db";
import { recordDataRequest } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }

  const donor = await getDonorById(claim.donorId);
  if (!donor || donor.phone !== claim.phone) {
    return NextResponse.json({ error: "Verify your phone first." }, { status: 401 });
  }

  await recordDataRequest("donor", donor.id, "export");

  return NextResponse.json(
    {
      exportedAt: new Date().toISOString(),
      donor: {
        id: donor.id,
        name: donor.name,
        phone: donor.phone,
        bloodGroup: donor.bloodGroup,
        city: donor.city,
        district: donor.district,
        isAvailable: donor.isAvailable,
        availabilitySchedule: donor.availabilitySchedule ?? [],
        publicListed: donor.publicListed ?? false,
        predictiveOptIn: donor.predictiveOptIn ?? false,
        phoneVerified: donor.phoneVerified ?? false,
        emailVerified: donor.emailVerified ?? false,
        donationCount: donor.donationCount ?? 0,
        lastDonatedAt: donor.lastDonatedAt,
        emailOptIn: donor.emailOptIn ?? null,
        whatsappOptIn: donor.whatsappOptIn ?? null,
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
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
