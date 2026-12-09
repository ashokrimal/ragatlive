import { NextResponse } from "next/server";

import { buildDonorCertificate } from "@/server/certificate";
import { getDonorById } from "@/server/db";
import { normalizePhone } from "@/shared/utils";
import { rateLimit, clientIp } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Build a one-page certificate for a donor.
 *
 * The donor (or someone who knows their number) posts the registered phone
 * number; it is never put in a URL, so it cannot leak through history or a
 * referrer header. A donor with no recorded donation gets a clear 409 instead
 * of a certificate for nothing.
 */
export async function POST(request: Request, { params }: Context) {
  const { id } = await params;

  const limited = await rateLimit(`certificate:${clientIp(request)}`, {
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "Too many certificate requests. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const donor = await getDonorById(id);
  if (!donor) {
    return NextResponse.json({ error: "Donor not found." }, { status: 404 });
  }
  if (!donor.publicListed) {
    return NextResponse.json(
      { error: "This donor is not in the public directory." },
      { status: 404 },
    );
  }

  const phone = normalizePhone(String(body.phone ?? ""));
  if (!phone || phone !== donor.phone) {
    return NextResponse.json(
      { error: "Enter the number you registered with." },
      { status: 403 },
    );
  }

  const donations = donor.donationCount ?? 0;
  if (donations < 1 && !donor.lastDonatedAt) {
    return NextResponse.json(
      { error: "No donation is recorded yet. Report a donation with DONATED first." },
      { status: 409 },
    );
  }

  const bytes = await buildDonorCertificate({
    id: donor.id,
    name: donor.name,
    bloodGroup: donor.bloodGroup,
    city: donor.city,
    district: donor.district,
    donationCount: donor.donationCount,
    lastDonatedAt: donor.lastDonatedAt,
  });

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="ragatlive-certificate-${donor.id.slice(0, 8)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
