import { NextResponse } from "next/server";

import { getDonorById, listDonorWebAlerts } from "@/server/db";
import { donorFromRequest } from "@/server/donor-device";

export const dynamic = "force-dynamic";

/**
 * Live web alerts for the donor who claimed this device.
 *
 * The signed HttpOnly cookie proves the phone. No phone number or donor id is
 * accepted from the query string, so a guessed URL cannot read another donor's
 * inbox. The response has no contact number and no private request notes.
 */
export async function GET(request: Request) {
  const claim = donorFromRequest(request);
  if (!claim) {
    return NextResponse.json(
      { error: "Claim this device to see your web alerts.", alerts: [] },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const donor = await getDonorById(claim.donorId);
  if (!donor || donor.phone !== claim.phone) {
    return NextResponse.json(
      { error: "This device claim is no longer valid.", alerts: [] },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const alerts = await listDonorWebAlerts(donor.phone, 20);

  return NextResponse.json(
    { alerts },
    { headers: { "Cache-Control": "no-store" } },
  );
}
