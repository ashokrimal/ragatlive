import { NextResponse } from "next/server";
import {
  countDonorOffers,
  countDonorResponses,
  getRequestByCode,
  isPhoneVerified,
  markRequestPhoneVerified,
} from "@/server/db";
import { toPublicRequest } from "@/shared/serialize";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

/**
 * Stamp a live request as phone-verified after the poster confirms the SMS
 * code. The OTP API already proved control of the contact number, so this
 * route only records the result on the request.
 */
export async function POST(_request: Request, { params }: Context) {
  const { code } = await params;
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

  const verified = await isPhoneVerified(existing.contactPhone);
  if (!verified) {
    return NextResponse.json(
      { error: "Verify the phone with the SMS code first." },
      { status: 400 },
    );
  }

  const updated = await markRequestPhoneVerified(existing.shortCode);
  if (!updated) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const responded =
    (await countDonorResponses(updated.id).catch(() => 0)) +
    (await countDonorOffers(updated.id).catch(() => 0));
  return NextResponse.json({ request: toPublicRequest(updated, responded) });
}
