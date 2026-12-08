import { NextResponse } from "next/server";
import { lookupPhoneIntelligence, validatePhone } from "@/server/phone-intelligence/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get("phone");
  const normalized = validatePhone(phone);
  if (!normalized) {
    return NextResponse.json(
      { error: "Missing or invalid 'phone' query parameter." },
      { status: 400 },
    );
  }
  const result = await lookupPhoneIntelligence(normalized);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status ?? 502 },
    );
  }
  return NextResponse.json(result.data);
}
