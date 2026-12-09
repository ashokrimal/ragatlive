import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { getDonorById } from "@/server/db";
import { normalizePhone } from "@/shared/utils";
import { rateLimit, clientIp } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function safeText(value: string, fallback: string): string {
  const latin = value
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return latin || fallback;
}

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

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const blood = rgb(0.72, 0.11, 0.11);
  const ink = rgb(0.06, 0.09, 0.16);
  const soft = rgb(0.38, 0.42, 0.5);
  const paper = rgb(0.99, 0.98, 0.96);

  page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: paper });
  page.drawRectangle({
    x: 24,
    y: 24,
    width: 794,
    height: 547,
    borderColor: blood,
    borderWidth: 3,
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: 774,
    height: 527,
    borderColor: rgb(0.85, 0.7, 0.7),
    borderWidth: 1,
  });

  page.drawText("RAGATLIVE", {
    x: 60,
    y: 515,
    size: 14,
    font: bold,
    color: blood,
  });
  page.drawText("Certificate of Blood Donation", {
    x: 60,
    y: 450,
    size: 34,
    font: bold,
    color: ink,
  });
  page.drawText("This certificate recognises", {
    x: 60,
    y: 405,
    size: 13,
    font: regular,
    color: soft,
  });
  page.drawText(safeText(donor.name, "Volunteer donor"), {
    x: 60,
    y: 350,
    size: 40,
    font: bold,
    color: blood,
  });
  page.drawText(
    `${donor.bloodGroup} donor from ${safeText(donor.city, donor.district)}, ${safeText(donor.district, "Nepal")}`,
    { x: 60, y: 320, size: 14, font: regular, color: ink },
  );

  const countLine =
    donations > 0
      ? `${donations} recorded donation${donations === 1 ? "" : "s"} through RagatLive`
      : "A recorded blood donation through RagatLive";
  page.drawText(countLine, { x: 60, y: 270, size: 16, font: bold, color: ink });

  if (donor.lastDonatedAt) {
    const date = new Date(donor.lastDonatedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    page.drawText(`Most recent donation: ${date}`, {
      x: 60,
      y: 245,
      size: 12,
      font: regular,
      color: soft,
    });
  }

  page.drawText("Every donation can save up to three lives. Thank you.", {
    x: 60,
    y: 175,
    size: 13,
    font: regular,
    color: ink,
  });
  page.drawText(
    "Self-reported by the donor. RagatLive does not test blood or confirm a transfusion.",
    { x: 60, y: 110, size: 9, font: regular, color: soft },
  );
  page.drawText(`Certificate ID: RL-${donor.id.slice(0, 8).toUpperCase()}`, {
    x: 60,
    y: 90,
    size: 9,
    font: regular,
    color: soft,
  });
  page.drawText(`Issued: ${new Date().toISOString().slice(0, 10)}`, {
    x: 60,
    y: 76,
    size: 9,
    font: regular,
    color: soft,
  });
  page.drawText("ragatlive", {
    x: 700,
    y: 90,
    size: 12,
    font: bold,
    color: blood,
  });

  const bytes = await pdf.save();

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="ragatlive-certificate-${donor.id.slice(0, 8)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
