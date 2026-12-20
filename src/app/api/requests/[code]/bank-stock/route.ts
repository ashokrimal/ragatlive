import { NextResponse } from "next/server";
import {
  countDonorOffers,
  countDonorResponses,
  getRequestByCode,
  listMatchingBloodBankStock,
} from "@/server/db";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ code: string }> };

function fallbackDelayMinutes(): number {
  const parsed = Number(process.env.BLOOD_BANK_FALLBACK_MINUTES ?? 15);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 15;
}

export async function GET(_request: Request, { params }: Context) {
  const { code } = await params;
  const found = await getRequestByCode(code);
  if (!found || found.status !== "ACTIVE") {
    return NextResponse.json({ stock: [] });
  }

  let due = Boolean(found.escalatedAt);
  if (!due) {
    const offers =
      (await countDonorResponses(found.id).catch(() => 0)) +
      (await countDonorOffers(found.id).catch(() => 0));
    const ageMs = Date.now() - Date.parse(found.createdAt);
    due = offers === 0 && ageMs >= fallbackDelayMinutes() * 60_000;
  }
  if (!due) return NextResponse.json({ stock: [] });

  const stock = await listMatchingBloodBankStock({
    district: found.district,
    bloodGroup: found.bloodGroup,
  }).catch(() => []);
  return NextResponse.json({ stock });
}