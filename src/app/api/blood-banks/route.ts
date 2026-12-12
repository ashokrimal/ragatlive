import { NextResponse } from "next/server";

import { getActiveCountryPack } from "@/data/countries";
const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import { addPendingBloodBank, listApprovedBloodBanks } from "@/server/db";
import { clientIp, rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

const PHONE_RE = /^[+]?[\d][\d\s()-]{5,18}\d$/;

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export async function GET() {
  const banks = await listApprovedBloodBanks();
  return NextResponse.json({ banks });
}

export async function POST(request: Request) {
  const limited = await rateLimit(`blood-bank:${clientIp(request)}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = clean(body.name, 150);
  const district = clean(body.district, 100);
  const city = clean(body.city, 100) || district;
  const address = clean(body.address, 200) || city;
  const phone = clean(body.phone, 30);
  const phoneAlt = clean(body.phoneAlt, 30) || null;
  const hours = clean(body.hours, 120) || null;

  const errors: Record<string, string> = {};
  if (name.length < 3) errors.name = "Enter the blood bank name.";
  if (!DISTRICTS.some((d) => d.name === district)) {
    errors.district = "Choose a district.";
  }
  if (!PHONE_RE.test(phone)) errors.phone = "Enter a phone number people can call.";

  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      { error: "Please check the highlighted fields.", errors },
      { status: 400 },
    );
  }

  const bank = await addPendingBloodBank({
    name,
    district,
    city,
    address,
    phone,
    phoneAlt,
    hours,
  });

  return NextResponse.json(
    {
      ok: true,
      message:
        "Thank you. A volunteer will call the number before it appears on the page.",
      id: bank.id,
    },
    { status: 201 },
  );
}
