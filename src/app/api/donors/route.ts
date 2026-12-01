import { NextResponse } from "next/server";
import { isEligibleToDonate } from "@/lib/blood-logic";
import { listDonors, registerDonor, setDonorAvailability } from "@/lib/db";
import { clientIp, LIMITS, rateLimit, rateLimited } from "@/lib/rate-limit";
import { BLOOD_GROUPS, type BloodGroup } from "@/lib/types";
import { isBloodGroup, normalizePhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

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

  const bloodGroup = body.bloodGroup;
  const district = String(body.district ?? "").trim();
  const city = String(body.city ?? "").trim();
  const name = String(body.name ?? "").trim().slice(0, 100);
  const phone = normalizePhone(String(body.contactPhone ?? body.phone ?? ""));

  const errors: Record<string, string> = {};
  if (!isBloodGroup(bloodGroup)) errors.bloodGroup = "Choose your blood group.";
  if (!district) errors.district = "Choose your district.";
  if (!phone) errors.contactPhone = "Enter a valid Nepali mobile number.";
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

  const donatedRecently = body.donatedRecently === true;
  const lastDonatedAt = donatedRecently ? new Date().toISOString() : null;

  const donor = await registerDonor({
    name,
    bloodGroup: bloodGroup as BloodGroup,
    phone: phone as string,
    city: city || district,
    district,
    lastDonatedAt,
  });

  return NextResponse.json(
    {
      donor: {
        name: donor.name,
        bloodGroup: donor.bloodGroup,
        city: donor.city,
        district: donor.district,
        isAvailable: donor.isAvailable,
        status: donor.status,
        lastDonatedAt: donor.lastDonatedAt,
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

  const phone = normalizePhone(String(body.contactPhone ?? body.phone ?? ""));
  if (!phone) {
    return NextResponse.json(
      { error: "Enter the number you registered with.", field: "contactPhone" },
      { status: 400 },
    );
  }

  const donor = await setDonorAvailability(phone, body.isAvailable !== false);
  if (!donor) {
    return NextResponse.json(
      { error: "No donor found with that number. Register below first." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    donor: {
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      district: donor.district,
      city: donor.city,
      isAvailable: donor.isAvailable,
      status: donor.status,
    },
  });
}
